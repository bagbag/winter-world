import * as THREE from 'three';
import { aufSitz } from '../../../sim/sitz.ts';
import type { Person } from '../../../sim/people.ts';
import { houseOf } from '../../../world/layout.ts';
import type { Figure, Folk } from '../../../view/folk/folk.ts';
import type { Eye, Scene } from '../../contract.ts';
import type { Model, V3 } from '../../model.ts';
import { before, place } from '../../place.ts';
import { FIGUREN, SALTO, SIEG } from './figurenspiel.ts';
import { scheiben } from './glas.ts';
import { POST_FIGUREN, SCHUL_FIGUREN, glas, orte, räume, überlauf } from './index.ts';
import { Kastenbild } from './kastenbild.ts';
import { imViertel } from './kit.ts';

/** Bis hierher sieht man die Scheiben. */
const NAH = 130;
const plus = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

export const scene: Scene = {
  build: (site) => {
    // Die Schule hängt an einem anderen Netz als die Post, nach der das Grundstück benannt ist.
    const amt = houseOf('post'), q = houseOf('schule').quarter;
    /** Stellt den Raum in sein Haus: Kasten und Quellen anmelden, Innenhaut fest, Einrichtung nur, solange man hineinsehen kann */
    const mitRaum = <S>(o: { readonly model: Model<S>; readonly at: V3 }, r: (typeof räume)[keyof typeof räume], netz: number, seen: (e: Eye) => boolean): typeof o => {
      const stube = site.interior({ ...r.plan, at: o.at, q: netz }), fest = stube(r.fest), bewegt: readonly string[] = r.bewegt;
      for (const teil of r.nah) site.near(o.at[0], o.at[2], stube((g) => g.at(...o.at, 0, () => teil(g))), { seen });
      return { ...o, model: { ...o.model, base: (g) => (o.model.base(g), fest(g)), parts: o.model.parts.map((p) => (bewegt.includes(p.name) ? { ...p, draw: stube(p.draw) } : p)) } };
    };
    const post = place(site, mitRaum(orte.post, räume.post, site.q, before(orte.post.at, 0)).model, orte.post.at);
    site.near(amt.x, amt.z, (g) => g.at(amt.x, 0, amt.z, amt.ry, () => überlauf(g, amt.w, amt.d / 2)));
    const amSchulnetz = <S>(o: { readonly model: Parameters<typeof imViertel<S>>[0]; readonly at: V3 }) => {
      for (const l of o.model.lamps) site.lamp({ x: o.at[0] + l.x, z: o.at[2] + l.z, r: l.r, color: l.color, power: l.power, q });
      return place(site, imViertel({ ...o.model, lamps: [] }, q), o.at);
    };
    // Scheiben nach Süden und Osten
    const [kx, , kz] = orte.klasse.at;
    const klasse = amSchulnetz(mitRaum(orte.klasse, räume.klasse, q, (e) => e.x > kx || e.z > kz));
    const figuren = amSchulnetz(orte.figuren), [fx, , fz] = orte.figuren.at;
    amSchulnetz(orte.burg);
    const nah = new THREE.Group();
    nah.add(scheiben([{ at: orte.post.at, glas: glas.post }, { at: orte.klasse.at, glas: glas.klasse }]));

    const figur = (o: V3, at: V3, heading: number, phase: number, size: number, coat: number, hat: number, pose: Folk['pose'], hold: Figure['hold'] = ''): Folk => {
      const [x, y, z] = plus(o, at);
      return { x, y, z, heading, phase, size, coat, hat, pose, hold, carry: false, alpha: 0 };
    };
    const beamter = figur(orte.post.at, POST_FIGUREN.schalter, 0, 1.3, 1, 0.58, 0.6, 'arbeit', 'brief'), versunken = figur(orte.post.at, POST_FIGUREN.haufen, 0.25, 4.1, 1, 0.58, 0.12, 'wink');
    const lehrerin = figur(orte.klasse.at, SCHUL_FIGUREN.lehrerin, 0, 2.2, 1, 0.8, 0.3, 'plauder');
    const kinder = SCHUL_FIGUREN.kinder.map((at, i) => ({ ...figur(orte.klasse.at, [at[0], aufSitz(at[1], 0.68), at[2] + 0.06], Math.PI, i * 1.7, 0.68, 0.15 + i * 0.22, 0.4 + i * 0.17, 'sitz'), kind: 'kind' }));

    const kasten = new Kastenbild(orte.post.at, site.q);
    let lauf = 0, zuvor = Infinity;
    return {
      group: kasten.group,
      detail: { group: nah, until: NAH },
      figures: [kasten.wichtel, beamter, versunken, lehrerin, ...kinder],
      update: (w, dt, eye) => {
        kasten.update(w, eye, site.puff);
        lauf += dt * w.power.level[site.q]!;
        // Versunkene arbeiten auch nach Schalterschluss, sie kommen ja nicht heraus.
        beamter.alpha = w.hour > 7.6 && w.hour < 18.4 ? 1 : 0;
        versunken.alpha = w.hour > 6 && w.hour < 22 ? 1 : 0;
        post.pose({ time: w.time, lauf, schub: versunken.alpha && Math.sin(w.time * 0.35) > 0.8 ? 1 : 0 });
        // Wer in der Schule ist, sitzt hier. Bleibt jemand zu Hause, bleibt sein Platz leer.
        const da = w.people.list.filter((p) => p.within === 'schule');
        kinder.forEach((k, i) => {
          const p: Person | undefined = da[i];
          k.alpha = p ? 1 : 0;
          if (p) (k.coat = p.coat), (k.hat = p.hat), (k.size = p.size);
        });
        lehrerin.alpha = da.length ? 1 : 0;
        klasse.pose({ hour: w.hour, time: w.time });
        const folge = FIGUREN.folge(w);
        figuren.pose({ time: w.time, folge, ruhig: eye.calm });
        // Wo der Kopfstand landet und der Sieger auftaucht, stiebt Schnee, genau einmal.
        if (w.time - zuvor < 0.5) for (const { ab, stufe } of folge) for (const [t, x, z] of stufe === 1 ? SALTO.map(([, an]) => [ab + an, -0.8, -0.39] as const) : stufe === 2 ? [[ab + SIEG.steigt + 0.2, 0.88, 0] as const] : []) if (zuvor < t && t <= w.time)
          for (let i = 0; i < 10; i++) site.puff(fx + x + Math.cos(i * 0.63) * 0.25, 0.08, fz + z + Math.sin(i * 0.63) * 0.2, 0.08, 1.2, 0.7, 0.3, Math.cos(i * 0.63) * 0.5, Math.sin(i * 0.63) * 0.5, 0.4);
        zuvor = w.time;
      },
    };
  },
};

import * as THREE from 'three';
import { TAU, clamp, damp, smooth } from '../../../core/math.ts';
import { griff, type Lage as Tipps } from '../../../sim/griffe.ts';
import { trägtSchal } from '../../../sim/stories/schal.ts';
import type { World } from '../../../sim/world.ts';
import { Geo } from '../../../view/geo.ts';
import { paint } from '../../../view/material.ts';
import type { Scene, Sight, Site } from '../../contract.ts';
import { WARE } from '../../model.ts';
import { before, dusk, place, type Placed } from '../../place.ts';
import { LIEGT, stand } from '../../harzmeer/fahrplan.ts';
import { BAND, ZWINGE, bandtag } from '../kalender.ts';
import { C } from './kit.ts';
import type { Kuckuck } from './fassade.ts';
import { LAGE, LEIM, amtsstube, hinten, stubeFest, stubeLicht, type Placed as Lage } from './index.ts';
import { BETT, FINGERHUT, VISE, aufzug } from './lage.ts';
import { badebrunnen } from './brunnenbild.ts';
import { stiefelzug } from './zugbild.ts';

const put = <S>(site: Site, l: Lage<S>, sight?: Sight): Placed<S> => place(site, l.model, [l.x, 0, l.z], l.ry, dusk, sight);
/** Zeit seit der vollen Stunde `at`, von 0 bis 24 */
const since = (w: World, at: number): number => (w.hour - at + 24) % 24;

/** Zirkel dreht jeden Abend um fünf ein Achtel nach. Acht Achtel sehen aus wie keines. */
const turns = (w: World): number => ((Math.floor((w.stamp - ZWINGE.dreh[0]) / 24) % 8) + smooth(0, ZWINGE.dreh[1] - ZWINGE.dreh[0], since(w, ZWINGE.dreh[0]))) / 8;
/** Nur wo am Bau nichts zu eröffnen ist, fällt um drei das Band am Rathaus. Am nächsten Morgen hängt ein neues. */
const cut = (w: World): number => (w.hour < 5 ? (bandtag(w.day - 1) ? 1 : 0) : bandtag(w.day) ? clamp((w.hour - BAND.at) / BAND.dauer) : 0);
/** Das Portal steht im Amt offen, sonst öffnet es, wem es gerade im Weg ist. */
const door = (w: World): number => {
  let near = 9;
  for (const p of w.people.list) if (p.visible) near = Math.min(near, Math.hypot(p.x - LAGE.rathaus.x, p.z - LAGE.rathaus.z));
  return Math.max(smooth(7.95, 8.1, w.hour) - smooth(18, 18.15, w.hour), 1 - smooth(1.5, 2.6, near));
};

/** Umdrehungen von fremder Hand. Jeder Tipp dreht einmal herum, danach schnurrt alles zurück. Ganze Umdrehungen sieht man nicht, deshalb laufen höchstens drei rückwärts. */
function verdreht({ tipps }: Tipps, jetzt: number): number {
  if (!tipps.length) return 0;
  const n = tipps.length, seit = jetzt - tipps[n - 1]!.zeit;
  return seit < 3 ? tipps.reduce((s, q) => s + smooth(0, 1.1, jetzt - q.zeit), 0) : Math.min(3, n) * (1 - smooth(3, 6.5, seit));
}
/** Wie dick der Leim vorn herausquillt. Mit jedem Tipp mehr, beim dritten platzt die Blase. */
function leimblase({ tipps }: Tipps, jetzt: number, calm: boolean): number {
  const q = tipps.at(-1);
  if (!q) return 0;
  const k = (q.nr - 1) % 3, t = jetzt - q.zeit, dick = [0, 0.6, 1, 1.7];
  return (dick[k]! + (dick[k + 1]! - dick[k]!) * smooth(0, 0.8, t + 0.15)) * (k === 2 && !calm ? 1 - smooth(0.88, 0.95, t) : 1 - smooth(3, 6.5, t));
}
/** Beim dritten Mal hüpft der Fingerhut am Seil. */
const hüpfer = ({ tipps }: Tipps, jetzt: number): number => Math.max(0, ...tipps.filter((q) => q.nr % 3 === 0).map((q) => { const t = (jetzt - q.zeit - 0.15) / 1.1; return 4 * t * (1 - t); }));

/** Bei jedem Tipp saust der Vogel heraus, beim dritten ist die Feder zu lang, und er baumelt vor dem Portal. */
function kuckuck({ tipps }: Tipps, jetzt: number, calm: boolean): Kuckuck {
  const q = tipps.at(-1);
  if (!q) return { dreh: 0, raus: 0, hängt: 0, läutet: 0 };
  const t = jetzt - q.zeit, lang = q.nr % 3 === 0, zu = lang ? 4.4 : 2.6, k = calm ? 0.3 : 1;
  // Er schießt über das Ziel hinaus und federt zurück. Wer weitertippt, stößt ihn an, statt ihn neu herauszuholen.
  const vorher = q.nr > 1 && jetzt - (tipps.at(-2)?.zeit ?? -Infinity) < zu - 0.5 ? 0.75 : 0;
  const feder = 1 - Math.exp(-5 * t) * Math.cos(13 * t * (calm ? 0.4 : 1)), raus = (vorher + (1 - vorher) * feder) * (1 - smooth(zu, zu + 0.35, t)) * (lang ? 1.35 : 1);
  return {
    dreh: tipps.reduce((s, p) => s + smooth(0, 1.6, jetzt - p.zeit), 0) * (calm ? 0 : 1), raus: Math.max(0, raus),
    hängt: lang ? smooth(0.6, 1, t) * (1 - smooth(zu - 0.5, zu, t)) + k * 0.12 * Math.sin(t * 5) * smooth(0.9, 1.1, t) * (1 - smooth(zu - 0.6, zu, t)) : 0,
    läutet: k * Math.sin(t * 6) * Math.exp(-t * 0.8) * (1 - smooth(4, 5.5, t)),
  };
}

export const scene: Scene = {
  build: (site) => {
    const { rathaus, band, schraubzwinge, leimsee, leimflasche, faehranleger, sandhaufen } = LAGE;
    const stube = site.interior({ at: [rathaus.x, 0, rathaus.z], ry: rathaus.ry, ...stubeLicht });
    const hall = put(site, { ...rathaus, model: { ...rathaus.model, base: (g) => { rathaus.model.base(g); stube(stubeFest)(g); } } }), ribbon = put(site, band), vise = put(site, schraubzwinge), bottle = put(site, leimflasche), pier = put(site, faehranleger);
    const spindel = vise.parts.get('spindel')!, blase = site.part((g) => {
      g.ball(0.62, 0, 0, 0.1, C.leim, { snow: 0, sx: 1.25, sy: 0.9 }, 14);
      for (const [x, k] of [[-1.5, 0.26], [-0.95, 0.36], [1, 0.4], [1.7, 0.24]] as const) g.ball(k, x, -0.08, 0, C.leim, { snow: 0, sy: 1.3 }, 9);
    });
    blase.position.set(VISE.x + 1.2, 2.5, VISE.z + 4.75);
    // Rückseite und Amtsstube sieht nur, wer dahinter steht.
    for (const draw of [hinten, stube(amtsstube)]) site.near(rathaus.x, rathaus.z - 3, (g) => g.at(rathaus.x, 0, rathaus.z, rathaus.ry, () => draw(g)), { seen: before([rathaus.x, 0, rathaus.z], Math.PI) });
    for (const l of [LAGE.festplatz, LAGE.buehne, LAGE.tribuene, LAGE.wegweiser, LAGE.bauschild, LAGE.parkschild]) put(site, l);
    // Der Sandvorrat aus dem Harzmeer (K4) hat noch keine Zahl in der Welt.
    put(site, sandhaufen).pose(sandhaufen.rest);

    // Wer hier schläft, ist an der Zipfelmütze zu erkennen.
    const sleeper = site.part(stube((g) => {
      const o = { stuff: 'stoff' } as const;
      g.ball(1, 0, 0.56, -0.35, WARE.band, { ...o, sx: 0.5, sy: 0.24, sz: 0.85 }, 10);
      g.ball(0.17, 0, 0.78, 0.78, 0xf0c8a4, {}, 10);
      g.cone(0.18, 0.42, 0, 0.8, 0.86, WARE.papier, { ...o, rx: 1.1 }, 9);
      g.ball(0.06, 0, 0.97, 1.26, WARE.mehl, o, 6);
    }), { seen: before([rathaus.x, 0, rathaus.z], Math.PI) });
    sleeper.position.set(rathaus.x + BETT.x, 0.14, rathaus.z + BETT.z);

    // Der Leim glänzt und braucht deshalb ein eigenes Netz.
    const glue = leimsee.model.parts.find((p) => p.name === 'leim')!, lake = put(site, { ...leimsee, model: { ...leimsee.model, parts: leimsee.model.parts.filter((p) => p !== glue) } });
    const g = new Geo(), group = new THREE.Group();
    g.q = site.q;
    g.at(leimsee.x, 0, leimsee.z, leimsee.ry, () => glue.draw(g));
    group.add(g.mesh(paint(LEIM), false));

    const zug = stiefelzug(site), bad = badebrunnen(site);
    let schranke = 0, glocke = 0;
    return {
      group,
      figures: [...zug.figures, ...bad.figures],
      update: (w, dt, eye) => {
        zug.update(w, eye);
        bad.update(w, eye);
        const dreh = griff(w, 'ding:schraubzwinge'), time = w.time, h = w.hour;
        hall.pose({ hour: h, time, door: door(w), kuckuck: kuckuck(griff(w, 'ding:papprathaus'), time, eye.calm) });
        ribbon.pose({ cut: cut(w), time });
        const mayor = w.people.list.find((p) => p.name === 'Bürgermeisterin Skizze');
        sleeper.visible = !!mayor?.inside && !mayor.awake;
        vise.pose({ time, turns: turns(w), lift: aufzug(h) + (hüpfer(dreh, time) * (eye.calm ? 0.4 : 2.4)) / FINGERHUT.hub, scarf: trägtSchal(w, 'zwinge') });
        spindel.rotation.y -= verdreht(dreh, time) * TAU * (eye.calm ? 0.25 : 1);
        spindel.position.y -= 0.35 * dreh.schwung;
        const dick = leimblase(dreh, time, eye.calm);
        blase.visible = dick > 0.02;
        blase.scale.setScalar(Math.max(0.01, dick));
        lake.pose({ time });
        bottle.pose({ time });
        // Die Glocke meldet die Fähre, die Schranke öffnet, solange sie am Floß liegt.
        const f = stand(h);
        schranke = damp(schranke, f.halt === 'vorlaeufig' ? 1 : 0, 2.5, dt);
        glocke = damp(glocke, f.nach === 'vorlaeufig' && !f.halt && Math.hypot(f.x - LIEGT.vorlaeufig[0], f.z - LIEGT.vorlaeufig[1]) < 26 ? 1 : 0, 3, dt);
        pier.pose({ time, gate: schranke, bell: glocke });
      },
    };
  },
};

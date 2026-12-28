import { place } from '../../place.ts';
import type { Draw, Scene } from '../../contract.ts';
import { ORT, blick, fassungAmTag, folge, geweckt, lider, modelle } from './index.ts';
import { kuppelDetail, kuppelRaum, kuppellicht } from './kuppel.ts';
import { stubeDetail, stubeRaum, stubenlicht } from './stube.ts';

/** Planetenmodell und Tafel erkennt man nur aus der Nähe. */
const NAH = /^(modell|fassung)/;
/** Bewegtes, das ganz unter der Kuppel bleibt. Auszug und Lider ragen hinaus und nehmen das Licht der Nacht. */
const DRUNTER = /^(kuppelInnen|rohr)$/;

export const scene: Scene = {
  build: (site) => {
    const jetzt = blick(site.world), stube = site.interior(stubenlicht(ORT)), kuppel = site.interior(kuppellicht(ORT, () => jetzt.stand)), hier = (draw: Draw): Draw => (g) => g.at(...ORT, 0, () => draw(g));
    stube(hier(stubeRaum))(site.g);
    kuppel(hier(kuppelRaum))(site.g);
    site.near(ORT[0], ORT[2], stube(hier(stubeDetail)));
    site.near(ORT[0], ORT[2], kuppel(hier(kuppelDetail)));
    const innenlicht = (name: string, draw: Draw): Draw => (NAH.test(name) ? stube(draw) : DRUNTER.test(name) ? kuppel(draw) : draw);
    const orte = modelle.map((m) => place(site, { ...m.model, parts: m.model.parts.map((p) => ({ ...p, draw: innenlicht(p.name, p.draw) })) }, m.at, m.ry)), [haus, terrasse] = orte, group = haus!.group, innen = group.clone(false);
    for (const [name, o] of haus!.parts) if (NAH.test(name)) innen.add(o);
    group.add(terrasse!.parts.get('kinderrohr')!);
    return {
      group,
      detail: { group: innen, until: 110 },
      update: (w, dt) => {
        const v = w.viewer, s = (jetzt.stand = folge(jetzt.stand, [v.x - ORT[0], v.y - ORT[1], v.z - ORT[2]], { spalt: lider(w.hour, w.weather.cloud, geweckt(w, ORT)), stunde: w.hour, fassung: fassungAmTag(w.day, w.hour), blitz: 0 }, dt));
        haus!.pose(s);
        terrasse!.pose(s);
      },
    };
  },
};

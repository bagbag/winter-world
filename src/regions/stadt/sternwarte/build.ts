import { place } from '../../place.ts';
import type { Scene } from '../../contract.ts';
import { ORT, RUHE, fassungAmTag, folge, lider, modelle, type Stand } from './index.ts';

/** Näher als so weckt das Große Auge die Astronomin. */
const WECKT = 15;
/** Planetenmodell und Tafel erkennt man nur aus der Nähe. */
const NAH = /^(modell|fassung)/;

export const scene: Scene = {
  build: (site) => {
    const orte = modelle.map((m) => place(site, m.model, m.at, m.ry)), [haus, terrasse] = orte, group = haus!.group, innen = group.clone(false);
    for (const [name, o] of haus!.parts) if (NAH.test(name)) innen.add(o);
    group.add(terrasse!.parts.get('kinderrohr')!);
    let s: Stand = RUHE;
    return {
      group,
      detail: { group: innen, until: 110 },
      update: (w, dt) => {
        const v = w.viewer, wach = Math.hypot(v.x - ORT[0], v.y - ORT[1], v.z - ORT[2]) < WECKT;
        s = folge(s, [v.x - ORT[0], v.y - ORT[1], v.z - ORT[2]], { spalt: lider(w.hour, w.weather.cloud, wach), stunde: w.hour, fassung: fassungAmTag(w.day, w.hour), blitz: 0 }, dt);
        haus!.pose(s);
        terrasse!.pose(s);
      },
    };
  },
};

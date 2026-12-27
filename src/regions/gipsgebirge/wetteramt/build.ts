import type { World } from '../../../sim/world.ts';
import type { Scene } from '../../contract.ts';
import { place } from '../../place.ts';
import { figur, tageslauf, type Halt } from '../leute.ts';
import { at } from '../ort.ts';
import { KARTEN, RUHE, advance, wetteramt } from './index.ts';
import { DECK, LAGE } from './masse.ts';

/** Vorhersage für morgen. Um 17 Uhr wird umgeklappt. Mit dem Wetter hat sie nichts zu tun, das findet Siebeck auch. */
const forecast = (w: World) => KARTEN[(Math.floor((w.stamp - 17) / 24) * 3 + 8) % 5]!;
/** 8 bis 9 Uhr: Sieb räumen */
const cranking = (w: World): boolean => w.hour > 8.05 && w.hour < 8.95;

export const scene: Scene = {
  build: (site) => {
    const [x, y, z] = LAGE;
    const built = wetteramt.map((b) => place(site, b.model, [x + b.at[0], y + b.at[1], z + b.at[2]], b.ry));
    const siebeck = figur(0.52, 0.15, 1.1);
    const on = (from: number, u: number, v: number, heading: number, more: Partial<Halt> = {}): Halt => { const [a, b] = at(LAGE, u, v); return { from, at: [a, y + DECK, b, heading], ...more }; };
    const day = tageslauf(siebeck, [
      on(5, 4.5, 5.2, Math.PI, { pose: 'schau', hold: 'brief' }), on(6, -0.4, -4.6, Math.PI, { pose: 'schau', hold: 'fähnchen' }), on(7, -0.3, 0.9, Math.PI, { pose: 'schau' }), on(7.5, -12.2, 0, -Math.PI / 2),
      on(8, -0.2, 5.9, -Math.PI / 2, { pose: 'arbeit' }), on(9, 4.5, 5.2, Math.PI, { pose: 'schau', hold: 'brief' }), { from: 10.5 }, on(13, -5.4, 4.4, 0, { hold: 'becher' }), on(14, 2.6, 6.9, 0, { pose: 'schau' }),
      on(16.8, -2.3, 0.4, Math.PI, { pose: 'schau' }), { from: 17.6 }, on(20, -3.8, -4, 0, { hold: 'brief' }), { from: 21 },
    ]);
    let s = { ...RUHE, jetzt: KARTEN.indexOf(site.world.weather.kind), nachher: KARTEN.indexOf(forecast(site.world)) };
    return {
      figures: [siebeck],
      update: (w, dt) => {
        s = advance(s, w.weather, { vorhersage: forecast(w), kurbelt: cranking(w), gekraenkt: false, fort: false }, dt);
        for (const b of built) b.pose(s);
        day(w);
      },
    };
  },
};

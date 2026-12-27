import { TAU, damp, lerp, smooth } from '../../../core/math.ts';
import type { World } from '../../../sim/world.ts';
import type { Level, Scene } from '../../contract.ts';
import { place } from '../../place.ts';
import { lantern } from '../clutter.ts';
import { pencilMark } from '../secrets.ts';
import { GROUNDED, crane, gangway, quay, quayGoods, shed, stairs, type CraneState } from './harbour.ts';
import { CRANE, EDGE, GANGWAY, LANTERNS, MARK, QUAY, SHED, STAIR, onQuay, onRaft } from './masse.ts';
import { bistro, corkRaft, raftGoods, snackbar } from './snackbar.ts';

/** Dienst des Hafenmeisters. Bei Sturm steht der Kran. */
const onDuty = (w: World): boolean => w.hour >= 6 && w.hour < 20;
const office: Level = (w) => (w.daylight < 0.45 && onDuty(w) ? 1 : 0);

/** Weg der Last: Zeitpunkt, Drehung, Ausladung, Hakenhöhe. Vom linken Stellplatz übers Wasser zum rechten und zurück. */
const HIGH = 3, LEFT = -1.87, RIGHT = 1.74, NARROW = 4.35, WIDE = 6.6;
const ROUTE: readonly (readonly [t: number, slew: number, reach: number, hook: number])[] = [
  [0, LEFT, NARROW, GROUNDED], [0.12, LEFT, NARROW, HIGH], [0.26, 0, WIDE, HIGH], [0.34, 0, WIDE, HIGH], [0.46, RIGHT, NARROW, HIGH], [0.56, RIGHT, NARROW, GROUNDED],
  [0.64, RIGHT, NARROW, GROUNDED], [0.72, RIGHT, NARROW, HIGH], [0.88, LEFT, NARROW, HIGH], [0.96, LEFT, NARROW, GROUNDED], [1, LEFT, NARROW, GROUNDED],
];
export const TOUR = 90;
export function craneAt(t: number): CraneState {
  const i = Math.max(1, ROUTE.findIndex((k) => k[0] >= t)), a = ROUTE[i - 1]!, b = ROUTE[i]!, u = smooth(a[0], b[0], t);
  return { slew: lerp(a[1], b[1], u), reach: lerp(a[2], b[2], u), hook: lerp(a[3], b[3], u), load: true };
}

/** Hafen Unterkante: Kai an der Alten Kante, daneben der Imbiss auf seinem Floß */
export const scene: Scene = {
  build: (site) => {
    const fields = QUAY.length / QUAY.field;
    for (let i = 0; i < fields; i++) place(site, quay, onQuay((i - (fields - 1) / 2) * QUAY.field, 0));
    const lift = place(site, crane, CRANE), store = place(site, shed, SHED, 0, office);
    place(site, stairs, STAIR);
    place(site, quayGoods, EDGE);
    place(site, gangway, GANGWAY);
    place(site, pencilMark, MARK);
    for (const at of LANTERNS) place(site, lantern, at);
    place(site, corkRaft, onRaft(0, 0));
    place(site, snackbar, onRaft(-0.4, -1.7));
    // So gedreht, dass zwischen den Hockern und der Theke ein Durchgang bleibt.
    place(site, bistro, onRaft(-4, 2), 0.8);
    place(site, bistro, onRaft(4.1, 2.2), 1.4);
    place(site, raftGoods, onRaft(0, 0));

    let t = 0, gate = onDuty(site.world) ? 1 : 0;
    return {
      update: (w, dt) => {
        // Eine angefangene Runde fährt der Kran zu Ende, damit die Last nie in der Luft hängt.
        if (t > 0 || (onDuty(w) && w.weather.wind < 0.6)) t += dt / TOUR;
        if (t >= 1) t = 0;
        lift.pose(craneAt(t));
        gate = damp(gate, onDuty(w) ? 1 : 0, 0.8, dt);
        store.pose({ gate, boat: Math.PI / 2 + Math.sin((w.time * TAU) / 17) * (0.15 + w.weather.wind * 0.6) });
      },
    };
  },
};

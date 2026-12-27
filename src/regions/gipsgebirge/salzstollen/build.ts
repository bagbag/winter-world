import { clamp, smooth } from '../../../core/math.ts';
import { pose as pathPose } from '../../../core/path.ts';
import type { World } from '../../../sim/world.ts';
import type { Geo } from '../../../view/geo.ts';
import { tunnels } from '../../../world/layout.ts';
import type { Level, Scene, Site } from '../../contract.ts';
import type { Model } from '../../model.ts';
import { place, type Placed } from '../../place.ts';
import { figur, tageslauf } from '../leute.ts';
import type { Lage } from '../ort.ts';
import { KIPPE, LADEN, LOREN, lore, lorenweg, spots } from './index.ts';
import { HOF } from './masse.ts';

const [X, Y, Z] = HOF;
/** Schicht im Stollen und Runden, die jede Lore darin dreht. Eine ganze Zahl, damit abends alle stehen, wo sie morgens losfuhren. */
const EARLY = 6, LATE = 14, ROUNDS = 4;
const shift = (w: World): number => clamp((w.hour - EARLY) / (LATE - EARLY));
const packing = (w: World): boolean => w.hour >= 7 && w.hour < 15;
const packhouse: Level = (w) => (w.daylight < 0.45 && w.hour > 5.5 && w.hour < 22 ? 1 : 0);

/** Loren stehen kurz zum Beladen und zum Kippen. Weg und Füllung allein aus dem Anteil `u` der Runde. */
function round(u: number): { s: number; fill: number; tip: number } {
  const there = KIPPE + lorenweg.len - LADEN, back = LADEN - KIPPE;
  if (u < 0.08) return { s: LADEN, fill: u / 0.08, tip: 0 };
  if (u < 0.52) return { s: LADEN + there * smooth(0.08, 0.52, u), fill: 1, tip: 0 };
  if (u < 0.6) return { s: KIPPE, fill: 1 - smooth(0.53, 0.57, u), tip: smooth(0.52, 0.55, u) * (1 - smooth(0.57, 0.6, u)) };
  return { s: KIPPE + back * smooth(0.6, 1, u), fill: 0, tip: 0 };
}
/** Drei Schläge, Pause, einer. Alle siebzig Sekunden, klingt je Schlag ab. */
const BEATS = [0, 0.42, 0.84, 1.9] as const;
const knock = (w: World): number => Math.max(0, ...BEATS.map((b) => { const d = (w.time % 70) - b; return d < 0 ? 0 : 1 - d / 0.4; }));
/** Fährt ein Zug der Stadtbahn durch den alten Gipfel, zieht im Fenster der kleine eigene vorbei. */
function train(w: World): number | null {
  for (const t of w.rail.trains) if (t.edge === 'lake') for (const [a, b] of tunnels) if (t.s > a && t.s < b) return (t.s - a) / (b - a);
  return null;
}
/** Vorrat aus K3: Der Bauhof streut, solange Schnee auf den Straßen liegt. */
const stock = (w: World): number => 1 - 0.6 * Math.min(1, w.traffic.roadSnow());

/** Untergestell und Mulde fahren gemeinsam, deshalb ist auch das Unbewegte der Lore ein Teil. */
const rolling = (() => {
  const chassis = (g: Geo): void => { lore.base(g); lore.detail(g); };
  return { ...lore, base: () => {}, detail: () => {}, parts: [{ name: 'gestell', at: [0, 0, 0] as const, draw: chassis }, ...lore.parts] };
})();

function put<S>(site: Site, { model, lage: [x, y, z, ry] }: { readonly model: Model<S>; readonly lage: Lage }, lit?: Level): Placed<S> {
  return place(site, model, [x, y, z], ry, lit);
}

/** Salzstollen mit Lorenhof und Verladung, dazu das Drahtfenster */
export const scene: Scene = {
  build: (site) => {
    const mine = put(site, spots.stollen), tower = put(site, spots.turm), house = put(site, spots.siebhaus, packhouse), heap = put(site, spots.haufen);
    const crane = put(site, spots.verladung), hut = put(site, spots.kaue), window = put(site, spots.drahtfenster);
    put(site, spots.hof);
    const cars = Array.from({ length: LOREN }, () => place(site, rolling, [X, Y, Z]));
    // Der Löffel wartet über dem Haufen: Güterzüge des Rings, die er beladen könnte, fahren erst mit der Linie.
    crane.pose({ slew: 0, dip: 0, roll: 0, loaded: false });

    const salome = figur(0.93, 0.95, 0.4), tipper = figur(0.55, 0.12, 1.7), packer = figur(0.3, 0.6, 2.9);
    const [kx, , kz] = spots.kaue.lage;
    const plans = [
      tageslauf(salome, [
        { from: 5.75, at: [kx - 0.6, Y, kz + 4.6, Math.PI] }, { from: 6, at: [X + 5.1, Y, Z + 1.5, Math.PI], pose: 'schau' }, { from: 8.5, at: [X, Y, Z - 7.2, Math.PI], pose: 'schau', hold: 'laterne' },
        { from: 10.5, at: [X - 11.4, Y, Z + 5.4, -2.2], pose: 'schau' }, { from: 12, at: [X + 5.1, Y, Z + 1.5, Math.PI], pose: 'schau' }, { from: 14, at: [kx - 0.6, Y, kz + 4.6, 0], pose: 'steh', hold: 'becher' },
        { from: 15, at: [58.6, Y + 0.68, -146.2, Math.PI], pose: 'schau', hold: 'brief' }, { from: 16.5 },
      ]),
      tageslauf(tipper, [{ from: EARLY, at: [X - 18.6, Y, Z + 6.4, -Math.PI / 2], pose: 'arbeit' }, { from: LATE }]),
      tageslauf(packer, [{ from: 7, at: [X - 25.5, Y, Z + 4.4, 0], pose: 'arbeit' }, { from: 15 }]),
    ];
    const o = pathPose();
    return {
      figures: [salome, tipper, packer],
      update: (w) => {
        const u = shift(w), digging = u > 0 && u < 1;
        cars.forEach((c, i) => {
          const r = round((u * ROUNDS + i / LOREN) % 1);
          lorenweg.at(r.s, o);
          c.group.position.set(X + o.x, Y, Z + o.z);
          c.group.rotation.set(0, Math.atan2(o.dx, o.dz), 0);
          c.pose(r);
        });
        // Bis zum Durchbruch (G5) horcht Salome; der kleine Zug zeigt sich erst, wenn die Wand gefallen ist.
        mine.pose({ stage: 0, step: 0, knock: knock(w), train: train(w) });
        tower.pose({ lift: 0.5 - 0.5 * Math.cos(u * 12 * Math.PI * 2), fill: 0.75 - 0.35 * (1 - u) * u * 4 });
        house.pose({ run: packing(w) ? w.time * 1.1 : 0, flow: packing(w) });
        heap.pose(stock(w));
        hut.pose({ shift: digging, salome: w.hour > EARLY && w.hour < LATE, pull: 1 - smooth(5.4, 5.7, w.hour) * (1 - smooth(6.3, 6.6, w.hour)) - smooth(13.7, 14, w.hour) * (1 - smooth(14.6, 14.9, w.hour)) });
        window.pose({ hour: w.hour });
        for (const p of plans) p(w);
      },
    };
  },
};

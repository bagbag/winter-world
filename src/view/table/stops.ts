/** Haltestellen des Postbusses an den Landstraßen: ein Schild am Fahrbahnrand und ein Dach aus einer gefalteten Postkarte. */
import { busStops } from '../../sim/traffic.ts';
import { heightAt } from '../../world/layout.ts';
import { pose } from '../../core/path.ts';
import type { Geo } from '../geo.ts';

const HOLZ = 0xe2b878, KOPF = 0xb5342f, KARTE = 0xf3ead6, GELB = 0xd9a21f, BLAU = 0x3f6fa8, EISEN = 0x4a4f55;

/** Schild auf einer Stecknadel, das Posthorn schaut in beide Fahrtrichtungen */
const schild = (g: Geo): void => {
  g.cyl(0.05, 0.05, 2.5, 0, -0.3, 0, EISEN, { snow: 0 }, 6).ball(0.12, 0, 2.26, 0, KOPF, {}, 7);
  g.cyl(0.46, 0.46, 0.07, 0, 1.66, 0, GELB, { rx: Math.PI / 2, snow: 0 }, 16);
  for (const s of [-1, 1]) {
    g.cyl(0.2, 0.2, 0.02, -0.06, 1.68, s * 0.045, 0x2b2622, { rx: Math.PI / 2, snow: 0 }, 12);
    g.cyl(0.12, 0.12, 0.02, -0.06, 1.68, s * 0.052, GELB, { rx: Math.PI / 2, snow: 0 }, 10);
    g.box(0.26, 0.07, 0.02, 0.18, 1.52, s * 0.045, 0x2b2622, { snow: 0 });
  }
  g.box(0.5, 0.34, 0.05, 0, 0.95, 0, KARTE, { snow: 0 });
};
/** Offen nach +z zur Straße; 2,6 breit, 1,3 tief */
const dach = (g: Geo): void => {
  for (const x of [-1.15, 1.15]) for (const [z, h] of [[-0.55, 2.05], [0.55, 2.05]] as const) g.box(0.14, h + 0.5, 0.14, x, -0.5, z, HOLZ, { snow: 0.1 });
  // Die Karte hängt in der Mitte geknickt über dem First
  for (const s of [-1, 1]) g.box(2.9, 0.06, 1.02, 0, 2.24, s * 0.45, KARTE, { rx: s * 0.5, snow: 0.8 });
  g.box(2.5, 1.1, 0.06, 0, 0.75, -0.6, BLAU, { snow: 0 }).box(2.2, 0.8, 0.03, 0, 0.9, -0.56, KARTE, { snow: 0 }).box(0.36, 0.42, 0.02, 0.8, 1.22, -0.53, KOPF, { snow: 0 });
  for (let i = 0; i < 3; i++) g.box(1.1, 0.03, 0.02, -0.4, 1.08 + i * 0.16, -0.53, EISEN, { snow: 0 });
  // Hinten ist die Bildseite: zwei Schneeberge und ein Mond
  for (const [x, r] of [[-0.5, 0.42], [0.35, 0.6]] as const) g.cone(r, r * 0.95, x, 0.79, -0.635, KARTE, { sz: 0.04, snow: 0 }, 4);
  g.cyl(0.11, 0.11, 0.03, 0.85, 1.55, -0.64, 0xf6d98a, { rx: Math.PI / 2, snow: 0 }, 12);
  // Laterne unter dem First, damit nachts niemand im Dunkeln wartet
  g.box(0.05, 0.2, 0.05, 0, 2.05, 0, EISEN, { snow: 0 }).ball(0.13, 0, 1.96, 0, 0xffd38a, { glow: 1.6, snow: 0 }, 8);
  g.box(2.1, 0.09, 0.42, 0, 0.42, -0.28, HOLZ, { snow: 0.2 });
  for (const x of [-0.85, 0.85]) g.box(0.1, 0.8, 0.36, x, -0.36, -0.28, HOLZ, { snow: 0 });
};

export function buildStops(g: Geo): void {
  const o = pose();
  const put = (s: (typeof busStops.rechts)[number], back: number, off: number, draw: (g: Geo) => void): void => {
    s.lane.path.at(s.s - back, o, off);
    // Rechts der Fahrbahn, Vorderseite zur Straße
    g.at(o.x, heightAt(o.x, o.z), o.z, Math.atan2(o.dz, -o.dx), () => draw(g));
  };
  // Nach Vorläufig fahren beide Busse auf derselben Spur.
  const all = [...busStops.rechts, ...busStops.links.filter((s) => busStops.rechts.every((r) => r.lane !== s.lane || r.s !== s.s))];
  for (const s of all) if (s.lane.land) {
    put(s, -0.2, 2.05, (q) => q.at(0, 0, 0, Math.PI / 2, () => schild(q)));
    put(s, 3.4, 3.6, dach);
  }
}

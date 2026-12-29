import type { Geo, Opt } from '../../../view/geo.ts';
import type { LampSpot, Model, V3 } from '../../model.ts';
import { EINBAND, GOLD, bleistift } from '../buecher.ts';
import { titel } from '../schrift.ts';
import { buchstabe } from './buchstaben.ts';
import type { Tipp } from '../../../sim/griffe.ts';
import { HERDE, boden as gelaende, lagen, type Herde, type Tier } from './herde.ts';
import { gelockt } from './locken.ts';
import { PUNKT, STALL, STALLENDE, TOR, ZAUN, fachMitte, vorn } from './masse.ts';

const HOLZ: Opt = { snow: 0, stuff: 'holz' }, HELL = 0xb98a56, TIEF = 0x7d5533, { x0, z, tief, h, boden, zahl } = STALL, x1 = STALLENDE, mitte = (x0 + x1) / 2, breit = x1 - x0;
/** Setzkasten, auf die Seite gestellt: ein Fach je Buchstabe, vorn offen */
function kasten(g: Geo): void {
  g.box(breit + 0.5, boden + 0.4, tief + 0.6, mitte, -0.4, z, TIEF, HOLZ);
  g.box(breit + 0.3, h, 0.16, mitte, boden, z - tief / 2, 0x8f6640, HOLZ);
  for (let i = 0; i <= zahl; i++) g.box(0.16, h, tief, x0 + i * STALL.fach, boden, z, HELL, HOLZ);
  g.box(breit + 0.7, 0.2, tief + 0.9, mitte, boden + h, z, HELL, { stuff: 'holz' });
  // Blende mit dem Schild, vor der Dachkante
  g.box(breit + 0.5, 0.75, 0.16, mitte, boden + h - 0.12, z + tief / 2 + 0.52, TIEF, { stuff: 'holz' });
}
const LICHTER = [0, 2, 4, 6] as const;
/** Zaun aus Buntstiften und gelben Linealen, damit man die Weide auch von weitem als Weide erkennt */
const LINIE = [[ZAUN.x0, TOR.z1], [ZAUN.x0, vorn(ZAUN.x0)], [ZAUN.x1, vorn(ZAUN.x1)], [ZAUN.x1, ZAUN.z0], [ZAUN.x0, ZAUN.z0], [ZAUN.x0, TOR.z0]] as const;
const FELDER = LINIE.slice(1).flatMap(([x1, z1], i) => {
  const [x0, z0] = LINIE[i]!, n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 3));
  return Array.from({ length: n }, (_, k) => { const p = (t: number): V3 => { const x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t; return [x, gelaende(x, z), z]; }; return [p(k / n), p((k + 1) / n)] as const; });
});
const STIFTE = [EINBAND.rost, EINBAND.petrol, EINBAND.tanne, EINBAND.pflaume, EINBAND.tinte] as const, LINEAL = 0xe9c04c;
function zaun(g: Geo): void {
  const pfosten = ([x, y, z]: V3, i: number): void => bleistift(g, [x, y - 0.3, z], [x, y + 1.75, z], 0.17, STIFTE[i % 5]!, { snow: 0.15 });
  FELDER.forEach(([a, b], i) => {
    pfosten(a, i);
    // Am Tor hört die Reihe auf, dort steht der letzte Stift ohne Nachbarn.
    if (i === FELDER.length - 1) pfosten(b, i + 1);
    const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), ry = -Math.atan2(b[2] - a[2], b[0] - a[0]), rz = Math.asin((b[1] - a[1]) / l);
    g.box(l, 0.34, 0.07, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 0.75, (a[2] + b[2]) / 2, LINEAL, { ry, rz, snow: 0.25 });
  });
}
/** Zentimeterstriche auf den Linealen, nach außen */
function striche(g: Geo): void {
  for (const [a, b] of FELDER) {
    const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz), n = Math.round(l / 0.2), ry = -Math.atan2(dz, dx), q = 0.045;
    for (let i = 1; i < n; i++) for (const s of [-1, 1]) {
      const t = i / n, h = i % 5 ? 0.09 : 0.17;
      g.box(0.025, h, 0.012, a[0] + dx * t - (dz / l) * q * s, a[1] + (b[1] - a[1]) * t + 1.08 - h, a[2] + dz * t + (dx / l) * q * s, EINBAND.tinte, { ry, snow: 0 });
    }
  }
}
export type WeideState = Herde & { readonly zeit: number; readonly wort: string; readonly zug: { readonly ry: number; readonly nah: number }; readonly tipps: readonly Tipp[]; readonly ruhig: boolean };
const TIERE: readonly Tier[] = [...HERDE, 'a', '!'];

export const weide: Model<WeideState> = {
  name: 'Buchstabenweide',
  area: { x0: x0 - 0.3, x1: x1 + 0.3, z0: z - tief / 2 - 0.3, z1: z + tief / 2 + 0.3, top: h + 1 },
  base: (g) => {
    kasten(g);
    // Der Punkt, auf dem der Setzer sitzt
    g.cyl(PUNKT.r, PUNKT.r, PUNKT.h, PUNKT.x, 0, PUNKT.z, EINBAND.tinte, { snow: 0 }, 16);
    zaun(g);
  },
  detail: (g) => {
    striche(g);
    for (let i = 0; i < zahl; i++) {
      const x = fachMitte(i);
      // Stroh aus Papierschnipseln und ein Knauf unter jedem Fach
      for (let k = 0; k < 7; k++) g.box(0.34, 0.03, 0.07, x + Math.sin(i * 5 + k * 2.4) * 0.8, boden + 0.01 + k * 0.004, z + Math.cos(i * 3 + k * 1.9) * 0.75, k % 3 ? 0xf0e4c4 : 0xd9c48e, { snow: 0, ry: i + k * 1.3 });
      g.ball(0.09, x, boden - 0.12, z + tief / 2 + 0.36, GOLD, { snow: 0, stuff: 'metall' }, 8);
    }
    for (const i of LICHTER) g.ball(0.11, fachMitte(i) + STALL.fach / 2, boden + h - 0.28, z + tief / 2 - 0.1, 0xffd28a, { snow: 0, glow: 2 }, 8);
  },
  schrift: (g) => titel(g, 'Bitte nicht zu Wörtern locken', mitte, boden + h + 0.25, z + tief / 2 + 0.61, 0xf0dcae, { breite: breit * 0.8, hoehe: 0.44 }),
  parts: TIERE.map((t) => ({ name: t, at: [0, 0, 0], draw: buchstabe(t) })),
  pose: (w) => gelockt(lagen(w.zeit, w, w.wort, w.zug), w.zeit, w, w.tipps, w.wort, w.ruhig),
  lamps: LICHTER.map((i): LampSpot => ({ x: fachMitte(i) + STALL.fach / 2, y: h, z: z + tief / 2 + 0.6, r: 5.5, color: 0xffbf73, power: 0.85 })),
  windows: [], signs: [], smokes: [],
};

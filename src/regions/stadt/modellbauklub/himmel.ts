import type { Geo } from '../../../view/geo.ts';
import type { Pose, V3 } from '../../model.ts';
import { C, DRY, STAHL, bogen, kreis, platte, rohr } from './kit.ts';
import { AUSSEN, KRONE, TISCH } from './masse.ts';

/*
 * Was über die Mauerkrone ragt und von außen verrät, dass hier etwas Besonderes steht: Über der Anlage wandern Sonne und Mond
 * auf einem Messingbogen, so wie draußen am Himmel. Osten ist rechts, wie auf dem Tisch.
 */
const R = 2.12, H = 1.98, Z = TISCH.z - TISCH.d / 2 - 0.16, FUSS = TISCH.y + 0.02;
const AUF = 6.3, UNTER = 17.7;
const stelle = (a: number, k = 1): V3 => [Math.cos(a) * R * k, FUSS + Math.sin(a) * H * k, Z];

export function bogenBase(g: Geo): void {
  rohr(g, bogen(1, 0, Math.PI, 40).map(([x, y]): V3 => [x * R, FUSS + y * H, Z]), 0.034, C.messing);
}
export function bogenDetail(g: Geo): void {
  for (let i = 0; i <= 12; i++) {
    const a = (i / 12) * Math.PI, voll = i % 3 === 0;
    g.beam(stelle(a, 0.985), stelle(a, voll ? 0.93 : 0.955), voll ? 0.014 : 0.009, C.messing, DRY);
    // Stundenlämpchen: Nachts zeichnen sie den Bogen über die Dächer.
    if (i % 12) g.ball(voll ? 0.05 : 0.036, ...stelle(a, 1.03), voll ? 0xffe2a0 : 0xffb765, { snow: 0, glow: 3 }, 8);
  }
}
/** Kasten an jedem Ende, darin warten Sonne und Mond auf ihren Auftritt. */
export function bogenKasten(g: Geo): void {
  for (const s of [-1, 1]) {
    g.box(0.5, 0.44, 0.24, s * (R - 0.02), FUSS - 0.46, Z, s > 0 ? C.senf : C.blau, { snow: 0, stuff: 'holz' });
    g.box(0.54, 0.03, 0.08, s * (R - 0.02), FUSS - 0.03, Z - 0.09, C.holzDunkel, DRY).box(0.54, 0.03, 0.08, s * (R - 0.02), FUSS - 0.03, Z + 0.09, C.holzDunkel, DRY);
    // Vorn drauf: aufgehende Sonne, untergehende Sonne
    platte(g, bogen(0.09, 0, Math.PI, 10), 0.01, s * (R - 0.02), FUSS - 0.3, Z + 0.12, C.creme);
    kreis(10, 0.13, (x, y) => { if (y > 0.02) g.beam([s * (R - 0.02) + x * 0.86, FUSS - 0.3 + y * 0.86, Z + 0.128], [s * (R - 0.02) + x * 1.15, FUSS - 0.3 + y * 1.15, Z + 0.128], 0.006, C.creme, DRY); });
    g.box(0.06, TISCH.y - 3.2, 0.06, s * (R - 0.02), 2.85, Z, C.holzDunkel, DRY);
  }
}
export function sonne(g: Geo): void {
  g.ball(0.2, 0, 0, 0, 0xffc94a, { snow: 0, glow: -1.5, sz: 0.6 }, 18);
  kreis(12, 1, (x, y, a, i) => g.cyl(0, 0.045, i % 2 ? 0.12 : 0.19, x * 0.3, y * 0.3 - (i % 2 ? 0.06 : 0.095), 0, 0xffb52e, { snow: 0, glow: -0.9, rz: a - Math.PI / 2 }, 6));
}
/** Brennt am Netz, damit bei Stromausfall auch dieser Mond verschwindet */
export function mond(g: Geo): void {
  const aussen = bogen(0.29, 1.05, Math.PI * 2 - 1.05, 20), innen = bogen(0.265, Math.PI * 2 - 1.26, 1.26, 16, 0.065);
  platte(g, [...aussen, ...innen], 0.07, 0.05, 0, -0.035, C.mond, { glow: 1.7 });
}
/** Mondlicht im Raum: Quellen am Bogen, zwischen denen der Mond überblendet */
export const MONDE = [1, 3, 5].map((k) => ({ at: stelle((k / 6) * Math.PI), nah: (stunde: number) => {
  const n = nacht(stunde);
  return n < 1 ? Math.max(0, 1 - Math.abs(n * 3 - k / 2)) : 0;
} }));
/** Bahn des Mondes 0…1, bei Tag darüber */
const nacht = (stunde: number): number => ((stunde - UNTER + 24) % 24) / (24 - UNTER + AUF);
/** Lage auf dem Bogen; außerhalb ihrer Stunden stecken sie im Kasten. */
export function himmel(stunde: number): { sonne: Pose; mond: Pose } {
  const auf = (a: number): Pose => { const p = stelle(a); return { x: p[0], y: p[1], z: p[2] }; };
  const tag = (stunde - AUF) / (UNTER - AUF);
  return tag > 0 && tag < 1 ? { sonne: auf(tag * Math.PI), mond: { show: false } } : { sonne: { show: false }, mond: auf(nacht(stunde) * Math.PI) };
}

/** Schriftzug auf der Krone */
export const SCHRIFT = { x: -0.35, y: KRONE + 0.52, z: -AUSSEN.z + 0.1, w: 3, h: 0.5 } as const;
export function kroneBase(g: Geo): void {
  const { x, y, z, w, h } = SCHRIFT;
  g.box(w + 0.14, h + 0.14, 0.07, x, y - h / 2 - 0.07, z - 0.045, C.holzDunkel, { snow: 0.8, stuff: 'holz' });
  for (const s of [-1, 1]) g.beam([x + s * 1.2, y - 0.1, z - 0.06], [x + s * 1.2, KRONE + 0.12, z - 0.16], 0.03, C.eisen, STAHL).box(0.07, 0.3, 0.07, x + s * 1.2, KRONE + 0.1, z - 0.04, C.eisen, STAHL);
}
export function kroneDetail(g: Geo): void {
  const { x, y, z, w, h } = SCHRIFT;
  for (let i = 0; i < 13; i++) g.ball(0.036, x + (i / 12 - 0.5) * w, y + h / 2 + 0.09, z + 0.01, i % 2 ? 0xffd890 : 0xffb765, { snow: 0, glow: 3 }, 7);
  // Zwei Kissen für die Zaungäste und eine vergessene Mütze
  for (const [q, c] of [[-0.95, C.rot], [-0.1, C.grün]] as const) g.box(0.36, 0.055, 0.36, -AUSSEN.x + 0.14, KRONE + 0.02, q, c, { snow: 0, stuff: 'stoff' });
}

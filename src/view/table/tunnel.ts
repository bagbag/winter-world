/** Gebaute Tunnel: Röhre mit Laibung und Lampen, die Portale davor und was der Fahrgast unterwegs entdeckt. */
import * as THREE from 'three';
import { pose } from '../../core/path.ts';
import { grid, steps } from '../../regions/flaechen.ts';
import type { Geo } from '../geo.ts';
import { sign } from '../material.ts';
import { KAEMPFER, SCHEITEL, WEIT, roehren, type Mund, type Roehre } from './roehren.ts';

const DRY = { snow: 0 } as const;
/** Stützstellen der Röhre und Länge eines Stücks */
const SCHRITT = 1.5, STUECK = 24;
const TON = { stadt: { wand: 0x9a8573, sohle: 0x5d554e, stoff: 'mauer' }, gips: { wand: 0xe9e2d6, sohle: 0xb9b0a4, stoff: 'putz' } } as const;

/** Profil der Wand von links unten über den Scheitel nach rechts unten; u von 0 bis 1 */
const profil = (u: number): readonly [quer: number, hoch: number] => {
  if (u < 0.2) return [-WEIT, (u / 0.2) * KAEMPFER];
  if (u > 0.8) return [WEIT, ((1 - u) / 0.2) * KAEMPFER];
  const a = Math.PI * (1 - (u - 0.2) / 0.6);
  return [Math.cos(a) * WEIT, KAEMPFER + Math.sin(a) * (SCHEITEL - KAEMPFER)];
};
const US = [0, 0.07, 0.14, 0.2, ...steps(8, 0.2, 0.8).slice(1, -1), 0.8, 0.86, 0.93, 1];

function roehre(g: Geo, r: Roehre, ton: (typeof TON)[keyof typeof TON]): void {
  const o = pose();
  const at = (quer: number, hoch: number, s: number): [number, number, number] => { r.path.at(s, o); return [o.x - o.dz * quer, o.y + hoch, o.z + o.dx * quer]; };
  const flaeche = (us: readonly number[], a: number, b: number, lage: (u: number) => readonly [number, number], farbe: number, stuff: 'mauer' | 'putz' | 'stein', flip: boolean): void =>
    grid(g, us, steps(Math.max(1, Math.round((b - a) / SCHRITT)), a, b), (u, s) => at(...lage(u), s), farbe, { ...DRY, flip, stuff });
  // Beide Enden stecken ein Stück im Mauerwerk der Portale, damit kein Licht durch die Fuge fällt.
  const ende = r.bis + 0.4;
  for (let a = r.von - 0.4; a < ende - 0.1; a += STUECK) {
    const b = Math.min(ende, a + STUECK);
    flaeche(US, a, b, profil, ton.wand, ton.stoff, true);
    flaeche([-1, 0, 1], a, b, (u) => [u * (WEIT + 0.15), 0.02], ton.sohle, 'stein', false);
  }
  for (const { x, y, z, ry } of r.lampen) {
    g.ball(0.13, x, y, z, 0xffdf9e, { ...DRY, glow: -3 }, 8);
    for (const k of [-1, 1]) g.box(0.32, 0.05, 0.32, x, y + (k > 0 ? 0.15 : -0.2), z, 0x2f2a26, { ...DRY, ry });
  }
}

/** Kleine Entdeckung für den Fahrgast: Auf einem Wandbrett in Fensterhöhe hält ein Murmeltier in einem Hausschuh Winterschlaf. Ursprung auf dem Brett. */
function murmeltier(g: Geo): void {
  g.box(0.56, 0.06, 1.9, 0, -0.06, -0.12, 0x6b4a30, DRY);
  for (const k of [-0.8, 0.55]) g.box(0.4, 0.3, 0.07, 0.06, -0.36, k, 0x4d3522, DRY);
  g.box(0.52, 0.1, 1.15, 0, 0.02, 0, 0x3d5a48, DRY).cyl(0.26, 0.26, 0.5, 0, 0.05, 0.3, 0x4f7a5e, { ...DRY, rx: Math.PI / 2, sz: 0.8 }, 10);
  g.ball(0.23, 0, 0.28, -0.1, 0x7d6450, { ...DRY, sz: 1.5 }, 10).ball(0.16, -0.02, 0.33, -0.42, 0x8e735c, DRY, 9);
  for (const k of [-1, 1]) g.ball(0.05, k * 0.11, 0.46, -0.4, 0x5f4a3a, DRY, 6).box(0.07, 0.015, 0.02, k * 0.06, 0.36, -0.572, 0x2a1c12, DRY);
  g.ball(0.04, -0.02, 0.31, -0.58, 0x2a1c12, DRY, 6).cone(0.13, 0.3, -0.02, 0.44, -0.4, 0x3f78b8, { ...DRY, rx: 0.5 }, 9);
  // Nachtlicht
  g.ball(0.07, 0.1, 0.62, 0.72, 0xffc77a, { ...DRY, glow: -2.4 }, 7).cyl(0.02, 0.02, 0.58, 0.1, 0, 0.72, 0x3a2c20, DRY, 5);
}

/* -------------------------------------------------------------------- Portale */
/** Eiszapfen an der Unterkante des Gesimses; Länge schwankt, damit es nicht wie ein Kamm aussieht */
const zapfen = (g: Geo, breit: number, y: number, z: number): void => {
  for (let i = 0; i < 13; i++) {
    const k = Math.abs(Math.sin(i * 12.9898 + breit) * 43758.5453) % 1, l = 0.18 + 0.62 * k * k;
    g.cone(0.055 + 0.03 * k, l, (i / 12 - 0.5) * breit + (k - 0.5) * 0.2, y - l, z, 0xcfe4f4, { ...DRY, rx: Math.PI }, 6);
  }
};
const tafel = (group: THREE.Group, m: Mund, vor: number, hoch: number, text: string, w: number, h: number, o: Parameters<typeof sign>[3]): void => {
  const s = sign(text, w, h, o);
  s.position.set(m.x + m.dx * vor, m.y + hoch, m.z + m.dz * vor);
  s.rotation.y = Math.atan2(m.dx, m.dz);
  group.add(s);
};
function stadtportal(g: Geo, group: THREE.Group, m: Mund): void {
  const st = 0x8a8178, rand = 0x776f67;
  g.at(m.x + m.dx * 0.6, 0, m.z + m.dz * 0.6, Math.atan2(m.dx, m.dz), () => {
    const stein = { stuff: 'bruchstein' } as const;
    for (const s of [-1, 1]) {
      g.box(3.2, 7.6, 1, s * 3.1, -0.3, 0, st, stein);
      g.box(0.9, 7.9, 1.3, s * 4.7, -0.3, 0.1, rand, stein);
      // Gewände unter dem Bogen
      for (let i = 0; i < 4; i++) g.box(i % 2 ? 0.5 : 0.66, 0.52, 1.2, s * 1.72, 0.02 + i * 0.54, 0.08, 0xa59c90, { ...stein, snow: 0 });
    }
    // Der Sturz beginnt über den Bogensteinen, nicht auf ihrer Unterkante.
    g.box(9.6, 3.59, 1, 0, 3.71, 0, st, stein);
    g.box(10.4, 0.4, 1.5, 0, 7.3, 0, rand, stein);
    for (let i = 0; i <= 8; i++) {
      const a = (i / 8) * Math.PI;
      g.box(0.62, i === 4 ? 0.85 : 0.6, i === 4 ? 1.35 : 1.2, Math.cos(a) * 1.72, 2.2 + Math.sin(a) * 1.5, 0.08, i === 4 ? 0xb7ad9f : 0xa59c90, { ...stein, rz: a - Math.PI / 2, snow: 0 });
    }
    zapfen(g, 9.6, 7.32, 0.62);
    // Tafel mit Rahmen und einem Lämpchen darüber
    g.box(4.5, 1.12, 0.1, 0, 5.2, 0.53, 0x3b2f27, { snow: 0.4 });
    g.ball(0.1, 0, 6.55, 0.78, 0xffdf9e, { ...DRY, glow: 2.4 }, 7).box(0.5, 0.06, 0.4, 0, 6.66, 0.7, 0x2f2a26, { snow: 0.6 });
  });
  tafel(group, m, 1.2, 5.76, 'Murmeltiertunnel\nBitte leise. Hier wird geschlafen.', 4.3, 0.94, { bg: '#3f5a4c', fg: '#f3e6c4', px: 150 });
}
/** Ein Türrahmen aus Stuck: Der Berg ist aus Gips, und Gips will ins Wohnzimmer. */
function gipsportal(g: Geo, group: THREE.Group, m: Mund): void {
  const G = 0xf2ece1, H = 0xe2d9ca, T = 0xd2c7b6;
  g.at(m.x + m.dx * 0.6, m.y, m.z + m.dz * 0.6, Math.atan2(m.dx, m.dz), () => {
    const putz = { stuff: 'putz' } as const;
    for (const s of [-1, 1]) {
      g.box(1.9, 5.3, 1, s * 2.45, -0.3, 0, H, putz);
      // Halbsäule mit Fuß und Kapitell
      g.box(0.95, 0.5, 0.5, s * 2.6, -0.2, 0.7, G, { ...putz, snow: 0.3 }).cyl(0.32, 0.36, 3.9, s * 2.6, 0.3, 0.68, G, { ...putz, snow: 0 }, 14);
      g.box(0.95, 0.24, 0.62, s * 2.6, 4.2, 0.72, G, { ...putz, snow: 0.2 });
      for (const k of [-1, 1]) g.cyl(0.17, 0.17, 0.5, s * 2.6 + k * 0.33, 3.84, 0.72, T, { ...DRY, rx: Math.PI / 2 }, 10);
    }
    g.box(6.8, 1.49, 1, 0, 3.71, 0, H, putz);
    for (let i = 0; i <= 10; i++) {
      const a = (i / 10) * Math.PI;
      g.box(0.56, 0.42, i % 2 ? 1.17 : 1.16, Math.cos(a) * 1.66, 2.15 + Math.sin(a) * 1.55, 0.06, i % 2 ? G : T, { ...putz, rz: a - Math.PI / 2, snow: 0 });
    }
    for (const s of [-1, 1]) g.box(0.4, 2.2, 1.15, s * 1.68, 0, 0.06, G, { ...putz, snow: 0 });
    // Gebälk mit Zahnschnitt, darüber ein Giebel mit Rosette
    g.box(7.2, 0.3, 1.5, 0, 4.44, 0.2, G, putz);
    for (let i = 0; i < 17; i++) g.box(0.2, 0.18, 0.2, -3.2 + i * 0.4, 4.27, 0.8, T, DRY);
    g.box(6.9, 0.85, 1.05, 0, 4.74, 0.05, H, putz).box(7.3, 0.24, 1.6, 0, 5.58, 0.2, G, putz);
    g.roof(7.3, 1.5, 1.4, 0, 5.8, 0.15, G, putz);
    zapfen(g, 7, 4.46, 0.92);
  });
  tafel(group, m, 1.2, 5.16, 'Gipstunnel. Frisch gestrichen, bitte nicht anlehnen.', 5.6, 0.5, { bg: '#f6f1e6', fg: '#a23a52', px: 100 });
}

/** Alle Röhren und Portale. Festes kommt in `g`, Schilder in die Gruppe. */
export function buildTunnels(g: Geo, group: THREE.Group): void {
  const o = pose();
  for (const r of roehren) {
    // Den Tunnel am Salzstollen baut dessen Modell.
    if (r.art === 'stollen') continue;
    roehre(g, r, TON[r.art]);
    for (const m of r.mund) (r.art === 'stadt' ? stadtportal : gipsportal)(g, group, m);
    if (r.art === 'stadt') {
      r.path.at((r.von + r.bis) / 2, o);
      g.at(o.x - o.dz * (WEIT - 0.32), o.y + 1.1, o.z + o.dx * (WEIT - 0.32), Math.atan2(o.dx, o.dz), () => murmeltier(g));
    }
  }
}

import type { Geo, Opt } from '../../../view/geo.ts';
import type { Model, V3 } from '../../model.ts';
import { wire } from '../umspannwerk/kit.ts';
import { sheet } from '../../wollweiden/muehlen/kit.ts';
import { BETT, BODEN, D, DICK, H, HEBEL, HEBEL_H, SAEULEN, STUEHLE, TAFEL, TOR, TOR_H, TRESEN, TRITT, W, WAGEN } from './masse.ts';

const SCHWARZ = 0x2b2f36, KUPFER = 0xc87a3f, GELB = 0xf2c230, METALL = 0xb9c0c6, HOLZ = 0xb9854c, DUNKEL = 0x6e4527, CREME = 0xf0e4cb, ROT = 0xc8352b, MINT = 0x9fc9b4, MINT_HELL = 0xb4d8c5, GRUEN = 0x4fae5a, BLAU = 0x3f79a8;
const DRY: Opt = { snow: 0 }, STOFF: Opt = { snow: 0, stuff: 'stoff' }, BLECH: Opt = { snow: 0.1, stuff: 'metall' };

/** Leuchtende Pole auf dem Dach: links der runde Plus, rechts der sechseckige Minus */
export const POLE = [-1.6, 1.6] as const;
const blitz = (g: Geo, x: number, y: number, z: number, k: number): void => {
  const p: readonly (readonly [number, number])[] = [[0.35, 1.5], [-0.28, 0.66], [0.22, 0.72], [-0.3, -0.2]];
  for (let i = 0; i < 3; i++) { const [a, b] = p[i]!, [c, d] = p[i + 1]!; g.beam([x + a * k, y + b * k, z], [x + c * k, y + d * k, z], 0.11 * k, GELB, DRY); }
};
function wagen(g: Geo): void {
  // Blechauto zum Aufziehen. Der Schlüssel steckt, aber dafür ist es heute zu müde.
  g.at(WAGEN.u, 0, WAGEN.v, WAGEN.ry, () => {
    g.box(1.3, 0.46, 2.7, 0, 0.3, 0, 0x3fa0a8, { snow: 0.1 }).ball(1, 0, 0.55, 1.25, 0x3fa0a8, { snow: 0.1, sx: 0.65, sy: 0.24, sz: 0.3 }, 14).box(1.36, 0.08, 2.8, 0, 0.42, 0, CREME, { snow: 0.1 });
    g.box(1.12, 0.52, 1.3, 0, 0.76, -0.2, CREME, { snow: 0 }).box(1.2, 0.09, 1.42, 0, 1.27, -0.2, 0x3fa0a8, { snow: 0.9 });
    g.box(0.94, 0.34, 0.03, 0, 0.84, 0.46, 0x2c4a5c, DRY); for (const s of [-1, 1]) g.box(0.03, 0.34, 1.02, s * 0.57, 0.84, -0.2, 0x2c4a5c, DRY);
    for (const s of [-1, 1]) for (const z of [-0.85, 0.85]) g.cyl(0.3, 0.3, 0.2, s * 0.66, 0.2, z, 0x26282c, { snow: 0, rz: Math.PI / 2 }, 14).cyl(0.17, 0.17, 0.22, s * 0.675, 0.19, z, ROT, { snow: 0, rz: Math.PI / 2 }, 12);
    // Halb geschlossene Scheinwerfer: es schläft
    for (const s of [-0.36, 0.36]) g.ball(0.15, s, 0.6, 1.42, 0xf8efcf, DRY, 12).ball(1, s, 0.63, 1.43, 0x3fa0a8, { snow: 0, sx: 0.165, sy: 0.125, sz: 0.16 }, 12);
    g.box(0.5, 0.05, 0.05, 0, 0.36, 1.45, METALL, BLECH);
    // Schlüssel auf dem Heck
    g.beam([0, 0.6, -1.3], [0, 0.66, -1.7], 0.045, METALL, BLECH); for (const s of [-0.17, 0.17]) g.torus(0.16, 0.045, s, 0.68, -1.76, METALL, BLECH);
  });
}
export const batterie: Model = {
  name: 'ladestation', area: [{ x0: -W / 2, x1: W / 2, z0: -D / 2, z1: D / 2, top: H }, { x0: -5.5, x1: -3, z0: 1, z1: 4.4, top: 1.7 }, { x0: 3.5, x1: 8, z0: 1.7, z1: 3.5, top: 2.3 }],
  base: (g) => {
    const u = H - 1.35;
    g.box(W, u, DICK, 0, 0, (DICK - D) / 2, SCHWARZ, { snow: 0.05 });
    for (const s of [-1, 1]) g.box(DICK, u, D, s * (W - DICK) / 2, 0, 0, SCHWARZ, { snow: 0.05 }).box(W / 2 - TOR, u, DICK, s * (W / 2 + TOR) / 2, 0, (D - DICK) / 2, SCHWARZ, { snow: 0.05 });
    g.box(TOR * 2, u - TOR_H, DICK, 0, TOR_H, (D - DICK) / 2, SCHWARZ, { snow: 0.05 }).box(W, 0.3, D, 0, u - 0.3, 0, SCHWARZ, DRY);
    // Kupferne Mütze, wie es sich für eine Blockbatterie gehört
    g.box(W + 0.04, 1.2, D + 0.04, 0, u, 0, KUPFER, { snow: 0.05, stuff: 'metall' }).box(W + 0.14, 0.16, D + 0.14, 0, H - 0.18, 0, METALL, { snow: 0.9, stuff: 'metall' }).box(W + 0.08, 0.09, D + 0.08, 0, u - 0.05, 0, GELB, DRY);
    for (const s of [-1, 1]) for (const z of [-1, 1]) g.cyl(0.14, 0.14, H - 0.2, s * (W / 2 - 0.05), 0, z * (D / 2 - 0.05), SCHWARZ, { snow: 0.05 }, 8);
    const [p, m] = POLE;
    g.cyl(0.78, 0.84, 0.22, p, H - 0.03, 0, METALL, BLECH, 18).cyl(0.52, 0.52, 0.66, p, H + 0.15, 0, 0xffd98a, { snow: 0, glow: 2.2, stuff: 'birne' }, 18).cyl(0.62, 0.62, 0.16, p, H + 0.78, 0, METALL, { snow: 0.9, stuff: 'metall' }, 18);
    g.cyl(1, 1.04, 0.22, m, H - 0.03, 0, METALL, BLECH, 6).cyl(0.74, 0.74, 0.5, m, H + 0.15, 0, 0xffd98a, { snow: 0, glow: 2.2, stuff: 'birne' }, 6).cyl(0.92, 1, 0.18, m, H + 0.62, 0, METALL, { snow: 0.9, stuff: 'metall' }, 6);
    // Torrahmen und Vordach aus einem Stück Etikett
    for (const s of [-1, 1]) g.box(0.14, TOR_H, 0.12, s * TOR, 0, D / 2 + 0.03, GELB, DRY); g.box(TOR * 2 + 0.14, 0.146, 0.12, 0, TOR_H - 0.006, D / 2 + 0.03, GELB, DRY);
    wagen(g);
    for (const [a, b] of SAEULEN) g.box(0.4, 2.2, 0.26, a, 0, b, SCHWARZ, { snow: 0.1 }).box(0.5, 0.12, 0.36, a, 2.2, b, KUPFER, { snow: 0.7, stuff: 'metall' });
  },
  detail: (g) => {
    blitz(g, 2.55, 2.35, D / 2 + 0.06, 0.62);
    // Plus und Minus am Kupferrand
    g.box(0.6, 0.14, 0.05, -2.6, H - 0.76, D / 2 + 0.04, CREME, DRY).box(0.14, 0.6, 0.05, -2.6, H - 0.99, D / 2 + 0.05, CREME, DRY).box(0.6, 0.14, 0.05, 2.6, H - 0.76, D / 2 + 0.04, CREME, DRY);
    // Hebelkasten
    g.box(0.62, 0.9, 0.1, HEBEL[0], HEBEL_H - 0.45, HEBEL[1] - 0.05, CREME, DRY); for (const y of [-0.28, 0.24]) g.box(0.4, 0.1, 0.1, HEBEL[0], HEBEL_H + y, HEBEL[1] + 0.03, KUPFER, BLECH);
    // Kabel: in jeden Stuhl eins, ins Auto auch
    STUEHLE.forEach(([u, v], i) => { const [a, b] = SAEULEN[i]!; wire(g, [[a, 0.6, b + 0.13], [a + 0.05, 0.12, b + 0.4], [u - 0.6, 0.04, v + 0.1], [u - 0.46, 0.42, v + 0.22]] as V3[], 0.035, [ROT, BLAU, GRUEN][i]!, 14); g.box(0.16, 0.12, 0.12, u - 0.42, 0.4, v + 0.22, CREME, DRY); });
    { const [a, b] = SAEULEN[3]!; wire(g, [[a, 0.6, b + 0.13], [a - 0.1, 0.1, b + 0.5], [a - 0.35, 0.06, b + 0.3], [WAGEN.u + 0.7, 0.6, WAGEN.v + 0.1]] as V3[], 0.04, GELB, 14); g.box(0.12, 0.16, 0.16, WAGEN.u + 0.72, 0.52, WAGEN.v + 0.1, CREME, DRY); }
    for (const [a, b] of SAEULEN) g.box(0.3, 1.36, 0.02, a, 0.76, b + 0.135, 0x11151a, DRY).box(0.12, 0.08, 0.04, a, 2.12, b + 0.13, METALL, BLECH);
    STUEHLE.forEach(([u, v], i) => g.at(u, 0, v, 0, () => {
      const tuch = [ROT, BLAU, GRUEN][i]!;
      for (const s of [-1, 1]) g.beam([s * 0.36, 0.02, 0.6], [s * 0.36, 1.05, -0.55], 0.035, HOLZ, DRY).beam([s * 0.32, 0.02, -0.48], [s * 0.32, 0.4, 0.5], 0.035, DUNKEL, DRY);
      const p = [[0.34, 0.5], [0.26, 0.24], [0.28, -0.06], [0.62, -0.32], [1.02, -0.53]] as const;
      for (let k = 0; k < 4; k++) { const [a, b] = [p[k]!, p[k + 1]!], l = Math.hypot(b[0] - a[0], b[1] - a[1]); g.box(k % 2 ? 0.62 : 0.612, 0.035, l + 0.03, 0, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, k % 2 ? tuch : CREME, { snow: 0.05, stuff: 'stoff', rx: Math.atan2(b[0] - a[0], -(b[1] - a[1])) }); }
      // Kakao auf einer Mignonzelle als Tischchen
      g.cyl(0.15, 0.15, 0.4, 0.62, 0, 0.36, i % 2 ? GELB : GRUEN, DRY, 12).cyl(0.15, 0.15, 0.09, 0.62, 0.4, 0.36, KUPFER, BLECH, 12).cyl(0.05, 0.05, 0.05, 0.62, 0.49, 0.36, METALL, BLECH, 8).cyl(0.075, 0.06, 0.13, 0.62, 0.53, 0.3, CREME, DRY, 10).cyl(0.065, 0.065, 0.01, 0.62, 0.655, 0.3, 0x5a3520, DRY, 10);
    }));
    g.at(TAFEL[0], 0, TAFEL[1], 0.15, () => { g.box(1.3, 1.36, 0.06, 0, 0.12, 0, HOLZ, { rx: -0.16, snow: 0.3, stuff: 'holz' }); for (const s of [-0.5, 0.5]) g.beam([s, 1.35, -0.24], [s, -0.05, -0.6], 0.035, DUNKEL, DRY); });
    // Leere Batterien warten in der Kiste
    g.at(3.35, 0, 1.05 + D / 2 - 0.5, -0.2, () => { g.box(0.9, 0.06, 0.6, 0, 0, 0, HOLZ, DRY); for (const s of [-1, 1]) g.box(0.9, 0.4, 0.05, 0, 0, s * 0.3, HOLZ, { snow: 0.2, stuff: 'holz' }).box(0.05, 0.4, 0.6, s * 0.43, 0, 0, HOLZ, { snow: 0.2, stuff: 'holz' }); for (let i = 0; i < 7; i++) zelle(g, -0.3 + (i % 4) * 0.2, 0.16, -0.12 + Math.floor(i / 4) * 0.24, [GRUEN, GELB, ROT, BLAU][i % 4]!, 0.09, 0.42, { rz: 0.25 * ((i % 3) - 1) }); });
  },
  parts: [], pose: () => ({}),
  lamps: [{ x: POLE[0], y: H + 0.5, z: 0.6, r: 13, power: 0.8, color: 0xffd38a }, { x: POLE[1], y: H + 0.5, z: 0.6, r: 13, power: 0.8, color: 0xffd38a }, { x: 6, y: 2.4, z: 3.4, r: 7, power: 0.55, color: 0xa9f0b0 }, { x: 0, y: 1.8, z: 3, r: 7, power: 0.7, color: 0xffc27a }],
  windows: [], smokes: [],
  signs: [
    { text: 'Ladestation', w: 3.7, h: 0.8, o: { bg: '#c87a3f', fg: '#fff3d8', px: 120, border: '' }, at: [0, H - 0.7, D / 2 + 0.05], ry: 0 },
    { text: 'Autos: 1 Stunde\nKinder: 1 Kakao\nEltern: über Nacht', w: 1.14, h: 1.16, o: { bg: '#2c3331', fg: '#f7efdc', px: 170, border: '' }, at: [TAFEL[0] + 0.006, 0.84, TAFEL[1] + 0.036], ry: 0.15, rx: -0.16 },
  ],
};
/** Kleine Rundzelle, y ist der Fuß */
function zelle(g: Geo, x: number, y: number, z: number, c: number, r: number, h: number, o: Opt = {}): void { g.cyl(r, r, h * 0.76, x, y, z, c, { ...DRY, ...o }, 12).at(x, y, z, 0, () => g.cyl(r * 1.01, r * 1.01, h * 0.2, -(o.rz ?? 0) * h * 0.5, h * 0.74, 0, KUPFER, { ...BLECH, snow: 0, ...o }, 12)); }

export function stube(g: Geo): void {
  const w = W - 2 * DICK, h = H - 1.35 - 0.3, n = 12;
  for (let i = 0; i < n; i++) g.box(w / n, h, 0.03, -w / 2 + ((i + 0.5) * w) / n, 0, -D / 2 + DICK + 0.015, i % 2 ? MINT : MINT_HELL, DRY);
  for (const s of [-1, 1]) g.box(0.03, h, D - 2 * DICK, s * (w / 2 - 0.015), 0, 0, MINT, DRY).box(W / 2 - DICK - TOR, h, 0.03, s * (w / 2 + TOR) / 2, 0, D / 2 - DICK - 0.015, MINT, DRY);
  g.box(w, 0.03, D - 2 * DICK, 0, h - 0.03, 0, CREME, DRY).box(w, BODEN, D - 2 * DICK, 0, 0, 0, HOLZ, { snow: 0, stuff: 'bretter' }).box(TOR * 2 - 0.14, BODEN, DICK, 0, 0, (D - DICK) / 2, HOLZ, { snow: 0, stuff: 'bretter' });
}
export function einrichtung(g: Geo): void {
  // Tresen mit Kakaokanne, die am Kabel hängt
  g.at(TRESEN[0], BODEN, TRESEN[1], 0, () => {
    g.box(1.1, TRITT, 0.5, 0, 0, -0.72, 0x9a6a3a, { snow: 0 });
    g.box(1.4, 0.62, 0.44, 0, 0, 0, ROT, { snow: 0, stuff: 'holz' }).box(1.5, 0.07, 0.52, 0, 0.62, 0, HOLZ, { snow: 0, stuff: 'holz' });
    for (let i = 0; i < 4; i++) g.box(0.24, 0.42, 0.02, -0.48 + i * 0.32, 0.1, 0.225, 0xd9675c, DRY);
    g.cyl(0.15, 0.2, 0.36, 0.4, 0.69, 0, KUPFER, BLECH, 14).ball(1, 0.4, 1.05, 0, KUPFER, { ...BLECH, sx: 0.15, sy: 0.07, sz: 0.15 }, 12).ball(0.035, 0.4, 1.14, 0, DUNKEL, DRY, 8).beam([0.22, 0.83, 0], [0.06, 1.02, 0], 0.03, KUPFER, BLECH).torus(0.11, 0.022, 0.6, 0.88, 0, DUNKEL, DRY);
    for (let i = 0; i < 3; i++) g.cyl(0.075, 0.06, 0.13, -0.5 + i * 0.19, 0.69, 0.06 * (i % 2), [CREME, GELB, BLAU][i]!, DRY, 10);
  });
  // Etagenbett: Kleine Batterien laden unter der Decke
  g.at(BETT[0], BODEN, BETT[1], 0, () => {
    for (const x of [-0.92, 0.92]) for (const z of [-0.36, 0.4]) g.box(0.09, 2.3, 0.09, x, 0, z, DUNKEL, { snow: 0, stuff: 'holz' });
    [0.3, 1.36].forEach((y, k) => {
      g.box(1.84, 0.09, 0.8, 0, y, 0.02, HOLZ, { snow: 0, stuff: 'holz' }).box(1.72, 0.1, 0.7, 0, y + 0.09, 0.02, CREME, STOFF);
      for (let i = 0; i < 3; i++) {
        const x = -0.56 + i * 0.56, c = [GRUEN, ROT, BLAU, GELB, 0x8a4a78, GRUEN][k * 3 + i]!;
        // Halb sitzend auf dickem Kissen, damit man die Gesichter sieht
        const n = -0.75, an = (k: number, vor = 0): readonly [number, number, number] => [x, y + 0.34 + k * Math.cos(n) - vor * Math.sin(n), -0.08 + k * Math.sin(n) + vor * Math.cos(n)];
        const auf = (k: number, h: number, vor = 0): readonly [number, number, number] => { const [a, b, c] = an(k, vor); return [a, b - h / 2, c]; };
        g.box(0.42, 0.34, 0.14, ...auf(0.12, 0.34, -0.17), 0xffffff, { ...STOFF, rx: n }).cyl(0.14, 0.14, 0.44, ...auf(0, 0.44), c, { snow: 0, rx: n }, 14).cyl(0.142, 0.142, 0.1, ...auf(0.27, 0.1), KUPFER, { snow: 0, stuff: 'metall', rx: n }, 14).cyl(0.05, 0.05, 0.06, ...auf(0.35, 0.06), METALL, { snow: 0, rx: n }, 8);
        for (const s of [-0.055, 0.055]) g.box(0.055, 0.016, 0.02, x + s, an(0.13, 0.138)[1], an(0.13, 0.138)[2], 0x20242a, { snow: 0, rx: n });
        g.box(0.05, 0.016, 0.02, x, an(0.06, 0.14)[1], an(0.06, 0.14)[2], 0x20242a, { snow: 0, rx: n });
        g.box(0.48, 0.14, 0.46, x, y + 0.2, 0.17, [0xd66f8a, 0x7fb0d0, 0xe8c25a][(i + k) % 3]!, { ...STOFF, rx: 0.32 });
      }
    });
    for (let i = 0; i < 6; i++) g.box(0.06, 0.05, 0.34, 1.02, 0.25 + i * 0.32, 0.02, HOLZ, DRY);
  });
  // Bord mit vollen Zellen, der Größe nach
  g.box(2.4, 0.07, 0.4, 1.4, 2.05, -D / 2 + DICK + 0.24, DUNKEL, { snow: 0, stuff: 'holz' });
  for (let i = 0; i < 7; i++) zelle(g, 0.4 + i * 0.32, 2.12, -D / 2 + DICK + 0.24, [GRUEN, GELB, ROT, BLAU][i % 4]!, 0.07 + i * 0.011, 0.3 + i * 0.07);
  // Hocker der Tankwartin ist eine Knopfzelle auf Beinen
  g.cyl(0.26, 0.26, 0.07, 2.2, BODEN + 0.38, 0.2, METALL, BLECH, 16); for (let i = 0; i < 3; i++) g.beam([2.2, BODEN + 0.4, 0.2], [2.2 + Math.sin(i * 2.1) * 0.22, BODEN, 0.2 + Math.cos(i * 2.1) * 0.22], 0.025, DUNKEL, DRY);
  g.beam([0.1, 3.65, 0.5], [0.1, 3.2, 0.5], 0.02, SCHWARZ, DRY).cyl(0.1, 0.32, 0.2, 0.1, 3, 0.5, ROT, DRY, 14).ball(0.11, 0.1, 3, 0.5, 0xffe2a8, { snow: 0, glow: 3, stuff: 'birne' }, 8);
}
/** Füllstand einer Säule: Drehpunkt am unteren Rand, eine Einheit hoch, wird gestreckt */
export const BALKEN_H = 1.24;
export const balken = (c: number) => (g: Geo): void => void g.box(0.24, 1, 0.02, 0, 0, 0, c, { snow: 0, glow: 1.6, stuff: 'birne' });
export const FARBEN = [0xe0402c, 0x5fd06a] as const;
/** Stege vor dem Füllstand, damit er in fünf Kästchen zerfällt */
export const stege = (g: Geo): void => { for (const [a, b] of SAEULEN) for (let i = 1; i < 5; i++) g.box(0.3, 0.045, 0.04, a, 0.82 + (i * BALKEN_H) / 5 - 0.022, b + 0.16, 0x11151a, DRY); };
/** Messerschalter, Drehpunkt am unteren Kontakt, Griff nach oben */
export const hebel = (g: Geo): void => { for (const s of [-0.14, 0.14]) g.box(0.05, 0.62, 0.05, s, 0, 0, KUPFER, { snow: 0, stuff: 'metall' }); g.box(0.42, 0.08, 0.08, 0, 0.58, 0, ROT, DRY).cyl(0.05, 0.05, 0.26, 0, 0.64, 0, ROT, DRY, 10).ball(0.09, 0, 0.94, 0, ROT, DRY, 10); };
/** Reifenspuren von der Straße zum Auto und zurück, dazu zwei Parkbuchten. `boden` liefert Tischpunkte. */
export function hof(g: Geo, boden: (u: number, v: number) => V3): void {
  type Punkt = readonly [number, number];
  const band = (p: (t: number) => Punkt, breit: number, quer: number, n: number, farbe: number, h: number): void => sheet(g, 1, n, (s, t) => {
    const [a, b] = p(t), [c, d] = p(t + 0.01), l = Math.hypot(c - a, d - b), k = quer + (s - 0.5) * breit, q = boden(a - ((d - b) / l) * k, b + ((c - a) / l) * k);
    return [q[0], q[1] + h, q[2]];
  }, farbe, { snow: 0 });
  const bogen = (a: Punkt, b: Punkt, c: Punkt, d: Punkt) => (t: number): Punkt => { const s = 1 - t, f = (i: 0 | 1): number => s * s * s * a[i] + 3 * s * s * t * b[i] + 3 * s * t * t * c[i] + t * t * t * d[i]; return [f(0), f(1)]; };
  const spur = (p: (t: number) => Punkt): void => { for (const s of [-0.62, 0.62]) band(p, 0.24, s, 26, 0x24493f, 0.035); };
  const [u, v] = [WAGEN.u, WAGEN.v];
  spur(bogen([5.5, 7.6], [0, 7.7], [u + 0.9, 7], [u + 0.2, v + 1.6]));
  spur(bogen([u + 0.2, v + 1.6], [u + 0.6, 6.7], [-6, 7.5], [-8.6, 7.5]));
  // Zwei Buchten vor dem Tor, eine Linie je Seite, ein Blitz am Boden
  for (const x of [0.4, 3.1, 5.8]) band((t) => [x + 0.5 * t, 4.9 + 2 * t], 0.13, 0, 3, 0xf2efe4, 0.03);
  for (const x of [2, 4.7]) for (const [a, b] of [[[0.3, 6.5], [-0.16, 5.85]], [[-0.16, 5.85], [0.28, 5.9]], [[0.28, 5.9], [-0.2, 5.2]]] as const) band((t) => [x + a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], 0.13, 0, 1, GELB, 0.032);
}
/** Roller mit Beiwagen, belegt eine Bucht. Fuß im Ursprung, Schnauze nach +z */
export function roller(g: Geo): void {
  for (const z of [-0.5, 0.55]) g.cyl(0.24, 0.24, 0.13, 0, 0.175, z, 0x26282c, { snow: 0, rz: Math.PI / 2 }, 14).cyl(0.12, 0.12, 0.15, 0, 0.165, z, METALL, { ...BLECH, rz: Math.PI / 2 }, 10);
  g.ball(1, 0, 0.5, -0.45, ROT, { snow: 0.1, sx: 0.2, sy: 0.22, sz: 0.4 }, 14).box(0.3, 0.07, 0.62, 0, 0.26, 0.08, ROT, { snow: 0.2 }).box(0.34, 0.62, 0.06, 0, 0.3, 0.42, ROT, { snow: 0.1, rx: -0.2 }).box(0.26, 0.1, 0.52, 0, 0.7, -0.42, DUNKEL, { snow: 0.5 });
  g.beam([0, 0.3, 0.56], [0, 1.05, 0.32], 0.035, METALL, BLECH).beam([-0.3, 1.03, 0.28], [0.3, 1.03, 0.28], 0.03, DUNKEL, DRY).ball(0.1, 0, 0.92, 0.42, 0xf8efcf, DRY, 10);
  g.cyl(0.2, 0.2, 0.12, 0.86, 0.14, 0, 0x26282c, { snow: 0, rz: Math.PI / 2 }, 14).ball(1, 0.52, 0.42, 0.02, CREME, { snow: 0.15, sx: 0.27, sy: 0.25, sz: 0.58 }, 14).beam([0, 0.32, 0], [0.86, 0.2, 0], 0.03, METALL, BLECH);
  // Im Beiwagen fährt eine große Batterie mit. Angeschnallt.
  g.cyl(0.16, 0.16, 0.42, 0.52, 0.5, -0.08, GRUEN, DRY, 12).cyl(0.163, 0.163, 0.12, 0.52, 0.92, -0.08, KUPFER, BLECH, 12).cyl(0.06, 0.06, 0.06, 0.52, 1.04, -0.08, METALL, BLECH, 8).box(0.34, 0.05, 0.345, 0.52, 0.7, -0.08, DUNKEL, DRY);
}

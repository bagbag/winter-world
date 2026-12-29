import * as THREE from 'three';
import { TAU } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import { C, DRY, WARE, lathe, matchstick, pen, type Model, type P2 } from '../kit.ts';
import { ARM, HOCH, KISTE, PROBE, SPRINGER, TOPF, type Kran, type Probe } from './tauchen.ts';

/** Kran mit Wäscheklammer, Farbtopf und Probeholz. Ursprung ist der Fuß des Masts, der Topf steht davor. */
const { r: R, rand: H, spiegel } = TOPF, GRÜN = 0x2f5a4a, NASS = 0xd42a1e;
/** Schneemann neben dem Topf: Mitte und Höhe der Nase */
export const SCHNEEMANN = { x: -2.05, z: 3.75, ry: 0.35, nase: 0.86, vor: 0.24 } as const;

function schneemann(g: Geo): void {
  g.ball(0.36, 0, 0.27, 0, C.schnee, {}, 11);
  g.ball(0.25, 0, 0.8, 0, C.schnee, {}, 10);
  for (const s of [-1, 1]) g.ball(0.028, s * 0.085, 0.9, 0.225, C.dunkel, DRY, 6);
  for (const [x, y] of [[-0.09, 0.74], [-0.03, 0.715], [0.03, 0.715], [0.09, 0.74]] as const) g.ball(0.016, x, y, 0.235, C.dunkel, DRY, 5);
  // Lehrlingsmütze aus einem Eimerchen, Zollstock unterm Arm
  g.cyl(0.13, 0.18, 0.2, 0, 1, 0, GRÜN, { rz: -0.1, snow: 0.3 }, 10);
  g.cyl(0.21, 0.21, 0.03, 0, 1, 0, GRÜN, { rz: -0.1, snow: 0.3 }, 10);
  g.beam([-0.55, 0.62, 0.12], [0.5, 0.42, 0.22], 0.026, WARE.holz, DRY);
  for (let i = 0; i < 3; i++) g.ball(0.026, 0, 0.5 - i * 0.12, 0.33 + i * 0.012, C.kopf, DRY, 6);
}
/** Dose mit gerolltem Rand, wie sie auf jeder Werkbank steht, nur größer */
const DOSE: readonly P2[] = [[0, 0.02], [R - 0.06, 0.02], [R - 0.02, 0.06], [R - 0.05, 0.1], [R - 0.05, H - 0.1], [R, H - 0.06], [R, H], [R - 0.09, H], [R - 0.09, spiegel - 0.1]];
/** Laufnasen: Winkel, Länge, Breite */
const NASEN = [[0.1, 0.5, 0.1], [0.42, 0.26, 0.07], [0.75, 0.62, 0.12], [1.25, 0.3, 0.08], [-0.35, 0.36, 0.09], [-0.8, 0.2, 0.07], [-1.2, 0.44, 0.1], [2.2, 0.4, 0.1], [3.1, 0.3, 0.09], [4.2, 0.5, 0.1]] as const;
function dose(g: Geo): void {
  g.add(lathe(DOSE, 22), 0, 0, 0, 1, 1, 1, C.stahl, DRY);
  // Papierbanderole mit dem Bild, wie es geht: Hölzchen hinein, roter Kopf heraus
  g.cyl(R - 0.035, R - 0.035, 0.56, 0, 0.17, 0, C.papier, DRY, 22);
  for (const y of [0.17, 0.69]) g.cyl(R - 0.028, R - 0.028, 0.05, 0, y, 0, WARE.papier, DRY, 22);
  g.cyl(R - 0.1, R - 0.1, 0.02, 0, spiegel - 0.02, 0, NASS, DRY, 22);
}
function doseNah(g: Geo): void {
  for (const [a, l, b] of NASEN) {
    const x = Math.sin(a) * (R + 0.005), z = Math.cos(a) * (R + 0.005);
    g.box(b, l, 0.035, x, H - l, z, NASS, { ry: a, snow: 0 });
    g.ball(b * 0.62, x, H - l, z, NASS, { ry: a, sz: 0.55, snow: 0 }, 7);
    g.box(b * 1.5, 0.03, 0.12, Math.sin(a) * (R - 0.05), H - 0.005, Math.cos(a) * (R - 0.05), NASS, { ry: a, snow: 0 });
  }
  g.at(0, 0.45, R - 0.028, 0, () => {
    const p = pen(g, { ...DRY, scale: 0.62 });
    p.disc(0.34, 0, 0, C.papier, 1, 18);
    p.ring(0.36, 0.3, 0, 0, WARE.papier, 2);
    p.bar([-0.03, 0.22], [-0.03, -0.06], 0.08, C.spanDunkel, 2);
    p.disc(0.1, -0.03, -0.1, C.kopf, 3, 12);
  });
}
/** Backe der Wäscheklammer, `s` ist die Seite. Liegt am Arm entlang, vorn eine Kerbe fürs Holz. */
const backe = (s: 1 | -1) => (g: Geo): void => {
  g.box(0.11, 0.3, 1.05, s * 0.055, -0.15, -0.2, 0xd9b178, { snow: 0, stuff: 'holz' });
  g.box(0.1, 0.28, 0.3, s * 0.05, -0.14, 0.42, 0xd9b178, { snow: 0, ry: s * 0.18, stuff: 'holz' });
  g.box(0.02, 0.06, 0.5, s * 0.115, -0.03, -0.25, C.spanDunkel, DRY);
};

export type Stellung = { readonly kran: Kran; readonly probe: Probe; /** 0…1 Farbkrone, und wie groß sie wird */ readonly krone: number; readonly wucht: number; readonly nase: number };
/** Um so viel sitzen die Backen am Holz auseinander */
const WEITE = 0.235;

export const tauchkran: Model<Stellung> = {
  name: 'Tauchtopf',
  area: [{ x0: -0.25, x1: 0.25, z0: -0.25, z1: 0.25, top: HOCH }, { x0: TOPF.x - R, x1: TOPF.x + R, z0: TOPF.z - R, z1: TOPF.z + R, top: 1.1 }],
  base: (g) => {
    g.box(0.3, HOCH, 0.3, 0, 0, 0, GRÜN, DRY);
    for (const a of [0, 1]) g.box(1.3, 0.16, 0.2, 0, 0, 0, C.balken, { ry: (a * Math.PI) / 2 + Math.PI / 4, snow: 0.3 });
    g.box(0.5, 0.12, 0.5, 0, HOCH, 0, C.kopf, { snow: 0.8 });
    g.ball(0.17, 0, HOCH + 0.24, 0, C.messing, { snow: 0.3 }, 9);
  },
  detail: (g) => {
    // Beschläge, Leiste mit Maßstrichen, Kurbelkasten
    for (const y of [0.5, 2.1, 6.2]) g.box(0.36, 0.09, 0.36, 0, y, 0, C.eisen, DRY);
    for (let i = 0; i < 9; i++) g.box(i % 3 ? 0.1 : 0.2, 0.025, 0.02, i % 3 ? -0.05 : 0, 2.5 + i * 0.4, 0.156, C.papier, DRY);
    g.box(0.24, 0.5, 0.4, 0.24, 0.75, 0, C.kopfDunkel, DRY);
    // Umlenkrolle unter der Haube
    g.cyl(0.11, 0.11, 0.07, 0, HOCH - 0.2, 0.2, C.messing, { rz: Math.PI / 2, snow: 0 }, 10);
    // Strebe, an der der Ast mit dem Probeholz sitzt
    g.box(0.38, 0.14, 0.38, 0, 1.86, 0, C.messing, DRY);
    g.beam([-0.02, 0.34, 0.1], [0.1, 1.86, 0.18], 0.035, C.balken, DRY);
    // Deckel lehnt am Fuß, mit eingetrocknetem Ring
    g.at(-0.42, 0.03, 0.62, 0.5, () => {
      g.cyl(0.62, 0.62, 0.05, 0, 0.56, 0, C.stahl, { rx: 1.25, snow: 0.1 }, 20);
      g.cyl(0.5, 0.5, 0.055, 0, 0.56, 0.02, NASS, { rx: 1.25, snow: 0 }, 18);
    });
    // Farbe im Schnee: Hier wird schon lange getaucht.
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4, d = 1.12 + ((i * 7) % 11) * 0.11, k = 0.03 + ((i * 5) % 7) * 0.013;
      g.cyl(k, k, 0.008, TOPF.x + Math.sin(a) * d, 0.012 + (i % 3) * 0.002, TOPF.z + Math.cos(a) * d, i % 4 ? 0xb5281f : 0x8f1d18, { snow: 0, sx: 1.25 }, 8);
    }
    g.cyl(1.16, 1.2, 0.05, TOPF.x, -0.01, TOPF.z, C.brettDunkel, { snow: 0.15 }, 18);
    // Drei Pinselstriche am Mast: Rot, mehr Rot, Erna fand das zu rot.
    g.box(0.02, 0.62, 0.34, 0.16, 1.32, 0, C.papier, DRY);
    [0xa8261d, 0xc4261c, 0xdf4a38].forEach((c, i) => g.box(0.03, 0.12, 0.24, 0.16, 1.4 + i * 0.17, 0, c, DRY));
    g.at(SCHNEEMANN.x, 0, SCHNEEMANN.z, SCHNEEMANN.ry, () => schneemann(g));
    // Kiste für die nächsten, noch ohne Kopf
    g.at(KISTE.x, 0, KISTE.z, 0, () => {
      const { breit: b, hoch: h } = KISTE;
      for (const s of [-1, 1]) { g.box(b, h, 0.06, 0, 0, s * (b / 2 - 0.03), C.brettDunkel, { snow: 0.3 }); g.box(0.06, h, b - 0.1, s * (b / 2 - 0.03), 0, 0, C.brettDunkel, { snow: 0.3 }); }
      for (const [x, z, k] of [[-0.26, -0.24, 0], [0.03, -0.27, 0.06], [0.27, -0.2, -0.05], [-0.25, 0.08, 0.04], [0.26, 0.12, 0.02], [-0.18, 0.29, -0.04], [0.14, 0.28, 0.05]] as const) matchstick(g, [x, 0.05, z], [x + k, 0.05 + SPRINGER.lang + k, z - k], SPRINGER.dick * 0.94, { head: null, snow: 0, color: k > 0.03 ? 0xe8c588 : C.span });
    });
    // Farbiger Schlitz auf der Schachtel, aus dem die Leiste wächst
    g.box(0.8, 0.03, 0.8, -ARM, 2.79, 0, C.kopf, { snow: 0.1 });
    g.box(0.58, 0.035, 0.58, -ARM, 2.795, 0, C.dunkel, DRY);
  },
  parts: [
    {
      name: 'arm', at: [0, 0, 0],
      draw: (g) => {
        g.box(0.44, 0.42, 0.44, 0, -0.21, 0, C.eisen, DRY);
        g.box(0.16, 0.18, ARM - 0.75, 0, -0.09, (ARM - 0.75) / 2 + 0.1, C.kopf, { snow: 0.3 });
        g.beam([0, -0.55, 0.18], [0, -0.08, ARM - 0.95], 0.045, C.kopf, DRY);
        g.box(0.12, 0.45, 0.1, 0, -0.62, 0.2, C.eisen, DRY);
      },
    },
    {
      name: 'klammer', parent: 'arm', at: [0, 0, ARM],
      draw: (g) => {
        g.torus(0.13, 0.03, 0, 0, -0.42, C.stahl, { rx: Math.PI / 2, snow: 0 });
        g.beam([0, 0, -0.75], [0, 0, -0.42], 0.05, C.stahl, DRY);
      },
    },
    { name: 'links', parent: 'klammer', at: [-WEITE - 0.055, 0, -0.42], draw: backe(-1) },
    { name: 'rechts', parent: 'klammer', at: [WEITE + 0.055, 0, -0.42], draw: backe(1) },
    { name: 'zug', at: [0, HOCH - 0.2, 0.27], draw: (g) => void g.box(0.035, 1, 0.035, 0, -1, 0, C.papier, DRY) },
    {
      name: 'kurbel', at: [0.4, 1, 0],
      draw: (g) => {
        g.cyl(0.3, 0.3, 0.05, 0, -0.025, 0, C.messing, { rz: Math.PI / 2, snow: 0 }, 14);
        for (const a of [0, 1, 2]) g.box(0.06, 0.52, 0.06, 0.02, -0.26, 0, C.eisen, { rx: (a * Math.PI) / 3, snow: 0 });
        g.cyl(0.045, 0.045, 0.24, 0.14, 0.1, 0, C.kopf, { rz: Math.PI / 2, snow: 0 }, 8);
      },
    },
    { name: 'topf', at: [TOPF.x, 0, TOPF.z], draw: (g) => { dose(g); doseNah(g); } },
    {
      name: 'krone', parent: 'topf', at: [0, spiegel - 0.02, 0],
      draw: (g) => {
        const n = 11, zack: number[] = [];
        for (let i = 0; i < n; i++) {
          const a = (i / n) * TAU, b = ((i + 1) / n) * TAU, m = (a + b) / 2, q = 0.62, o = 0.86, h = 0.75 + (i % 3) * 0.16;
          const A = [Math.sin(a) * q, 0, Math.cos(a) * q], B = [Math.sin(b) * q, 0, Math.cos(b) * q], T = [Math.sin(m) * o, h, Math.cos(m) * o];
          zack.push(...A, ...B, ...T, ...B, ...A, ...T);
        }
        const s = new THREE.BufferGeometry();
        s.setAttribute('position', new THREE.Float32BufferAttribute(zack, 3));
        s.computeVertexNormals();
        g.add(s, 0, 0, 0, 1, 1, 1, NASS, DRY);
        for (let i = 0; i < n; i++) { const m = ((i + 0.5) / n) * TAU; g.ball(0.055, Math.sin(m) * 0.88, 0.78 + (i % 3) * 0.16, Math.cos(m) * 0.88, NASS, DRY, 6); }
      },
    },
    {
      // Biegsam wie eine Angelrute, gelenkig am Mast
      name: 'ast', at: [0.05, 1.93, 0.15],
      draw: (g) => {
        const [x, z] = [PROBE.x - 0.05, PROBE.z - 0.15], h = PROBE.ast - 1.93, p = [0, 0.3, 0.62, 1].map((u) => [x * u, h * (1 - (1 - u) ** 1.7), z * u] as const);
        for (let i = 1; i < p.length; i++) g.beam(p[i - 1]!, p[i]!, 0.058 - i * 0.01, C.brett, { snow: 0.3 });
        g.ball(0.05, x, h, z, C.messing, DRY, 7);
      },
    },
    { name: 'faden', at: [PROBE.x, PROBE.ast, PROBE.z], draw: (g) => void g.box(0.022, 1, 0.022, 0, -1, 0, C.papier, DRY) },
    {
      name: 'probe', at: [PROBE.x, PROBE.ruhe + PROBE.lang, PROBE.z],
      draw: (g) => {
        g.box(0.15, PROBE.lang, 0.15, 0, -PROBE.lang, 0, C.span, { snow: 0, stuff: 'holz' });
        g.torus(0.06, 0.018, 0, 0.03, 0, C.messing, DRY);
      },
    },
    {
      name: 'probekopf', parent: 'probe', at: [0, -PROBE.lang + 0.08, 0],
      draw: (g) => {
        g.ball(1, 0, 0, 0, C.kopf, { sy: 1.25, snow: 0 }, 14);
        // Glanz, wie ihn nur nasse Farbe hat
        g.ball(0.2, -0.42, 0.5, 0.72, 0xf6b3a8, { sz: 0.35, ry: -0.5, snow: 0 }, 7);
        for (const [a, l] of [[0.6, 0.5], [2.4, 0.75], [4.4, 0.4]] as const) g.ball(0.2, Math.sin(a) * 0.45, -1.1 - l * 0.4, Math.cos(a) * 0.45, C.kopf, { sy: 1.7, snow: 0 }, 6);
      },
    },
    { name: 'schneenase', at: [SCHNEEMANN.x + Math.sin(SCHNEEMANN.ry) * SCHNEEMANN.vor, SCHNEEMANN.nase, SCHNEEMANN.z + Math.cos(SCHNEEMANN.ry) * SCHNEEMANN.vor], draw: (g) => void g.ball(0.075, 0, 0, 0, NASS, DRY, 9) },
  ],
  pose: ({ kran: k, probe: p, krone, wucht, nase }) => {
    const auf = k.auf * 0.16, neigt = p.biegt * 0.085, lang = Math.hypot(PROBE.x - 0.05, PROBE.z - 0.15), sinkt = neigt * lang;
    const oben = PROBE.ruhe + PROBE.lang + p.hub, spitze = PROBE.ast - sinkt;
    return {
      arm: { y: k.y, ry: k.a }, klammer: { rz: -k.kipp },
      links: { ry: -auf, x: -auf * 0.2 }, rechts: { ry: auf, x: auf * 0.2 },
      zug: { sy: Math.max(0.05, HOCH - 0.4 - k.y) },
      kurbel: { rx: k.y * 5 + k.a * 4 },
      topf: { y: p.topf, rz: p.schief, rx: -p.schief * 0.5 },
      krone: { show: krone > 0.02, sy: krone * (0.5 + wucht), sx: 0.8 + 0.25 * krone, sz: 0.8 + 0.25 * krone },
      ast: { rx: neigt }, faden: { y: -sinkt, sy: Math.max(0.05, spitze - oben) },
      probe: { y: p.hub, rz: p.pendelt, rx: p.pendelt * 0.5 },
      probekopf: { show: p.kopf > 0.02, sx: p.kopf, sy: p.kopf, sz: p.kopf, y: p.kopf * 0.3 },
      schneenase: { show: nase > 0.02, sx: nase, sy: nase, sz: nase },
    };
  },
  lamps: [],
  windows: [],
  signs: [{ text: 'Frisch getaucht', w: 1.15, h: 0.24, o: { bg: '#f5ecd8', fg: '#8f1d18', px: 110 }, at: [0, 2.26, 0.2], ry: 0 }],
  smokes: [],
};

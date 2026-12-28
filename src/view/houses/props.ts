/** Was vor der Tür und im Hof steht und etwas über die Bewohner erzählt. Fast alles gehört zur Nahstufe. */
import { TAU, type Rng } from '../../core/math.ts';
import { type Frame, shade } from './facade.ts';
import type { Folk, Look } from './look.ts';
import { DECKE, HOLZ, METALL, type Pen, STEIN, bulb, hoop, plate, rod } from './pen.ts';
import type { Site } from './pen.ts';
import { roofFace } from './roof.ts';
import type { Geo } from '../geo.ts';
import { shopCat } from './uhrenladen.ts';

const SNOW = 0xe6edf6, WOOD = 0x8a6242, IRON = 0x2b2f33;
type Thing = (p: Pen, r: Rng) => void;
/** Alle Dinge stehen auf y = 0. An der Wand: Rückseite bei z = 0, höchstens 0,34 tief. */
const sled: Thing = (p, r) => {
  const g = p.near, c = [0xb5342f, 0x8a6242, 0x44607a][Math.floor(r() * 3)]!;
  // lehnt hochkant an der Wand
  for (const s of [-1, 1]) {
    rod(g, [s * 0.17, 0.02, 0.28], [s * 0.17, 0.95, 0.05], 0.022, WOOD);
    rod(g, [s * 0.17, 0.95, 0.05], [s * 0.17, 1.04, 0.16], 0.022, WOOD);
  }
  for (let i = 0; i < 4; i++) g.box(0.4, 0.13, 0.025, 0, 0.18 + i * 0.18, 0.25 - i * 0.044, c, { rx: -0.24, snow: 0.3 });
};
const boots = (n: number): Thing => (p, r) => {
  for (let i = 0; i < n; i++) {
    const c = [0x9b3b2f, 0x3a4a5a, 0x5c4632, 0xc9a24a][Math.floor(r() * 4)]!, k = 1 - i * 0.2;
    for (const s of [-1, 1]) {
      p.near.cyl(0.05 * k, 0.05 * k, 0.19 * k, i * 0.27 + s * 0.06, 0, 0.12, c, { snow: 0.3 }, 6);
      p.near.box(0.09 * k, 0.07 * k, 0.19 * k, i * 0.27 + s * 0.06, 0, 0.17, c, { snow: 0.3 });
    }
  }
};
const broom: Thing = (p) => {
  rod(p.near, [0, 0.2, 0.26], [0.05, 1.25, 0.03], 0.02, WOOD);
  p.near.cyl(0.03, 0.12, 0.26, 0, 0, 0.27, 0xc9a45c, { rx: -0.12, snow: 0 }, 6);
};
const shovel: Thing = (p, r) => {
  const c = r() < 0.5 ? 0xb5342f : 0x44607a;
  rod(p.near, [0, 0.32, 0.2], [0, 1.2, 0.03], 0.02, WOOD);
  p.near.box(0.32, 0.36, 0.03, 0, 0, 0.23, c, { rx: -0.2, snow: 0.5 });
  p.near.box(0.16, 0.04, 0.04, 0, 1.19, 0.03, c, { snow: 0 });
};
const skis: Thing = (p, r) => {
  const c = [0xb5342f, 0x44607a, 0xd0a23e][Math.floor(r() * 3)]!;
  for (const s of [-1, 1]) {
    p.near.box(0.08, 1.55, 0.025, s * 0.07, 0, 0.15, c, { rx: -0.1, rz: s * 0.03, snow: 0 });
    p.near.box(0.08, 0.2, 0.025, s * 0.045, 1.5, 0.09, c, { rx: 0.35, snow: 0 });
    rod(p.near, [0.26 + s * 0.05, 0, 0.24], [0.24, 1.2, 0.03], 0.012, 0xcfd3d6);
    p.near.cyl(0.05, 0.05, 0.012, 0.26 + s * 0.045, 0.12, 0.22, IRON, {}, 7);
  }
};
const can: Thing = (p) => {
  p.near.cyl(0.11, 0.12, 0.22, 0, 0, 0.16, 0x7c9a8c, {}, 8);
  rod(p.near, [0.1, 0.08, 0.16], [0.3, 0.27, 0.16], 0.02, 0x7c9a8c);
  hoop(p.near, 0.1, -0.04, 0.24, 0.16, 0x7c9a8c);
};
const pots: Thing = (p, r) => {
  for (let i = 0; i < 3; i++) {
    p.near.cyl(0.11 - i * 0.012, 0.075, 0.17, i * 0.24, 0, 0.15, 0xa8603f, {}, 8);
    if (r() < 0.6) p.near.cone(0.1, 0.3, i * 0.24, 0.15, 0.15, 0x2c5b38, {}, 6);
  }
};
export const cat: Thing = (p, r) => catShape(p.near, [0x26232a, 0xb8692f, 0xd9d2c6, 0x6b6468][Math.floor(r() * 4)]!);
/** Sitzende Katze, schaut nach +z */
export function catShape(g: Geo, c: number): void {
  g.ball(0.1, 0, 0.1, 0.15, c, { sy: 1.3, snow: 0 }, 7);
  g.ball(0.072, 0, 0.29, 0.18, c, { snow: 0 }, 7);
  for (const s of [-1, 1]) g.cone(0.03, 0.06, s * 0.042, 0.33, 0.17, c, { snow: 0 }, 4), bulb(g, 0.012, s * 0.028, 0.3, 0.245, 0xd9b23a, 0.4);
  rod(g, [0.08, 0.03, 0.12], [0.2, 0.03, 0.22], 0.022, c, { snow: 0 });
}
const milk: Thing = (p) => {
  p.near.box(0.3, 0.12, 0.2, 0, 0, 0.15, 0x7a7f86, METALL);
  for (const x of [-0.08, 0.08]) p.near.cyl(0.03, 0.045, 0.22, x, 0.03, 0.15, 0xf2f0ea, { snow: 0 }, 7);
};
const gnome: Thing = (p) => {
  p.near.cyl(0.07, 0.11, 0.2, 0, 0, 0.17, 0x44607a, { snow: 0 }, 7);
  p.near.ball(0.07, 0, 0.25, 0.17, 0xe3b48f, { snow: 0 }, 7);
  p.near.cone(0.06, -0.15, 0, 0.22, 0.2, 0xf0ece2, { snow: 0 }, 6);
  p.near.cone(0.085, 0.24, 0, 0.29, 0.16, 0xb5342f, { snow: 0.5 }, 7);
};
const woodpile = (w: number, rows: number): Thing => (p, r) => {
  const g = p.near, n = Math.round(w / 0.16);
  p.trim.box(w, rows * 0.14 - 0.05, 0.26, 0, 0.05, 0.14, 0x6b4a32, { snow: 0 });
  for (let y = 0; y < rows; y++) for (let i = 0; i < n - (y % 2); i++) g.cyl(0.078, 0.078, 0.06, ((i + 0.5 + (y % 2) / 2) / n - 0.5) * w, 0.1 + y * 0.14, 0.287, [0xc9a06a, 0xb98a54, 0xd4b080][Math.floor(r() * 3)]!, { rx: Math.PI / 2, snow: 0 }, 6);
  p.trim.box(w + 0.16, 0.05, 0.42, 0, rows * 0.14 + 0.06, 0.18, 0x5a4636, { rx: 0.1, snow: 1 });
  p.trim.box(w + 0.08, 0.09, 0.36, 0, rows * 0.14 + 0.1, 0.18, SNOW, { rx: 0.1 });
};
const bench: Thing = (p, r) => {
  const c = [0x4c6a54, 0x7a3f38, WOOD][Math.floor(r() * 3)]!;
  p.trim.box(1.15, 0.06, 0.3, 0, 0.36, 0.18, c, HOLZ);
  p.trim.box(1.15, 0.22, 0.04, 0, 0.52, 0.038, c, HOLZ);
  for (const s of [-0.48, 0.48]) p.near.box(0.07, 0.38, 0.26, s, 0, 0.17, IRON, { snow: 0 });
};
const DOORSTEP: Record<Folk, readonly Thing[]> = {
  kinder: [sled, boots(3), sled], garten: [can, pots, gnome], ski: [skis, boots(2), shovel], katze: [cat, milk, broom], werkstatt: [woodpile(0.8, 5), shovel, boots(1)], ordnung: [broom, shovel, boots(2)], vögel: [bench, milk, pots],
};

export function letterbox(p: Pen, x: number, y: number, c: number): void {
  p.trim.box(0.23, 0.3, 0.12, x, y, 0.065, c, METALL);
  p.near.box(0.17, 0.025, 0.01, x, y + 0.2, 0.125, 0x1d1b1a, { snow: 0 });
  p.near.box(0.11, 0.14, 0.012, x + 0.03, y + 0.2, 0.1, 0xf4ecd8, { rz: 0.12, snow: 0 });
}
/** Hausnummer aus Segmenten auf blauem Schild */
function number(p: Pen, n: number, x: number, y: number, high = 0.24): void {
  const SEG = ['1110111', '0010010', '1011101', '1011011', '0111010', '1101011', '1101111', '1010010', '1111111', '1111011'], s = String(n), g = p.near, k = high / 0.24;
  plate(g, (0.13 * s.length + 0.08) * k, high, 0.02, x, y, 0, 0x2f4a6a, METALL);
  [...s].forEach((d, i) => {
    const cx = x + (i - (s.length - 1) / 2) * 0.12 * k, m = SEG[+d]!, H = (yy: number) => plate(g, 0.07 * k, 0.016, 0.008, cx, y + yy * k, 0.02, 0xf4f0e6, { snow: 0 }), V = (dx: number, yy: number) => plate(g, 0.016, 0.075 * k, 0.008, cx + dx * k, y + yy * k, 0.02, 0xf4f0e6, { snow: 0 });
    if (m[0] === '1') H(0.185);
    if (m[1] === '1') V(-0.03, 0.115);
    if (m[2] === '1') V(0.03, 0.115);
    if (m[3] === '1') H(0.11);
    if (m[4] === '1') V(-0.03, 0.04);
    if (m[5] === '1') V(0.03, 0.04);
    if (m[6] === '1') H(0.035);
  });
}

/** Vor dem Haus, dicht an der Wand. Rechts der Tür bleibt der Platz für Päckchen frei. */
export function doorstep(p: Pen, l: Look, F: Frame, r: Rng): void {
  const S = F.w, role = p.h.role;
  p.at(0, 0, F.front(0), 0, () => {
    // Neben der Ladentür ist kein Platz, dort sitzt sie über dem Türrahmen; die Bäckerei trägt dort ihr Schild
    const no = (p.h.id * 2) % 98 + 1;
    if (l.shop) number(p, no, 0, 1.8, 0.17);
    else if (role !== 'bäckerei') number(p, no, -0.72, 1.36);
    if (role !== 'post') letterbox(p, -0.72, 0.84, shade(l.doorC, 1.15));
    if (role === 'gasthof' || role === 'post' || role === 'bäckerei' || role === 'schule' || role === 'club') return;
    if (l.shop) return void p.at(-0.95, 0, 0.12, 0, () => (l.shop === 'uhren' ? shopCat : l.folk === 'katze' || l.folk === 'ordnung' ? cat : l.folk === 'garten' ? pots : broom)(p, r));
    const things = DOORSTEP[l.folk], xs = [-1.32, Math.min(S / 2 - 0.45, 1.45), -Math.min(S / 2 - 0.4, 2.2)];
    things.forEach((t, i) => {
      // Wo an schmalen Häusern der Platz fehlt, lehnt das dritte Ding vor dem ersten.
      p.at(xs[i]!, 0.0, i === 2 ? 0.12 : 0.09, 0, () => t(p, r));
    });
  });
}

/* --------------------------------------------------------------- Hof */

const snowman: Thing = (p) => {
  const g = p.near;
  p.trim.ball(0.34, 0, 0.26, 0, 0xeaf0f8, {}, 9);
  p.trim.ball(0.23, 0, 0.7, 0, 0xeaf0f8, {}, 8);
  g.ball(0.17, 0, 1, 0, 0xeaf0f8, {}, 8);
  g.cone(0.035, 0.2, 0, 0.9, 0.24, 0xe07a2a, { rx: Math.PI / 2, snow: 0 }, 5);
  for (const s of [-1, 1]) rod(g, [s * 0.2, 0.75, 0], [s * 0.48, 0.95, 0.05], 0.015, 0x4a3426, { snow: 0 }), bulb(g, 0.02, s * 0.06, 1.05, 0.16, 0x1b1512, 0);
  g.cyl(0.19, 0.19, 0.03, 0, 1.12, 0, 0x44607a, {}, 9);
  g.cyl(0.11, 0.12, 0.16, 0, 1.14, 0, 0x44607a, {}, 9);
};
const washing: Thing = (p, r) => {
  for (const s of [-1, 1]) {
    p.trim.cyl(0.035, 0.045, 1.3, s * 0.8, 0, 0, 0xcfc7b6, {}, 6);
    p.near.box(0.05, 0.05, 0.4, s * 0.8, 1.24, 0, 0xcfc7b6, HOLZ);
  }
  rod(p.near, [-0.8, 1.27, 0], [0.8, 1.27, 0], 0.008, 0xe6e2d8, { snow: 0 });
  // Steif gefrorene Wäsche: eine Hose, ein Hemd, Socken
  const c = [0x44607a, 0xb5342f, 0xefe6d2, 0xd0a23e, 0x4c6a54], k = () => c[Math.floor(r() * 5)]!;
  const a = k(), b = k();
  for (const s of [-1, 1]) p.near.box(0.13, 0.52, 0.03, -0.48 + s * 0.08, 0.72, 0.03 + s * 0.02, a, { rz: s * 0.06, snow: 0 });
  p.near.box(0.36, 0.42, 0.03, 0.05, 0.82, 0, b, { snow: 0 });
  p.near.box(0.7, 0.12, 0.028, 0.05, 1.08, 0, b, { snow: 0 });
  for (let i = 0; i < 2; i++) p.near.box(0.09, 0.22, 0.03, 0.52 + i * 0.13, 1.02, 0, k(), { snow: 0 });
};
const feeder: Thing = (p) => {
  p.trim.cyl(0.03, 0.04, 1.05, 0, 0, 0, WOOD, {}, 6);
  p.trim.box(0.5, 0.04, 0.4, 0, 1.05, 0, WOOD, { snow: 0 });
  for (const s of [-1, 1]) for (const k of [-1, 1]) p.near.box(0.03, 0.24, 0.03, s * 0.18, 1.08, k * 0.13, WOOD, { snow: 0 });
  p.trim.roof(0.6, 0.2, 0.52, 0, 1.3, 0, 0x7a3f38, { snow: 0 });
  p.trim.roof(0.54, 0.2, 0.46, 0, 1.35, 0, SNOW);
  for (const [x, z, c] of [[0.08, 0.05, 0xb5442f], [-0.12, -0.04, 0x4a5a6a]] as const) {
    p.near.ball(0.045, x, 1.13, z, c, { sz: 1.4, snow: 0 }, 6);
    p.near.ball(0.03, x, 1.18, z + 0.05, 0x3a3230, { snow: 0 }, 5);
  }
};
const chopping: Thing = (p, r) => {
  p.trim.cyl(0.2, 0.23, 0.36, 0, 0, 0, 0x9a7048, {}, 8);
  rod(p.near, [0.02, 0.4, 0], [0.36, 0.72, 0.06], 0.02, 0xc9a06a);
  p.near.box(0.05, 0.13, 0.18, 0, 0.35, 0, 0x8d959c, { rz: 0.5, snow: 0 });
  for (let i = 0; i < 6; i++) p.near.cyl(0.05, 0.06, 0.3, Math.cos(i * 1.3) * 0.42, 0.04, Math.sin(i * 1.3) * 0.4, 0xc9a06a, { rz: Math.PI / 2, ry: r() * 3 }, 5);
};
const beds: Thing = (p, r) => {
  p.trim.box(1.3, 0.17, 0.62, 0, 0, 0, 0x6e4a2e, HOLZ);
  for (let i = 0; i < 6; i++) p.near.ball(0.11, -0.5 + i * 0.2, 0.2, i % 2 ? 0.13 : -0.13, r() < 0.5 ? 0x5d7f52 : 0x6b5a7c, { sy: 0.8 }, 5);
  rod(p.near, [-0.55, 0.1, 0], [-0.55, 0.62, 0], 0.015, WOOD);
  p.near.box(0.2, 0.13, 0.015, -0.55, 0.5, 0.02, 0xefe6d2);
};
const shrub: Thing = (p, r) => {
  const n = 4 + Math.floor(r() * 2);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    rod(p.trim, [Math.cos(a) * 0.06, 0, Math.sin(a) * 0.06], [Math.cos(a) * 0.34, 0.75 + r() * 0.3, Math.sin(a) * 0.34], 0.018, 0x5a4636);
    for (let k = 0; k < 2; k++) bulb(p.near, 0.03, Math.cos(a) * (0.2 + k * 0.1), 0.48 + k * 0.22, Math.sin(a) * (0.2 + k * 0.1), 0xb5342f, 0);
  }
  p.trim.ball(0.2, 0, 0.05, 0, SNOW, { sy: 0.4 }, 7);
};
const swing: Thing = (p) => {
  for (const s of [-1, 1]) for (const k of [-1, 1]) rod(p.trim, [s * 0.75, 0, k * 0.4], [s * 0.6, 1.5, 0], 0.035, 0x9b3b2f);
  rod(p.trim, [-0.68, 1.5, 0], [0.68, 1.5, 0], 0.035, 0x9b3b2f);
  for (const s of [-1, 1]) rod(p.near, [s * 0.17, 0.42, 0.05], [s * 0.17, 1.5, 0], 0.01, 0x8a8074, { snow: 0 });
  p.near.box(0.42, 0.035, 0.17, 0, 0.4, 0.05, WOOD);
};
const shed: Thing = (p, r) => {
  const c = [0x7a5a3e, 0x7f3b33, 0x5f7468][Math.floor(r() * 3)]!;
  p.form.box(1.15, 1.25, 0.8, 0, -0.1, 0, c, HOLZ);
  roofFace(p, { ry: 0, y0: 1.08, z0: 0.56, y1: 1.5, z1: -0.5, half: [[0, 0.68], [1, 0.68]] }, 0x55504f, r, { from: 0.03, rag: 0.05, thick: 0.13, inset: 0.03 }, 0.5);
  for (const s of [-1, 1]) p.trim.box(0.05, 1.45 - 0.2, 0.05, s * 0.553, 0, 0.41, shade(c, 0.7), { snow: 0 });
  p.trim.box(0.5, 0.92, 0.04, -0.15, 0.05, 0.41, shade(c, 1.25), { snow: 0 });
  p.near.box(0.13, 0.13, 0.02, -0.15, 0.68, 0.435, 0x2c2622, { rz: Math.PI / 4, snow: 0 });
};
const YARD: Record<Folk, readonly Thing[]> = {
  kinder: [snowman, swing, shrub, washing], garten: [beds, shrub, shed, beds], ski: [chopping, shed, feeder, shrub], katze: [washing, shrub, feeder, beds], werkstatt: [shed, chopping, washing, shrub], ordnung: [washing, shed, shrub, beds], vögel: [feeder, shrub, beds, feeder],
};

type Area = { x0: number; x1: number; z0: number; z1: number };
/** Hof, Vorgarten und was an den Seitenwänden lehnt; nur auf freiem Boden. */
export function yard(p: Pen, l: Look, F: Frame, site: Site, r: Rng): void {
  // Den Schulhof zeichnet das Areal post-schule
  if (p.h.role === 'schule') return;
  const h = p.h, X = F.w / 2, Z = F.d / 2;
  const world = (x: number, z: number): [number, number] => [h.x + x * Math.cos(h.ry) + z * Math.sin(h.ry), h.z - x * Math.sin(h.ry) + z * Math.cos(h.ry)];
  const free = (a: Area) => {
    const nx = Math.ceil((a.x1 - a.x0) / 0.35), nz = Math.ceil((a.z1 - a.z0) / 0.35);
    for (let i = 0; i <= nx; i++)
      for (let k = 0; k <= nz; k++) {
        const x = a.x0 + ((a.x1 - a.x0) * i) / nx, z = a.z0 + ((a.z1 - a.z0) * k) / nz;
        if (Math.abs(x) < X + 0.05 && Math.abs(z) < Z + 0.05) continue;
        const [wx, wz] = world(x, z);
        if (site.use(wx, wz) !== 'frei' || Math.abs(site.ground(wx, wz) - h.y) > 0.6) return false;
      }
    return true;
  };
  const down = (x: number, z: number) => site.ground(...world(x, z)) - h.y;
  const put = (x: number, z: number, ry: number, t: Thing) => p.at(x, down(x, z), z, ry, () => t(p, r));
  const kind = h.style === 'holz' ? 'latten' : h.style === 'putz' ? (r() < 0.5 ? 'eisen' : 'hecke') : h.style === 'backstein' ? 'mauer' : 'jäger';
  const col = kind === 'latten' ? l.trimC : kind === 'jäger' ? 0x7a5a3e : IRON;
  // Zäune von Nachbarn teilen sich manchmal einen Pfosten; darum ist jede Art anders stark und anders hoch.
  const [thick, over] = kind === 'eisen' ? [0.07, 0.07] : kind === 'jäger' ? [0.09, 0.105] : [0.08, 0.075];
  const fence = (ax: number, az: number, bx: number, bz: number, H: number) => {
    const L = Math.hypot(bx - ax, bz - az);
    if (L < 0.5) return;
    const n = Math.max(1, Math.round(L / 1.15)), ry = Math.atan2(-(bz - az), bx - ax), s = L / n;
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n, x = ax + (bx - ax) * u, z = az + (bz - az) * u;
      p.at(x, down(x, z), z, ry, () => {
        if (kind === 'hecke') {
          p.trim.box(s + 0.02, H, 0.31, 0, -0.05, 0, 0x34543c, { snow: 1 });
          p.trim.box(s + 0.03, 0.1, 0.35, 0, H - 0.07, 0, SNOW, DECKE);
          return;
        }
        if (kind === 'mauer') {
          p.trim.box(s + 0.01, H * 0.72, 0.18, 0, -0.1, 0, shade(l.wall, 0.95), {});
          p.trim.box(s + 0.01, 0.07, 0.26, 0, H * 0.72 - 0.1, 0, l.trimC, STEIN);
          p.trim.box(s + 0.01, 0.08, 0.22, 0, H * 0.72 - 0.03, 0, SNOW, DECKE);
          if (i % 2 === 0) p.trim.box(0.24, H, 0.24, -s / 2, -0.1, 0, shade(l.wall, 0.86), {});
          return;
        }
        p.trim.box(thick, H + over, thick, -s / 2, -0.1, 0, col, HOLZ);
        if (i === n - 1) p.trim.box(thick, H + over, thick, s / 2, -0.1, 0, col, HOLZ);
        if (kind === 'jäger') {
          for (const q of [-1, 1]) rod(p.trim, [(-s / 2) * q, 0.06, 0], [(s / 2) * q, H - 0.08, 0.02 * q], 0.025, col);
          rod(p.trim, [-s / 2, H - 0.06, 0], [s / 2, H - 0.06, 0], 0.03, col);
          return;
        }
        for (const y of [H * 0.25, H * 0.7]) p.trim.box(s, 0.05, 0.034, 0, y, 0, col, HOLZ);
        const k = Math.round(s / (kind === 'eisen' ? 0.13 : 0.19));
        for (let j = 0; j < k; j++) {
          const v = ((j + 0.5) / k - 0.5) * s;
          if (kind === 'eisen') p.near.box(0.022, H, 0.022, v, 0, 0, col, { snow: 0 });
          else p.near.box(0.11, H - 0.04, 0.025, v, 0.03, 0.025, col, HOLZ);
        }
      });
    }
  };

  // Vorgarten beiderseits des Wegs
  const V = l.yard.vorn;
  if (V > 0.95 && !l.shop && h.role !== 'post') {
    const z1 = Z + Math.min(V, 1.7) - 0.14, gate = l.porch ? 1.05 : 0.85;
    for (const [a, b] of [[-X + 0.05, -gate], [gate + 0.35, X - 0.05]] as const) {
      if (!free({ x0: a, x1: b, z0: Z + 0.3, z1 })) continue;
      fence(a, z1, b, z1, 0.5);
      const m = (a + b) / 2;
      put(m, z1 - 0.36, 0, r() < 0.5 ? shrub : (q) => q.near.cone(0.24, 0.75, 0, 0, 0, 0x2c5b38, {}, 8));
    }
  }
  // Größter freier Hof hinter dem Haus, wenn möglich um die Seiten herum
  const deep = Math.min(l.yard.hinten, 2.4) - 0.1;
  let back: Area | null = null;
  if (deep > 1) {
    for (const [L, R] of [[1.5, 1.5], [1.5, 0], [0, 1.5], [0, 0]] as const) {
      const a = { x0: -X - Math.min(L, l.yard.links - 0.1), x1: X + Math.min(R, l.yard.rechts - 0.1), z0: -Z - deep, z1: Math.min(Z - 1, -Z + 2.4) };
      if ((L && a.x0 > -X - 0.8) || (R && a.x1 < X + 0.8)) continue;
      if (L === 0) a.x0 = -X;
      if (R === 0) a.x1 = X;
      if (free({ ...a, z1: L || R ? a.z1 : -Z })) {
        back = a;
        break;
      }
    }
  }
  if (back) {
    const { x0, x1, z0, z1 } = back, H = 0.62;
    fence(x0, z0, x1, z0, H);
    if (x0 < -X) fence(x0, z1, x0, z0, H), fence(-X, z1, x0, z1, H);
    else fence(-X + 0.055, -Z, -X + 0.055, z0, H);
    if (x1 > X) fence(x1, z0, x1, z1, H), fence(x1, z1, X + 0.1, z1, H);
    else fence(X - 0.055, z0, X - 0.055, -Z, H);
    const list = YARD[l.folk], n = Math.max(2, Math.min(list.length, Math.floor((x1 - x0) / 1.7)));
    for (let i = 0; i < n; i++) put(x0 + ((i + 0.5) / n) * (x1 - x0), -Z - Math.min(deep - 0.55, deep * 0.55), (r() - 0.5) * 0.3, list[i]!);
  }
  // An den Seitenwänden
  for (const [s, side] of [[-1, 'links'], [1, 'rechts']] as const) {
    if (l.yard[side] < 0.6 || h.role === 'post') continue;
    const u = r();
    p.at(s * X, 0, 0.1, (s * Math.PI) / 2, () => {
      p.at(0, 0, 0.09, 0, () => {
        if (u < 0.45 || h.role === 'chalet' || h.role === 'hütte') woodpile(1.5, 5)(p, r);
        else if (u < 0.65) {
          p.near.cyl(0.22, 0.19, 0.6, -0.7 * s, 0, 0.24, 0x6e4a2e, {}, 9);
          for (const y of [0.12, 0.42]) p.near.cyl(0.225, 0.22, 0.04, -0.7 * s, y, 0.24, 0x55585f, { snow: 0 }, 9);
          p.near.cyl(0.19, 0.19, 0.03, -0.7 * s, 0.577, 0.24, 0xbfd6e6, {}, 9);
        } else if (u < 0.82) {
          for (const k of [-1, 1]) rod(p.trim, [k * 0.17, 0, 0.32], [k * 0.15, 2.1, 0.02], 0.022, 0xb08a52);
          for (let i = 0; i < 7; i++) rod(p.near, [-0.16, 0.25 + i * 0.27, 0.29 - i * 0.038], [0.16, 0.25 + i * 0.27, 0.29 - i * 0.038], 0.015, 0xb08a52);
        } else bench(p, r);
      });
    });
  }
}
export { bench, sled };

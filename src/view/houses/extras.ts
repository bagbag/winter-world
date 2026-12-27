/** Anbauten: Erker, Eckturm, Balkon, Loggia, Laden, Vorbau, Zwerchhaus. Rahmen ist die Hausmitte. */
import type { Rng } from '../../core/math.ts';
import { KIND } from '../windows.ts';
import { type Frame, NICHE, drawWall, floorBase, floorTop, lantern, shade, sprigBox, timberFloor } from './facade.ts';
import type { Look, Trade } from './look.ts';
import { DECKE, HOLZ, METALL, type Pen, STEIN, bulb, cave, hoop, plate, strut, rod } from './pen.ts';
import { archShape, slabShape } from './shapes.ts';
import { dormer, icicles, littleRoof, roofFace } from './roof.ts';

const SNOW = 0xe6edf6, IRON = 0x2b2f33;

/** Platz, den ein Anbau in der Vorderwand eines Stockwerks belegt */
export function claims(l: Look, F: Frame, f: number): [number, number][] {
  if (f === 0) return [];
  if (l.bay === 'erker' && f >= 1) return [[-0.98, 0.98]];
  if (l.bay === 'balkon' && f === 1) return [[-0.95, 0.95]];
  if (l.bay === 'loggia' && f === F.floors - 1) return [[-1.2, 1.2]];
  if (l.bay === 'turm') return [l.hand > 0 ? [F.w / 2 - 1.05, F.w] : [-F.w, -F.w / 2 + 1.05]];
  return [];
}

export function erker(p: Pen, l: Look, F: Frame, r: Rng): void {
  const w = 1.7, z0 = F.front(1), D = 0.52, y0 = floorBase(F, 1) + 0.24, last = F.floors - 1, y1 = floorTop(F, last) - 0.34, style = p.h.style;
  const c = style === 'fachwerk' ? l.wall : style === 'backstein' ? shade(l.wall, 1.08) : shade(l.wall, 1.08);
  const plain = { ...l, shutters: false };
  p.at(0, 0, z0, 0, () => {
    const holes = (xs: readonly number[], ww: number) => Array.from({ length: last }, (_, i) => xs.map((x) => ({ x, y: floorBase(F, i + 1) + 0.62, w: ww, h: 1, as: 'fenster' as const, kind: KIND.zufall, wing: [0, 0] as const }))).flat();
    p.at(0, 0, D, 0, () => {
      const list = holes([-0.36, 0.36], 0.56);
      drawWall(p, plain, [[-w / 2, y0], [w / 2, y0], [w / 2, y1], [-w / 2, y1]], list, c, r, { plain: true });
      if (style === 'fachwerk') for (let i = 0; i < last; i++) timberFloor(p, l, w, i ? floorBase(F, i + 1) : y0, i === last - 1 ? y1 : floorBase(F, i + 2), list.slice(i * 2, i * 2 + 2), true);
      else for (let i = 0; i < last; i++) plate(p.trim, w - 0.2, 0.3, 0.03, 0, floorBase(F, i + 1) + 0.2 + (i ? 0 : 0.1), 0, l.trimC, STEIN);
    });
    for (const s of [-1, 1])
      p.at((s * w) / 2, 0, D / 2, (s * Math.PI) / 2, () => {
        const list = holes([0], 0.28);
        drawWall(p, plain, [[-D / 2, y0], [D / 2, y0], [D / 2, y1], [-D / 2, y1]], list, c, r, { plain: true });
      });
    p.form.box(w - 0.24, y1 - y0, D - 0.2, 0, y0, D / 2 - 0.12, 0x2c2622, { snow: 0 });
    // Fuß: abgestufte Konsole
    for (const [k, dw, dd] of [[0.1, 0.1, 0.06], [0.22, -0.2, -0.12], [0.34, -0.56, -0.28]] as const) p.form.box(w + dw, 0.12, D + dd, 0, y0 - k, (D + dd) / 2, l.trimC, { snow: 0.3 });
    p.trim.box(w + 0.12, 0.1, D + 0.08, 0, y1 - 0.06, (D + 0.08) / 2, l.trimC, STEIN);
    // Haube: vorn und an den Seiten abgewalmt
    const e = 0.12, up = 0.62;
    const snow = { from: 0.02, rag: 0.04, thick: 0.1, inset: 0.02, cell: 0.4 };
    roofFace(p, { ry: 0, y0: y1, z0: D + e, y1: y1 + up, z1: 0.02, half: [[0, w / 2 + e], [1, 0.3]] }, l.roofC, r, snow, 0.24);
    for (const s of [-1, 1]) roofFace(p, { ry: (s * Math.PI) / 2, y0: y1, z0: w / 2 + e, y1: y1 + up, z1: 0.3, half: [[0, D + e], [1, 0.02]] }, l.roofC, r, snow, 0.24);
    icicles(p, -w / 2, w / 2, y1 - 0.03, D + e - 0.02, r, 3);
  });
}

export function turret(p: Pen, l: Look, F: Frame, r: Rng): void {
  const R = 0.86, s = l.hand, x = s * (F.w / 2 - 0.2), z = F.front(F.floors - 1) - 0.2, y0 = floorBase(F, 1) + 0.12, y1 = F.top + 0.75, c = shade(l.wall, 1.05), a = R * Math.cos(Math.PI / 8), turn = { ry: Math.PI / 8 };
  p.at(x, 0, z, 0, () => {
    p.form.cyl(R, R, y1 - y0, 0, y0, 0, c, turn, 8);
    const foot = l.shop ? 0.32 : 0.72;
    p.form.cyl(R + 0.06, l.shop ? 0.45 : 0.24, foot, 0, y0 - foot, 0, l.trimC, { ...turn, snow: 0 }, 8);
    for (const y of [y0 - 0.02, y1 - 0.12]) p.trim.cyl(R + 0.07, R + 0.07, 0.13, 0, y, 0, l.trimC, { ...turn, snow: 0.4 }, 8);
    for (let f = 1; f < F.floors; f++)
      for (const k of [0, 1, 2])
        p.at(0, 0, 0, (s * k * Math.PI) / 4, () => {
          const y = floorBase(F, f) + 0.62;
          p.win(0, y + 0.52, a + 0.03, 0.44, 1.04, KIND.zufall, r());
          for (const q of [-1, 1]) plate(p.trim, 0.07, 1.16, 0.07, q * 0.255, y - 0.06, a, l.trimC, HOLZ);
          plate(p.trim, 0.62, 0.08, 0.12, 0, y - 0.09, a, l.trimC, STEIN);
          plate(p.trim, 0.62, 0.08, 0.1, 0, y + 1.05, a, l.trimC, STEIN);
        });
    // Kleine Luken unter der Haube
    for (const k of [0, 1, 2]) p.at(0, 0, 0, (s * k * Math.PI) / 4, () => p.win(0, y1 - 0.42, a + 0.02, 0.28, 0.34, KIND.regal, r()));
    p.form.cyl(R * 0.6, R + 0.2, 0.55, 0, y1, 0, l.roofC, { ...turn, snow: 0 }, 8);
    p.form.cone(R * 0.6, 1.75, 0, y1 + 0.55, 0, l.roofC, { ...turn, snow: 0 }, 8);
    p.form.cyl(R * 0.6, R + 0.08, 0.5, 0, y1 + 0.12, 0, SNOW, { ...turn, ...DECKE }, 8);
    p.form.cone(R * 0.5, 1.4, 0, y1 + 0.75, 0.0, SNOW, { ...turn, ...DECKE }, 8);
    p.form.cyl(0.03, 0.04, 0.6, 0, y1 + 2.1, 0, 0xc9a24a, METALL, 5);
    p.form.ball(0.11, 0, y1 + 2.42, 0, 0xc9a24a, { snow: 0 }, 6);
    p.trim.box(0.5, 0.18, 0.03, s * 0.22, y1 + 2.52, 0, 0xc9a24a, { snow: 0 });
  });
}

/** Geländer zwischen x0 und x1 in der Ebene z */
function railing(p: Pen, x0: number, x1: number, y: number, z: number, h: number, c: number, wood: boolean): void {
  const w = x1 - x0, m = (x0 + x1) / 2;
  p.trim.box(w, 0.07, 0.09, m, y + h, z, c, HOLZ);
  p.trim.box(w, 0.05, 0.06, m, y + 0.06, z, c, { snow: 0 });
  const n = Math.max(1, Math.round(w / (wood ? 0.16 : 0.13)));
  for (let i = 0; i <= n; i++) {
    const x = x0 + (w * i) / n;
    if (wood) p.trim.box(0.11, h - 0.1, 0.03, x, y + 0.08, z, c, { snow: 0 });
    else p.near.box(0.025, h - 0.1, 0.025, x, y + 0.08, z, c, { snow: 0 });
  }
  if (!wood) for (const x of [x0, m, x1]) p.trim.box(0.05, h + 0.05, 0.05, x, y, z, c, { snow: 0 });
}
export function balcony(p: Pen, l: Look, F: Frame, r: Rng): void {
  const chalet = p.h.role === 'chalet', wood = p.h.style === 'holz' || p.h.style === 'fachwerk', w = chalet ? F.w - 0.3 : 2.1, D = chalet ? 0.62 : 0.66, y = floorBase(F, 1) + 0.04;
  const c = wood ? (chalet ? l.timber : p.h.style === 'holz' ? l.trimC : l.timber) : IRON;
  p.at(0, 0, F.front(1), 0, () => {
    p.form.box(w, 0.12, D, 0, y, D / 2, wood ? shade(l.timber, 1.2) : l.trimC, STEIN);
    for (const x of chalet ? [-1.7, -0.6, 0.6, 1.7] : [-0.8, 0.8]) rod(p.trim, [x, y - 0.42, 0.03], [x, y, D - 0.12], 0.055, wood ? l.timber : l.trimC, { snow: 0 });
    railing(p, -w / 2 + 0.05, w / 2 - 0.05, y + 0.12, D - 0.06, chalet ? 0.62 : 0.68, c, wood);
    for (const s of [-1, 1]) p.at((s * (w - 0.1)) / 2, 0, D / 2, Math.PI / 2, () => railing(p, -D / 2 + 0.06, D / 2 - 0.08, y + 0.12, 0, chalet ? 0.62 : 0.68, c, wood));
    p.form.box(w - 0.1, 0.07, 0.12, 0, y + 0.19 + (chalet ? 0.62 : 0.68), D - 0.06, SNOW, DECKE);
    // Etwas Leben: Tännchen, Decke oder Kiste
    const k = r();
    if (k < 0.4) {
      p.near.cyl(0.13, 0.1, 0.18, -w / 2 + 0.34, y + 0.12, 0.3, 0x9a5236, {}, 7);
      p.near.cone(0.24, 0.62, -w / 2 + 0.34, y + 0.28, 0.3, 0x2c5b38, {}, 7);
      for (let i = 0; i < 4; i++) bulb(p.near, 0.03, -w / 2 + 0.34 + Math.cos(i * 1.7) * 0.16, y + 0.42 + i * 0.07, 0.3 + Math.sin(i * 1.7) * 0.16, 0xffb765);
    } else if (k < 0.7) {
      p.near.box(0.5, 0.5, 0.03, w / 2 - 0.55, y + 0.36, D - 0.005, [0xb5342f, 0x44607a, 0xc9a24a][Math.floor(r() * 3)]!, { snow: 0 });
      for (const v of [0.46, 0.7]) p.near.box(0.5, 0.05, 0.032, w / 2 - 0.55, y + v, D - 0.004, 0xefe6d2, { snow: 0 });
    } else sprigBox(p, 0, y + 0.55, 0.8, r);
  });
}
export function loggia(p: Pen, l: Look, F: Frame, r: Rng): void {
  const f = F.floors - 1, y = floorBase(F, f) + 0.12, w = 2.1, h = 1.5;
  p.at(0, 0, F.front(f), 0, () => {
    cave(p.form, w, h, NICHE, 0, y, 0, shade(l.wall, 1.12));
    p.win(-0.42, y + 0.68, -NICHE + 0.03, 0.72, 1.3, KIND.zufall, r());
    p.win(0.45, y + 0.86, -NICHE + 0.03, 0.72, 0.92, KIND.zufall, r());
    for (const s of [-1, 1]) p.trim.cyl(0.08, 0.1, h, s * 0.36, y, -0.07, l.trimC, { snow: 0 }, 7);
    plate(p.trim, w + 0.2, 0.52, 0.06, 0, y - 0.1, -0.03, l.trimC, STEIN);
    p.trim.box(w + 0.26, 0.08, 0.22, 0, y + 0.42, 0, l.trimC, STEIN);
    p.trim.add(archTop(w), 0, y + h, 0, 1, 1, 1, l.trimC, { snow: 0.3 });
    // Klappstuhl mit Decke
    p.near.box(0.3, 0.05, 0.26, 0.72, y + 0.34, -0.26, 0x8a6a48, { snow: 0 });
    p.near.box(0.3, 0.42, 0.04, 0.72, y + 0.36, -0.4, 0xb5342f, { snow: 0, rx: -0.15 });
    sprigBox(p, 0, y + 0.44, 0.9, r);
  });
}
const archTop = (w: number) => archShape(w + 0.2, 0.16, 0.14, 0.06);

/** Zwerchhaus: Giebel über der Vorderwand eines traufständigen Hauses */
export function crossGable(p: Pen, l: Look, F: Frame, tan: number, r: Rng): void {
  dormer(p, { ...l, trimC: l.trimC }, 0, F.top + 0.1, F.front(F.floors - 1) + 0.04, Math.min(2.5, F.w * 0.4), 1.02, tan, r, true);
}

export function porch(p: Pen, l: Look, F: Frame, r: Rng): void {
  const D = 0.86, y = 1.86;
  p.at(0, 0, F.front(0), 0, () => {
    littleRoof(p, 0, y, -0.02, D + 0.12, 2, 0.62, l.roofC, r, 0.12);
    for (const s of [-1, 1]) {
      p.trim.box(0.1, y - 0.02, 0.1, s * 0.82, 0.02, D - 0.06, l.trimC, HOLZ);
      strut(p.trim, [s * 0.8, 1.45], [s * 0.45, y], 0.08, 0.06, D - 0.09, l.trimC, HOLZ);
      p.trim.box(0.09, 0.09, D, s * 0.82, y - 0.09, D / 2, l.trimC, HOLZ);
    }
    p.trim.box(1.8, 0.1, 0.1, 0, y - 0.09, D - 0.06, l.trimC, HOLZ);
    p.form.add(slabShape([[-0.9, 0], [0.9, 0], [0, 0.54]], 0.04, true), 0, y - 0.02, D - 0.08, 1, 1, 1, l.wall, { snow: 0 });
    lantern(p, 0.62, 1.32, 0);
  });
}

/* ----------------------------------------------------------------- Läden */

const AWNING: Record<Trade, readonly [number, number]> = {
  uhren: [0x38544f, 0xefe6d2], bücher: [0x7a2f2c, 0xefe6d2], hüte: [0x44607a, 0xefe6d2], tee: [0x4c6a54, 0xefe6d2], schlüssel: [0x55504f, 0xd9b45c], blumen: [0x6c7f4c, 0xf0c6c0],
};
/** Auslagen beiderseits der Tür: Scheibe, Sprossen, Ware. `goods` stellt ein Fach voll. */
export function displays(p: Pen, F: Frame, list: readonly { x: number; y: number; w: number; h: number }[], frame: number, goods: (x: number, y: number, w: number, side: number) => void, back: number): void {
  p.at(0, 0, F.front(0), 0, () => {
    for (const q of list) {
      cave(p.form, q.w, q.h, NICHE - 0.02, q.x, q.y, 0, back, { glow: 0.36 });
      plate(p.trim, q.w + 0.24, 0.1, 0.16, q.x, q.y - 0.1, 0, frame, HOLZ);
      plate(p.trim, q.w + 0.24, 0.12, 0.08, q.x, q.y + q.h, 0, frame, HOLZ);
      for (const s of [-1, 1]) plate(p.trim, 0.12, q.h, 0.08, q.x + s * (q.w / 2 + 0.06), q.y, 0, frame, HOLZ);
      plate(p.trim, q.w + 0.24, 0.3, 0.05, q.x, q.y - 0.4, 0, frame, HOLZ);
      for (const k of q.w > 1.2 ? [-1 / 6, 1 / 6] : [0]) p.trim.box(0.035, q.h, 0.03, q.x + k * q.w, q.y, -0.04, frame, { snow: 0 });
      p.trim.box(q.w, 0.035, 0.03, q.x, q.y + q.h * 0.72, -0.04, frame, { snow: 0 });
      goods(q.x, q.y, q.w, Math.sign(q.x));
      for (let i = 0; i < 5; i++) bulb(p.near, 0.028, q.x + ((i + 0.5) / 5 - 0.5) * q.w, q.y + q.h - 0.05, -0.12, 0xffd08a, 4);
      p.near.box(q.w - 0.1, 0.03, 0.18, q.x, q.y + 0.42, -NICHE + 0.12, shade(frame, 1.3), { snow: 0 });
    }
  });
}
export function awning(p: Pen, x: number, y: number, z: number, w: number, d: number, a: number, b: number): void {
  const n = Math.max(3, Math.round(w / 0.28));
  p.at(x, y, z, 0, () => {
    for (let i = 0; i < n; i++) {
      const u = ((i + 0.5) / n - 0.5) * w, c = i % 2 ? b : a;
      p.trim.box(w / n, 0.03, d * 1.12, u, -0.16, d / 2, c, { rx: 0.46, snow: 0.55 });
      p.trim.box(w / n, 0.14, 0.02, u, -0.5 * d - 0.02 - 0.12, d + 0.005, c, { snow: 0 });
    }
    for (const s of [-1, 1]) rod(p.near, [(s * w) / 2, -0.42, 0.02], [(s * w) / 2, -0.3 * d - 0.12, d], 0.015, IRON, { snow: 0 });
  });
}
/** Ausleger: Eisenarm mit einem übergroßen Gegenstand. Ragt über den Gehweg, deshalb über Kopfhöhe. */
export function bracket(p: Pen, x: number, y: number, z: number, reach: number, thing: () => void): void {
  rod(p.trim, [x, y, z], [x, y, z + reach], 0.028, IRON, METALL);
  rod(p.trim, [x, y - 0.4, z], [x, y - 0.03, z + reach * 0.7], 0.018, IRON, { snow: 0 });
  hoop(p.near, 0.09, x, y - 0.12, z + 0.12, IRON, { ry: Math.PI / 2 });
  p.at(x, y, z + reach * 0.72, Math.PI / 2, thing);
}
const GOLD = 0xd0a23e;
export function shop(p: Pen, l: Look, F: Frame, list: readonly { x: number; y: number; w: number; h: number }[], r: Rng): void {
  const kind = l.shop!, n = p.near, [a, b] = AWNING[kind], z = F.front(0), Y = 0.02;
  const many = (x: number, w: number, k: number, fn: (u: number, i: number) => void) => {
    for (let i = 0; i < k; i++) fn(x + ((i + 0.5) / k - 0.5) * (w - 0.1), i);
  };
  const C = [0xb5342f, 0x44607a, 0xd0a23e, 0x3f6b50, 0x8a5a7a];
  displays(p, F, list, a, (x, y, w) => {
    for (const [yy, zz, row] of [[y + Y, -0.2, 0], [y + 0.45, -NICHE + 0.12, 1]] as const) {
      if (kind === 'bücher') many(x, w, Math.round(w * (row ? 12 : 5)), (u, i) => (row ? plate(n, 0.06, 0.2 + ((i * 7) % 4) * 0.025, 0.13, u, yy, zz - 0.06, C[(i * 3 + 1) % 5]!, { snow: 0 }) : plate(n, 0.17, 0.24, 0.03, u, yy, zz, C[i % 5]!, { rx: -0.25, snow: 0 })));
      else if (kind === 'hüte') many(x, w, Math.round(w * 3), (u, i) => {
        n.cyl(0.025, 0.025, 0.14, u, yy, zz, 0x8a6a48, { snow: 0 }, 3);
        n.cyl(0.14, 0.14, 0.02, u, yy + 0.14, zz, C[(i + row) % 5]!, { snow: 0 }, 7);
        n.cyl(0.07, 0.08, 0.1, u, yy + 0.15, zz, C[(i + row) % 5]!, { snow: 0 }, 6);
      });
      else if (kind === 'uhren') many(x, w, Math.round(w * 3), (u, i) => {
        n.box(0.18, 0.24 + (i % 2) * 0.06, 0.08, u, yy, zz, [0x6b4423, 0x8a5a34, 0x43342a][i % 3]!, { snow: 0 });
        n.cyl(0.065, 0.065, 0.02, u, yy + 0.14, zz + 0.05, 0xf7edd4, { rx: Math.PI / 2, snow: 0, glow: 0.3 }, 8);
      });
      else if (kind === 'tee') many(x, w, Math.round(w * (row ? 5 : 3)), (u, i) => {
        if (row) n.cyl(0.07, 0.07, 0.18, u, yy, zz, C[i % 5]!, { snow: 0 }, 7);
        else {
          n.ball(0.1, u, yy + 0.09, zz, [0xefe6d2, 0x44607a, 0x9a5236][i % 3]!, { sy: 0.85, snow: 0 }, 7);
          rod(n, [u + 0.08, yy + 0.08, zz], [u + 0.18, yy + 0.16, zz], 0.018, [0xefe6d2, 0x44607a, 0x9a5236][i % 3]!, { snow: 0 });
        }
      });
      else if (kind === 'schlüssel') many(x, w, Math.round(w * 5), (u, i) => {
        hoop(n, 0.045, u, yy + 0.2, zz, [GOLD, 0x9aa3ab][i % 2]!);
        n.box(0.022, 0.14, 0.014, u, yy + 0.02, zz, [GOLD, 0x9aa3ab][i % 2]!, { snow: 0 });
      });
      else many(x, w, Math.round(w * 3), (u, i) => {
        n.cyl(0.07, 0.05, 0.11, u, yy, zz, 0x9a5236, { snow: 0 }, 7);
        for (let k = 0; k < 4; k++) bulb(n, 0.06, u + Math.cos(k * 1.6) * 0.055, yy + 0.17 + (k % 2) * 0.03, zz + Math.sin(k * 1.6) * 0.05, [0xc22d3a, 0xf0e6e0, 0xd98aa0][i % 3]!, 0);
      });
    }
  }, 0xd9b27a);
  // Unter dem Eckturm hängt die Markise tiefer, damit sie dessen Fuß nicht schneidet
  const turm = l.bay === 'turm';
  for (const q of list) awning(p, q.x, q.y + q.h + (turm ? 0.21 : 0.36), z, q.w + 0.36, 0.52, a, b);
  const either = r() < 0.5 ? -1 : 1, side = turm ? -l.hand : either;
  bracket(p, side * (F.w / 2 - 0.35), floorBase(F, 1) + 0.52, F.front(1), 0.8, () => {
    const t = p.trim;
    if (kind === 'uhren') {
      t.cyl(0.27, 0.27, 0.1, 0, -0.38, 0, 0x6b4423, { rx: Math.PI / 2 }, 12);
      for (const s of [-1, 1]) {
        t.cyl(0.22, 0.22, 0.02, 0, -0.34, s * 0.06, 0xf7edd4, { rx: Math.PI / 2, glow: 0.7, snow: 0 }, 12);
        t.box(0.03, 0.15, 0.012, 0, -0.34, s * 0.075, 0x1d1510, { snow: 0 });
        t.box(0.11, 0.03, 0.012, 0.05, -0.35, s * 0.075, 0x1d1510, { snow: 0 });
      }
    } else if (kind === 'schlüssel') {
      t.torus(0.15, 0.045, 0, -0.24, 0, GOLD, { snow: 0.3 });
      t.box(0.07, 0.42, 0.06, 0, -0.8, 0, GOLD, METALL);
      for (const v of [0, 0.13]) t.box(0.16, 0.06, 0.05, 0.1, -0.78 + v, 0, GOLD, METALL);
    } else if (kind === 'bücher') {
      for (const s of [-1, 1]) t.box(0.3, 0.42, 0.06, s * 0.14, -0.56, 0, 0x7a2f2c, { ry: s * 0.3 }), t.box(0.26, 0.38, 0.05, s * 0.13, -0.54, 0.03, 0xf4ecd8, { ry: s * 0.3, snow: 0 });
    } else if (kind === 'hüte') {
      t.cyl(0.3, 0.3, 0.05, 0, -0.52, 0, 0x26262b, {}, 12);
      t.cyl(0.18, 0.2, 0.34, 0, -0.48, 0, 0x26262b, {}, 12);
      t.cyl(0.207, 0.207, 0.07, 0, -0.45, 0, 0xb5342f, { snow: 0 }, 12);
    } else if (kind === 'tee') {
      t.ball(0.24, 0, -0.38, 0, 0x4c6a54, { sy: 0.85 }, 9);
      rod(t, [0.18, -0.42, 0], [0.42, -0.24, 0], 0.045, 0x4c6a54);
      hoop(t, 0.12, -0.27, -0.36, 0, 0x4c6a54);
      t.ball(0.05, 0, -0.15, 0, GOLD, {}, 6);
    } else {
      for (let k = 0; k < 6; k++) t.ball(0.12, Math.cos(k * 1.05) * 0.17, -0.38 + Math.sin(k * 1.05) * 0.17, 0, 0xc22d3a, { sz: 0.6 }, 6);
      t.ball(0.1, 0, -0.38, 0, GOLD, { sz: 0.8 }, 6);
    }
  });
}

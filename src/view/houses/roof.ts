/** Dächer mit Schneelast, Gauben, Schornsteine, Rinnen. */
import type { Rng } from '../../core/math.ts';
import { KIND } from '../windows.ts';
import { type Frame, REVEAL, drawWall, shade } from './facade.ts';
import type { Look } from './look.ts';
import { DECKE, HOLZ, MAUER, METALL, type Pen, STEIN, ZIEGEL, bulb, plate, strut, rod } from './pen.ts';
import { type Face, type P2, type SnowOpts, coursesShape, icicleShape, onFace, slabShape, snowShape, soffitShape } from './shapes.ts';

const SNOW = 0xe6edf6, ICE = 0xcfe3f2;

export function roofFace(p: Pen, f: Face, color: number, r: Rng, snow: SnowOpts | null, row = 0.34): void {
  p.at(0, 0, 0, f.ry, () => {
    p.form.add(coursesShape(f, row, 0.045), 0, 0, 0, 1, 1, 1, color, ZIEGEL);
    p.form.add(soffitShape(f), 0, 0, 0, 1, 1, 1, shade(color, 0.6), { snow: 0 });
    if (snow) p.form.add(snowShape(f, r, snow), 0, 0, 0, 1, 1, 1, SNOW, DECKE);
  });
}
/** Kleines Satteldach, First entlang z (nach vorn). x, y: Mitte und Traufhöhe; reicht von z0 (hinten) bis z1. */
export function littleRoof(p: Pen, x: number, y: number, z0: number, z1: number, w: number, rise: number, color: number, r: Rng, thick = 0.09): void {
  const half = (z1 - z0) / 2;
  p.at(x, 0, (z0 + z1) / 2, 0, () => {
    for (const ry of [Math.PI / 2, -Math.PI / 2]) roofFace(p, { ry, y0: y, z0: w / 2, y1: y + rise, z1: 0, half: [[0, half], [1, half]] }, color, r, { from: 0.03, rag: 0.05, thick, inset: 0.03, cell: 0.45 }, 0.4);
    // Ortgang
    for (const s of [-1, 1]) strut(p.trim, [(s * w) / 2, y - 0.05], [0, y + rise - 0.05], 0.09, 0.04, half - 0.03, shade(color, 1.25), HOLZ);
  });
}
export function icicles(p: Pen, x0: number, x1: number, y: number, z: number, r: Rng, dense: number): void {
  const n = Math.floor((x1 - x0) * dense);
  for (let i = 0; i < n; i++) {
    const k = r();
    p.trim.add(icicleShape(), x0 + r() * (x1 - x0), y, z, 0.03 + k * 0.02, 0.1 + k * k * 0.42, 0.03 + k * 0.02, ICE, { snow: 0 });
  }
}

/** Umriss einer Giebelwand über der Traufe, Breite S, Firsthöhe RH */
export function gableContour(l: Look, S: number, y: number, RH: number): P2[] {
  const h = S / 2;
  if (l.roof === 'mansard') return [[-h, y], [h, y], [h * 0.74, y + RH * 0.62], [0, y + RH], [-h * 0.74, y + RH * 0.62]];
  if (l.roof === 'krüppel') return [[-h, y], [h, y], [h * 0.4, y + RH * 0.6], [-h * 0.4, y + RH * 0.6]];
  return [[-h, y], [h, y], [0, y + RH]];
}

/** Dach über dem ganzen Haus. Firstrichtung nach `gable`; liefert die Vorderkante für Ketten und den First. */
export function drawRoof(p: Pen, l: Look, F: Frame, r: Rng): { ridge: number; RH: number; eave: number; over: number } {
  const h = p.h, front = F.front(F.floors - 1), depth = front + F.d / 2, mid = (front - F.d / 2) / 2;
  const S = h.gable ? F.w : depth, L = h.gable ? depth : F.w, chalet = h.role === 'chalet';
  const RH = Math.min(S * l.pitch, 4.4), tan = (l.roof === 'mansard' ? (RH * 0.62) / (S * 0.13) : RH / (S / 2));
  const fancy = l.gable !== 'glatt';
  // Überstand richtet sich nach der Luft zum Nachbarn
  const room = (g: number, want: number) => Math.max(0.04, Math.min(want, g / 2 - 0.04));
  const eaveWant = chalet ? 0.55 : l.roof === 'mansard' ? 0.2 : 0.34, rakeWant = fancy ? -0.02 : chalet ? 0.6 : 0.3;
  const side = { a: room(h.gable ? l.gap.rechts : l.gap.vorn, eaveWant), b: room(h.gable ? l.gap.links : l.gap.hinten, eaveWant) };
  const end = fancy ? { a: -0.02, b: -0.02 } : { a: room(h.gable ? l.gap.vorn : l.gap.links, rakeWant), b: room(h.gable ? l.gap.hinten : l.gap.rechts, rakeWant) };
  const y = F.top + 0.06, top = y + RH;
  const amounts: Record<Look['snow'], [SnowOpts, SnowOpts]> = {
    voll: [{ from: 0.09, rag: 0.12, thick: 0.15, inset: 0.1 }, { from: 0.06, rag: 0.12, thick: 0.17, inset: 0.05 }],
    schwer: [{ from: -0.012, rag: 0.06, thick: 0.27, inset: 0.0 }, { from: -0.012, rag: 0.06, thick: 0.25, inset: 0.0 }],
    gerutscht: [{ from: 0.3, rag: 0.3, thick: 0.16, inset: 0.1 }, { from: 0.03, rag: 0.12, thick: 0.15, inset: 0.05 }],
    sonne: [{ from: 0.1, rag: 0.16, thick: 0.13, inset: 0.08 }, { from: 0.42, rag: 0.34, thick: 0.11, inset: 0.14 }],
  };
  const load = amounts[l.snow];
  if (h.seed * 3 % 1 > 0.5) load.reverse();
  // Rahmen: First entlang x. Bei Giebel zur Straße zeigt +x nach vorn.
  p.at(0, 0, mid, h.gable ? -Math.PI / 2 : 0, () => {
    // +z ist hier rechts (Giebel) bzw. vorn (Traufe); +x ist vorn bzw. rechts
    const xa = h.gable ? end.a : end.b, xb = h.gable ? end.b : end.a;
    const hip = l.roof === 'walm' || l.roof === 'krüppel', low = Math.min(side.a, side.b);
    const zs = hip ? [low, low] : h.gable ? [side.b, side.a] : [side.a, side.b];
    const half = (L + xa + xb) / 2, cx = (xa - xb) / 2;
    ([0, Math.PI] as const).forEach((ry, i) => {
      const o = zs[i]!, z0 = S / 2 + o, y0 = y - o * tan, x = i ? -cx : cx, snow = load[i]!;
      const both = (f: Face, s: SnowOpts | null) => roofFace(p, f, l.roofC, r, s);
      if (l.roof === 'mansard') {
        const zk = S * 0.37, yk = y + RH * 0.62;
        both({ ry, x, y0, z0, y1: yk, z1: zk, half: [[0, half], [1, half]] }, { from: 0.02, to: 0.2, rag: 0.1, thick: 0.07, inset: 0.05 });
        both({ ry, x, y0: yk - 0.02, z0: zk + 0.12, y1: top, z1: 0, half: [[0, half], [1, half]] }, { ...snow, from: Math.min(snow.from, 0.2) });
        return;
      }
      const run = z0, kv = l.roof === 'krüppel' ? 0.6 : 0, cut = kv ? 1 - (S / 2) * 0.4 / run : 0, pull = l.roof === 'walm' ? Math.min(half - 0.45, S * 0.46) : l.roof === 'krüppel' ? S * 0.17 : 0;
      both({ ry, x, y0, z0, y1: top, z1: 0, half: pull ? [[0, half], [cut, half], [1, half - pull]] : [[0, half], [1, half]] }, snow);
      if (pull) {
        const zc = l.roof === 'walm' ? 0 : cut;
        // Walmfläche an der Stirn: +x für i = 0, −x für i = 1
        p.at(cx, 0, 0, 0, () => both({ ry: i ? -Math.PI / 2 : Math.PI / 2, y0: y0 + (top - y0) * zc, z0: half, y1: top, z1: half - pull, half: [[0, run * (1 - zc)], [1, 0]] }, { from: 0.05, rag: 0.08, thick: snow.thick * 0.9, inset: 0.05 }));
      }
    });
    // Windbretter am Giebel
    if (!fancy && l.roof !== 'walm')
      for (const e of [1, -1]) {
        const out = (e > 0 ? half + cx : half - cx) - 0.02;
        p.at(0, 0, 0, (e * Math.PI) / 2, () => {
          for (const s of [-1, 1]) {
            const o = (s * e > 0 ? zs[1]! : zs[0]!), w = 0.17, c = h.style === 'fachwerk' || chalet ? l.timber : l.trimC;
            const a: P2 = [s * (S / 2 + o), y - o * tan - 0.1];
            const line: P2[] = l.roof === 'mansard' ? [a, [s * S * 0.37, y + RH * 0.62 - 0.1], [0, top - 0.1]] : l.roof === 'krüppel' ? [a, [s * S * 0.2, y + RH * 0.6 - 0.1]] : [a, [0, top - 0.1]];
            for (let i = 1; i < line.length; i++) strut(p.trim, line[i - 1]!, line[i]!, w, 0.05 + i * 0.005 + (s > 0 ? 0.0025 : 0), out - 0.03, c, HOLZ);
          }
          if (chalet) for (const s of [-1, 1]) strut(p.trim, [0, top - 0.25], [s * 0.42, top + 0.32], 0.12, 0.05, out, l.timber, HOLZ);
        });
      }
    // Traufseiten: Rinne, Fallrohr, Eiszapfen, Schneefang
    ([1, -1] as const).forEach((s, i) => {
      const o = zs[i]!, z = s * (S / 2 + o), yy = y - o * tan, x0 = cx - half + 0.06, x1 = cx + half - 0.06;
      if (o < 0.1) return;
      icicles(p, x0, x1, yy - 0.08, z - s * 0.02, r, l.snow === 'schwer' ? 3 : load[i]!.from < 0.1 ? 2 : 0.8);
      if (chalet || h.role === 'hütte') return;
      p.trim.beam([x0, yy - 0.07, z + s * 0.05], [x1, yy - 0.07, z + s * 0.05], 0.06, 0x6d7a78, METALL);
      const ex = r() < 0.5 ? x0 + 0.42 + (h.gable ? 0 : xb) : x1 - 0.42 - (h.gable ? 0 : xa), wz = s * (S / 2 + 0.1);
      if (h.gable || i > 0) {
        p.trim.beam([ex, yy - 0.09, z + s * 0.05], [ex, yy - 0.5, wz], 0.04, 0x6d7a78, { snow: 0 });
        p.trim.beam([ex, yy - 0.48, wz], [ex, 0.2, wz], 0.04, 0x6d7a78, { snow: 0 });
        for (const u of [0.2, 0.75]) p.near.box(0.12, 0.05, 0.12, ex, 0.2 + (yy - 0.68) * u, wz, 0x4f5a58, { snow: 0 });
      }
      if (load[i]!.from > 0.08 && l.roof === 'sattel') {
        const f: Face = { ry: 0, y0: yy, z0: S / 2 + o, y1: top, z1: 0, half: [[0, half], [1, half]] };
        p.at(cx, 0, 0, s > 0 ? 0 : Math.PI, () => {
          const [, gy, gz] = onFace(f, 0, 0.07, 0.13);
          for (const u of [0, 0.07]) rod(p.trim, [-half + 0.5, gy + u, gz], [half - 0.5, gy + u, gz], 0.018, 0x4f5a58, { snow: 0 });
          for (let k = 0; k <= 4; k++) p.near.box(0.03, 0.2, 0.03, (k / 4 - 0.5) * (half * 2 - 1.1), gy - 0.1, gz, 0x4f5a58, { snow: 0 });
        });
      }
    });
  });

  // Gauben auf den Traufflächen
  if (l.dormers && l.roof !== 'walm') {
    const faces: [ry: number, off: number, n: number, len: number][] = h.gable
      ? [[Math.PI / 2, 0, l.dormers, depth], [-Math.PI / 2, 0, l.dormers, depth]]
      : [[0, mid, l.dormers, F.w], [Math.PI, -mid, 1, F.w]];
    faces.forEach(([ry, off, n, len], fi) => {
      if (h.gable && (fi ? l.gap.links : l.gap.rechts) < 0.7) return;
      p.at(0, 0, h.gable ? mid : 0, ry, () => {
        const v = l.roof === 'mansard' ? 0.1 : 0.2, z = S / 2 - 0.1, y1 = y + v * RH * 0.5;
        const zf = l.roof === 'mansard' ? z : S / 2 * (1 - v), yf = l.roof === 'mansard' ? y1 : y + v * RH;
        for (let i = 0; i < n; i++) dormer(p, l, (n === 1 ? (h.gable ? 0.1 : 0) : (i - 0.5) * len * 0.44), yf, zf + off, 0.98, 0.98, tan, r);
      });
    });
  }
  return { ridge: top, RH, eave: y, over: h.gable ? end.a : side.a };
}

/** Gaube: Vorderwand bei z, Traufe hd darüber, Körper läuft in die Dachfläche. */
export function dormer(p: Pen, l: Look, x: number, y: number, z: number, w: number, hd: number, tan: number, r: Rng, wide = false): void {
  const rise = w * 0.42, back = Math.min(3.2, (hd + rise) / Math.min(tan, 1.4) + 0.2), c = p.h.style === 'fachwerk' ? l.wall : shade(l.wall, 1.04);
  p.at(x, 0, z, 0, () => {
    const contour: P2[] = [[-w / 2, y - 0.25], [w / 2, y - 0.25], [w / 2, y + hd], [0, y + hd + rise], [-w / 2, y + hd]];
    const ww = wide ? 0.72 : 0.56, wh = wide ? 0.95 : 0.66;
    const list = (wide ? [-0.44, 0.44] : [0]).map((u) => ({ x: u, y: y + 0.14, w: ww, h: wh, as: 'fenster' as const, kind: KIND.zufall, wing: [0, 0] as const }));
    drawWall(p, { ...l, shutters: false }, contour, list, c, r, { plain: true });
    for (const s of [-1, 1]) p.form.box(0.05, hd + 0.2, back * 0.8, s * (w / 2 - 0.025), y - 0.25, -back * 0.4 - 0.006, c, { snow: 0 });
    p.form.box(w - 0.12, hd, back * 0.7, 0, y - 0.25, -REVEAL - 0.08 - back * 0.35, 0x2c2622, { snow: 0 });
    for (const s of [-1, 1]) plate(p.trim, 0.1, hd + 0.2, 0.03, s * (w / 2 - 0.05), y - 0.2, 0, p.h.style === 'fachwerk' ? l.timber : l.trimC, HOLZ);
    littleRoof(p, 0, y + hd - 0.05, -back, 0.16, w + 0.26, rise + 0.06, l.roofC, r);
  });
}

export function chimney(p: Pen, l: Look, F: Frame, top: number, RH: number, r: Rng): void {
  const h = p.h, mid = (F.front(F.floors - 1) - F.d / 2) / 2, g = p.form;
  // Neben dem First, auf der hinteren Hälfte
  const x = h.gable ? (r() < 0.5 ? -1 : 1) * F.w * 0.12 : (r() < 0.5 ? -1 : 1) * F.w * 0.24, z = mid + (h.gable ? -F.d * 0.2 : -F.d * 0.12);
  const y0 = top - RH * 0.5, c = 0x7f4a3a, end = top + (h.role === 'chalet' ? 0.4 : 0.5);
  p.at(x, 0, z, 0, () => {
    if (l.chimney === 'rohr') {
      g.cyl(0.13, 0.13, end - y0 + 0.2, 0, y0, 0, 0x55585f, METALL, 8);
      g.cone(0.26, 0.18, 0, end + 0.27, 0, 0x55585f, DECKE, 8);
      for (let i = 0; i < 3; i++) rod(p.trim, [Math.cos(i * 2.1) * 0.1, end + 0.18, Math.sin(i * 2.1) * 0.1], [Math.cos(i * 2.1) * 0.18, end + 0.3, Math.sin(i * 2.1) * 0.18], 0.012, 0x3a3c42);
      p.out.smokes.push(at(p, 0, end + 0.45, 0));
      return;
    }
    const w = l.chimney === 'doppelt' ? 0.95 : 0.56, col = l.chimney === 'putz' ? 0xd9cfba : c;
    g.box(w, end - y0, 0.54, 0, y0, 0, col, MAUER);
    g.box(w + 0.14, 0.1, 0.68, 0, end, 0, shade(col, 0.8), STEIN);
    if (l.chimney === 'putz') {
      for (const s of [-1, 1]) for (const k of [-1, 1]) p.trim.box(0.09, 0.2, 0.09, s * (w / 2 - 0.05), end + 0.1, k * 0.2, col, { snow: 0 });
      g.roof(w + 0.3, 0.22, 0.86, 0, end + 0.3, 0, l.roofC, ZIEGEL);
      g.roof(w + 0.2, 0.22, 0.76, 0, end + 0.37, 0, SNOW, DECKE);
    } else for (const s of l.chimney === 'doppelt' ? [-0.22, 0.22] : [0]) g.cyl(0.11, 0.14, 0.3, s, end + 0.08, 0, 0xa8603f, { snow: 0 }, 7);
    // Einzelne Ziegel, je einer in seiner Lage
    for (let i = 0; i < 7; i++) p.near.box(0.2, (end - top) / 7 - 0.006, 0.56, (r() - 0.5) * (w - 0.22), top - 0.1 + (i * (end - top)) / 7 + r() * 0.005, 0, shade(col, r() < 0.5 ? 0.82 : 1.15), MAUER);
    p.out.smokes.push(at(p, 0, end + 0.5, 0));
  });
}
const at = (p: Pen, x: number, y: number, z: number) => {
  const v = p.world(x, y, z);
  return { x: v.x, y: v.y, z: v.z, house: p.h.id };
};

/** Treppen- oder Schweifgiebel vor einem Dach ohne Überstand; Rahmen ist die Giebelwand (z = 0). */
export function parapet(p: Pen, l: Look, S: number, y: number, RH: number): void {
  const h = S / 2, T = 0.32, c = l.wall, g = p.form;
  if (l.gable === 'stufen') {
    const n = 5, dx = h / (n + 0.4), dy = (RH + 0.35) / n;
    const pts: P2[] = [[-h, y - 0.1], [h, y - 0.1]];
    for (let i = 0; i < n; i++) pts.push([h - i * dx, y + 0.35 + i * dy], [h - (i + 1) * dx, y + 0.35 + i * dy]);
    for (let i = n - 1; i >= 0; i--) pts.push([-(h - (i + 1) * dx), y + 0.35 + i * dy], [-(h - i * dx), y + 0.35 + i * dy]);
    p.at(0, 0, -T + 0.02, 0, () => {
      g.add(slabShape(pts, 1, true), 0, 0, 0, 1, 1, T, c, MAUER);
      for (let i = 0; i < n; i++)
        for (const s of i === n - 1 ? [0] : [-1, 1]) {
          const w = i === n - 1 ? (h - i * dx) * 2 : dx, x = s * (h - (i + 0.5) * dx), yy = y + 0.35 + i * dy;
          g.box(w + 0.1, 0.09, T + 0.14, x, yy, T / 2, l.trimC, { snow: 0 });
          g.box(w + 0.02, 0.1, T + 0.04, x, yy + 0.08, T / 2, SNOW, DECKE);
        }
    });
  } else {
    // Geschweift: Viertelbögen mit Absatz und rundem Aufsatz
    const right: P2[] = [[h, y - 0.1], [h, y + 0.4]];
    for (let i = 1; i <= 5; i++) right.push([h - (h * 0.42) * Math.sin((i / 5) * 1.57), y + 0.4 + RH * 0.46 * (1 - Math.cos((i / 5) * 1.57))]);
    right.push([h * 0.44, y + 0.4 + RH * 0.46]);
    for (let i = 0; i <= 5; i++) right.push([h * 0.42 * Math.cos((i / 5) * 1.57) + 0.02, y + 0.55 + RH * 0.46 + RH * 0.5 * Math.sin((i / 5) * 1.57)]);
    const pts: P2[] = [[-h, y - 0.1], ...right, ...right.slice(1).reverse().map(([a, b]): P2 => [-a, b])];
    p.at(0, 0, -T + 0.02, 0, () => {
      g.add(slabShape(pts, 1, true), 0, 0, 0, 1, 1, T, c, MAUER);
      for (let i = 2; i < right.length; i++) {
        const a = right[i - 1]!, b = right[i]!;
        for (const s of [-1, 1]) {
          const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
          if (len > 0.05) p.form.box(len + 0.05, 0.1, T + 0.1, (s * (a[0] + b[0])) / 2, (a[1] + b[1]) / 2 - 0.03, T / 2, l.trimC, { rz: s * Math.atan2(b[1] - a[1], b[0] - a[0]) + (s > 0 ? Math.PI : 0), snow: 0.9 });
        }
      }
      p.form.ball(0.16, 0, right[right.length - 1]![1] + 0.18, T / 2, l.trimC, STEIN, 7);
    });
  }
}
/** Lichterkette entlang einer gebrochenen Linie in der Wandebene */
export function lightChain(p: Pen, line: readonly P2[], z: number, bunt: boolean, step = 0.44): void {
  const cols = bunt ? [0xff6a4a, 0xffc45a, 0x6fd08a, 0x6fb4ff] : [0xffb765];
  let k = 0;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1]!, b = line[i]!, n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let j = i === 1 ? 0 : 1; j <= n; j++, k++) {
      const u = j / n;
      bulb(p.trim, 0.06, a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - (k % 2) * 0.05, z, cols[k % cols.length]!);
    }
  }
}

/** Wände, Öffnungen und das, was an ihnen sitzt. */
import type { Rng } from '../../core/math.ts';
import { KIND } from '../windows.ts';
import type { Look, Side } from './look.ts';
import { HOLZ, MAUER, METALL, type Pen, PUTZ, STEIN, bulb, cave, plate, ring, strut, rod } from './pen.ts';
import { type P2, archShape, wallShape } from './shapes.ts';

export type Opening = {
  x: number; y: number; w: number; h: number; as: 'fenster' | 'tür' | 'auslage' | 'loggia' | 'blind';
  kind: number; /** Läden links und rechts möglich */ wing: readonly [number, number];
};
export const REVEAL = 0.1;
export const NICHE = 0.5;
/** Maße, die alle Teile teilen */
export type Frame = {
  w: number; d: number; FH: number; floors: number;
  /** Oberkante der Wand */ top: number;
  /** Ebene der Vorderwand je Stockwerk, gezählt ab Hausmitte */ front: (f: number) => number;
};
export const floorBase = (F: Frame, f: number): number => 0.1 + f * F.FH;
export const floorTop = (F: Frame, f: number): number => (f === F.floors - 1 ? F.top : 0.1 + (f + 1) * F.FH);
export const shade = (c: number, k: number): number => {
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v * k)));
  return (f((c >> 16) & 255) << 16) | (f((c >> 8) & 255) << 8) | f(c & 255);
};
const window_ = (x: number, y: number, w: number, h: number, wing: readonly [number, number] = [0, 0], kind: number = KIND.zufall): Opening => ({ x, y, w, h, as: 'fenster', kind, wing });

/** Welche Öffnungen eine Wand hat. `skip` hält Platz für Erker, Turm oder Balkontür frei. */
export function openings(F: Frame, l: Look, side: Side, f: number, S: number, r: Rng, shopKind: number, skip: readonly P2[]): Opening[] {
  const out: Opening[] = [], base = floorBase(F, f), small = F.FH < 1.9, wh = small ? 0.86 : 1.02, y = base + 1.12 - wh / 2;
  const free = (x: number, w: number) => skip.every(([a, b]) => x + w / 2 < a || x - w / 2 > b);
  const row = (xs: readonly number[], w: number, h = wh, yy = y) => {
    const gapTo = (i: number, d: -1 | 1) => {
      const n = xs[i + d];
      return n === undefined ? S / 2 - Math.abs(xs[i]!) - w / 2 - 0.12 : (Math.abs(n - xs[i]!) - w) / 2;
    };
    xs.forEach((x, i) => {
      const wing: [number, number] = [gapTo(i, -1), gapTo(i, 1)];
      if (free(x, w)) out.push(window_(x, yy, w, h, wing.map((v) => (v > 0.2 ? Math.min(0.36, v - 0.03) : 0)) as [number, number]));
    });
  };
  if (side === 'vorn') {
    if (f === 0) {
      out.push({ x: 0, y: base, w: 0.86, h: 1.58, as: 'tür', kind: 0, wing: [0, 0] });
      const a = 0.78, b = S / 2 - 0.3, z = b - a, mid = (a + b) / 2;
      if (l.shop || shopKind >= 0) for (const s of [-1, 1]) out.push({ x: s * mid, y: base + 0.5, w: Math.min(1.9, z - 0.2), h: 1.12, as: 'auslage', kind: shopKind, wing: [0, 0] });
      else if (z > 2.05) row([-b + z * 0.24, -a - z * 0.2, a + z * 0.2, b - z * 0.24], 0.74);
      else row([-mid, mid], Math.min(1, z - 0.42));
      return out;
    }
    const edge = S / 2 - 0.42;
    if (l.row === 'drei') row([-edge + 0.62, 0, edge - 0.62], 0.88);
    else if (l.row === 'vier') row([0, 1, 2, 3].map((i) => ((i + 0.5) / 4 - 0.5) * (S - 0.5)), 0.76);
    else if (l.row === 'fünf') row([0, 1, 2, 3, 4].map((i) => ((i + 0.5) / 5 - 0.5) * (S - 0.4)), 0.64);
    else {
      const c = S * 0.27;
      row([-c - 0.36, -c + 0.36, c - 0.36, c + 0.36], 0.62);
    }
    return out;
  }
  if (l.gap[side] < 0.35) return out;
  if (side === 'hinten') {
    if (f === 0) out.push({ x: S * (r() < 0.5 ? -0.3 : 0.3), y: base, w: 0.78, h: 1.45, as: 'blind', kind: 0, wing: [0, 0] });
    const n = r() < 0.5 ? 2 : 3;
    const xs = Array.from({ length: n }, (_, i) => ((i + 0.5) / n - 0.5) * (S - 0.4)).filter((x) => f > 0 || Math.abs(x - out[0]!.x) > 1);
    row(xs, 0.8);
    return out;
  }
  const u = r();
  if (u < 0.6) row([-S * 0.24, S * 0.24], 0.82);
  else if (u < 0.85) row([S * 0.22 * (r() < 0.5 ? -1 : 1)], 0.82);
  else row([0], 0.6, wh * 0.72, y + 0.28);
  return out;
}

/** Wandfeld samt allem, was zu seinen Öffnungen gehört. Zeichnet im Rahmen der Wand (z = 0). */
export function drawWall(p: Pen, l: Look, contour: readonly P2[], list: readonly Opening[], color: number, r: Rng, o: { plain?: boolean } = {}): void {
  const style = p.h.style, soft = style === 'putz' || style === 'backstein' ? (style === 'putz' ? PUTZ : MAUER) : style === 'holz' ? HOLZ : PUTZ;
  p.form.add(
    wallShape(contour, list.map((q) => ({ x0: q.x - q.w / 2, x1: q.x + q.w / 2, y0: q.y, y1: q.y + q.h, depth: q.as === 'fenster' ? REVEAL : q.as === 'blind' ? 0.12 : NICHE }))),
    0, 0, 0, 1, 1, 1, color, soft,
  );
  for (const q of list) {
    if (q.as === 'fenster') windowAt(p, l, q, r, o.plain ?? false);
    else if (q.as === 'blind') {
      plate(p.trim, q.w, q.h, 0.05, q.x, q.y, -0.12, shade(l.doorC, 0.8), HOLZ);
      ring(p.trim, q.w, q.h, 0.08, 0.045, q.x, q.y, 0, l.trimC);
      p.near.ball(0.035, q.x + q.w * 0.36, q.y + 0.72, -0.05, 0xc9a24a, { snow: 0 }, 5);
      p.trim.box(q.w + 0.3, 0.108, 0.4, q.x, 0, 0.2, 0x8d877f, STEIN);
    }
  }
}

export function windowAt(p: Pen, l: Look, q: Opening, r: Rng, plain: boolean): void {
  const { x, y, w, h } = q, t = p.trim, style = p.h.style;
  p.win(x, y + h / 2, -REVEAL + 0.02, w, h, q.kind, r());
  // Die Bank deckt den unteren Rahmenschenkel ganz zu und steht oben wie unten etwas über.
  plate(t, w + 0.18, 0.08, 0.13, x, y - 0.075, 0, style === 'fachwerk' ? l.timber : l.trimC, style === 'fachwerk' ? HOLZ : STEIN);
  if (style === 'backstein') t.add(archShape(w + 0.18, 0.1, 0.12, 0.05), x, y + h, 0, 1, 1, 1, l.trimC, { snow: 0.3 });
  else if (style === 'putz' && !plain) {
    ring(t, w, h, 0.08, 0.035, x, y, 0, l.trimC);
    if (p.h.hue > 0.5) plate(t, w + 0.3, 0.08, 0.1, x, y + h + 0.1, 0, l.trimC, STEIN);
  } else if (style === 'holz') {
    ring(t, w, h, 0.07, 0.04, x, y, 0, l.trimC);
    plate(t, w + 0.26, 0.05, 0.1, x, y + h + 0.07, 0, l.trimC, HOLZ);
  }
  if (plain) return;
  if (l.shutters)
    for (const s of [-1, 1] as const) {
      const wing = q.wing[s < 0 ? 0 : 1];
      if (wing < 0.2) continue;
      const open = r() < 0.12 ? 0.9 : 0.06 + r() * 0.1;
      p.at(x + s * (w / 2 + 0.03), y, 0.04, s > 0 ? -open : open, () => {
        p.trim.box(wing, h, 0.035, (s * wing) / 2, 0, 0.02, l.shutter, { snow: 0.2 });
        for (const v of [0.12, 0.8]) plate(p.near, wing * 0.9, h * 0.07, 0.018, (s * wing) / 2, h * v, 0.0375, shade(l.shutter, 0.78), HOLZ);
        p.near.box(0.07, 0.07, 0.012, (s * wing) / 2, h * 0.52, 0.04, l.trimC, { rz: Math.PI / 4, snow: 0 });
      });
    }
  // Schmuck auf dem Fensterbrett
  const u = r();
  if (u < 0.2) sprigBox(p, x, y - 0.02, w, r);
  else if (u < 0.3)
    for (const k of [-0.3, 0, 0.3]) {
      p.near.cyl(0.022, 0.022, 0.13, x + k * w, y, 0.05, 0xb5342f, { snow: 0 }, 5);
      bulb(p.near, 0.02, x + k * w, y + 0.155, 0.05, 0xffb648, -3);
    }
  else if (u < 0.36) {
    // Strohstern im Fenster
    for (let i = 0; i < 4; i++) p.near.box(0.26, 0.018, 0.012, x, y + h * 0.68, -0.05, 0xf0d58a, { rz: (i * Math.PI) / 4, snow: 0 });
  }
}
/** Kasten mit Tannengrün und roten Kugeln */
export function sprigBox(p: Pen, x: number, y: number, w: number, r: Rng): void {
  const g = p.near;
  g.box(w * 0.94, 0.13, 0.14, x, y, 0.1, 0x6e4a2e, HOLZ);
  const n = Math.max(3, Math.round(w / 0.17));
  for (let i = 0; i < n; i++) g.cone(0.085, 0.2 + r() * 0.08, x + ((i + 0.5) / n - 0.5) * w * 0.88, y + 0.1, 0.1, 0x2c5b38, { rx: 0.5, snow: 0.8 }, 5);
  for (let i = 0; i < 3; i++) bulb(g, 0.035, x + (i - 1) * w * 0.3, y + 0.15, 0.19, 0xc22d2d, 0);
}

/* -------------------------------------------------------------- Fachwerk */

/** Waagerechtes Stück zwischen a und b, unterbrochen durch Öffnungen, die y schneiden. Es endet hinter deren Rahmen, nicht bündig mit ihm. */
export function spans(a: number, b: number, y: number, list: readonly Opening[]): P2[] {
  let out: P2[] = [[a, b]];
  for (const q of list) {
    if (y <= q.y + 0.01 || y >= q.y + q.h - 0.01) continue;
    const x0 = q.x - q.w / 2 - 0.01, x1 = q.x + q.w / 2 + 0.01;
    out = out.flatMap(([u, v]): P2[] => (x1 <= u || x0 >= v ? [[u, v]] : [[u, Math.min(v, x0)], [Math.max(u, x1), v]])).filter(([u, v]) => v - u > 0.08);
  }
  return out;
}
function infill(p: Pen, l: Look, x0: number, x1: number, y0: number, y1: number, kind: Look['frame'], flip: boolean): void {
  const t = p.trim, c = l.timber, D = 0.045, W = 0.11, s = (a: P2, b: P2) => strut(t, a, b, W, D, 0, c, HOLZ);
  if (x1 - x0 < 0.42 || y1 - y0 < 0.24) return;
  const m = (x0 + x1) / 2, n = (y0 + y1) / 2;
  if (kind === 'kreuz') {
    s([x0, y0], [x1, y1]);
    s([x0, y1], [x1, y0]);
  } else if (kind === 'raute') {
    s([x0, n], [m, y1]);
    s([m, y1], [x1, n]);
    s([x1, n], [m, y0]);
    s([m, y0], [x0, n]);
  } else if (kind === 'mann') {
    // Schmale Felder tragen eine lange Strebe, breite den „Mann“ mit Beinen und Armen
    if (x1 - x0 < 0.95) return void s(flip ? [x1, y0] : [x0, y0], flip ? [x0, y1] : [x1, y1]);
    s([x0, y0], [m - 0.08, y0 + (y1 - y0) * 0.62]);
    s([x1, y0], [m + 0.08, y0 + (y1 - y0) * 0.62]);
    s([x0 + 0.05, y1], [m, y0 + (y1 - y0) * 0.58]);
    s([x1 - 0.05, y1], [m, y0 + (y1 - y0) * 0.58]);
  } else s(flip ? [x1, y0] : [x0, y0], flip ? [x0, y1] : [x1, y1]);
}
/** Gefüge eines Stockwerks: Schwelle, Ständer an jeder Öffnung, Riegel, Streben und Zierfelder. */
export function timberFloor(p: Pen, l: Look, S: number, y0: number, y1: number, list: readonly Opening[], rich: boolean): void {
  const t = p.trim, c = l.timber, D = 0.055;
  const edge: P2[] = [[-S / 2, -S / 2 + 0.17], [S / 2 - 0.17, S / 2]];
  let posts: P2[] = [...edge];
  for (const q of list) posts.push([q.x - q.w / 2 - 0.14, q.x - q.w / 2 - 0.005], [q.x + q.w / 2 + 0.005, q.x + q.w / 2 + 0.14]);
  posts.sort((a, b) => a[0] - b[0]);
  posts = posts.reduce<P2[]>((o, q) => {
    const last = o[o.length - 1];
    if (last && q[0] - last[1] < 0.12) o[o.length - 1] = [last[0], Math.max(last[1], q[1])];
    else o.push(q);
    return o;
  }, []);
  const extra: P2[] = [];
  for (let i = 1; i < posts.length; i++) {
    const a = posts[i - 1]![1], b = posts[i]![0];
    if (b - a > 1.3 && !list.some((q) => q.x > a && q.x < b)) extra.push([(a + b) / 2 - 0.065, (a + b) / 2 + 0.065]);
  }
  posts = [...posts, ...extra].sort((a, b) => a[0] - b[0]);
  const lo = y0 + 0.15, hi = y1 - 0.15;
  for (const [a, b] of posts) plate(t, b - a, hi - lo, D, (a + b) / 2, lo, 0, c, HOLZ);
  for (const [a, b] of spans(-S / 2, S / 2, y0 + 0.08, list)) plate(t, b - a, 0.15, D + 0.02, (a + b) / 2, y0, 0, c, HOLZ);
  plate(t, S, 0.15, D + 0.02, 0, hi, 0, c, HOLZ);
  const wins = list.filter((q) => q.as === 'fenster'), sill = wins[0]?.y ?? y0 + 0.62, head = wins[0] ? wins[0].y + wins[0].h : y0 + 1.6;
  for (const y of [sill - 0.12, head]) if (y > lo + 0.1 && y + 0.12 < hi) for (const [a, b] of spans(-S / 2 + 0.17, S / 2 - 0.17, y + 0.06, list)) plate(t, b - a, 0.12, D - 0.02, (a + b) / 2, y, 0, c, HOLZ);
  for (let i = 1; i < posts.length; i++) {
    const a = posts[i - 1]![1], b = posts[i]![0];
    const q = list.find((o) => o.x > a - 0.1 && o.x < b + 0.1), corner = i === 1 || i === posts.length - 1;
    if (!q) {
      if (rich ? l.frame !== 'schlicht' || corner : corner) infill(p, l, a, b, lo, hi, rich && l.frame !== 'schlicht' ? 'mann' : 'schlicht', i > posts.length / 2);
    } else if (q.as === 'fenster' && rich && l.frame !== 'schlicht') infill(p, l, a, b, lo, q.y - 0.12, l.frame, i > posts.length / 2);
  }
}
/** Balkenköpfe unter einem auskragenden Stockwerk */
export function beamHeads(p: Pen, l: Look, S: number, y: number, z: number): void {
  const n = Math.round(S / 0.55);
  for (let i = 0; i <= n; i++) p.trim.box(0.13, 0.14, 0.2, (i / n - 0.5) * (S - 0.16), y - 0.14, z - 0.06, shade(l.timber, 1.15), { snow: 0 });
}

/* ------------------------------------------------ Gliederung nach Bauart */

/** Was eine Bauart über das ganze Haus legt; Rahmen ist die Hausmitte. */
export function articulate(p: Pen, l: Look, F: Frame, walls: { side: Side; ry: number; S: number; z: number; list: Opening[][] }[], r: Rng): void {
  const t = p.trim, style = p.h.style, chalet = p.h.role === 'chalet';
  for (const W of walls) {
    const visible = W.side === 'vorn' || l.gap[W.side] > 0.35;
    if (!visible) continue;
    p.at(0, 0, 0, W.ry, () => {
      const z = W.z, S = W.S;
      if (style === 'backstein') {
        for (let f = 1; f <= F.floors; f++) plate(t, S + 0.08, 0.13, 0.05, 0, f === F.floors ? F.top - 0.42 : floorBase(F, f) - 0.02, z, l.trimC, STEIN);
        for (const s of [-1, 1]) plate(t, 0.34, F.top - 0.4, 0.04, s * (S / 2 - 0.17), 0.1, z, shade(l.wall, 0.86), MAUER);
        // Zahnfries unter der Traufe
        const n = Math.round(S / 0.3);
        for (let i = 0; i < n; i++) plate(W.side === 'vorn' ? t : p.near, 0.13, 0.13, 0.06, ((i + 0.5) / n - 0.5) * S, F.top - 0.24, z, shade(l.wall, 0.82), MAUER);
        const used: P2[] = [];
        if (W.side !== 'hinten') for (let i = 0; i < 3; i++) {
          // Einzelne Läufer stehen in kleinen Gruppen vor, dicht an der Hausecke, wo kein Fenster ist
          const x = (r() < 0.5 ? -1 : 1) * (S / 2 - 0.55), y = 0.6 + Math.floor((r() * (F.top - 1.6)) / 0.08) * 0.08;
          if (W.list.flat().some((q) => Math.abs(q.x - x) < q.w / 2 + 0.36 && y > q.y - 0.3 && y < q.y + q.h + 0.35) || used.some(([a, b]) => a === x && Math.abs(b - y) < 0.2)) continue;
          used.push([x, y]);
          for (let k = 0; k < 4; k++) plate(p.near, 0.17, 0.06, 0.01, x + ((k % 2) - 0.5) * 0.19 + (k >> 1) * 0.09, y + (k >> 1) * 0.08, z, shade(l.wall, k % 3 ? 0.9 : 1.12), MAUER);
        }
      } else if (style === 'putz') {
        for (const s of [-1, 1]) for (let y = 0.36, i = 0; y < F.top - 0.4; y += 0.36, i++) plate(W.side === 'hinten' ? p.near : t, i % 2 ? 0.26 : 0.38, 0.3, 0.03, s * (S / 2 - (i % 2 ? 0.13 : 0.19)), y, z, l.trimC, STEIN);
        plate(t, S + 0.1, 0.16, 0.09, 0, F.top - 0.22, z, l.trimC, STEIN);
        if (F.floors > 1) plate(t, S + 0.06, 0.1, 0.06, 0, floorBase(F, 1) - 0.02, z, l.trimC, STEIN);
      } else if (style === 'holz' && !chalet) {
        for (const s of [-1, 1]) plate(t, 0.16, F.top - 0.1, 0.05, s * (S / 2 - 0.08), 0.1, z, l.trimC, HOLZ);
        plate(t, S + 0.01, 0.12, 0.055, 0, F.top - 0.14, z, l.trimC, HOLZ);
        if (F.floors > 1) plate(t, S + 0.01, 0.12, 0.055, 0, floorBase(F, 1) - 0.06, z, l.trimC, HOLZ);
        const n = Math.round(S / 0.36), g = W.side === 'vorn' ? t : p.near;
        for (let i = 1; i < n; i++) {
          const x = (i / n - 0.5) * S;
          for (let f = 0; f < F.floors; f++) {
            const hit = W.list[f]!.find((q) => Math.abs(x - q.x) < q.w / 2 + (q.as === 'fenster' ? 0.1 : 0.17)), y0 = floorBase(F, f) + 0.02, y1 = floorTop(F, f) - 0.12;
            if (!hit) plate(g, 0.055, y1 - y0, 0.025, x, y0, z, shade(l.wall, 0.86), HOLZ);
            else if (hit.as === 'fenster') plate(g, 0.055, hit.y - 0.09 - y0, 0.025, x, y0, z, shade(l.wall, 0.86), HOLZ);
          }
        }
      } else if (chalet) {
        const y0 = floorBase(F, 1);
        plate(t, S + 0.1, 0.16, 0.08, 0, y0 - 0.08, z, l.timber, HOLZ);
        for (let y = y0 + 0.3; y < F.top - 0.1; y += 0.27) for (const [a, b] of spans(-S / 2, S / 2, y + 0.03, W.list[1]!)) plate(t, b - a, 0.05, 0.03, (a + b) / 2, y, z, shade(l.wall, 0.74), HOLZ);
        // Balkenköpfe an der Ecke
        for (const s of [-1, 1]) for (let y = y0 + 0.14; y < F.top - 0.2; y += 0.54) p.near.box(0.16, 0.16, 0.14, s * (S / 2 - 0.07), y, z + 0.06, l.timber, HOLZ);
      }
    });
  }
}

/* ---------------------------------------------------------------- Haustür */

export function doorway(p: Pen, l: Look, z: number, r: Rng): void {
  const t = p.trim, n = p.near, W = 0.86, H = 1.58, y = 0.1, role = p.h.role, style = p.h.style;
  p.at(0, 0, z, 0, () => {
    // Flur: hell genug, dass die offene Tür einlädt
    cave(p.form, W, H, NICHE, 0, y, 0, 0xd6a468, { glow: 0.34 });
    plate(n, 0.5, 0.02, 0.3, 0, y + 0.005, -0.42, 0x9b3b2f, { snow: 0 });
    for (const x of [-0.2, 0, 0.2]) n.ball(0.03, x, y + 1.18, -NICHE + 0.03, 0x5c3a26, { snow: 0 }, 5);
    n.box(0.18, 0.46, 0.07, -0.2, y + 0.7, -NICHE + 0.06, 0x44607a, { snow: 0 });
    n.box(0.15, 0.34, 0.07, 0.2, y + 0.82, -NICHE + 0.06, 0xb5342f, { snow: 0 });
    // Rahmen
    if (style !== 'fachwerk') ring(t, W, H, 0.13, 0.076, 0, y, 0, l.trimC);
    p.form.box(1.15, 0.14, 0.55, 0, -0.02, 0.25, 0x8d877f, STEIN);
    n.box(0.62, 0.02, 0.32, 0, 0.12, 0.3, [0x7a5236, 0x6b6f58, 0x8a4a3c][Math.floor(r() * 3)]!, { snow: 0.3 });
    if (l.porch || role === 'club' || role === 'gasthof' || role === 'bäckerei' || role === 'post' || role === 'schule' || l.shop) return;
    // Vordach: Brett auf Konsolen, Giebelchen oder Steingesims
    const u = p.h.seed * 7 % 1;
    if (u < 0.45) {
      t.box(1.36, 0.07, 0.52, 0, 1.88, 0.24, l.roofC, { rx: 0.16, snow: 1 });
      for (const s of [-1, 1]) rod(t, [s * 0.56, 1.56, 0.03], [s * 0.56, 1.86, 0.36], 0.03, l.timber, { snow: 0 });
    } else if (u < 0.75) {
      for (const s of [-1, 1]) t.box(0.86, 0.06, 0.5, s * 0.36, 1.98, 0.24, l.roofC, { rz: -s * 0.62, snow: 1 });
      t.box(1.3, 0.08, 0.46, 0, 1.756, 0.226, l.trimC, HOLZ);
    } else {
      plate(t, 1.34, 0.12, 0.24, 0, 1.84, 0, l.trimC, STEIN);
      plate(t, 0.22, 0.265, 0.12, 0, 1.675, 0, l.trimC, STEIN);
    }
  });
}
/** Wandlaterne neben der Tür */
export function lantern(p: Pen, x: number, y: number, z: number): void {
  rod(p.near, [x, y + 0.3, z], [x, y + 0.3, z + 0.17], 0.018, 0x26332e, { snow: 0 });
  p.trim.cyl(0.075, 0.05, 0.17, x, y, z + 0.17, 0xffb765, { glow: 3, snow: 0 }, 5);
  p.trim.cone(0.11, 0.1, x, y + 0.17, z + 0.17, 0x26332e, METALL, 5);
}

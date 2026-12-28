import { noise2 } from '../../../core/math.ts';
import { Path, pose, spline } from '../../../core/path.ts';
import type { Geo } from '../../../view/geo.ts';
import { heightAt } from '../../../world/layout.ts';
import type { LampSpot, Model } from '../../model.ts';
import { C, DRY, gable, iceLantern, lampAt, logs, model, planks, shingles, snowPad, stone, wallCore, wallStones, wayLamp, type Ground, type WallPoint } from './kit.ts';

/** Alles, was der Steilhang trägt. Gerechnet wird in Tischkoordinaten, gezeichnet relativ zu diesem Punkt. */
export const HANG = { x: 64, y: 11, z: -28 } as const;
const onSlope = (g: Geo, fn: () => void): void => g.at(-HANG.x, -HANG.y, -HANG.z, 0, fn);

/* ------------------------------------------------------------- Treppenwege */
const STEP = 0.4, RISER = 0.15, HALF = 0.42;
/** Die Rundhölzer stehen seitlich knapp über die Stufen hinaus. */
const RUND = HALF + 0.006;
type Tread = { readonly x: number; readonly y: number; readonly z: number; readonly ry: number; readonly dx: number; readonly dz: number; readonly len: number; /** Abstand zum Gelände an der linken und rechten Kante */ readonly drop: readonly [number, number] };
/** Legt Stufen über das Gelände: nie darin versunken, gleich hohe Tritte, dazwischen Absätze. */
function treads(line: Path): Tread[] {
  const n = Math.max(2, Math.round(line.len / STEP)), len = line.len / n;
  const p = Array.from({ length: n }, (_, i) => line.at((i + 0.5) * len, pose()));
  const need = p.map((q) => Math.max(...[-HALF, 0, HALF].flatMap((o) => [-len / 2, len / 2].map((s) => heightAt(q.x - q.dz * o + q.dx * s, q.z + q.dx * o + q.dz * s)))));
  const win = (a: readonly number[], i: number, r: number, f: (v: number[]) => number) => f(a.slice(Math.max(0, i - r), i + r + 1));
  const max = need.map((_, i) => win(need, i, 1, (v) => Math.max(...v)));
  return p.map((q, i) => {
    const y = Math.ceil((Math.max(need[i]!, win(max, i, 1, (v) => v.reduce((a, b) => a + b, 0) / v.length)) + 0.03) / RISER) * RISER;
    const side = (o: number) => y - heightAt(q.x - q.dz * o, q.z + q.dx * o);
    return { x: q.x, y, z: q.z, ry: Math.atan2(q.dx, q.dz), dx: q.dx, dz: q.dz, len, drop: [side(HALF + 0.12), side(-HALF - 0.12)] };
  });
}
const WEST = treads(new Path(spline([[56.1, -19.45], [55.2, -20.4], [54.5, -22], [54.3, -24.2], [54.08, -26.4], [53.98, -28.4], [54.08, -30.3], [54.5, -31.7], [55.6, -33], [56.9, -34.1], [58.3, -35.2], [59.6, -35.9], [60.9, -36.1]])));
const EAST = treads(new Path(spline([[72.5, -22.76], [73.5, -22.8], [74.3, -22.85], [74.84, -23.35], [74.94, -24.3], [74.96, -25.8], [74.94, -27.2], [74.88, -28.5]])));
export const WEGE = { west: WEST, ost: EAST } as const;

/** Stützmauer auf jeder Seite, auf der der Weg über dem Hang steht. Die Mauer blickt nach rechts der Laufrichtung, links des Wegs läuft der Zug deshalb rückwärts. */
function supports(path: readonly Tread[]): WallPoint[][] {
  const out: WallPoint[][] = [];
  for (const k of [0, 1] as const) {
    const o = k ? -HALF : HALF;
    let run: WallPoint[] = [];
    const close = () => { if (run.length > 1) out.push(k ? run.reverse() : run); run = []; };
    for (const t of path) if (t.drop[k] > 0.4) run.push({ x: t.x - t.dz * o, z: t.z + t.dx * o, top: t.y - 0.02 }); else close();
    close();
  }
  return out;
}
/** Terrassen hinter dem Dorf: Mauerzüge quer zum Hang, Blick zum Dorf */
const TERRACES = ([
  [[67.6, -35.45], [66, -35.3], [64.2, -35.32], [62.6, -35.3], 13.35],
  [[67.2, -36.25], [65.8, -36.2], [64.3, -36.28], [63.4, -36.35], 15.3],
] as const).map((t) => {
  const top = t[4], line = new Path([t[3], t[2], t[1], t[0]]), n = Math.round(line.len / 0.7);
  return Array.from({ length: n + 1 }, (_, i): WallPoint => { const q = line.at((i / n) * line.len, pose()); return { x: q.x, z: q.z, top: top + noise2(i * 0.6, top) * 0.12 }; }).filter((p) => heightAt(p.x, p.z) < p.top - 0.1);
});

function shelf(g: Geo, wall: readonly WallPoint[]): void {
  // Schneefläche von der Mauerkrone bis zum Hang
  for (const p of wall) {
    let z = p.z;
    while (z > p.z - 1.3 && heightAt(p.x, z) < p.top) z -= 0.05;
    const d = p.z - z + 0.2;
    g.box(0.78, 0.24, d, p.x, p.top - 0.2, p.z - d / 2 + 0.05, C.schnee);
  }
}
/** Laternen: Weg, Nummer des Tritts, Seite */
const spots = (path: readonly Tread[], first: number, every: number) => path.flatMap((t, i) => {
  if (i < first || (i - first) % every) return [];
  const k = t.drop[0] > t.drop[1] ? 1 : -1, o = k * (HALF + 0.06);
  return [{ x: t.x - t.dz * o, y: t.y, z: t.z + t.dx * o, ry: Math.atan2(k * t.dx, k * t.dz) + Math.PI, i }];
});
const POSTS = [...spots(WEST, 3, 11), ...spots(EAST, 5, 7)];

/** Laternen auf den Terrassen; sie schauen abends über die Dächer. */
const UPPER = TERRACES.flatMap((w, r) => [0.12, 0.62].map((t) => { const p = w[Math.round((w.length - 1) * (t + r * 0.25))]!; return { x: p.x, y: p.top, z: p.z - 0.05, ry: Math.PI / 2 * -1 }; }));

function base(g: Geo): void {
  onSlope(g, () => {
    for (const path of [WEST, EAST]) {
      for (const t of path) g.box(HALF * 2, 0.26, t.len + 0.03, t.x, t.y - 0.26, t.z, C.tritt, { ry: t.ry, snow: 0.35 });
      for (const w of supports(path)) wallCore(g, w, heightAt);
    }
    for (const w of TERRACES) { wallCore(g, w, heightAt); shelf(g, w); }
    for (const p of [...POSTS, ...UPPER]) wayLamp(g, p.x, p.y, p.z, p.ry);
    // Ausguck am Westweg: Bank mit Blick auf die Stadtbahn
    const v = WEST.reduce((m, t) => (Math.abs(t.z + 30) < Math.abs(m.z + 30) ? t : m));
    g.at(v.x + 0.3, v.y, v.z, -Math.PI / 2, () => { g.box(1.1, 0.06, 0.3, 0, 0.3, 0, C.holzHell); g.box(1.1, 0.3, 0.05, 0, 0.42, -0.15, C.holzHell, { rx: -0.15 }); for (const s of [-1, 1]) g.box(0.1, 0.32, 0.28, s * 0.42, 0, 0, C.holzDunkel); });
    // Ziegenfels neben der Alm
    for (const [x, z, r, s] of ROCKS) g.ball(r, x, heightAt(x, z) + r * 0.12, z, STEIN[Math.round(s) % 3]!, { sx: 1.25, sy: 0.85, ry: s, rz: 0.2 }, 6);
  });
}
const STEIN = [C.stein, C.steinDunkel, C.steinWarm] as const;
const ROCKS = [[74.98, -20.35, 0.4, 1], [74.75, -21.5, 0.3, 2.2], [75.14, -19.45, 0.26, 3.1]] as const;

function detail(g: Geo): void {
  onSlope(g, () => {
    for (const path of [WEST, EAST]) {
      let last: readonly number[] | null = null;
      path.forEach((t, i) => {
        const p = path[i - 1];
        // Rundholz vor jeder Stufe
        if (p && Math.abs(p.y - t.y) > 0.05) {
          const s = p.y < t.y ? -1 : 1, y = Math.max(p.y, t.y), n = Math.round(Math.abs(p.y - t.y) / RISER), hi = s < 0 ? t : p, d = s < 0 ? -t.len / 2 : p.len / 2;
          for (let k = 0; k < n; k++) { const ex = hi.x + hi.dx * d, ez = hi.z + hi.dz * d; g.beam([ex + hi.dz * RUND, y - 0.06 - k * RISER, ez - hi.dx * RUND], [ex - hi.dz * RUND, y - 0.06 - k * RISER, ez + hi.dx * RUND], 0.055, k ? C.holz : C.holzHell, { snow: 0.15 }); }
        }
        // Tritte im festgetretenen Schnee
        g.box(0.13, 0.012, 0.22, t.x + t.dz * (i % 2 ? 0.11 : -0.11), t.y, t.z - t.dx * (i % 2 ? 0.11 : -0.11), 0x8f9aab, { ry: t.ry, snow: 0 });
        // Seilgeländer, wo es tief hinuntergeht
        const k = t.drop[0] > t.drop[1] ? 0 : 1;
        if (t.drop[k] > 0.75) {
          if (i % 3 === 0) {
            const o = (k ? -1 : 1) * (HALF - 0.03), q = [t.x - t.dz * o, t.y + 0.6, t.z + t.dx * o];
            g.cyl(0.03, 0.036, 0.75, q[0]!, t.y - 0.1, q[2]!, C.holzDunkel, { snow: 0.2 }, 5);
            if (last) { const m = [0, 1, 2].map((a) => (last![a]! + q[a]!) / 2 - (a === 1 ? 0.08 : 0)); g.beam(last, m, 0.016, 0xc9a86a, DRY); g.beam(m, q, 0.016, 0xc9a86a, DRY); }
            last = q;
          }
        } else last = null;
      });
      supports(path).forEach((w, i) => wallStones(g, w, heightAt, 5 + i * 9));
    }
    TERRACES.forEach((w, i) => {
      wallStones(g, w, heightAt, 40 + i * 5);
      w.forEach((p, k) => { if (k % 3 === 1) iceLantern(g, p.x, p.top + 0.03, p.z - 0.02, 0.9); });
    });
    const v = WEST.reduce((m, t) => (Math.abs(t.z + 30) < Math.abs(m.z + 30) ? t : m));
    snowPad(g, 0.24, 0.5, 0.08, v.x + 0.3, v.y + 0.36, v.z - 0.26, { n: 8 });
    // Vergessener Becher, dampft noch
    g.cyl(0.04, 0.034, 0.08, v.x + 0.3, v.y + 0.36, v.z + 0.32, 0xb5342f, DRY, 8);
    // Wegweiser am oberen Ende des Ostwegs
    const e = EAST[EAST.length - 1]!;
    g.cyl(0.04, 0.05, 1.7, e.x + 0.36, e.y - 0.3, e.z + 0.05, C.holzDunkel, {}, 6);
    for (const [x, z, r, s] of ROCKS) snowPad(g, r * 1.5, r * 1.3, 0.13, x, heightAt(x, z) + r * 0.86, z, { n: 10, seed: s });
    // Heubüschel für die Ziegen
    for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 0.04 + (i % 7) * 0.03, x = 74.72 + Math.cos(a) * r, z = -19.95 + Math.sin(a) * r, y = heightAt(x, z); g.beam([x, y + 0.02, z], [x + Math.cos(a) * 0.12, y + 0.1 + (i % 3) * 0.03, z + Math.sin(a) * 0.12], 0.012, i % 2 ? C.heu : 0xcdb765, DRY); }
  });
}
const lampOf = (p: { x: number; y: number; z: number }, r: number, power: number): LampSpot => lampAt(p.x - HANG.x, p.y + 1.3 - HANG.y, p.z - HANG.z, r, power);
const END = EAST[EAST.length - 1]!;
export const hang: Model = model<void>({
  name: 'hang',
  area: { x0: -11, x1: 11.5, z0: -9, z1: 9, top: 7 },
  base, detail,
  // Rechts und hinten steigt der Fels steil an. Die Lichtkarte liegt waagerecht, Lichtkreise liefen dort als Streifen die Wand hinauf. Rechts sind sie darum klein, hinten leuchtet nur die Laterne selbst.
  lamps: POSTS.map((p) => (p.x > 70 ? lampOf(p, 1.4, 0.8) : lampOf(p, 3.4, 0.8))),
  signs: [{ text: 'Oberputz 9 Std.\n(mit Aussicht 11)', w: 0.85, h: 0.32, at: [END.x + 0.36 - HANG.x, END.y + 1.12 - HANG.y, END.z + 0.13 - HANG.z], ry: 0, o: { bg: '#e9b83a', fg: '#2a2118', px: 240, lamp: 1.6 } }],
});

/* -------------------------------------------------------------- Heuschober */
export type SchoberState = { /** 0 zu, 1 offen */ readonly tor: number };
/** Heustadel auf Steinfüßen. `ground` liefert die Geländehöhe unter jedem Fuß. */
export const heuschober = (ground: Ground): Model<SchoberState> => {
  const w = 1.5, d = 1.25, h = 1.15, feet = [-1, 1].flatMap((a) => [-1, 1].map((b) => [a * (w / 2 - 0.12), b * (d / 2 - 0.12)] as const));
  return model<SchoberState>({
    name: 'heuschober',
    area: { x0: -1.08, x1: 1.08, z0: -0.85, z1: 1.1, top: 1.95 },
    base: (g) => {
      for (const [x, z] of feet) { const y = Math.min(ground(x, z), -0.1) - 0.3; g.cyl(0.13, 0.19, -0.05 - y, x, y, z, C.steinDunkel, { snow: 0.2 }, 7); g.cyl(0.24, 0.24, 0.07, x, -0.09, z, C.stein, { snow: 0.5 }, 9); }
      g.box(w + 0.08, 0.1, d + 0.08, 0, -0.03, 0, C.holzDunkel, { snow: 0.2 });
      g.box(w - 0.1, h, d - 0.1, 0, 0.05, 0, 0xc09a48, { snow: 0, glow: 0.35 });
      g.at(0, 0, 0, 0, () => gable(g, w + 0.45, d + 0.4, 0.6, h - 0.02, 0, C.schindel, { t: 0.08, snow2: 0.2, snow: 0.1 }));
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) g.box(w * (1 - (i + 0.4) / 3), i < 2 ? 0.17 : 0.19, 0.06, 0, h + 0.03 + i * 0.17, s * (d / 2 - 0.03), i % 2 ? C.holz : 0x6e4a30, DRY);
    },
    detail: (g) => {
      // Rundhölzer mit Luftspalten, dahinter leuchtet das Heu
      for (let i = 0; i < 8; i++) {
        const y = 0.12 + i * 0.145, c = [0x7a5236, 0x6a4830, 0x8a5c3c][i % 3]!;
        for (const s of [-1, 1]) { g.beam([-w / 2 - 0.1, y, s * (d / 2)], [s > 0 ? -0.28 : w / 2 + 0.1, y, s * (d / 2)], 0.055, c, { snow: 0.15 }); if (s > 0) g.beam([0.28, y, d / 2], [w / 2 + 0.1, y, d / 2], 0.055, c, { snow: 0.15 }); g.beam([s * (w / 2), y + 0.07, -d / 2 - 0.1], [s * (w / 2), y + 0.07, d / 2 + 0.1], 0.055, c, { snow: 0.15 }); }
      }
      shingles(g, w + 0.45, d + 0.4, 0.6, h - 0.02, 0, [C.schindel, 0x7d6755, 0x5e4c3e]);
      g.box(0.56, 0.95, 0.02, 0, 0.06, d / 2 - 0.03, 0x241812, DRY);
      g.ball(0.26, 0, 0.18, d / 2 - 0.04, C.heu, { sy: 1.1, sz: 0.5, snow: 0 }, 8);
      for (let i = 0; i < 14; i++) g.beam([(i - 7) * 0.03, 0.14 + (i % 4) * 0.08, d / 2 + 0.05], [(i - 7) * 0.05, -0.12 + (i % 5) * 0.06, d / 2 + 0.16], 0.01, i % 2 ? 0xcdb765 : 0x93853c, DRY);
      // Leiter bis zum Hang
      const y = Math.min(-0.2, ground(0, d / 2 + 0.4)), n = Math.min(9, Math.max(2, Math.ceil(-y / 0.24)));
      for (const s of [-1, 1]) g.beam([s * 0.17, 0.02, d / 2 + 0.06], [s * 0.17, y - 0.1, d / 2 + 0.42], 0.024, C.holzHell, DRY);
      for (let i = 0; i < n; i++) { const t = (i + 0.4) / n; g.beam([-0.17, 0.02 + (y - 0.12) * t, d / 2 + 0.06 + 0.36 * t], [0.17, 0.02 + (y - 0.12) * t, d / 2 + 0.06 + 0.36 * t], 0.018, C.holzHell, { snow: 0.3 }); }
      planks(g, 0.3, 0.3, 0.35, 0.02, d / 2 + 0.08, [C.holz], { size: 0.1, upright: true, d: 0.02 });
    },
    parts: [{ name: 'tor', at: [-0.28, 0.06, d / 2 + 0.07], draw: (g) => { planks(g, 0.54, 0.95, 0.01, 0, 0, [0x8a5c38, 0x7a5236], { upright: true, size: 0.13, d: 0.035, snow: 0.1 }); g.beam([0.05, 0.12, 0.03], [0.5, 0.82, 0.03], 0.022, C.holzDunkel, DRY); } }],
    pose: (s) => ({ tor: { ry: -2.2 * s.tor } }),
  });
};

/* --------------------------------------------------------------- Holzmiete */
/** Rund gestapeltes Brennholz mit Schneehaube, wie es die Alten machen */
export const holzmiete: Model = model<void>({
  name: 'holzmiete',
  area: { x0: -0.75, x1: 0.75, z0: -0.75, z1: 0.92, top: 1.6 },
  base: (g) => { g.cyl(0.52, 0.56, 1.0, 0, -0.1, 0, 0xb98a4c, { snow: 0.2 }, 14); g.cone(0.6, 0.42, 0, 0.88, 0, C.holz, { snow: 0.4 }, 14); snowPad(g, 1.12, 1.12, 0.42, 0, 1.02, 0, { seed: 8 }); },
  detail: (g) => {
    for (let r = 0; r < 7; r++) for (let i = 0; i < 20; i++) {
      const a = ((i + (r % 2) / 2) / 20) * Math.PI * 2, k = noise2(i * 3.7, r * 2.1), q = 0.075 * (0.85 + k * 0.25);
      g.cyl(q, q, 0.16, Math.sin(a) * 0.55, 0.0 + r * 0.142 - 0.08, Math.cos(a) * 0.55, [0xe3b866, 0xd9a955, 0xecc77d][Math.floor(k * 2.99)]!, { ry: a, rx: Math.PI / 2, snow: 0.2 }, 6);
    }
    // Hackstock mit Beil
    g.cyl(0.17, 0.19, 0.32, 0.42, -0.05, 0.62, C.holz, { snow: 0.3 }, 9);
    g.beam([0.42, 0.3, 0.6], [0.2, 0.62, 0.72], 0.018, C.holzHell, DRY);
    g.box(0.15, 0.1, 0.03, 0.42, 0.25, 0.61, 0xb9c2c8, { rz: 0.6, snow: 0 });
    logs(g, 0.5, 0.16, 0.3, -0.45, -0.02, 0.7, 6);
    stone(g, 0.3, 0.12, 0.2, 0.05, -0.03, 0.7, C.stein);
  },
});

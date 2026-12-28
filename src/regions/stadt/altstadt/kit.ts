import * as THREE from 'three';
import { makeRng } from '../../../core/math.ts';
import type { Geo, Opt } from '../../../view/geo.ts';
import type { V3 } from '../../model.ts';
import { plateShape, slabShape, type P2 } from '../../../view/houses/shapes.ts';

/** Baukasten der Stadtkirche: Farben, Spitzbögen, Mauern mit Öffnungen, Profile, Quader. */
export type { P2 };
export const C = {
  stein: 0xd6c9ae, werk: 0xefe6d2, sockel: 0x9a9184, schiefer: 0x4b5361, kupfer: 0x558a79, kupferHell: 0x74a896, gold: 0xe2b64c, eisen: 0x2a2f33,
  holz: 0x7a4c2c, holzHell: 0xa9743f, tür: 0x7d2f28, bronze: 0xb08d4e, schnee: 0xe6edf6, eis: 0xb4dcee, rot: 0xc8302a, warm: 0xffb765, licht: 0xffcf8a, tanne: 0x2c5b34, dunkel: 0x2a2521,
} as const;
export const QUADER = [0xd6c9ae, 0xcbbd9f, 0xe0d5bd, 0xd0bfa0, 0xdccbb0, 0xc4b79f] as const;
/** Darauf bleibt kein Schnee liegen. */
export const DRY: Opt = { snow: 0 };

const own = (pos: number[]): THREE.BufferGeometry => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
};
/** Schneidet eine Form auf das Stück zwischen x0 und x1 zu. Die Schnittkante bleibt offen, sie gehört also in eine Mauer. */
export function zuschnitt(b: THREE.BufferGeometry, [x0, x1]: P2): THREE.BufferGeometry {
  const p = (b.index ? b.toNonIndexed() : b).getAttribute('position'), out: number[] = [];
  for (let i = 0; i < p.count; i += 3) {
    let v = [0, 1, 2].map((k): V3 => [p.getX(i + k), p.getY(i + k), p.getZ(i + k)]);
    for (const [s, m] of [[1, x0], [-1, x1]] as const) v = v.flatMap((a, k): V3[] => {
      const c = v[(k + 1) % v.length]!, da = (a[0] - m) * s, dc = (c[0] - m) * s, u = da / (da - dc), drin = da >= 0;
      return [...(drin ? [a] : []), ...(drin !== dc >= 0 ? [[m, a[1] + (c[1] - a[1]) * u, a[2] + (c[2] - a[2]) * u] as const] : [])];
    });
    for (let k = 2; k < v.length; k++) out.push(...v[0]!, ...v[k - 1]!, ...v[k]!);
  }
  b.dispose();
  return own(out);
}
/** Einmal gebrauchte Form in den Sammler legen */
export const put = (g: Geo, b: THREE.BufferGeometry, x: number, y: number, z: number, color: number, o?: Opt): void => {
  g.add(b.index ? b.toNonIndexed() : b, x, y, z, 1, 1, 1, color, o);
  b.dispose();
};

/* -------------------------------------------------------------- Umrisse */
/** Spitzbogen, Fuß auf y. Gegen den Uhrzeigersinn: links unten, rechts unten, über den Scheitel zurück. */
export function spitz(w: number, h: number, x = 0, y = 0, n = 6): P2[] {
  const s = h - w * 0.866, right = Array.from({ length: n + 1 }, (_, i): P2 => {
    const a = (i / n) * (Math.PI / 3);
    return [-w / 2 + Math.cos(a) * w, s + Math.sin(a) * w];
  });
  return ([[-w / 2, 0], [w / 2, 0], ...right, ...right.slice(0, -1).reverse().map(([a, b]): P2 => [-a, b])] as P2[]).map(([a, b]) => [a + x, b + y] as const);
}
/** Derselbe Bogen als offener Zug von links unten nach rechts unten */
export const bogen = (w: number, h: number, x = 0, y = 0, n = 6): P2[] => {
  const [first, ...rest] = spitz(w, h, x, y, n);
  return [...rest, first!].reverse();
};
export const kreis = (r: number, x: number, y: number, n = 12): P2[] => Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * Math.PI * 2) * r, y + Math.sin((i / n) * Math.PI * 2) * r] as const);
export const stern = (r: number, x: number, y: number, n = 8, k = 0.45): P2[] => Array.from({ length: n * 2 }, (_, i) => [x + Math.sin((i / n) * Math.PI) * (i % 2 ? r * k : r), y + Math.cos((i / n) * Math.PI) * (i % 2 ? r * k : r)] as const).reverse();
export function innen(p: readonly P2[], x: number, y: number): boolean {
  let hit = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [ax, ay] = p[i]!, [bx, by] = p[j]!;
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) hit = !hit;
  }
  return hit;
}

/* ---------------------------------------------------------------- Mauern */
/** Umriss mit einem Durchgang bis zum Boden; `tor` stammt aus `spitz`. */
export const mitTor = (umriss: readonly P2[], tor: readonly P2[]): P2[] => [umriss[0]!, tor[0]!, ...tor.slice(2).reverse(), tor[1]!, ...umriss.slice(1)];
/** Wandfläche nach +z mit Öffnungen beliebiger Form und ihren Laibungen. */
export function wand(g: Geo, umriss: readonly P2[], loch: readonly (readonly P2[])[], tiefe: number, color: number, o: Opt = {}, laibung: number = C.werk): void {
  const V = (l: readonly P2[]) => l.map(([x, y]) => new THREE.Vector2(x, y)), all = [...umriss, ...loch.flat()], front: number[] = [], side: number[] = [];
  for (const f of THREE.ShapeUtils.triangulateShape(V(umriss), loch.map(V))) {
    const [a, b, c] = f.map((i) => all[i]!) as [P2, P2, P2];
    for (const p of (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0 ? [a, b, c] : [a, c, b]) front.push(p[0], p[1], 0);
  }
  put(g, own(front), 0, 0, 0, color, o);
  for (const l of loch) l.forEach((a, i) => {
    const b = l[(i + 1) % l.length]!;
    side.push(...a, 0, ...b, 0, ...b, -tiefe, ...a, 0, ...b, -tiefe, ...a, -tiefe);
  });
  if (side.length) put(g, own(side), 0, 0, 0, laibung, { ...o, snow: 0.6 });
}
/** Vieleck mit Dicke t nach +z */
export const platte = (g: Geo, p: readonly P2[], t: number, x: number, y: number, z: number, color: number, o?: Opt, back = false): void => put(g, slabShape(p, t, back), x, y, z, color, o);

/** Profil der Breite b und Stärke t entlang eines Zugs in der xy-Ebene, Rückseite auf z */
export function leiste(g: Geo, p: readonly P2[], b: number, t: number, z: number, color: number, o: Opt & { zu?: boolean } = {}): void {
  const n = p.length, out: number[] = [], L: P2[] = [], R: P2[] = [];
  const dir = (i: number, j: number): P2 => {
    const [ax, ay] = p[(i + n) % n]!, [bx, by] = p[(j + n) % n]!, l = Math.hypot(bx - ax, by - ay) || 1;
    return [-(by - ay) / l, (bx - ax) / l];
  };
  p.forEach(([x, y], i) => {
    const u = !o.zu && i === 0 ? dir(0, 1) : dir(i - 1, i), v = !o.zu && i === n - 1 ? u : dir(i, i + 1), k = b / 2 / Math.max(0.35, (1 + u[0] * v[0] + u[1] * v[1]) / 2) / 2;
    L.push([x + (u[0] + v[0]) * k, y + (u[1] + v[1]) * k]);
    R.push([x - (u[0] + v[0]) * k, y - (u[1] + v[1]) * k]);
  });
  const quad = (a: P2, az: number, c: P2, cz: number, d: P2, dz: number, e: P2, ez: number) => out.push(...a, az, ...c, cz, ...d, dz, ...a, az, ...d, dz, ...e, ez);
  for (let i = 0; i < (o.zu ? n : n - 1); i++) {
    const j = (i + 1) % n;
    quad(R[i]!, t, R[j]!, t, L[j]!, t, L[i]!, t);
    quad(L[i]!, t, L[j]!, t, L[j]!, 0, L[i]!, 0);
    quad(R[j]!, t, R[i]!, t, R[i]!, 0, R[j]!, 0);
  }
  put(g, own(out), 0, 0, z, color, o);
}

/** Werksteine in Lagen auf einer Wand nach +z. `frei` sagt, wo Mauer ist. */
export function quader(g: Geo, x0: number, x1: number, y0: number, y1: number, frei: (x: number, y: number) => boolean, seed: number, o: { lage?: number; glow?: number } = {}): void {
  const rng = makeRng(seed), rows = Math.max(1, Math.round((y1 - y0) / (o.lage ?? 0.36))), rh = (y1 - y0) / rows, step = 0.06;
  for (let r = 0; r < rows; r++) {
    const y = y0 + r * rh, ok = (x: number) => frei(x, y + 0.03) && frei(x, y + rh - 0.03);
    let from = x0;
    while (from < x1 - 0.1) {
      while (from < x1 && !ok(from)) from += step;
      const want = from + (from === x0 && r % 2 ? 0.34 : rng.range(0.5, 0.92));
      let to = from;
      while (to < Math.min(want, x1) - 1e-6 && ok(Math.min(to + step, x1))) to = Math.min(to + step, x1);
      if (x1 - to < 0.22 && ok(x1) && ok((to + x1) / 2)) to = x1;
      if (to - from > 0.09) g.add(plateShape(), (from + to) / 2, y + rh / 2, 0, to - from - 0.025, rh - 0.025, 0.022 + rng() * 0.012, QUADER[Math.floor(rng() * QUADER.length)]!, { snow: 0.3, glow: o.glow ?? 0.05 });
      from = to > from ? to : from + step;
    }
  }
}
/** Gesims um einen rechteckigen Baukörper: Schräge und Platte */
export function gesims(g: Geo, w: number, d: number, y: number, z: number, glow = 0): void {
  g.box(w + 0.16, 0.1, d + 0.16, 0, y - 0.1, z, C.sockel, { snow: 0.2, glow });
  g.box(w + 0.32, 0.16, d + 0.32, 0, y, z, C.werk, { glow });
}
/** Strebepfeiler vor einer Wand nach +z: zwei Absätze mit Schnee darauf */
export function strebe(g: Geo, x: number, h: number, b: number, tief: number): void {
  const t2 = tief * 0.62, m = h * 0.46, p: P2[] = [[0, -0.1], [tief, -0.1], [tief, m], [t2, m + 0.34], [t2, h - 0.5], [0, h]];
  g.at(x + b / 2, 0, 0, -Math.PI / 2, () => {
    platte(g, p, b, 0, 0, 0, C.stein, { snow: 0.3 }, true);
    platte(g, [[0.005, -0.1], [tief + 0.08, -0.1], [tief + 0.08, 0.5], [tief, 0.6], [0.005, 0.6]], b + 0.12, 0, 0, -0.06, C.sockel, { snow: 0.6 }, true);
    for (const [[ax, ay], [bx, by]] of [[p[2]!, p[3]!], [p[4]!, p[5]!]] as const) {
      const l = Math.hypot(bx - ax, by - ay), a = Math.atan2(by - ay, bx - ax);
      g.box(l + 0.1, 0.09, b + 0.1, (ax + bx) / 2 + 0.03, (ay + by) / 2 - 0.02, b / 2, C.werk, { rz: a, snow: 0 });
      g.box(l * 0.92, 0.12, b + 0.05, (ax + bx) / 2 + 0.01, (ay + by) / 2 + 0.055, b / 2, C.schnee, { rz: a });
    }
  });
}
/** Drehkörper aus (Radius, Höhe) von unten nach oben */
export const gedreht = (g: Geo, p: readonly P2[], x: number, y: number, z: number, color: number, o?: Opt, seg = 12): void => put(g, new THREE.LatheGeometry(p.map(([r, h]) => new THREE.Vector2(r, h)), seg), x, y, z, color, o);

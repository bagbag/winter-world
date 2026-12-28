import type { XZ } from '../core/path.ts';
import { poi, walk, type WalkLink } from '../world/layout.ts';

/**
 * Zusätzliche Fußwege für Orte, die der Lageplan nicht kennt. Hängt sie an `walk` und `poi` an, ohne vorhandene Nummern zu ändern.
 * Beim Laden des Moduls aufrufen, vor der ersten `World`.
 */
export function path(name: string, points: readonly XZ[], from?: string): void {
  if (poi[name] !== undefined) throw new Error(`Wegpunkt doppelt: ${name}`);
  const start = from === undefined ? junction(points[0]!) : poi[from];
  if (start === undefined) throw new Error(`Wegpunkt ${name}: Anfang ${from} fehlt`);
  const [x, z] = points.at(-1)!, end = walk.push({ id: walk.length, x, z, links: [] }) - 1;
  poi[name] = end;
  link(start, end, [[walk[start]!.x, walk[start]!.z], ...points]);
}

/** Verbindet zwei benannte Wegpunkte. */
export function join(from: string, to: string, points: readonly XZ[] = []): void {
  const a = poi[from], b = poi[to];
  if (a === undefined || b === undefined) throw new Error(`Weg ${from} bis ${to}: Wegpunkt fehlt`);
  link(a, b, [[walk[a]!.x, walk[a]!.z], ...points, [walk[b]!.x, walk[b]!.z]]);
}

/** Wegpunkt ohne Anschluss an die Gehwege. Dorthin kommt man nur mit der Seilbahn. */
export function island(name: string, [x, z]: XZ): void {
  if (poi[name] !== undefined) throw new Error(`Wegpunkt doppelt: ${name}`);
  poi[name] = walk.push({ id: walk.length, x, z, links: [] }) - 1;
}

function link(a: number, b: number, pts: XZ[]): void {
  const len = pts.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - pts[i - 1]![0], p[1] - pts[i - 1]![1]) : 0), 0);
  walk[a]!.links.push({ to: b, len, pts, zebra: -1, crossings: [] });
  walk[b]!.links.push({ to: a, len, pts: [...pts].reverse(), zebra: -1, crossings: [] });
}

/** Teilt den nächsten Gehweg an der Stelle, an der ein neuer Weg abzweigt. */
function junction([x, z]: XZ): number {
  let best: { a: number; l: WalkLink; i: number; x: number; z: number } | null = null, bd = Infinity;
  for (const n of walk)
    for (const l of n.links) {
      if (l.zebra >= 0 || l.crossings.length) continue;
      for (let i = 1; i < l.pts.length; i++) {
        const [ax, az] = l.pts[i - 1]!, [bx, bz] = l.pts[i]!, q = (bx - ax) ** 2 + (bz - az) ** 2;
        const t = q ? Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / q)) : 0;
        const px = ax + (bx - ax) * t, pz = az + (bz - az) * t, d = Math.hypot(px - x, pz - z);
        if (d < bd) (bd = d), (best = { a: n.id, l, i, x: px, z: pz });
      }
    }
  const { a, l, i } = best!, b = l.to, at: XZ = [best!.x, best!.z];
  for (const u of [a, b]) if (Math.hypot(walk[u]!.x - at[0], walk[u]!.z - at[1]) < 0.4) return u;
  const j = walk.push({ id: walk.length, x: at[0], z: at[1], links: [] }) - 1;
  const cut = (n: number, to: number) => walk[n]!.links.splice(walk[n]!.links.findIndex((k) => k.to === to && k.zebra < 0 && !k.crossings.length), 1);
  cut(a, b);
  cut(b, a);
  link(a, j, [...l.pts.slice(0, i), at]);
  link(j, b, [at, ...l.pts.slice(i)]);
  return j;
}

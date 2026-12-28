import type { XZ } from '../core/path.ts';
import { poi, walk } from '../world/layout.ts';
import { landRoads, ring } from '../world/table/index.ts';

/* Bänder auf Fußwegen: Flachbandkabel, Läufer und was sich sonst über das Land legen lässt. */
/** Vor Fahrbahn und Bohlen hört ein Band auf. */
const FAHRBAHN = 2.75, GLEIS = 1.9;
export const frei = (x: number, z: number): boolean => ring.nearest(x, z).d > GLEIS && landRoads.every((r) => r.path.nearest(x, z).d > FAHRBAHN);

/** Verlauf über mehrere Wegpunkte, aus dem Wegenetz gelesen. Namen in voller Form. */
export function verlauf(namen: readonly string[]): XZ[] {
  const out: XZ[] = [];
  namen.slice(1).forEach((b, i) => {
    const a = namen[i]!, l = walk[poi[a]!]?.links.find((q) => q.to === poi[b]);
    if (!l) throw new Error(`Kein Weg von ${a} nach ${b}`);
    out.push(...l.pts.slice(out.length ? 1 : 0));
  });
  // Wo ein Weg umkehrt, wendet man. Das Band läuft gleich weiter.
  return out.filter(([x, z], i) => { const a = out[i - 1], b = out[i + 1]; return !a || !b || (x - a[0]) * (b[0] - x) + (z - a[1]) * (b[1] - z) > -0.9 * Math.hypot(x - a[0], z - a[1]) * Math.hypot(b[0] - x, b[1] - z); });
}

/** Punkt auf dem Weg, `nx`, `nz` zeigt quer dazu */
export type Quer = { readonly x: number; readonly z: number; readonly nx: number; readonly nz: number };
/** Querschnitte alle `schritt`, an Ecken auf Gehrung */
export function querschnitte(p: readonly XZ[], schritt: number): Quer[] {
  const out: Quer[] = [], dir = p.slice(1).map(([x, z], i) => { const dx = x - p[i]![0], dz = z - p[i]![1], l = Math.hypot(dx, dz); return [dx / l, dz / l, l] as const; });
  dir.forEach(([dx, dz, l], i) => {
    const a = p[i]!, vor = dir[i - 1] ?? [dx, dz], k = 1 / Math.max(0.6, (1 + vor[0] * dx + vor[1] * dz) / 2), n = Math.max(1, Math.round(l / schritt));
    out.push({ x: a[0], z: a[1], nx: (-(vor[1] + dz) / 2) * k, nz: ((vor[0] + dx) / 2) * k });
    for (let j = 1; j < n; j++) out.push({ x: a[0] + (dx * l * j) / n, z: a[1] + (dz * l * j) / n, nx: -dz, nz: dx });
  });
  const [dx, dz] = dir.at(-1)!, e = p.at(-1)!;
  out.push({ x: e[0], z: e[1], nx: -dz, nz: dx });
  return out;
}
/** Freie Strecken, geteilt nach höchstens `stück` Schritten. Nachbarn teilen sich den Querschnitt am Stoß. */
export function stücke(q: readonly Quer[], stück: number, offen: (x: number, z: number) => boolean = frei): Quer[][] {
  const out: Quer[][] = [];
  let teil: Quer[] = [];
  const ab = (): void => { if (teil.length > 1) out.push(teil); };
  for (const s of q) {
    if (!offen(s.x, s.z)) { ab(); teil = []; continue; }
    teil.push(s);
    if (teil.length > stück) { ab(); teil = [s]; }
  }
  ab();
  return out;
}

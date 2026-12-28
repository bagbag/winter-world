import { makeRng, noise2 } from '../../core/math.ts';
import type { XZ } from '../../core/path.ts';
import { GRID, LAKE, floorAt, heightAt, lakeDist } from '../../world/layout.ts';
import { FOX, type Keep } from '../flora/keep.ts';
import { Skin, color, type P3 } from '../flora/skin.ts';
import type { Geo } from '../geo.ts';

export type Walker = 'mensch' | 'kind' | 'fuchs' | 'hase' | 'reh' | 'schlitten';
/** Gelegter Weg durch den Schnee. Daraus entstehen einzelne Abdrücke und die Linien der Bodenmaske. */
export type Trail = { who: Walker; line: XZ[] };
/** Einzelner Abdruck; Form wie die Reifenspuren in `traffic.ts` (`w` quer, `l` längs, `k` Tiefe 0…1) */
export type Print = { x: number; z: number; ry: number; w: number; l: number; k: number };

/** Weicher Linienzug mit leichtem Schlängeln, bricht an Hindernissen ab */
function wander(from: XZ, to: XZ, keep: Keep, sway: number, seed: number): XZ[] {
  const l = Math.hypot(to[0] - from[0], to[1] - from[1]), n = Math.ceil(l / 0.5), nx = -(to[1] - from[1]) / l, nz = (to[0] - from[0]) / l, out: XZ[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, w = (noise2(i * 0.12 + seed, seed * 3) - 0.5) * 2 * sway * Math.sin(t * Math.PI), p: XZ = [from[0] + (to[0] - from[0]) * t + nx * w, from[1] + (to[1] - from[1]) * t + nz * w];
    if (i > 2 && keep.all.at(...p) < 0.35) break;
    out.push(p);
  }
  return out;
}
/** Falllinie hangabwärts, bis es flach wird oder etwas im Weg steht */
function downhill(from: XZ, keep: Keep): XZ[] {
  const out: XZ[] = [from];
  let [x, z] = from, vx = 0, vz = 0;
  for (let i = 0; i < 90; i++) {
    const gx = heightAt(x + GRID, z) - heightAt(x - GRID, z), gz = heightAt(x, z + GRID) - heightAt(x, z - GRID);
    vx = vx * 0.86 - gx * 0.3;
    vz = vz * 0.86 - gz * 0.3;
    const v = Math.hypot(vx, vz);
    if (v < 0.05) break;
    x += (vx / v) * 0.4;
    z += (vz / v) * 0.4;
    if (keep.all.at(x, z) < 0.6) break;
    out.push([x, z]);
  }
  return out;
}

export type Plan = {
  keep: Keep;
  /** Freie Stellen ohne Baum; meist `crowd`-Prüfung gegen die gepflanzten Bäume */
  free: (x: number, z: number) => boolean;
  /** Startpunkte am Rodelhang */
  sleds: readonly XZ[];
};

/** Alle Fährten aus einem Startwert */
export function layTrails({ keep, free, sleds }: Plan, seed = 77): Trail[] {
  const rng = makeRng(seed), out: Trail[] = [];
  // Hindernisse schneiden eine Fährte ab, statt dass sie durch einen Stamm läuft
  const cut = (who: Walker, line: XZ[], min = 6) => {
    const stop = line.findIndex(([x, z], i) => i > 1 && !free(x, z)), l = stop < 0 ? line : line.slice(0, stop);
    if (l.length >= min) out.push({ who, line: l });
  };
  out.push({ who: 'fuchs', line: FOX.map((p): XZ => p) });
  // Rodler: hinunter mit Kufen, daneben zu Fuß wieder hinauf
  for (const s of sleds) {
    const all = downhill(s, keep), tree = all.findIndex((p) => !free(...p)), run = tree < 0 ? all : all.slice(0, Math.max(0, tree - 2));
    if (run.length < 10) continue;
    out.push({ who: 'schlitten', line: run });
    cut('kind', run.map(([x, z], i): XZ => {
      const [a, b] = run[Math.min(run.length - 1, i + 1)]!, [c, d] = run[Math.max(0, i - 1)]!, l = Math.hypot(a - c, b - d) || 1;
      return [x - ((b - d) / l) * 0.8, z + ((a - c) / l) * 0.8];
    }).reverse());
  }
  // Hasen hoppeln über Lichtungen, Rehe ziehen am Waldrand, Spaziergänger kürzen ab
  for (let i = 0; i < 900 && out.length < 74; i++) {
    const a: XZ = [rng.range(-116, 116), rng.range(-72, 72)], ang = rng() * Math.PI * 2, who: Walker = i % 5 === 0 ? 'mensch' : i % 5 < 3 ? 'hase' : 'reh', l = rng.range(9, 26);
    const b: XZ = [a[0] + Math.cos(ang) * l, a[1] + Math.sin(ang) * l], h = heightAt(...a);
    if (keep.all.at(...a) < 1 || !free(...a) || h > (who === 'mensch' ? 4 : 14)) continue;
    if (who === 'mensch' && keep.ways.at(...a) > 3) continue;
    if (who === 'reh' && a[0] > -50 && a[1] > -44) continue;
    cut(who, wander(a, b, keep, who === 'hase' ? 3 : 1.6, i), 14);
  }
  // Rund um den See, wo man zum Eis hinuntergeht
  for (const a of [0.5, 0.9, 2.5, 2.75]) {
    const p = (k: number): XZ => [LAKE.x + Math.cos(a) * LAKE.rx * k, LAKE.z + Math.sin(a) * LAKE.rz * k];
    out.push({ who: 'mensch', line: Array.from({ length: 14 }, (_, i) => p(1.02 + i * 0.022)).filter(([x, z]) => lakeDist(x, z) > 0.97 && free(x, z)) });
  }
  return out;
}

const GAIT: Record<Exclude<Walker, 'schlitten'>, { step: number; side: number; w: number; l: number; k: number }> = {
  mensch: { step: 0.52, side: 0.1, w: 0.1, l: 0.21, k: 0.8 }, kind: { step: 0.36, side: 0.08, w: 0.085, l: 0.16, k: 0.7 },
  fuchs: { step: 0.3, side: 0.025, w: 0.06, l: 0.09, k: 0.55 }, hase: { step: 0.95, side: 0, w: 0.06, l: 0.1, k: 0.5 }, reh: { step: 0.5, side: 0.07, w: 0.055, l: 0.11, k: 0.75 },
};
/** Fährte in Abdrücke zerlegen */
export function prints(trails: readonly Trail[]): Print[] {
  const out: Print[] = [];
  for (const t of trails) {
    if (t.who === 'schlitten') continue;
    const g = GAIT[t.who];
    let left = 0, n = 0;
    for (let i = 1; i < t.line.length; i++) {
      const [ax, az] = t.line[i - 1]!, [bx, bz] = t.line[i]!, l = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / l, dz = (bz - az) / l, ry = Math.atan2(dx, dz);
      for (; left < l; left += g.step, n++) {
        const x = ax + dx * left, z = az + dz * left, put = (side: number, fore: number, w = g.w, len = g.l) => out.push({ x: x - dz * side + dx * fore, z: z + dx * side + dz * fore, ry, w, l: len, k: g.k });
        if (t.who === 'hase') {
          // zwei kleine Pfoten hintereinander, davor die langen Hinterläufe nebeneinander
          put(0.02, -0.16), put(-0.02, 0), put(0.07, 0.2, 0.065, 0.17), put(-0.07, 0.2, 0.065, 0.17);
        } else put(n % 2 ? g.side : -g.side, 0);
      }
      left -= l;
    }
  }
  return out;
}

const HOLLOW = color(0x91a3c0), EDGE = color(0xb3c1d8);
/** Abdrücke als dünne Netze für die Nähe: dunkle Mulde, hellerer Auslauf nach vorn; `lift` hebt eine Fährte an, die andere kreuzt. */
export function drawPrints(g: Geo, list: readonly Print[], lift = 0): void {
  let s = new Skin();
  list.forEach((p, i) => {
    const dx = Math.sin(p.ry), dz = Math.cos(p.ry), at = (u: number, v: number): P3 => {
      const x = p.x + dz * u * p.w * 0.5 + dx * v * p.l * 0.5, z = p.z - dx * u * p.w * 0.5 + dz * v * p.l * 0.5;
      return [x, floorAt(x, z) + 0.022 + lift + (i % 2) * 0.002, z];
    };
    const A = at(-0.7, -1), B = at(0.7, -1), C = at(1, 0.35), D = at(0, 1), E = at(-1, 0.35);
    s.tri(A, B, C, [0, 1, 0], HOLLOW), s.tri(A, C, E, [0, 1, 0], HOLLOW), s.tri(E, C, D, [0, 1, 0], EDGE);
    if (i % 12 === 11 || i === list.length - 1) {
      s.into(g, 0);
      s = new Skin();
    }
  });
}
/** Zwei Kufenrillen mit aufgeworfenem Rand */
export function drawRuts(g: Geo, trails: readonly Trail[], gauge = 0.42): void {
  for (const t of trails) {
    if (t.who !== 'schlitten') continue;
    for (const side of [-1, 1])
      for (let i = 1; i < t.line.length; i += 6) {
        const s = new Skin();
        for (let j = i; j < Math.min(t.line.length, i + 6); j++) {
          const rib = (k: number): P3[] => {
            const [x, z] = t.line[k]!, [a, b] = t.line[Math.min(t.line.length - 1, k + 1)]!, [c, d] = t.line[Math.max(0, k - 1)]!, l = Math.hypot(a - c, b - d) || 1, nx = -(b - d) / l, nz = (a - c) / l;
            return ([[-0.11, 0], [-0.045, 0.045], [-0.03, 0.02], [0.03, 0.02], [0.045, 0.045], [0.11, 0]] as const).map(([u, h]): P3 => {
              const o = (side * gauge) / 2 + u, px = x + nx * o, pz = z + nz * o;
              return [px, heightAt(px, pz) + h, pz];
            });
          };
          const A = rib(j - 1), B = rib(j);
          for (let k = 1; k < 6; k++) s.quad(A[k - 1]!, A[k]!, B[k]!, B[k - 1]!, [0, 1, 0], k === 3 ? HOLLOW : color(0xdbe4f0), 0.2);
        }
        s.into(g, 0);
      }
  }
}

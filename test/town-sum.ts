import { type Path } from '../src/core/path.ts';
import { heightAt, houses, roads } from '../src/world/layout.ts';

/** Die Stadt bleibt beim Vergrößern des Tisches in diesen Grenzen stehen. */
const X = 120, Z = 75;
/** Mittellinien der künftigen Landstraßen; so weit darf ihr Bau das Gelände ändern. */
const CORRIDORS = [[-120, -82, -5], [88, 120, 8]] as const;
const REACH = 16;

/** FNV-1a über die genauen Werte */
class Sum {
  private h = 0x811c9dc5;
  private readonly num = new DataView(new ArrayBuffer(8));
  private byte(b: number): void {
    this.h = Math.imul(this.h ^ b, 0x01000193);
  }
  add(...values: (number | string | boolean)[]): void {
    for (const v of values) {
      if (typeof v === 'string') for (const b of new TextEncoder().encode(`${v}\0`)) this.byte(b);
      else {
        this.num.setFloat64(0, Number(v));
        for (let i = 0; i < 8; i++) this.byte(this.num.getUint8(i));
      }
    }
  }
  get hex(): string {
    return (this.h >>> 0).toString(16).padStart(8, '0');
  }
}
const within = (x: number, z: number): boolean => Math.abs(x) <= X && Math.abs(z) <= Z;
const pathWithin = (p: Path): boolean => p.xs.every((x, i) => within(x, p.zs[i]!));

/**
 * Prüfsummen der heutigen Stadt: Häuser samt Kennung und Reihenfolge, Straßen, Höhen.
 * Sie bleiben gleich, wenn ringsum Regionen dazukommen. Die Höhen der äußersten Reihe und der zwei Korridore zählen nicht mit.
 * Häuser der Regionen (`key` mit „/“) zählen nicht mit, auch wenn sie im Rechteck stehen. Hausnamen fehlen, weil erst die Simulation sie vergibt.
 */
export function townSum(): { houses: string; roads: string; heights: string } {
  const h = new Sum(), r = new Sum(), y = new Sum();
  for (const q of houses) if (within(q.x, q.z) && !q.key.includes('/')) h.add(q.id, q.role, q.x, q.y, q.z, q.ry, q.w, q.d, q.floors, q.style, q.hue, q.roof, q.gable, q.quarter, q.seed, ...q.door);
  for (const e of roads) if (pathWithin(e.path)) r.add(e.id, e.a, e.b, e.walks, !!e.loop, ...e.path.xs, ...e.path.zs);
  for (let z = -Z + 0.5; z < Z; z += 0.5)
    for (let x = -X + 0.5; x < X; x += 0.5) {
      const free = CORRIDORS.every(([x0, x1, cz]) => Math.hypot(x - Math.min(x1, Math.max(x0, x)), z - cz) >= REACH);
      if (free) y.add(heightAt(x, z));
    }
  return { houses: h.hex, roads: r.hex, heights: y.hex };
}

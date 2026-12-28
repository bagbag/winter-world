import { angleDamp, clamp } from '../../core/math.ts';
import { heightAt } from '../../world/layout.ts';
import type { Spot } from '../../contract.ts';
import type { Eye } from '../cabin/types.ts';
import { schau, type Bühne } from './quelle.ts';

/** Richtungen, die geprüft werden, und wie oft */
const RINGSUM = 16, ALLE = 0.4;
const kurz = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

/** Aus welcher Richtung man `ziel` in Augenhöhe am besten sieht; null: von nirgends. `vorn`: Richtung, in die es schaut, `jetzt`: von wo man gerade schaut */
export function freierBlick(b: Pick<Bühne, 'sieht'>, ziel: Spot, vorn: number | null, weit: number, hoch: number, jetzt: number | null = null): number | null {
  let best: number | null = null, kosten = Infinity;
  for (let i = 0; i < RINGSUM; i++) {
    const a = (jetzt ?? vorn ?? 0) + (i / RINGSUM) * Math.PI * 2, x = ziel.x + Math.sin(a) * weit, z = ziel.z + Math.cos(a) * weit, y = Math.max(ziel.y + hoch, heightAt(x, z) + 0.6);
    // Lieber schräg von vorn als genau davor: Dort liefe man ihm vor die Füße.
    const k = (vorn === null ? 0 : 0.7 * Math.abs(Math.abs(kurz(a - vorn)) - 0.45)) + (jetzt === null ? 0 : 0.3 * Math.abs(kurz(a - jetzt)) + (i ? 0.18 : 0));
    if (k >= kosten || !b.sieht({ x, y, z }, ziel) || !b.sieht({ x: x + Math.cos(a) * 0.5, y, z: z - Math.sin(a) * 0.5 }, ziel) || !b.sieht({ x: x - Math.cos(a) * 0.5, y, z: z + Math.sin(a) * 0.5 }, ziel)) continue;
    [best, kosten] = [a, k];
  }
  return best;
}

/** Geht neben etwas her, das sich bewegt, und hält es groß im Bild. Verdeckt es etwas, geht man herum oder steht nach einem Lidschlag drüben. */
export class Neben {
  private yaw: number | null = null;
  private soll = 0;
  private prüfe = 0;
  /** Punkt, den man ansieht: folgt dem Ziel weich */
  x = 0;
  y = 0;
  z = 0;
  private lid = 0;
  private blind = 0;
  /** Rückgabe: wie dunkel der Schleier ist */
  folge(b: Pick<Bühne, 'sieht'>, out: Eye, ziel: Spot, vorn: number | null, weit: number, hoch: number, dt: number): number {
    this.lid = Math.max(0, this.lid - dt / 0.35);
    this.prüfe -= dt;
    if (this.yaw === null || this.prüfe <= 0) {
      this.prüfe = ALLE;
      const a = freierBlick(b, ziel, vorn, weit, hoch, this.yaw), alt = this.yaw;
      if (alt === null || (a !== null && Math.abs(kurz(a - alt)) > 1.2)) [this.yaw, this.lid] = [a ?? vorn ?? 0, 1];
      if (alt === null) [this.x, this.y, this.z] = [ziel.x, ziel.y, ziel.z];
      this.soll = a ?? this.yaw!;
    }
    this.yaw = angleDamp(this.yaw!, this.soll, 1.1, dt);
    const k = Math.hypot(ziel.x - this.x, ziel.z - this.z) > 4 ? 1 : 1 - Math.exp(-7 * dt);
    this.x += (ziel.x - this.x) * k;
    this.y += (ziel.y - this.y) * k;
    this.z += (ziel.z - this.z) * k;
    const x = this.x + Math.sin(this.yaw) * weit, z = this.z + Math.cos(this.yaw) * weit;
    const y = Math.max(this.y + hoch, heightAt(x, z) + 0.6);
    // Unterwegs zur neuen Richtung steht etwas davor: nicht hindurchgehen, sondern gleich drüben stehen.
    this.blind = b.sieht({ x, y, z }, this) ? 0 : this.blind + dt;
    if (this.blind > 0.2 && Math.abs(kurz(this.soll - this.yaw)) > 0.15) [this.yaw, this.lid, this.blind] = [this.soll, 1, 0];
    schau(out, x, y, z, this.x, this.y, this.z);
    return clamp(this.lid);
  }
}

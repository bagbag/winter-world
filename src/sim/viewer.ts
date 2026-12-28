import { clamp } from '../core/math.ts';
import { houses } from '../world/layout.ts';
import type { World } from './world.ts';

const PLACES: [string, number, number, number][] = [
  ['über dem Marktplatz', -12, 5, 16], ['über dem Bahnhof', -12, 46, 14], ['über dem See', 78, 34, 20], ['über dem Bergdorf', 64, -24, 12], ['über dem Gipfel', 84, -44, 14],
  ['vor der Werkstatt', -80, 70, 18], ['über dem Winterwald', -78, -15, 26], ['über der Pinzette', -37, 70, 8], ['über den Gärten', -8, 70, 12],
];

/**
 * Für die Bewohner ist die Kamera ein Himmelskörper. Hier steht, wo er steht,
 * wie lange er etwas ansieht und was die Sternwarte darüber notiert.
 */
export class Viewer {
  readonly w: World;
  x = 0;
  y = 90;
  z = 160;
  fx = 0;
  fz = 0;
  dist = 200;
  /** Zuschauer steuert selbst */
  active = false;
  present = false;
  watched = 0;
  waves = 0;
  /** So viele Sekunden liegt der Blick schon ruhig. */
  dwell = 0;
  private lx = 0;
  private lz = 0;
  private seen = new Map<string, number>();

  constructor(w: World) {
    this.w = w;
  }
  look(cam: { x: number; y: number; z: number }, focus: { x: number; z: number }, active: boolean): void {
    this.x = cam.x;
    this.y = cam.y;
    this.z = cam.z;
    this.fx = focus.x;
    this.fz = focus.z;
    this.dist = Math.hypot(cam.x - focus.x, cam.y, cam.z - focus.z);
    this.active = active;
    this.present = true;
  }
  place(): string {
    for (const [n, x, z, r] of PLACES) if (Math.hypot(this.fx - x, this.fz - z) < r) return n;
    const h = houses.reduce((a, b) => (Math.hypot(a.x - this.fx, a.z - this.fz) < Math.hypot(b.x - this.fx, b.z - this.fz) ? a : b));
    return !h.name ? 'über einem verschneiten Dach' : h.name.includes('„') ? `über ${h.name}` : `über „${h.name}“`;
  }
  step(dt: number): void {
    if (!this.present) return;
    this.dwell = Math.hypot(this.fx - this.lx, this.fz - this.lz) < 3 ? this.dwell + dt : 0;
    if (this.dwell === 0) {
      this.lx = this.fx;
      this.lz = this.fz;
    }
    if (this.dist < 60) {
      this.watched += dt;
      const p = this.place();
      this.seen.set(p, (this.seen.get(p) ?? 0) + dt);
    }
    if (this.dwell > 5 && this.dist < 34) this.w.people.notice(this.fx, this.fz);
  }
  report(): string {
    if (!this.present || this.watched < 5) return 'Die Sternwarte meldet: Das Große Auge steht hoch und schweigt. Astronomin Lupe bleibt wach.';
    const [p, t] = [...this.seen].sort((a, b) => b[1] - a[1])[0]!;
    const s = Math.round(t);
    const end = this.waves > 2 ? `${this.waves} Bürger winkten. Es soll zurückgeschaut haben.` : this.waves ? 'Jemand winkte hinauf.' : 'Niemand traute sich zu winken.';
    return `Das Große Auge verweilte ${s} Sekunden ${p}. ${end}`;
  }
  phase(): string {
    return this.dist < 25 ? 'Großes Auge: beunruhigend nah' : this.dist < 90 ? 'Großes Auge: gut sichtbar' : 'Großes Auge: fern, aber freundlich';
  }
  /** Zählung beginnt mit jeder Ausgabe neu. */
  reset(): void {
    this.watched = 0;
    this.waves = 0;
    this.seen.clear();
  }
  azimuth(x: number, z: number): number {
    return Math.atan2(this.x - x, this.z - z);
  }
  elevation(x: number, y: number, z: number): number {
    return clamp(Math.atan2(this.y - y, Math.hypot(this.x - x, this.z - z)), 0.12, 1.4);
  }
}

import * as THREE from 'three';
import { clamp } from '../../core/math.ts';
import { Evader, type Aim, type Frame, type Limits } from './evade.ts';
import type { Setting } from './rig.ts';

const LIMITS: Limits = { pitch: [0.06, 1.3], yaw: 0.9 };

/** Hält Filmeinstellungen frei: am Schnitt gleich vom besten Platz aus, in der Fahrt mit sanftem Ausweichen. */
export class FilmGuard {
  private readonly set: Setting;
  private readonly evade: Evader;
  private readonly at: Aim = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, dist: 1 };
  /** Änderung je Sekunde für die Vorausschau */
  private readonly rate: Aim = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, dist: 0 };

  constructor(set: Setting) {
    this.set = set;
    this.evade = new Evader(set.sight);
  }
  /**
   * Verändert `pos` so, dass `look` zu sehen ist. `cut` gilt im ersten Bild einer Einstellung, `free` für Einstellungen,
   * die ihren Weg selbst verantworten (`Shot.free`); dort bleibt alles unberührt.
   */
  apply(pos: THREE.Vector3, look: THREE.Vector3, cam: THREE.PerspectiveCamera, dt: number, cut: boolean, free: boolean): void {
    if (free) return this.evade.reset();
    const a = this.at, r = this.rate, dx = pos.x - look.x, dy = pos.y - look.y, dz = pos.z - look.z, dist = Math.hypot(dx, dy, dz) || 1;
    const now: Aim = { x: look.x, y: look.y, z: look.z, yaw: Math.atan2(dx, dz), pitch: Math.asin(dy / dist), dist };
    if (cut) Object.assign(r, { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, dist: 0 });
    else if (dt > 0) {
      const k = 1 - Math.exp(-3 * dt);
      for (const q of ['x', 'y', 'z', 'yaw', 'pitch', 'dist'] as const) {
        const d = now[q] - a[q];
        r[q] += ((q === 'yaw' ? Math.atan2(Math.sin(d), Math.cos(d)) : d) / dt - r[q]) * k;
      }
    }
    Object.assign(a, now);
    const aim = (t: number, o: Aim) => {
      for (const q of ['x', 'y', 'z', 'yaw', 'pitch', 'dist'] as const) o[q] = a[q] + r[q] * t;
      o.dist = Math.max(3, o.dist);
    };
    const half = Math.tan((cam.fov * Math.PI) / 360), small = Math.min(1.4, dist * half * 0.12);
    const f: Frame = { wide: small, tall: Math.min(small, 0.8), half, aspect: cam.aspect };
    const lim: Limits = { ...LIMITS, pitch: [Math.min(LIMITS.pitch[0], now.pitch), LIMITS.pitch[1]] };
    const prepare = (t: number) => this.set.sight.movers(this.set.movers(Math.max(0, t)));
    if (cut) this.evade.choose(aim, f, lim, prepare);
    else this.evade.update(dt, aim, f, lim, prepare, true);
    const e = this.evade, yaw = a.yaw + e.yaw, pitch = clamp(a.pitch + e.pitch, lim.pitch[0], 1.42), d = dist * Math.exp(e.near), { half: [hx, hz], height } = this.set.sight.terrain;
    pos.set(look.x + Math.sin(yaw) * Math.cos(pitch) * d, look.y + Math.sin(pitch) * d, look.z + Math.cos(yaw) * Math.cos(pitch) * d);
    if (Math.abs(pos.x) <= hx && Math.abs(pos.z) <= hz && !this.set.sight.inHollow(pos.x, pos.y, pos.z)) pos.y = Math.max(pos.y, height(pos.x, pos.z) + 0.75);
  }
}

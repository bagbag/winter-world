import * as THREE from 'three';
import { clamp } from '../../core/math.ts';
import { Arc, type View } from './arc.ts';
import { Evader, type Aim, type Frame, type Limits } from './evade.ts';
import type { Setting } from './rig.ts';

/** Blick aus Standort und Ziel */
export function viewOf(pos: THREE.Vector3, look: THREE.Vector3): View {
  const dx = pos.x - look.x, dy = pos.y - look.y, dz = pos.z - look.z, dist = Math.hypot(dx, dy, dz) || 1;
  return { x: look.x, y: look.y, z: look.z, yaw: Math.atan2(dx, dz), pitch: Math.asin(dy / dist), dist };
}
/** Umkehrung von `viewOf` */
export function standOf(v: View, pos: THREE.Vector3, look: THREE.Vector3): void {
  look.set(v.x, v.y, v.z);
  pos.set(v.x + Math.sin(v.yaw) * Math.cos(v.pitch) * v.dist, v.y + Math.sin(v.pitch) * v.dist, v.z + Math.cos(v.yaw) * Math.cos(v.pitch) * v.dist);
}
/** So weit darf sich der Blick im Flug höchstens drehen, in rad. Mehr macht schwindlig. */
const SWING = 1.9;
/** So hoch über dem Boden muss eine Einstellung enden, damit die Kamera abhebt. Tiefer steht sie zwischen Leuten, Buden und Möbeln, die der Wächter nicht alle kennt. */
const CLEAR = 4.5;
/** So weit vor dem Tisch bleibt der Flug noch vor der Zimmerwand (`FRONT` in parlor.ts). */
const WALL = 310;
/** Neigungen für den Flug, von flach nach steil. Je steiler, desto höher über Bergen und Dächern. */
const TILTS = [0, 0.15, 0.3, 0.45, 0.6] as const;
/** So viel steiler als gewünscht darf der Blick beim Ausweichen höchstens werden, in rad. Lieber zur Seite oder näher heran: Von oben sieht man nur Dächer und Mützen. */
const HEBT = 0.14;
const LIMITS: Limits = { pitch: [0.06, 1.3], yaw: 0.9 };
/** Mitte und vier Punkte auf halbem Weg zum Bildrand, in halben Bildhöhen: Was davon dicht vor der Kamera endet, ist zugestellt. */
const PROBEN = [[0, 0], [0.6, 0], [-0.6, 0], [0, 0.45], [0, -0.45]] as const;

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
   * die ihren Weg selbst verantworten (`Shot.free`); dort bleibt alles unberührt. Mit `still` bleibt der Platz vom Schnitt stehen.
   */
  apply(pos: THREE.Vector3, look: THREE.Vector3, cam: THREE.PerspectiveCamera, dt: number, cut: boolean, free: boolean, still = false): void {
    if (free) return this.evade.reset();
    const a = this.at, r = this.rate, now: Aim = viewOf(pos, look), { dist } = now;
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
    const lim: Limits = { ...LIMITS, pitch: [Math.min(LIMITS.pitch[0], now.pitch), Math.min(now.pitch + HEBT, LIMITS.pitch[1])] };
    const prepare = (t: number) => this.set.sight.movers(this.set.movers(Math.max(0, t)));
    if (cut) this.evade.choose(aim, f, lim, prepare);
    else this.evade.update(dt, aim, f, lim, prepare, !still);
    const e = this.evade, yaw = a.yaw + e.yaw, pitch = clamp(a.pitch + e.pitch, lim.pitch[0], 1.42), d = dist * Math.exp(e.near), { half: [hx, hz], height } = this.set.sight.terrain;
    pos.set(look.x + Math.sin(yaw) * Math.cos(pitch) * d, look.y + Math.sin(pitch) * d, look.z + Math.cos(yaw) * Math.cos(pitch) * d);
    if (Math.abs(pos.x) <= hx && Math.abs(pos.z) <= hz && !this.set.sight.inHollow(pos.x, pos.y, pos.z)) pos.y = Math.max(pos.y, height(pos.x, pos.z) + 0.75);
  }
  /** Gibt es für diese Einstellung einen freien Platz? Die laufende bleibt unberührt. */
  sees(pos: THREE.Vector3, look: THREE.Vector3, cam: THREE.PerspectiveCamera): boolean {
    const back = this.merke();
    this.apply(pos, look, cam, 0, true, false);
    back();
    return !this.blind(pos, look, cam);
  }
  /** Steht gerade eine Wand vor der Kamera, oder die Kamera in etwas? Was erst nahe beim Ziel im Weg ist, gehört meist zu ihm. */
  blind(pos: THREE.Vector3, look: THREE.Vector3, cam: THREE.PerspectiveCamera): boolean {
    const { sight } = this.set, { yaw, pitch, dist } = viewOf(pos, look), h = Math.tan((cam.fov * Math.PI) / 360) * dist;
    sight.movers(this.set.movers(0));
    if (sight.crowded(pos.x, pos.y, pos.z, 0.1)) return true;
    const zu = PROBEN.filter(([a, b]) => {
      const u = a * h * Math.min(1.5, cam.aspect), v = b * h, up = -Math.sin(pitch) * v;
      return !sight.clear(pos.x, pos.y, pos.z, look.x + Math.cos(yaw) * u + Math.sin(yaw) * up, look.y + Math.cos(pitch) * v, look.z - Math.sin(yaw) * u + Math.cos(yaw) * up, undefined, 0.6);
    });
    return zu.length >= 3;
  }
  /** Merkt sich das Ausweichen der laufenden Einstellung und gibt zurück, was es wiederherstellt. */
  private merke(): () => void {
    const { yaw, pitch, near } = this.evade, at = { ...this.at }, rate = { ...this.rate };
    return () => {
      this.evade.reset(yaw, pitch, near);
      Object.assign(this.at, at);
      Object.assign(this.rate, rate);
    };
  }
  /**
   * Flug über den Tisch, der überall Luft um sich hat und auf dem freien Platz vor `look` landet, den `apply` dort hält.
   * null: Hier führt keiner ruhig hinüber. Dann gilt weiter das Ausweichen der laufenden Einstellung.
   */
  fly(from: View, pos: THREE.Vector3, look: THREE.Vector3, cam: THREE.PerspectiveCamera, free: boolean): Arc | null {
    const back = this.merke();
    this.apply(pos, look, cam, 0, true, free);
    const arc = this.arc(from, viewOf(pos, look), cam);
    if (!arc) back();
    return arc;
  }
  private arc(from: View, to: View, cam: THREE.PerspectiveCamera): Arc | null {
    const { sight, view } = this.set, turn = to.yaw - from.yaw, end = { ...to, yaw: from.yaw + Math.atan2(Math.sin(turn), Math.cos(turn)) }, half = Math.tan((cam.fov * Math.PI) / 360);
    const v = { ...from }, pos = new THREE.Vector3(), look = new THREE.Vector3(), N = 90;
    if (Math.abs(end.yaw - from.yaw) > SWING) return null;
    const { half: [, hz], height } = sight.terrain;
    standOf(from, pos, look);
    if (pos.y - height(pos.x, pos.z) < CLEAR) return null;
    // Zu den bewegten Körpern gehören auch die Häuser der Bleistiftallee.
    sight.movers(this.set.movers(0));
    for (const tilt of TILTS) {
      const arc = new Arc(from, end, half, view.max * 0.7, tilt);
      let free = true;
      for (let i = 0; i <= N && free; i++) {
        arc.at(i / N, v);
        standOf(v, pos, look);
        free = v.pitch < 1.4 && Math.abs(pos.z) < hz + WALL && !sight.crowded(pos.x, pos.y, pos.z, 0.6);
      }
      if (free) return arc;
    }
    return null;
  }
}

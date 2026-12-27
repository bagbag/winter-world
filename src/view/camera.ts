import * as THREE from 'three';
import { clamp, damp, lerp, smooth } from '../core/math.ts';
import { HALF_X, HALF_Z, heightAt, houses, inRect, WORKSHOP, type Rect } from '../world/layout.ts';

export type View = { x: number; y: number; z: number; yaw: number; pitch: number; dist: number };
const solids: (Rect & { top: number })[] = [
  ...houses.map((h) => ({ x: h.x, z: h.z, ry: h.ry, w: h.w, d: h.d, top: h.y + h.floors * 2 + 4.6 })),
  { x: -22, z: -21, ry: 0, w: 8, d: 15, top: 21 },
  { x: -12, z: 41.6, ry: 0, w: 18, d: 4.4, top: 7.4 },
  { x: -12, z: 5, ry: 0, w: 6, d: 6, top: 12.5 },
  // Bergdorf: Kapelle mit Turm, Alm, Sonnenterrasse
  { x: 66.8, z: -25.2, ry: 0, w: 3.6, d: 4.6, top: 15.3 },
  { x: 66.8, z: -23.6, ry: 0, w: 1.6, d: 1.6, top: 19.2 },
  { x: 71.8, z: -20.88, ry: 0, w: 5.3, d: 3.5, top: 14.7 },
  { x: 67.75, z: -20.53, ry: 0, w: 2.9, d: 2.6, top: 13.5 },
  { x: 86, z: -45, ry: 0, w: 8, d: 6, top: 42 },
  { x: 89.5, z: -46.2, ry: 0, w: 5, d: 9.4, top: 39.5 },
];
/** Höhe, über der die Kamera bleiben muss */
export function ceilingAt(x: number, z: number): number {
  if (Math.abs(x) > HALF_X + 1 || Math.abs(z) > HALF_Z + 1) return -3.5;
  let h = heightAt(x, z) + 0.75;
  for (const s of solids) if (inRect(s, x, z, 0.7)) h = Math.max(h, s.top);
  return h;
}

/** Schnittbild der Fabrik: Dort steht das Blickziel nicht auf dem Berg, sondern wandert mit z durch die Etagen. */
const CUT = { back: 62, front: HALF_Z, low: WORKSHOP.y0 + 2, high: WORKSHOP.y1 - 2, edge: 3, /** Drehpunkt in der Tiefe: die Rollenbahn */ pivot: 71 };
/** 1 vor dem Schnitt, 0 außerhalb und beim Blick von hinten */
function cutAt(x: number, z: number, yaw: number): number {
  return smooth(WORKSHOP.x0 - CUT.edge, WORKSHOP.x0, x) * (1 - smooth(WORKSHOP.x1, WORKSHOP.x1 + CUT.edge, x)) * smooth(CUT.back - CUT.edge, CUT.back, z) * smooth(0.2, 0.6, Math.cos(yaw));
}
const CUT_SLOPE = (CUT.front - CUT.back) / (CUT.high - CUT.low);

/** Freie Kamera: greifen, drehen, zoomen. Maus, Touch und Tastatur. */
export class CameraRig {
  readonly goal: View = { x: 0, y: 2, z: 6, yaw: 0, pitch: 0.55, dist: 190 };
  readonly now: View = { ...this.goal };
  onInput: () => void = () => {};
  onTap: (x: number, y: number) => void = () => {};
  /** Beim Begleiten verschiebt Ziehen nicht, sondern dreht. */
  locked = false;
  private cam: THREE.PerspectiveCamera;
  private el: HTMLElement;
  private pts = new Map<number, { x: number; y: number; bx: number; by: number; t: number; rotate: boolean }>();
  private keys = new Set<string>();
  private lift = 0;
  private cut = 0;
  private ray = new THREE.Raycaster();

  constructor(cam: THREE.PerspectiveCamera, el: HTMLElement) {
    this.cam = cam;
    this.el = el;
    el.addEventListener('pointerdown', (e) => {
      el.setPointerCapture(e.pointerId);
      this.pts.set(e.pointerId, { x: e.clientX, y: e.clientY, bx: e.clientX, by: e.clientY, t: performance.now(), rotate: e.button === 2 || e.button === 1 || e.shiftKey || e.ctrlKey });
    });
    el.addEventListener('pointermove', (e) => this.move(e));
    const end = (e: PointerEvent) => {
      const p = this.pts.get(e.pointerId);
      this.pts.delete(e.pointerId);
      if (p && e.type === 'pointerup' && Math.hypot(e.clientX - p.bx, e.clientY - p.by) < 7 && performance.now() - p.t < 450) this.onTap(e.clientX, e.clientY);
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    el.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.onInput();
      const k = Math.exp(clamp(e.deltaY * (e.deltaMode ? 24 : 1), -120, 120) * (e.ctrlKey ? 0.009 : 0.0022));
      this.zoom(k, e.clientX, e.clientY);
    }, { passive: false });
    window.addEventListener('keydown', (e) => {
      if ((e.target as HTMLElement).closest?.('input,textarea,select,[role=slider]')) return;
      if (/^(Arrow|Key[QEWASD]$|Equal|Minus)/.test(e.code) && !e.metaKey && !e.ctrlKey && !e.altKey) {
        this.keys.add(e.code);
        this.onInput();
        if (e.code.startsWith('Arrow')) e.preventDefault();
      }
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
  }

  private zoom(k: number, px?: number, py?: number): void {
    const g = this.goal, before = g.dist;
    g.dist = clamp(g.dist * k, 6, 290);
    if (this.locked || px === undefined || py === undefined) return;
    const hit = this.ground(px, py);
    if (!hit) return;
    const f = 1 - g.dist / before;
    // Der Strahl endet an der Schnittfläche; welche Etage gemeint ist, sagt seine Höhe
    const z = hit.z > CUT.front - 1 ? lerp(hit.z, clamp(CUT.front - (hit.y - CUT.low) * CUT_SLOPE, CUT.back, CUT.front), cutAt(hit.x, CUT.front, g.yaw)) : hit.z;
    g.x += (hit.x - g.x) * f;
    g.z += (z - g.z) * f;
  }
  /** Punkt der Anlage unter dem Zeiger */
  ground(px: number, py: number): THREE.Vector3 | null {
    this.ray.setFromCamera(new THREE.Vector2((px / window.innerWidth) * 2 - 1, 1 - (py / window.innerHeight) * 2), this.cam);
    const { origin: o, direction: d } = this.ray.ray, p = new THREE.Vector3();
    let last = 0;
    for (let t = 1; t < 500; t *= 1.015, t += 0.2) {
      p.copy(o).addScaledVector(d, t);
      if (Math.abs(p.x) < HALF_X && Math.abs(p.z) < HALF_Z && p.y < heightAt(p.x, p.z)) return p.copy(o).addScaledVector(d, (last + t) / 2);
      if (p.y < -8) return null;
      last = t;
    }
    return null;
  }
  private move(e: PointerEvent): void {
    const p = this.pts.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (this.pts.size === 1) {
      if (Math.hypot(e.clientX - p.bx, e.clientY - p.by) < 4) return;
      this.onInput();
      if (p.rotate || this.locked) this.turn(-dx * 0.0055, dy * 0.0045);
      else this.pan(-dx, -dy);
    } else if (this.pts.size === 2) {
      const o = [...this.pts.entries()].find(([id]) => id !== e.pointerId)![1];
      const a0 = Math.atan2(p.y - o.y, p.x - o.x), a1 = Math.atan2(e.clientY - o.y, e.clientX - o.x);
      const d0 = Math.hypot(p.x - o.x, p.y - o.y), d1 = Math.hypot(e.clientX - o.x, e.clientY - o.y);
      this.onInput();
      if (d1 > 12 && d0 > 12) this.zoom(d0 / d1, (e.clientX + o.x) / 2, (e.clientY + o.y) / 2);
      let da = a1 - a0;
      if (da > Math.PI) da -= Math.PI * 2;
      if (da < -Math.PI) da += Math.PI * 2;
      // Drehen folgt den Fingern; gemeinsames Schieben nach oben oder unten kippt
      this.turn(da, dy * 0.0025);
    }
    p.x = e.clientX;
    p.y = e.clientY;
  }
  private turn(yaw: number, pitch: number): void {
    this.goal.yaw += yaw;
    this.goal.pitch = clamp(this.goal.pitch + pitch, 0.06, 1.42);
  }
  private pan(dx: number, dy: number): void {
    const g = this.goal, k = (2 * g.dist * Math.tan((this.cam.fov * Math.PI) / 360)) / window.innerHeight;
    const s = Math.sin(g.yaw), c = Math.cos(g.yaw), f = dy * k * lerp(1 / Math.max(0.35, Math.sin(g.pitch)), CUT_SLOPE, cutAt(g.x, g.z, g.yaw));
    g.x += dx * k * c + f * s;
    g.z += -dx * k * s + f * c;
  }

  jump(v: Partial<View>, instant = false): void {
    Object.assign(this.goal, v);
    // kürzeste Drehrichtung
    while (this.goal.yaw - this.now.yaw > Math.PI) this.goal.yaw -= Math.PI * 2;
    while (this.goal.yaw - this.now.yaw < -Math.PI) this.goal.yaw += Math.PI * 2;
    if (instant) Object.assign(this.now, this.goal);
  }
  /** Freie Kamera dort übernehmen, wo die Filmkamera gerade steht */
  adopt(pos: THREE.Vector3, target: THREE.Vector3): void {
    const d = pos.clone().sub(target), dist = clamp(d.length(), 6, 290);
    this.jump({ x: target.x, y: target.y, z: target.z, dist, yaw: Math.atan2(d.x, d.z), pitch: clamp(Math.asin(d.y / d.length()), 0.06, 1.42) }, true);
  }

  update(dt: number, follow: { x: number; y: number; z: number } | null, calm: boolean): void {
    const g = this.goal, n = this.now, sp = dt * 420;
    if (this.keys.size && !this.locked) {
      const k = this.keys, on = (...c: string[]) => (c.some((q) => k.has(q)) ? 1 : 0);
      this.pan((on('ArrowRight', 'KeyD') - on('ArrowLeft', 'KeyA')) * sp, (on('ArrowDown', 'KeyS') - on('ArrowUp', 'KeyW')) * sp);
    }
    if (this.keys.size) {
      if (this.keys.has('KeyQ')) this.turn(dt * 0.9, 0);
      if (this.keys.has('KeyE')) this.turn(-dt * 0.9, 0);
      if (this.keys.has('Equal')) this.zoom(Math.exp(-dt));
      if (this.keys.has('Minus')) this.zoom(Math.exp(dt));
    }
    if (follow) {
      g.x = follow.x;
      g.y = follow.y;
      g.z = follow.z;
    } else {
      g.x = clamp(g.x, -HALF_X, HALF_X);
      g.z = clamp(g.z, -HALF_Z, HALF_Z);
      const floor = lerp(CUT.low, CUT.high, clamp((CUT.front - g.z) / (CUT.front - CUT.back)));
      g.y = lerp(lerp(heightAt(g.x, g.z) + 0.9, floor, cutAt(g.x, g.z, g.yaw)), 2, clamp((g.dist - 60) / 90));
    }
    const r = calm ? 30 : 7;
    n.yaw = damp(n.yaw, g.yaw, r, dt);
    n.pitch = damp(n.pitch, g.pitch, r, dt);
    n.dist = damp(n.dist, g.dist, r, dt);
    n.x = damp(n.x, g.x, follow ? 12 : r, dt);
    n.y = damp(n.y, g.y, follow ? 6 : 3.5, dt);
    n.z = damp(n.z, g.z, follow ? 12 : r, dt);
    // z wählt im Schnitt nur die Etage; die Kamera selbst bleibt davor
    this.cut = damp(this.cut, follow ? 0 : cutAt(n.x, n.z, n.yaw) * (1 - clamp((n.dist - 60) / 90)), r, dt);
    const c = Math.cos(n.pitch) * n.dist, x = n.x + Math.sin(n.yaw) * c, tz = lerp(n.z, CUT.pivot, this.cut), z = tz + Math.cos(n.yaw) * c, y = n.y + Math.sin(n.pitch) * n.dist;
    this.lift = damp(this.lift, Math.max(0, ceilingAt(x, z) - y), 9, dt);
    this.cam.position.set(x, Math.max(y + this.lift, heightAt(x, z) * (Math.abs(x) < HALF_X && Math.abs(z) < HALF_Z ? 1 : 0) + (Math.abs(x) < HALF_X && Math.abs(z) < HALF_Z ? 0.6 : -3.5)), z);
    this.cam.lookAt(n.x, n.y, tz);
    this.el.style.cursor = this.pts.size ? 'grabbing' : 'grab';
  }
}

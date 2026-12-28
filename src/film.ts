import * as THREE from 'three';
import { makeRng, smooth } from './core/math.ts';
import { pose } from './core/path.ts';
import { shots } from './regions/all-shots.ts';
import { dolly, orbit, type Shot } from './regions/shots.ts';
import { Events } from './sim/events.ts';
import type { Vehicle } from './sim/traffic.ts';
import type { World } from './sim/world.ts';
import type { FilmGuard } from './view/camera/film-guard.ts';
import { HALF_X } from './world/layout.ts';

const o = pose();

/** Bleibt bei dem Lieferwagen, mit dem sie begann, auch wenn er unterwegs parkt. */
function paket(): Shot {
  let van: Vehicle | undefined, last = 1;
  return {
    id: 'paket', dur: 19, ap: 1.1, want: (w) => (w.traffic.cars.some((c) => c.kind === 'lieferwagen' && !c.parked) ? 1.9 : 0),
    frame: (u, w, p, l) => {
      if (!van || u < last) van = w.traffic.cars.find((q) => q.kind === 'lieferwagen' && !q.parked) ?? w.traffic.cars[0]!;
      last = u;
      const m = w.people.couriers[van.id];
      w.traffic.pose(van, o);
      if (m?.visible) l.set((o.x + m.x) / 2, 1, (o.z + m.z) / 2);
      else l.set(o.x, 1, o.z);
      p.set(o.x - 7 + u * 3, 13, o.z + 13);
    },
  };
}
/** Einstellungen über die ganze Anlage; alles Örtliche steht in den Ordnern der Areale. */
const wide: readonly Shot[] = [
  orbit('panorama', 26, [0, 2, 2], 158, 92, 66, -0.34, 0.3, () => 1.5),
  orbit('panorama-tief', 24, [8, 6, -8], 128, 34, 26, 0.5, 0.06, () => 1),
  {
    id: 'zug', dur: 20, ap: 0.9, want: (w) => (w.rail.trains[0]!.edge === 'front' && w.rail.trains[0]!.s > 60 && w.rail.trains[0]!.s < 250 && w.rail.trains[0]!.v > 2 ? 2 : 0),
    frame: (u, w, p, l) => {
      w.rail.carPose(w.rail.trains[0]!, 1, o);
      l.set(o.x, 1.4, o.z);
      p.set(o.x + o.dx * (12 - u * 14) - o.dz * 15, 5.5 + u * 3, o.z + o.dz * (12 - u * 14) + o.dx * 15);
    },
  },
  paket(),
  dolly('katze', 24, [HALF_X - 46, 26, 52], [HALF_X - 36, 21, 44], [HALF_X + 8, 13, 20], [HALF_X + 11, 13, 20], (w) => (w.events.t.katze! >= 0 && w.events.t.katze! < 9 ? 1000 : 0)),
  orbit('strom', 26, [-6, 2, 8], 96, 62, 54, -0.2, 0.25, (w) => (w.power.out ? 6 : 0)),
  dolly('polarlicht', 28, [-22, 13, 96], [16, 17, 98], [-4, 33, -40], [8, 35, -40], (w) => (w.events.aurora > 0.15 ? 30 : 0)),
  dolly('feuerwerk', 26, [-34, 13, 74], [2, 17, 77], [-12, 25, -8], [-10, 27, -8], (w) => (w.events.t.feuerwerk! >= 0 && w.events.t.feuerwerk! < 12 ? 40 : 0)),
  {
    id: 'schlitten', dur: 21, ap: 0.7, want: (w) => (w.events.t.schlitten! >= 0 && w.events.t.schlitten! < 5 ? 60 : 0),
    frame: (u, w, p, l) => {
      // etwas voraus, damit das Gespann trotz weicher Kamera im Bild bleibt
      const s = Events.sleigh(Math.max(0, w.events.t.schlitten!) / Events.duration('schlitten') + 0.032);
      // von außen gesehen, die Stadt liegt immer dahinter
      const dx = s.x + 6, dz = s.z + 2, d = Math.hypot(dx, dz) || 1;
      l.set(s.x - (dx / d) * 5, s.y - 4.5, s.z - (dz / d) * 5);
      p.set(s.x + (dx / d) * (25 - u * 5), s.y + 9.5, s.z + (dz / d) * (25 - u * 5));
    },
  },
];
/** `main.ts` übergibt noch die Bühne; gebraucht wird sie nicht mehr. */
export const makeShots = (): Shot[] => [...wide, ...shots];

/** Wählt Einstellungen nach dem, was gerade passiert, und blendet ruhig über. */
export class Director {
  shot: Shot;
  private shots: Shot[];
  private t = 0;
  private recent: string[] = [];
  private served = new Set<string>();
  private rng = makeRng(Date.now() & 0xffff);
  private pos = new THREE.Vector3();
  private look = new THREE.Vector3();
  private sPos = new THREE.Vector3();
  private sLook = new THREE.Vector3();
  private guard: FilmGuard;
  private fresh = true;
  /** 0…1 Abblende */
  veil = 1;
  still = false;

  constructor(shots: Shot[], guard: FilmGuard) {
    this.shots = shots;
    this.guard = guard;
    this.shot = shots[0]!;
  }
  cut(id?: string): void {
    const s = id ? this.shots.find((q) => q.id === id) : undefined;
    if (s) this.shot = s;
    this.t = 0;
    this.fresh = true;
    this.veil = 1;
  }
  private next(w: World): void {
    const list = this.shots.map((s) => ({ s, k: this.recent.includes(s.id) ? s.want(w) * 0.02 : s.want(w) }));
    let r = this.rng() * list.reduce((a, b) => a + b.k, 0);
    this.shot = list.find((q) => (r -= q.k) <= 0)?.s ?? this.shots[0]!;
    this.recent.push(this.shot.id);
    if (this.recent.length > 9) this.recent.shift();
    this.t = 0;
    this.fresh = true;
  }
  update(dt: number, w: World, cam: THREE.PerspectiveCamera): { focus: number; aperture: number; look: THREE.Vector3 } {
    this.t += dt;
    const FADE = 0.9;
    // Jedes Ereignis unterbricht den Film höchstens einmal, solange es dauert.
    for (const s of this.shots) if (s.want(w) < 30) this.served.delete(s.id);
    if (this.shot.want(w) >= 30) this.served.add(this.shot.id);
    const urgent = this.shots.filter((s) => s.want(w) >= 30 && !this.served.has(s.id)).sort((x, y) => y.want(w) - x.want(w))[0];
    if (urgent && this.t > 3 && this.t < this.shot.dur - FADE && this.shot.want(w) < 30) this.t = this.shot.dur - FADE;
    if (this.shot.alive && !this.shot.alive(w) && this.t > 3) this.t = Math.max(this.t, this.shot.dur - FADE);
    if (this.t >= this.shot.dur) {
      if (urgent) {
        this.shot = urgent;
        this.recent.push(urgent.id);
        this.t = 0;
        this.fresh = true;
      } else this.next(w);
    }
    this.veil = Math.max(1 - smooth(0, FADE, this.t), smooth(this.shot.dur - FADE, this.shot.dur, this.t));
    this.shot.frame(this.still ? 0.5 : this.t / this.shot.dur, w, this.pos, this.look);
    const cut = this.fresh, k = cut ? 1 : 1 - Math.exp(-dt * 2.6);
    this.fresh = false;
    this.sPos.lerp(this.pos, k);
    this.sLook.lerp(this.look, k);
    cam.position.copy(this.sPos);
    this.guard.apply(cam.position, this.sLook, cam, dt, cut, this.shot.free ?? false);
    cam.lookAt(this.sLook);
    return { focus: cam.position.distanceTo(this.sLook), aperture: this.shot.ap ?? 0.85, look: this.sLook };
  }
}

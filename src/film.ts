import * as THREE from 'three';
import { lerp, makeRng, smooth } from './core/math.ts';
import { pose } from './core/path.ts';
import { SNOWMAN, TWEEZERS, houseOf } from './world/layout.ts';
import { Events } from './sim/events.ts';
import type { World } from './sim/world.ts';
import { ceilingAt } from './view/camera.ts';
import type { Stage } from './view/stage.ts';

type V = readonly [number, number, number];
export type Shot = {
  id: string; dur: number;
  /** Gewicht nach Lage der Dinge; 0 = gerade nicht drehen */
  want: (w: World) => number;
  frame: (u: number, w: World, pos: THREE.Vector3, look: THREE.Vector3) => void;
  /** Kamera darf unter Dächern und Bäumen bleiben */
  free?: boolean; ap?: number;
  /** Ist die Hauptfigur noch im Bild? Sonst endet die Einstellung früher. */
  alive?: (w: World) => boolean;
};
const mix = (out: THREE.Vector3, a: V, b: V, t: number) => out.set(lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t));
const dolly = (id: string, dur: number, a: V, b: V, la: V, lb: V, want: Shot['want'], extra: Partial<Shot> = {}): Shot => ({
  id, dur, want, ...extra,
  frame: (u, _, p, l) => {
    const e = u * u * (3 - 2 * u) * 0.35 + u * 0.65;
    mix(p, a, b, e);
    mix(l, la, lb, e);
  },
});
const between = (w: World, a: number, b: number) => (a < b ? w.hour >= a && w.hour < b : w.hour >= a || w.hour < b);
const o = pose();

export function makeShots(stage: Stage): Shot[] {
  const club = houseOf('club'), bake = houseOf('bäckerei');
  const orbit = (id: string, dur: number, c: V, r: number, h0: number, h1: number, a0: number, a1: number, want: Shot['want'], extra: Partial<Shot> = {}): Shot => ({
    id, dur, want, ...extra,
    frame: (u, _, p, l) => {
      const a = lerp(a0, a1, u);
      p.set(c[0] + Math.sin(a) * r, c[1] + lerp(h0, h1, u), c[2] + Math.cos(a) * r);
      l.set(...c);
    },
  });
  return [
    orbit('panorama', 26, [0, 2, 2], 158, 92, 66, -0.34, 0.3, () => 1.5),
    orbit('panorama-tief', 24, [8, 6, -8], 128, 34, 26, 0.5, 0.06, () => 1),
    // Rundgang vor dem Schnitt: erst das Ganze, dann der Weg eines Geschenks durch die mittlere Etage
    dolly('werkstatt', 28, [-104, 7.5, 119], [-78, 5.5, 108], [-91, 4.6, 70], [-83, 4.8, 70], () => 1.7, { free: true, ap: 0.55 }),
    dolly('werkstatt-band', 26, [-108, 7.6, 87.5], [-74, 7.4, 87.5], [-106, 6.7, 70], [-76, 6.7, 70], () => 1.2, { free: true, ap: 0.7 }),
    dolly('markt', 22, [-29, 9.5, 27], [2, 8, 27.5], [-16, 1.6, 4], [-9, 1.8, 3], () => 1.4),
    dolly('markt-gasse', 20, [-24.6, 2.3, 9.3], [-7.4, 2, 9.1], [-19.6, 1.4, 4.5], [-1.9, 1.2, 3.6], (w) => (between(w, 10, 22) ? 1.5 : 0.2), { free: true, ap: 1.3 }),
    orbit('markt-karussell', 17, [-19.6, 1.05, 5], 4.6, 1.55, 1.4, -0.75, 0.6, (w) => (w.market.carousel.phase === 'fahrt' ? 1.6 : 0), { free: true, ap: 1.3 }),
    dolly('markt-bühne', 20, [1, 2.3, 8.4], [-3.6, 1.75, 7.2], [-1.9, 1.15, 3.6], [-1.9, 1.2, 3.4], (w) => (w.market.music ? 3 : 0), { free: true, ap: 1.3 }),
    dolly('markt-theke', 15, [1.3, 1.9, 2.2], [-0.4, 1.75, 1.7], [-2.4, 1.2, -1], [-2.6, 1.2, -1], (w) => (w.market.booths[3]!.line.length ? 1.3 : 0), { free: true, ap: 1.4 }),
    dolly('markt-morgen', 20, [-24.6, 3.3, 3.4], [-16.4, 2.9, 2.3], [-20.5, 1.5, -1.5], [-14.5, 1.5, -1.6], (w) => (between(w, 9, 10.4) ? 3 : 0), { free: true, ap: 1.1 }),
    orbit('baum', 20, [-12, 6.4, 5], 21, 6.5, 9.5, 0.5, -0.65, (w) => (w.daylight < 0.4 ? 1.3 : 0.4)),
    dolly('bahnhof', 20, [-34, 5.2, 62], [2, 4.4, 61], [-20, 1.5, 45], [-8, 1.6, 45], (w) => (w.rail.trains.some((t) => t.stop === 'bahnhof') ? 3 : 0.7)),
    {
      id: 'eilig', dur: 17, alive: (w) => w.people.eilig.visible, ap: 1.3, want: (w) => (w.people.eilig.visible ? 3.4 : 0),
      frame: (u, w, p, l) => {
        const e = w.people.eilig;
        l.set(e.x, e.y + 0.9, e.z);
        p.set(e.x + 6 - u * 3, e.y + 7.5, e.z + 10.5);
      },
    },
    {
      id: 'zug', dur: 20, ap: 0.9, want: (w) => (w.rail.trains[0]!.edge === 'front' && w.rail.trains[0]!.s > 60 && w.rail.trains[0]!.s < 250 && w.rail.trains[0]!.v > 2 ? 2 : 0),
      frame: (u, w, p, l) => {
        w.rail.carPose(w.rail.trains[0]!, 1, o);
        l.set(o.x, 1.4, o.z);
        p.set(o.x + o.dx * (12 - u * 14) - o.dz * 15, 5.5 + u * 3, o.z + o.dz * (12 - u * 14) + o.dx * 15);
      },
    },
    {
      id: 'paket', dur: 19, ap: 1.1, want: (w) => (w.traffic.cars.some((c) => c.kind === 'lieferwagen' && !c.parked) ? 1.9 : 0),
      frame: (u, w, p, l) => {
        const c = w.traffic.cars.find((q) => q.kind === 'lieferwagen' && !q.parked) ?? w.traffic.cars[0]!;
        const m = w.people.couriers[c.id];
        w.traffic.pose(c, o);
        if (m?.visible) l.set((o.x + m.x) / 2, 1, (o.z + m.z) / 2);
        else l.set(o.x, 1, o.z);
        p.set(o.x - 7 + u * 3, 13, o.z + 13);
      },
    },
    dolly('see', 22, [58, 7, 58], [92, 5.5, 57], [74, 0, 34], [80, 0, 30], (w) => (between(w, 10, 20) ? 1.2 : 0.3)),
    dolly('see-tief', 26, [84, 13, 62], [70, 17, 58], [78, -0.3, 33], [78, -0.3, 34], (w) => w.events.deep * 4),
    {
      id: 'gondel', dur: 24, ap: 0.8, want: () => 1.1,
      frame: (u, _, p, l) => {
        const g = stage.mountain.gondolas[0]!.position;
        l.set(g.x, g.y - 1.5, g.z);
        p.set(g.x - 13 + u * 5, g.y + 1 + u * 2.5, g.z + 13);
      },
    },
    orbit('bergdorf', 22, [64.5, 12.6, -25], 22, 9, 7, -0.55, 0.35, () => 1),
    {
      id: 'sternwarte', dur: 20, ap: 0.9, want: () => 0.9,
      frame: (u, _, p, l) => {
        l.set(85, 38.4, -44.6);
        p.set(lerp(70, 92, u), lerp(43, 41, u), lerp(-24, -20, u));
      },
    },
    dolly('piste', 18, [112, 13, 8], [106, 16, 12], [95, 10, -22], [94, 8, -20], (w) => (between(w, 8.7, 16.3) ? 1.1 : 0)),
    orbit('pinzette', 18, [TWEEZERS[0], 3.4, TWEEZERS[1]], 17, 2.4, 5, 0.75, -0.3, (w) => (between(w, 10.5, 15.5) ? 1.8 : 0.3)),
    dolly('schneemann', 17, [15, 3.6, 81], [3, 4, 82], [SNOWMAN[0], 1.4, SNOWMAN[1]], [SNOWMAN[0], 1.4, SNOWMAN[1]], (w) => (between(w, 13.8, 17.4) ? 1.8 : 0.2)),
    dolly('klub', 18, [club.x + 6, 14.5, club.z + 9], [club.x - 4.5, 12.6, club.z + 7.5], [club.x, 3, club.z], [club.x, 3, club.z], () => 0.9, { ap: 1.2 }),
    dolly('bäcker', 16, [bake.x - 7.5, 3.4, bake.z - 13], [bake.x - 1.5, 2.6, bake.z - 11.4], [bake.x, 2, bake.z - 2], [bake.x, 1.6, bake.z - 2], (w) => (between(w, 3.4, 6.5) ? 4 : 0.2), { free: true, ap: 1.3 }),
    dolly('ruine', 18, [-62, 19, -8], [-72, 15, -11], [-80, 9.5, -33], [-79, 9.5, -33], (w) => (w.daylight < 0.5 ? 0.8 : 0.3)),
    dolly('wald', 20, [-58, 6.5, 45], [-64, 4.6, 45.5], [-67.5, 1.4, 34], [-67.5, 1.2, 35], () => 0.7),
    dolly('gärten', 17, [-26, 3.6, 82.5], [-9, 3.2, 82], [-20, 0.9, 70], [-12, 0.9, 70], () => 0.7),
    // Auftritte, die der Regisseur nicht verpassen darf
    dolly('katze', 24, [74, 26, 52], [84, 21, 44], [128, 13, 20], [131, 13, 20], (w) => (w.events.t.katze! >= 0 && w.events.t.katze! < 9 ? 1000 : 0)),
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
    {
      id: 'laternen', dur: 24, alive: (w) => w.people.list.some((q) => q.name === 'Laternenliese' && q.visible), ap: 1.2, want: (w) => (w.events.procession && w.people.list.some((q) => q.name === 'Laternenliese' && q.visible) ? 5 : 0),
      frame: (u, w, p, l) => {
        const q = w.people.list.find((k) => k.name === 'Laternenliese')!;
        l.set(q.x, 1, q.z);
        p.set(q.x + 8 - u * 5, 10.5, q.z + 13);
      },
    },
    {
      id: 'fuchs', dur: 18, alive: (w) => w.people.fox.visible, ap: 1.3, want: (w) => (w.people.fox.visible ? 3 : 0),
      frame: (u, w, p, l) => {
        const f = w.people.fox;
        l.set(f.x, f.y + 0.5, f.z);
        p.set(f.x + 6 - u * 2, f.y + 7, f.z + 8.5);
      },
    },
  ];
}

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
  private fresh = true;
  /** 0…1 Abblende */
  veil = 1;
  still = false;

  constructor(shots: Shot[]) {
    this.shots = shots;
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
    if (!this.shot.free) this.pos.y = Math.max(this.pos.y, ceilingAt(this.pos.x, this.pos.z) + 0.6);
    const k = this.fresh ? 1 : 1 - Math.exp(-dt * 2.6);
    this.fresh = false;
    this.sPos.lerp(this.pos, k);
    this.sLook.lerp(this.look, k);
    cam.position.copy(this.sPos);
    cam.lookAt(this.sLook);
    return { focus: this.sPos.distanceTo(this.sLook), aperture: this.shot.ap ?? 0.85, look: this.sLook };
  }
}

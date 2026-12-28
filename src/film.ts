import * as THREE from 'three';
import { makeRng, smooth } from './core/math.ts';
import { pose } from './core/path.ts';
import { shots } from './regions/all-shots.ts';
import { dolly, orbit, type Shot } from './regions/shots.ts';
import { Events } from './sim/events.ts';
import type { World } from './sim/world.ts';
import type { Arc, View } from './view/camera/arc.ts';
import { standOf, viewOf, type FilmGuard } from './view/camera/film-guard.ts';
import { HALF_X } from './world/layout.ts';
import { boundsOf, type RegionKey } from './world/table/regions.ts';

const o = pose();

/** Bleibt bei dem Lieferwagen, mit dem sie begann, auch wenn er unterwegs parkt. */
function paket(): Shot {
  let nr = -1, last = 1;
  return {
    id: 'paket', dur: 19, ap: 1.1, want: (w) => (w.traffic.cars.some((c) => c.kind === 'lieferwagen' && !c.parked) ? 1.9 : 0),
    frame: (u, w, p, l) => {
      if (nr < 0 || u < last) nr = Math.max(0, w.traffic.cars.findIndex((q) => q.kind === 'lieferwagen' && !q.parked));
      last = u;
      const van = w.traffic.cars[nr]!;
      const m = w.people.couriers[van.id];
      w.traffic.pose(van, o);
      if (m?.visible) l.set((o.x + m.x) / 2, 1, (o.z + m.z) / 2);
      else l.set(o.x, 1, o.z);
      p.set(o.x - 7 + u * 3, 13, o.z + 13);
    },
  };
}
/** So lange kommt keine Totale ein zweites Mal: Von weitem ist niemand zu erkennen. */
const TOTALE = 300;
/** Einstellungen über die ganze Stadt; alles Örtliche steht in den Ordnern der Areale und Regionen. */
const wide: readonly Shot[] = [
  orbit('panorama', 8, [0, 2, 2], 158, 84, 76, -0.1, 0.1, () => 1.5, { auftakt: true, about: null, pause: TOTALE }),
  orbit('panorama-tief', 8, [8, 6, -8], 128, 31, 28, 0.34, 0.2, () => 1, { auftakt: true, about: null, pause: TOTALE }),
  {
    id: 'zug', dur: 20, about: 'fahrzeug:zug-0', ap: 0.9, want: (w) => (w.rail.trains[0]!.edge === 'front' && w.rail.trains[0]!.s > 60 && w.rail.trains[0]!.s < 250 && w.rail.trains[0]!.v > 2 ? 2 : 0),
    frame: (u, w, p, l) => {
      w.rail.carPose(w.rail.trains[0]!, 1, o);
      l.set(o.x, 1.4, o.z);
      p.set(o.x + o.dx * (12 - u * 14) - o.dz * 15, 5.5 + u * 3, o.z + o.dz * (12 - u * 14) + o.dx * 15);
    },
  },
  paket(),
  dolly('katze', 24, [HALF_X - 46, 26, 52], [HALF_X - 36, 21, 44], [HALF_X + 8, 13, 20], [HALF_X + 11, 13, 20], (w) => (w.events.t.katze! >= 0 && w.events.t.katze! < 9 ? 1000 : 0), { about: null }),
  orbit('strom', 26, [-6, 2, 8], 96, 62, 54, -0.2, 0.25, (w) => (w.power.out ? 6 : 0), { about: 'person:elektrikerin-volta' }),
  dolly('polarlicht', 28, [-22, 13, 96], [16, 17, 98], [-4, 33, -40], [8, 35, -40], (w) => (w.events.aurora > 0.15 ? 30 : 0), { about: null }),
  dolly('feuerwerk', 26, [-34, 13, 74], [2, 17, 77], [-12, 25, -8], [-10, 27, -8], (w) => (w.events.t.feuerwerk! >= 0 && w.events.t.feuerwerk! < 12 ? 40 : 0), { about: null }),
  {
    id: 'schlitten', dur: 21, about: null, ap: 0.7, want: (w) => (w.events.t.schlitten! >= 0 && w.events.t.schlitten! < 5 ? 60 : 0),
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
/** Einstellungen je Gegend, nur eingeschaltete */
export type Reel = Partial<Readonly<Record<RegionKey, readonly Shot[]>>>;
export const makeShots = (): Reel => ({ ...shots, stadt: [...wide, ...shots.stadt!] });

const FADE = 0.9;
/** So viele Einstellungen bleibt der Film nach dem Auftakt in einer Gegend: von selbst, in der größeren Stadt und nach „Film von hier“ */
const STAY = 2, STAY_TOWN = 4, STAY_CHOSEN = 5;
/** Sekunden je rad Drehung im Flug */
const SPIN = 6.5;
const between = (a: RegionKey, b: RegionKey): number => {
  const p = boundsOf(a), q = boundsOf(b);
  return Math.hypot(p.x0 + p.x1 - q.x0 - q.x1, p.z0 + p.z1 - q.z0 - q.z1) / 2;
};
/** Ein Auftakt hält seinen Weg selbst frei, sonst schwenkt das Fernbild um jeden Giebel vor der Bildmitte. */
const frei = (s: Shot): boolean => !!(s.free || s.auftakt);
type Next = { readonly shot: Shot; readonly region: RegionKey; readonly left: number };
type Flight = { readonly next: Next; readonly arc: Arc; readonly T: number; t: number; /** Beginn der Abblende, wenn ein Ereignis oder „weniger Bewegung“ den Flug abbricht */ fade: number };

/**
 * Wählt Einstellungen nach dem, was gerade passiert. Erzählt wird gegendweise: ein Auftakt aus der Ferne, einige Einstellungen dort, dann weiter.
 * Von Gegend zu Gegend fliegt die Kamera über den Tisch, sonst blendet sie über.
 */
export class Director {
  shot: Shot;
  /** Wo der Film gerade spielt */
  private region: RegionKey = 'stadt';
  /** So viele Einstellungen folgen hier noch */
  private left = STAY_TOWN;
  private readonly reel: Reel;
  private readonly all: readonly (readonly [RegionKey, Shot])[];
  private readonly toured: RegionKey[] = [];
  private next: Next | null = null;
  private flight: Flight | null = null;
  private t = 0;
  /** Hier endet die Einstellung: nach `dur`, oder früher, wenn die Hauptfigur geht oder ein Ereignis ruft */
  private stop = 0;
  private recent: string[] = [];
  private served = new Set<string>();
  /** Laufzeit des Films in Sekunden und wann eine Einstellung mit Pause zuletzt kam */
  private clock = 0;
  private readonly last = new Map<string, number>();
  private begun = false;
  private readonly rng: () => number;
  private pos = new THREE.Vector3();
  private look = new THREE.Vector3();
  private sPos = new THREE.Vector3();
  private sLook = new THREE.Vector3();
  private readonly aim: View = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, dist: 1 };
  private guard: FilmGuard;
  private fresh = true;
  /** Begann diese Einstellung aus dem Dunkel? Nach einem Flug nicht. */
  private dark = true;
  /** Im ersten Bild nach einem Flug führt wieder der Wunschplatz, das Ausweichen kommt erst danach dazu. */
  private landed = false;
  /** 0…1 Abblende */
  veil = 1;
  still = false;

  constructor(reel: Reel, guard: FilmGuard, rng = makeRng(Date.now() & 0xffff)) {
    this.reel = reel;
    this.all = (Object.entries(reel) as [RegionKey, readonly Shot[]][]).flatMap(([k, l]) => l.map((s) => [k, s] as const));
    this.guard = guard;
    this.rng = rng;
    this.shot = reel.stadt![0]!;
    this.stop = this.shot.dur;
  }
  /** Die laufende Einstellung bleibt noch stehen: in diesem Bild kein Ende und kein Schnitt */
  verweile(): void {
    if (this.t > this.shot.dur / 2) this.t = this.shot.dur / 2;
    this.stop = this.shot.dur;
  }
  has(region: RegionKey): boolean {
    return !!this.reel[region]?.length;
  }
  /** Gegend, in der der Film gerade oder zuletzt spielt */
  get at(): RegionKey {
    return this.region;
  }
  get flying(): boolean {
    return this.flight !== null;
  }
  /** Neu ansetzen: mit einer bestimmten Einstellung, mit dem Auftakt einer Gegend oder dort, wo der Film zuletzt war */
  cut(w: World, to: { readonly shot?: string; readonly region?: RegionKey } = {}): void {
    const first = !this.begun && !to.shot && !to.region ? this.first(w) : null;
    this.begun = true;
    if (first) return this.take({ shot: first, region: 'stadt', left: STAY_TOWN });
    const named = this.all.find(([, s]) => s.id === to.shot), region = to.region ?? this.region;
    if (named) this.take({ shot: named[1], region: named[0], left: STAY });
    else if (to.region || this.flight || this.shot.want(w) <= 0) this.take({ ...this.open(w, region), left: to.region ? STAY_CHOSEN : STAY });
    else this.take({ shot: this.shot, region, left: this.left });
  }
  /** Womit der Film beginnt: jemand, der nah ist und etwas tut, keine Landkarte */
  private first(w: World): Shot | null {
    return this.draw(this.reel.stadt!.filter((s) => s.erste).map((s) => [s, this.weight(w, s)]));
  }
  /** Schnitt aus dem Dunkel, oder hart mitten in einer kleinen Geschichte */
  private take(n: Next, hard = false): void {
    this.enter(n);
    this.fresh = true;
    this.dark = !hard || this.still;
    this.veil = this.dark ? 1 : 0;
  }
  private enter({ shot, region, left }: Next): void {
    if (region !== this.region || !this.toured.length) this.toured.push(region);
    if (this.toured.length > 24) this.toured.shift();
    this.shot = shot;
    if (shot.pause) this.last.set(shot.auftakt ? 'totale' : shot.id, this.clock);
    this.region = region;
    this.left = left;
    this.recent.push(shot.id);
    if (this.recent.length > 9) this.recent.shift();
    this.t = 0;
    this.stop = shot.dur;
    this.next = this.flight = null;
  }
  private draw<T>(list: readonly (readonly [T, number])[]): T | null {
    let r = this.rng() * list.reduce((a, [, k]) => a + k, 0);
    return list.find(([, k]) => k > 0 && (r -= k) <= 0)?.[0] ?? null;
  }
  /** Gerade nicht an der Reihe: Pause, oder die Fortsetzung von etwas, das nicht läuft */
  private barred(s: Shot): boolean {
    return (!!s.nach && s.nach !== this.shot.id) || (!!s.pause && this.clock - (this.last.get(s.auftakt ? 'totale' : s.id) ?? -Infinity) < s.pause);
  }
  private weight(w: World, s: Shot): number {
    return this.barred(s) ? 0 : s.want(w) * (this.recent.includes(s.id) ? 0.02 : 1);
  }
  private open(w: World, region: RegionKey): Next {
    const list = this.reel[region]!.filter((s) => s.auftakt);
    return { shot: this.draw(list.map((s) => [s, this.weight(w, s)])) ?? list[0]!, region, left: region === 'stadt' ? STAY_TOWN : STAY };
  }
  /** Erst hier zu Ende erzählen, dann dorthin, wo der Film lange nicht war, lieber nah als fern */
  private choose(w: World): Next {
    if (this.left > 0) {
      const fits = this.reel[this.region]!.filter((s) => s !== this.shot && (this.region === 'stadt' || (!s.auftakt && !this.recent.includes(s.id))));
      const shot = this.draw(fits.map((s) => [s, this.weight(w, s)]));
      if (shot) return { shot, region: this.region, left: this.left - 1 };
    }
    // Nur wo außer dem Fernbild etwas zu sehen ist, lohnt sich die Reise. Nachts ist das oft nur die Stadt.
    const others = (Object.keys(this.reel) as RegionKey[]).filter((k) => k !== this.region && this.reel[k]!.some((s) => !s.auftakt && !this.recent.includes(s.id) && s.want(w) > 0));
    const to = this.draw(others.map((k) => {
      const at = this.toured.lastIndexOf(k), age = at < 0 ? 24 : this.toured.length - at;
      // Die Stadt ist größer als alle anderen und kommt öfter dran.
      return [k, (k === 'stadt' ? 2 : 1) * Math.min(age, 8) ** 2 / (1 + between(this.region, k) / 200)] as const;
    }));
    return this.open(w, to ?? 'stadt');
  }
  /** Hebt ab, wenn es in eine andere Gegend geht und der Weg dorthin frei ist. Sonst wird übergeblendet. */
  private depart(next: Next, w: World, cam: THREE.PerspectiveCamera): Flight | null {
    if (this.still || next.region === this.region) return null;
    const from = viewOf(cam.position, this.sLook), back = cam.position.clone();
    next.shot.frame(0, w, this.pos, this.look);
    const arc = this.guard.fly(from, this.pos, this.look, cam, frei(next.shot));
    if (!arc) return null;
    const { to } = arc;
    this.sPos.copy(back);
    return { next, arc, T: Math.max(7 + Math.hypot(to.x - from.x, to.z - from.z) / 50, SPIN * Math.abs(to.yaw - from.yaw)), t: 0, fade: -1 };
  }
  private urgent(w: World): Next | null {
    // Jedes Ereignis unterbricht den Film höchstens einmal, solange es dauert.
    for (const [, s] of this.all) if (s.want(w) < 30) this.served.delete(s.id);
    if (!this.flight && this.shot.want(w) >= 30) this.served.add(this.shot.id);
    const [region, shot] = this.all.filter(([, s]) => s.want(w) >= 30 && !this.served.has(s.id) && !this.barred(s)).sort((x, y) => y[1].want(w) - x[1].want(w))[0] ?? [];
    return shot ? { shot, region: region!, left: 1 } : null;
  }
  update(dt: number, w: World, cam: THREE.PerspectiveCamera): { focus: number; aperture: number; look: THREE.Vector3 } {
    this.clock += dt;
    if (!this.begun) this.cut(w);
    const urgent = this.urgent(w);
    if (this.flight) this.fly(this.flight, dt, urgent);
    if (!this.flight) this.film(dt, w, cam, urgent);
    // Der Flug übernimmt weich aus der Fahrt und hält sich dann genau an den geprüften Bogen.
    const f = this.flight, cut = this.fresh, k = cut || this.landed ? 1 : 1 - Math.exp(-dt * (f ? 2.6 + 9 * f.t * f.t : this.shot.flink ? 5 : 2.6));
    this.fresh = this.landed = false;
    this.sPos.lerp(this.pos, k);
    this.sLook.lerp(this.look, !f && this.shot.flink ? 1 - (1 - k) ** 2 : k);
    cam.position.copy(this.sPos);
    if (!f) this.guard.apply(cam.position, this.sLook, cam, dt, cut, frei(this.shot), this.still);
    cam.lookAt(this.sLook);
    return { focus: cam.position.distanceTo(this.sLook), aperture: f ? 0 : (this.shot.ap ?? 0.85), look: this.sLook };
  }
  private film(dt: number, w: World, cam: THREE.PerspectiveCamera, urgent: Next | null): void {
    this.t += dt;
    if (urgent?.shot.schnitt && !this.still) {
      this.take(urgent, true);
      return this.shot.frame(0, w, this.pos, this.look);
    }
    // Nur das Ende rückt vor. Die Fahrt läuft unter der Abblende weiter, sonst spränge das Bild.
    if (this.t > 3 && this.t < this.stop - FADE && ((urgent && this.shot.want(w) < 30) || (this.shot.alive && !this.shot.alive(w)))) this.stop = this.t + FADE;
    if (this.t >= this.stop - FADE && !this.next) {
      this.next = urgent ?? this.choose(w);
      if (!urgent) this.flight = this.depart(this.next, w, cam);
      if (this.flight) return this.fly(this.flight, 0, null);
    }
    if (this.t >= this.stop) this.take(urgent ?? this.next!);
    this.veil = Math.max(this.dark ? 1 - smooth(0, FADE, this.t) : 0, smooth(this.stop - FADE, this.stop, this.t));
    this.shot.frame(this.still ? 0.5 : this.t / this.shot.dur, w, this.pos, this.look);
  }
  private fly(f: Flight, dt: number, urgent: Next | null): void {
    f.t += dt;
    if ((urgent || this.still) && f.fade < 0 && f.t < f.T - FADE) f.fade = f.t;
    this.veil = f.fade < 0 ? 0 : smooth(0, FADE, f.t - f.fade);
    if (this.veil >= 1) return this.take(urgent ?? f.next);
    f.arc.at(f.t / f.T, this.aim);
    standOf(this.aim, this.pos, this.look);
    if (f.t < f.T) return;
    // Gelandet: Ab hier führt die Einstellung. Ihren Abstand zum freien Platz hält der Wächter schon.
    this.enter(f.next);
    this.dark = false;
    this.landed = true;
  }
}

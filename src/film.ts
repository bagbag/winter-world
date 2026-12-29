import * as THREE from 'three';
import { makeRng, smooth } from './core/math.ts';
import { pose } from './core/path.ts';
import { shots } from './regions/all-shots.ts';
import { dolly, orbit, type Shot } from './regions/shots.ts';
import { DAUER } from './sim/feuerwerk.ts';
import type { World } from './sim/world.ts';
import type { Arc, View } from './view/camera/arc.ts';
import { standOf, viewOf, type FilmGuard } from './view/camera/film-guard.ts';
import { HALF_X } from './world/layout.ts';
import { REGIONS, boundsOf, type RegionKey } from './world/table/regions.ts';

const o = pose();

/** Bleibt bei dem Lieferwagen, mit dem sie begann, auch wenn er unterwegs parkt. */
function paket(): Shot {
  let nr = -1, last = 1;
  return {
    id: 'paket', dur: 19, ap: 1.1, want: (w) => (w.traffic.cars.some((c) => c.kind === 'lieferwagen' && !c.parked) ? 1.2 : 0),
    frame: (u, w, p, l) => {
      if (nr < 0 || u < last) nr = Math.max(0, w.traffic.cars.findIndex((q) => q.kind === 'lieferwagen' && !q.parked));
      last = u;
      const van = w.traffic.cars[nr]!;
      const m = w.people.couriers[van.id];
      w.traffic.pose(van, o);
      if (m?.visible) l.set((o.x + m.x) / 2, 1, (o.z + m.z) / 2);
      else l.set(o.x, 1, o.z);
      // Vor ihm her über der Straße: Neben ihr stehen Häuser.
      const vor = 14 - u * 4;
      p.set(o.x + o.dx * vor - o.dz * 3, 5, o.z + o.dz * vor + o.dx * 3);
    },
  };
}
/** So lange kommt keine Totale ein zweites Mal: Von weitem ist niemand zu erkennen. */
const TOTALE = 300;
/** Damit beginnt der Rundgang: der ganze Tisch im Bastelzimmer, langsam heran. Steht in keiner Gegend. */
export const WELT: Shot = dolly('welt', 9, [-190, 150, 530], [30, 100, 370], [-50, -6, -30], [0, 0, -45], () => 0, { auftakt: true, about: null, pause: TOTALE, ap: 0 });
/** Einstellungen über die ganze Stadt; alles Örtliche steht in den Ordnern der Areale und Regionen. */
const wide: readonly Shot[] = [
  orbit('panorama', 8, [0, 2, 2], 158, 62, 54, -0.1, 0.1, () => 1.5, { auftakt: true, about: 'region:stadt', pause: TOTALE }),
  orbit('panorama-tief', 8, [8, 6, -8], 128, 31, 28, 0.34, 0.2, () => 1, { auftakt: true, about: 'region:stadt', pause: TOTALE }),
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
  orbit('strom', 26, [-6, 2, 8], 100, 38, 34, -0.2, 0.25, (w) => (w.power.out ? 6 : 0), { free: true, about: 'person:elektrikerin-volta' }),
  dolly('polarlicht', 28, [-22, 13, 96], [16, 17, 98], [-4, 33, -40], [8, 35, -40], (w) => (w.events.aurora > 0.15 ? 30 : 0), { about: null }),
// Vom Bastelzimmer aus übers Meer, die Stadt dahinter: So sind Raketen, Spiegelung und Zuschauer zusammen im Bild, von der ersten bis zum letzten Funken.
  dolly('feuerwerk', DAUER + 2, [-58, 13, 292], [-8, 24, 318], [-20, 24, 110], [-16, 22, 110], (w) => (w.events.t.feuerwerk! >= 0 && w.events.t.feuerwerk! < DAUER - 10 ? 40 : 0), { about: null, free: true, alive: (w) => w.events.t.feuerwerk! >= 0 }),
  // Der Weihnachtsmann: hinaus aus der Halle und gleich darauf laden. Den zu engen Schornstein zeigt der Film nur, wenn er ohnehin wechselt, sonst unterbräche eine Fahrt den Rundgang zweimal.
  {
    id: 'schlitten', dur: 21, about: null, ap: 0.7, free: true, want: (w) => (w.events.t.schlitten! >= 0 && w.events.t.schlitten! < 5 ? 60 : 0),
    frame: (_, w, p, l) => {
      const g = w.weihnachtsmann.lage, k = smooth(4, 11, w.events.t.schlitten!);
      l.set(g.x - k * 2.5, g.y + 0.9, g.z);
      p.set(g.x + 3 + k * 4, 3.4 + k * (g.y - 0.4), Math.max(g.z + 9, 68) + k * 5);
    },
  },
  dolly('schlitten-laden', 16, [-50.5, 5.2, 50.6], [-52, 4, 51.6], [-61, 0.9, 57], [-60.6, 1, 57], (w) => (w.weihnachtsmann.lädt < 3 ? 45 : 0), { about: null, free: true }),
  {
    id: 'schlitten-kamin', dur: 11, about: null, ap: 0.8, free: true, want: (w) => (w.weihnachtsmann.klemmt < 3 ? 12 : 0),
    frame: (u, w, p, l) => {
      const g = w.weihnachtsmann.lage, a = g.kurs - 0.95 + u * 0.3;
      l.set(g.x, g.y + 0.7, g.z);
      p.set(g.x + Math.sin(a) * 9.5, g.y + 4.2, g.z + Math.cos(a) * 9.5);
    },
  },
];
/** Einstellungen je Gegend, nur eingeschaltete */
export type Reel = Partial<Readonly<Record<RegionKey, readonly Shot[]>>>;
export const makeShots = (): Reel => ({ ...shots, stadt: [...wide, ...shots.stadt!] });

const FADE = 0.9;
/** So viele nahe Einstellungen folgen im Rundgang auf den Auftakt: überall, in der größeren Stadt und nach „Film von hier“ */
const STAY = 1, STAY_TOWN = 2, STAY_CHOSEN = 5;
/** So lange dauern Fernbild und nahes Bild im Rundgang, in s. Neun Gegenden sollen in rund vier Minuten vorbeikommen. */
const WEIT = 7, NAH = 10;
/** Sekunden je rad Drehung im Flug */
const SPIN = 6.5;
/** Die Gegenden um die Stadt herum, der Reihe nach wie auf einer Uhr */
const RING: readonly RegionKey[] = REGIONS.filter((r) => r.key !== 'stadt').map(({ key }) => {
  const b = boundsOf(key);
  return [key, Math.atan2(b.x0 + b.x1, b.z0 + b.z1)] as const;
}).sort((a, b) => a[1] - b[1]).map(([k]) => k);
/** Ein Auftakt hält seinen Weg selbst frei, sonst schwenkt das Fernbild um jeden Giebel vor der Bildmitte. */
const frei = (s: Shot): boolean => !!(s.free || s.auftakt);
type Next = { readonly shot: Shot; readonly region: RegionKey; readonly left: number; /** Die ganze Einstellung statt ihres kurzen Stücks für den Rundgang */ readonly lang?: boolean };
/** Womit eine Einstellung im Rundgang einsteigt, in s: Das Fernbild beginnt vorn, ein nahes Bild endet, wo es am nächsten ist. */
const einstieg = ({ shot, lang }: Next): number => (lang || shot.auftakt ? 0 : Math.max(0, shot.dur - NAH));
type Flight = { readonly next: Next; readonly arc: Arc; readonly T: number; t: number; /** Beginn der Abblende, wenn ein Ereignis oder „weniger Bewegung“ den Flug abbricht */ fade: number };

/**
 * Führt durch die Welt, Gegend für Gegend im Kreis: ein Auftakt aus der Ferne, dann nah heran an etwas, das gerade geschieht, dann weiter.
 * Seltenes unterbricht den Rundgang, danach geht er weiter.
 * Von Gegend zu Gegend fliegt die Kamera über den Tisch, sonst blendet sie über.
 */
export class Director {
  shot: Shot;
  /** Wo der Film gerade spielt */
  private region: RegionKey = 'stadt';
  /** So viele Einstellungen folgen hier noch */
  private left = STAY_TOWN;
  private lang = false;
  private readonly reel: Reel;
  private readonly all: readonly (readonly [RegionKey, Shot])[];
  /** Diese Gegenden kommen in dieser Runde noch */
  private route: RegionKey[] = [];
  /** Was in dieser Gegend seit der Ankunft schon zu sehen war */
  private readonly hier = new Set<Shot>();
  private next: Next | null = null;
  private flight: Flight | null = null;
  private t = 0;
  /** Hier stieg die Einstellung ein, siehe `einstieg` */
  private start = 0;
  /** Hier endet die Einstellung: nach `dur`, oder früher, wenn die Hauptfigur geht oder ein Ereignis ruft */
  private stop = 0;
  /** So lange steht schon etwas vor der Kamera, in s, und wann das zuletzt geprüft wurde */
  private zu = 0;
  private sah = 0;
  private recent: string[] = [];
  private served = new Set<string>();
  /** Laufzeit des Films in Sekunden und wann eine Einstellung mit Pause zuletzt kam */
  private clock = 0;
  private readonly last = new Map<string, number>();
  private begun = false;
  private readonly rng: () => number;
  private pos = new THREE.Vector3();
  private look = new THREE.Vector3();
  private readonly probe = [new THREE.Vector3(), new THREE.Vector3()] as const;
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
    const mitte = (this.start + this.shot.dur) / 2;
    if (this.t > mitte) this.t = mitte;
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
  /** Wovon das Ortsschild spricht: Im Anflug schon von dem, was kommt. */
  get schild(): Shot {
    const f = this.flight;
    return f && f.t > f.T * 0.4 ? f.next.shot : this.shot;
  }
  /** Neu ansetzen: mit einer bestimmten Einstellung, mit dem Auftakt einer Gegend, als Rundgang mit dem Blick über die ganze Welt oder dort, wo der Film zuletzt war */
  cut(w: World, to: { readonly shot?: string; readonly region?: RegionKey; readonly rundgang?: true } = {}): void {
    const first = !this.begun && !to.shot && !to.region && !to.rundgang ? this.first(w) : null;
    this.begun = true;
    if (first) return this.take({ shot: first, region: 'stadt', left: STAY_TOWN - 1 });
    const named = this.all.find(([, s]) => s.id === to.shot), region = to.region ?? this.region;
    if (to.region) this.route = this.runde(to.region).slice(1);
    // Wer mitten im Weltbild anhält und wieder beginnt, soll die erste Gegend nicht verpassen.
    if (to.rundgang) this.take({ shot: WELT, region: to.region ?? (this.shot === WELT ? region : this.weiter()), left: 0 });
    else if (named) this.take({ shot: named[1], region: named[0], left: STAY, lang: true });
    else if (to.region) this.take({ ...this.open(w, region), left: STAY_CHOSEN, lang: true });
    else if (this.flight || this.shot.want(w) <= 0) this.take(this.open(w, region));
    else this.take({ shot: this.shot, region, left: this.left, lang: this.lang });
  }
  /** Eine Runde ab dieser Gegend, mal links, mal rechts herum. Die Stadt in der Mitte kommt zuerst oder zuletzt. */
  private runde(ab?: RegionKey): RegionKey[] {
    const ring = RING.filter((k) => this.has(k)), i = ring.indexOf(ab!), from = i < 0 ? Math.floor(this.rng() * ring.length) : i;
    const way = [...ring.slice(from), ...ring.slice(0, from)];
    if (this.rng() < 0.5) way.push(...way.splice(1).reverse());
    return i < 0 ? ['stadt', ...way] : [...way, 'stadt'];
  }
  /** Die nächste Gegend der Runde; ist sie zu Ende, beginnt eine neue. */
  private weiter(): RegionKey {
    if (!this.route.length) this.route = this.runde();
    return this.route.shift()!;
  }
  /** Womit der Film beginnt: jemand, der nah ist und etwas tut, keine Landkarte */
  private first(w: World): Shot | null {
    return this.draw(this.reel.stadt!.filter((s) => s.erste).map((s) => [s, this.weight(w, s)]));
  }
  /** Schnitt aus dem Dunkel */
  private take(n: Next): void {
    this.enter(n);
    this.fresh = this.dark = true;
    this.veil = 1;
  }
  private enter(n: Next): void {
    const { shot, region, left, lang = false } = n;
    if (region !== this.region || this.shot === WELT) this.hier.clear();
    this.hier.add(shot);
    this.shot = shot;
    if (shot.pause) this.last.set(shot.auftakt ? 'totale' : shot.id, this.clock);
    this.region = region;
    this.left = left;
    this.lang = lang;
    this.recent.push(shot.id);
    if (this.recent.length > 24) this.recent.shift();
    this.t = this.start = einstieg(n);
    this.stop = lang || !shot.auftakt || shot === WELT ? shot.dur : Math.min(shot.dur, WEIT);
    this.zu = 0;
    this.sah = this.t;
    this.next = this.flight = null;
  }
  private draw<T>(list: readonly (readonly [T, number])[]): T | null {
    let r = this.rng() * list.reduce((a, [, k]) => a + k, 0);
    return list.find(([, k]) => k > 0 && (r -= k) <= 0)?.[0] ?? null;
  }
  /** Gerade nicht an der Reihe */
  private barred(s: Shot): boolean {
    return !!s.pause && this.clock - (this.last.get(s.auftakt ? 'totale' : s.id) ?? -Infinity) < s.pause;
  }
  private weight(w: World, s: Shot): number {
    return this.barred(s) ? 0 : s.want(w) * (this.recent.includes(s.id) ? 0.02 : 1);
  }
  private open(w: World, region: RegionKey): Next {
    const list = this.reel[region]!.filter((s) => s.auftakt);
    return { shot: this.draw(list.map((s) => [s, this.weight(w, s)])) ?? list[0]!, region, left: region === 'stadt' ? STAY_TOWN : STAY };
  }
  /** Erst hier zu Ende erzählen, dann in die nächste Gegend */
  private choose(w: World, cam: THREE.PerspectiveCamera): Next {
    if (this.shot === WELT) return this.open(w, this.region);
    let fits = this.left > 0 ? this.reel[this.region]!.filter((s) => !s.auftakt && !this.hier.has(s)) : [];
    for (let shot; (shot = this.draw(fits.map((s) => [s, this.weight(w, s)]))); fits = fits.filter((s) => s !== shot)) {
      const n: Next = { shot, region: this.region, left: this.left - 1, lang: this.lang };
      if (this.clear(n, w, cam)) return n;
    }
    const to = this.weiter();
    return this.open(w, to === this.region ? this.weiter() : to);
  }
  /** Lieber auslassen als über ein Hindernis hinweg von oben schauen */
  private clear(n: Next, w: World, cam: THREE.PerspectiveCamera): boolean {
    if (frei(n.shot)) return true;
    const [pos, look] = this.probe;
    n.shot.frame(einstieg(n) / n.shot.dur, w, pos, look);
    return this.guard.sees(pos, look, cam);
  }
  /** Hebt ab, wenn es in eine andere Gegend geht und der Weg dorthin frei ist. Sonst wird übergeblendet. */
  private depart(next: Next, w: World, cam: THREE.PerspectiveCamera): Flight | null {
    if (this.still || (next.region === this.region && this.shot !== WELT)) return null;
    const from = viewOf(cam.position, this.sLook), back = cam.position.clone();
    next.shot.frame(einstieg(next) / next.shot.dur, w, this.pos, this.look);
    const arc = this.guard.fly(from, this.pos, this.look, cam, frei(next.shot));
    if (!arc) return null;
    const { to } = arc;
    this.sPos.copy(back);
    return { next, arc, T: Math.max(6 + Math.hypot(to.x - from.x, to.z - from.z) / 60, SPIN * Math.abs(to.yaw - from.yaw)), t: 0, fade: -1 };
  }
  private urgent(w: World): Next | null {
    // Jedes Ereignis unterbricht den Film höchstens einmal, solange es dauert.
    for (const [, s] of this.all) if (s.want(w) < 30) this.served.delete(s.id);
    if (this.shot === WELT) return null;
    if (!this.flight && this.shot.want(w) >= 30) this.served.add(this.shot.id);
    const [region, shot] = this.all.filter(([, s]) => s.want(w) >= 30 && !this.served.has(s.id) && !this.barred(s)).sort((x, y) => y[1].want(w) - x[1].want(w))[0] ?? [];
    return shot ? { shot, region: region!, left: 0, lang: true } : null;
  }
  update(dt: number, w: World, cam: THREE.PerspectiveCamera): { focus: number; aperture: number; look: THREE.Vector3 } {
    this.clock += dt;
    if (!this.begun) this.cut(w);
    const urgent = this.urgent(w);
    if (this.flight) this.fly(this.flight, dt, urgent);
    if (!this.flight) this.film(dt, w, cam, urgent);
    // Der Flug übernimmt weich aus der Fahrt und hält sich dann genau an den geprüften Bogen.
    const f = this.flight, cut = this.fresh, k = cut || this.landed ? 1 : 1 - Math.exp(-dt * (f ? 2.6 + 9 * f.t * f.t : 2.6));
    this.fresh = this.landed = false;
    this.sPos.lerp(this.pos, k);
    this.sLook.lerp(this.look, k);
    cam.position.copy(this.sPos);
    if (!f) this.guard.apply(cam.position, this.sLook, cam, dt, cut, frei(this.shot), this.still);
    cam.lookAt(this.sLook);
    return { focus: cam.position.distanceTo(this.sLook), aperture: f ? 0 : (this.shot.ap ?? 0.85), look: this.sLook };
  }
  private film(dt: number, w: World, cam: THREE.PerspectiveCamera, urgent: Next | null): void {
    this.t += dt;
    // Wer jemandem folgt, gerät hinter Häuser, um die kein Ausweichen herumführt. Dann lieber gleich weiter.
    if (this.t - this.sah > 0.4) {
      this.zu = !frei(this.shot) && this.guard.blind(cam.position, this.sLook, cam) ? this.zu + this.t - this.sah : 0;
      this.sah = this.t;
    }
    // Nur das Ende rückt vor. Die Fahrt läuft unter der Abblende weiter, sonst spränge das Bild.
    if (this.t > this.start + 3 && this.t < this.stop - FADE && ((urgent && this.shot.want(w) < 30) || (this.shot.alive && !this.shot.alive(w)) || this.zu > 0.5)) this.stop = this.t + FADE;
    if (this.t >= this.stop - FADE && !this.next) {
      this.next = urgent ?? this.choose(w, cam);
      if (!urgent) this.flight = this.depart(this.next, w, cam);
      if (this.flight) return this.fly(this.flight, 0, null);
    }
    if (this.t >= this.stop) {
      // Was ein Ereignis verdrängt, kommt danach noch einmal.
      const weg = this.next && this.next.region !== this.region && this.next.shot !== urgent?.shot ? this.next.region : this.left > 0 ? this.region : null;
      if (urgent && weg && weg !== urgent.region) this.route.unshift(weg);
      this.take(urgent ?? this.next!);
    }
    this.veil = Math.max(this.dark ? 1 - smooth(0, FADE, this.t - this.start) : 0, smooth(this.stop - FADE, this.stop, this.t));
    this.shot.frame(this.still ? 0.5 : this.t / this.shot.dur, w, this.pos, this.look);
  }
  private fly(f: Flight, dt: number, urgent: Next | null): void {
    f.t += dt;
    if ((urgent || this.still) && f.fade < 0 && f.t < f.T - FADE) f.fade = f.t;
    this.veil = f.fade < 0 ? 0 : smooth(0, FADE, f.t - f.fade);
    if (this.veil >= 1) {
      // Die angeflogene Gegend kommt nach dem Ereignis noch dran.
      if (urgent && f.next.region !== urgent.region) this.route.unshift(f.next.region);
      return this.take(urgent ?? f.next);
    }
    f.arc.at(f.t / f.T, this.aim);
    standOf(this.aim, this.pos, this.look);
    if (f.t < f.T) return;
    // Gelandet: Ab hier führt die Einstellung. Ihren Abstand zum freien Platz hält der Wächter schon.
    this.enter(f.next);
    this.dark = false;
    this.landed = true;
  }
}

import { TAU, angleDamp, clamp, damp, makeRng } from '../core/math.ts';
import { pose, type XZ } from '../core/path.ts';
import {
  LAKE, SNOWMAN, TWEEZERS, doorNode, floorAt, houseOf, houses, liftPath, poi, skiPath, stalls, walk, zebras, type House,
} from '../world/layout.ts';
import type { Train } from './rail.ts';
import type { World } from './world.ts';

export type Pose = 'steh' | 'geh' | 'wink' | 'sitz' | 'arbeit' | 'ski' | 'eis' | 'schau' | 'reit' | 'singt' | 'bläst' | 'dirigiert' | 'klatscht';
export type Hold = '' | 'laterne' | 'becher' | 'koffer' | 'schirm' | 'stuhl' | 'wurst' | 'fähnchen' | 'besen'
  | 'mandeln' | 'kerze' | 'bratwurst' | 'teddy' | 'lebkuchen' | 'stern' | 'baum' | 'brief' | 'schaufel' | 'taktstock' | 'trompete' | 'posaune' | 'tuba' | 'noten';
export type Kind = 'mensch' | 'kind' | 'fuchs' | 'elf';
export type Person = {
  id: number; kind: Kind; name: string; x: number; y: number; z: number; heading: number; goal: number;
  phase: number; speed: number; pace: number; visible: boolean; pose: Pose; hold: Hold; carry: boolean;
  coat: number; hat: number; size: number; home: House | null; node: number; inside: boolean; awake: boolean;
  note: string; script: Script | null; follow: Person | null; greet: number; calm: number; greetable: boolean;
  pet: { x: number; z: number; heading: number; phase: number } | null; alpha: number;
  /** Ein- und Ausblendungen je Sekunde */
  fade: number;
  /** Höhe über dem Boden: Karussellpferd, Podium */
  lift: number;
};
type Script = Generator<void, void, void>;

const FIRST = ['Alma', 'Bruno', 'Carla', 'Didi', 'Elke', 'Frieder', 'Greta', 'Hannes', 'Ida', 'Jörg', 'Käthe', 'Lutz', 'Minna', 'Norbert', 'Oda', 'Paul', 'Resi', 'Sepp', 'Tilda', 'Uwe', 'Vroni', 'Willi', 'Yara', 'Zacharias', 'Bärbel', 'Emil', 'Frida', 'Gustav', 'Hilde', 'Jonte'];
const LAST = ['Krume', 'Tannhuber', 'Zapf', 'Mütze', 'Stolle', 'Kessel', 'Nuss', 'Wolle', 'Kerzel', 'Pfanner', 'Schlitt', 'Frost', 'Ofner', 'Kranz', 'Zimt', 'Lamm', 'Glöckner', 'Pantoffel', 'Marzahn', 'Leim'];

export type Track = { x: number; z: number; heading: number; kind: 'fuchs' | 'mensch' };

export class People {
  readonly w: World;
  list: Person[] = [];
  couriers: Person[] = [];
  volta: Person;
  eilig: Person;
  fox: Person;
  /** Größe des Schneemanns, 0…1 */
  snowman = 0.3;
  misses = 0;
  /** Ein Mal im Advent wartet der Zug auf Herrn Eilig. */
  grace = false;
  /** Frische Spuren für die Ansicht */
  tracks: Track[] = [];
  private rng = makeRng(505);
  private flows = new Map<number, Int32Array>();
  private slopes = new Map<number, number>();
  private events: Record<string, number> = {};

  constructor(w: World) {
    this.w = w;
    w.on((k) => (this.events[k] = this.w.time));
    houses.forEach((h, i) => {
      const n = LAST[i % LAST.length]!;
      h.name = { bäckerei: 'Bäckerei Krume', club: 'Modellbauklub „Kleine Welt“', gasthof: 'Gasthof zum Tellerrand', schule: 'Alte Schule', post: 'Postamt', hütte: 'Forsthaus Tann', chalet: `Alm ${n}`, wohn: `Haus ${n}` }[h.role];
    });
    for (const n of ['Ilse', 'Kuno']) this.couriers.push(this.add(n + ', Paketdienst', 0.03, { visible: false, hat: 0.03, note: 'trägt ein Päckchen aus' }));
    this.volta = this.add('Elektrikerin Volta', 0.12, { visible: false, note: 'bringt das Licht zurück' });

    const baker = this.add('Bäcker Krume', 0.99, { home: houseOf('bäckerei'), note: 'backt' });
    baker.script = this.baker(baker);
    this.eilig = this.add('Herr Eilig', 0.62, { hold: 'koffer', note: '' });
    const near = houses.filter((h) => h.role === 'wohn' && h.x > -32 && h.x < 26 && h.z > -30).sort((a, b) => Math.abs(this.distance(doorNode[a.id]!, poi.gleis1!) - 52) - Math.abs(this.distance(doorNode[b.id]!, poi.gleis1!) - 52));
    this.eilig.home = near[0]!;
    // beginnt daheim, nicht am Nullpunkt mitten auf dem Markt
    Object.assign(this.eilig, { x: near[0]!.door[0], z: near[0]!.door[1], node: doorNode[near[0]!.id]!, inside: true, visible: false });
    near[0]!.name = 'Haus Eilig';
    this.eilig.script = this.late(this.eilig);

    const guide = this.add('Fremdenführerin Oda', 0.85, { home: this.house(3), hold: 'schirm' });
    guide.script = this.tour(guide, 0);
    for (let i = 1; i < 6; i++) {
      const p = this.add(`Tourist ${LAST[i + 8]}`, this.rng(), { home: this.house(3 + i) });
      p.script = this.tour(p, i);
    }
    for (let i = 0; i < 3; i++) {
      const p = this.add(['Mats', 'Leni', 'Pim'][i]!, [0.02, 0.15, 0.6][i]!, { kind: 'kind', home: this.house([26, 27, 9][i]!) });
      p.script = this.builder(p, i);
    }
    const lead = this.add('Laternenliese', 0.09, { home: this.house(1), hold: 'laterne' });
    lead.script = this.lantern(lead, 0, null);
    let prev = lead;
    for (let i = 1; i < 10; i++) {
      const p = this.add(FIRST[(i * 7 + 1) % FIRST.length]!, this.rng(), { kind: 'kind', home: this.house([10, 13, 17, 20, 21, 22][i % 6]!), hold: 'laterne' });
      p.script = this.lantern(p, i, prev);
      prev = p;
    }
    for (let i = 0; i < 6; i++) {
      const p = this.add(['Pirouetten-Petra', 'Kufen-Kalle', 'Rutsch-Rolf', 'Eis-Elfi', 'Schwung-Susi', 'Wackel-Willi'][i]!, i / 6, { home: this.house([40, 41, 42, 45, 40, 41][i]!) });
      p.script = this.skater(p, i);
    }
    const fisher = this.add('Eisangler Ansgar', 0.3, { pose: 'sitz', note: 'angelt. Beißt es, wäre er überrascht', x: 60.6, z: 38.6, heading: 0.7 });
    fisher.greetable = false;
    for (let i = 0; i < 6; i++) {
      const p = this.add(['Skilehrer Toni', 'Bruchpilot Benno', 'Slalom-Sina', 'Schuss-Schorsch', 'Pulver-Paula', 'Opa Kante'][i]!, (i * 0.37) % 1, { x: 103, z: -3 + i * 0.1, visible: false });
      p.greetable = false;
      p.script = this.skier(p, i);
    }
    for (let i = 0; i < 26; i++) {
      const h = this.house(i * 3 + 5);
      const p = this.add(`${FIRST[(i * 11 + 4) % FIRST.length]} ${h.name.replace('Haus ', '').split(' ').pop()!.replace(/[„“]/g, '')}`, this.rng(), { home: h, kind: i % 5 === 4 ? 'kind' : 'mensch' });
      if (i % 9 === 1) p.pet = { x: p.x, z: p.z, heading: 0, phase: 0 };
      p.script = this.resident(p);
      this.strollers.push(p);
    }
    const alm = houses.filter((h) => h.role === 'chalet');
    alm.forEach((h, i) => {
      const p = this.add(['Senn Alois', 'Sennerin Vroni', 'Mesner Xaver', 'Zenzi', 'Hias', 'Burgl'][i]!, this.rng(), { home: h });
      p.script = this.villager(p, i);
    });
    this.fox = this.add('Der Fuchs', 0, { kind: 'fuchs', x: -72, z: -26, visible: false, pace: 2.3 });
    this.fox.greetable = false;
    this.fox.script = this.foxNight(this.fox);
    const astro = this.add('Astronomin Lupe', 0.7, { x: 82.2, z: -40.6, heading: 0, note: 'vermisst das Große Auge. Also dich', pose: 'schau' });
    astro.script = this.astronomer(astro);
    const master = this.add('Bahnhofsvorsteher Pfeiffer', 0.62, { x: -8.6, z: 44.9, hat: 0.99, note: 'pfeift' });
    master.script = this.master(master);
    w.market.populate(this);
  }

  house(i: number): House {
    const l = houses.filter((h) => h.role === 'wohn' || h.role === 'gasthof' || h.role === 'schule');
    return i >= 40 ? (houses.filter((h) => h.x > 40 && h.z > -8 && h.role === 'wohn')[i % 5] ?? l[0]!) : l[i % l.length]!;
  }

  add(name: string, coat: number, o: Partial<Person> = {}): Person {
    const kind = o.kind ?? 'mensch';
    const home = o.home ?? null;
    const p: Person = {
      id: this.list.length, kind, name, x: 0, y: 0, z: 0, heading: 0, goal: 0, phase: this.rng() * 9, speed: 0,
      pace: kind === 'kind' ? 1.75 : this.rng.range(1.35, 1.7), visible: true, pose: 'steh', hold: '', carry: false, coat, hat: this.rng(),
      size: kind === 'kind' ? 0.68 : this.rng.range(0.94, 1.06), home, node: home ? doorNode[home.id]! : 0, inside: false, awake: true, note: '', script: null, follow: null,
      greet: 0, calm: 0, greetable: true, pet: null, alpha: 0, fade: 4, lift: 0, ...o,
    };
    if (home) {
      [p.x, p.z] = home.door;
      p.inside = true;
      p.visible = false;
    }
    p.goal = p.heading;
    this.list.push(p);
    return p;
  }

  /* ------------------------------------------------------------ Wegfindung */

  private flow(target: number): Int32Array {
    let f = this.flows.get(target);
    if (f) return f;
    f = new Int32Array(walk.length).fill(-1);
    const dist = new Float32Array(walk.length).fill(Infinity);
    const done = new Uint8Array(walk.length);
    dist[target] = 0;
    for (;;) {
      let u = -1;
      for (let i = 0; i < walk.length; i++) if (!done[i] && dist[i]! < Infinity && (u < 0 || dist[i]! < dist[u]!)) u = i;
      if (u < 0) break;
      done[u] = 1;
      walk[u]!.links.forEach((l) => {
        const d = dist[u]! + l.len + (l.zebra >= 0 ? 4 : 0);
        if (d < dist[l.to]!) {
          dist[l.to] = d;
          f![l.to] = u;
        }
      });
    }
    this.flows.set(target, f);
    return f;
  }
  distance(a: number, b: number): number {
    const f = this.flow(b);
    let d = 0;
    while (a !== b) {
      const n = f[a]!;
      if (n < 0) return Infinity;
      d += walk[a]!.links.find((l) => l.to === n)!.len;
      a = n;
    }
    return d;
  }

  /** Geht einen Schritt auf (tx,tz) zu; true, wenn angekommen. */
  private stride(p: Person, tx: number, tz: number, speed: number): boolean {
    const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
    if (d < 0.06) return true;
    if (p.follow && p.follow.visible && Math.hypot(p.follow.x - p.x, p.follow.z - p.z) < 0.8) {
      p.speed = damp(p.speed, 0, 8, DT);
      return false;
    }
    p.goal = Math.atan2(dx, dz);
    p.speed = damp(p.speed, speed, 6, DT);
    const s = Math.min(d, p.speed * DT);
    p.x += (dx / d) * s;
    p.z += (dz / d) * s;
    return d - s < 0.06;
  }

  *line(p: Person, pts: readonly XZ[], speed: number): Script {
    p.pose = 'geh';
    for (const [x, z] of pts) while (!this.stride(p, x, z, speed)) yield;
    p.pose = 'steh';
  }

  *walkTo(p: Person, target: number, speed = p.pace): Script {
    const f = this.flow(target);
    const side = 0.18 + (p.id % 5) * 0.07;
    while (p.node !== target) {
      const n = f[p.node]!;
      if (n < 0) return;
      const l = walk[p.node]!.links.find((q) => q.to === n)!;
      const z = l.zebra;
      if (z >= 0) {
        const lock = this.w.traffic.locks[zebras[z]!.node]!;
        p.pose = 'steh';
        p.goal = Math.atan2(l.pts[1]![0] - l.pts[0]![0], l.pts[1]![1] - l.pts[0]![1]);
        while ((lock.car >= 0 && lock.zebras.includes(z)) || (this.w.traffic.zebraCarWait[z]! > 0 && this.w.traffic.zebraPeds[z] === 0)) {
          p.speed = 0;
          yield;
        }
        this.w.traffic.zebraPeds[z]!++;
        p.calm = 9;
      }
      const gates = l.crossings.map((c) => ({ ...c, state: 0 }));
      try {
        p.pose = 'geh';
        let along = 0;
        for (let i = 1; i < l.pts.length; i++) {
          const a = l.pts[i - 1]!, b = l.pts[i]!;
          const seg = Math.hypot(b[0] - a[0], b[1] - a[1]);
          if (seg < 1e-4) continue;
          const nx = -(b[1] - a[1]) / seg, nz = (b[0] - a[0]) / seg;
          const last = i === l.pts.length - 1;
          for (const g of gates) {
            const c = this.w.rail.crossings[g.i]!;
            if (g.state === 0 && along + seg > g.s - 3.2) {
              while (c.closed || c.bar > 0.1) {
                p.pose = 'steh';
                p.speed = 0;
                yield;
              }
              p.pose = 'geh';
              c.peds++;
              g.state = 1;
              p.calm = 9;
            } else if (g.state === 1 && along > g.s + 2) {
              c.peds--;
              g.state = 2;
            }
          }
          const k = last && walk[n]!.links.length === 1 ? 0 : side;
          while (!this.stride(p, b[0] + nx * k, b[1] + nz * k, gates.some((g) => g.state === 1) ? Math.max(speed, 1.9) : speed)) {
            if (p.greet > 0) yield* this.wave(p);
            yield;
          }
          along += seg;
        }
      } finally {
        for (const g of gates) if (g.state === 1) this.w.rail.crossings[g.i]!.peds--;
        if (z >= 0) this.w.traffic.zebraPeds[z]!--;
      }
      p.node = n;
    }
    p.pose = 'steh';
    p.speed = 0;
  }

  private *wave(p: Person): Script {
    const v = this.w.viewer;
    p.pose = 'wink';
    p.speed = 0;
    while (p.greet > 0) {
      p.goal = v.azimuth(p.x, p.z);
      yield;
    }
    p.pose = 'geh';
  }

  *stay(p: Person, sec: number, face?: XZ, pose: Pose = 'steh'): Script {
    const end = this.w.time + sec;
    p.pose = pose;
    p.speed = 0;
    while (this.w.time < end) {
      if (p.greet > 0) {
        yield* this.wave(p);
        p.pose = pose;
      } else if (face) p.goal = Math.atan2(face[0] - p.x, face[1] - p.z);
      yield;
    }
    p.pose = 'steh';
  }
  *goHome(p: Person): Script {
    yield* this.walkTo(p, doorNode[p.home!.id]!);
    yield* this.w.wait(0.4);
    p.visible = false;
    p.inside = true;
  }
  *goOut(p: Person): Script {
    if (!p.inside) return;
    p.awake = true;
    p.inside = false;
    p.visible = true;
    p.fade = 4;
    [p.x, p.z] = p.home!.door;
    p.heading = p.goal = p.home!.ry;
    if (p.pet) Object.assign(p.pet, { x: p.x, z: p.z });
    yield* this.w.wait(0.5);
  }
  /** Steht nach einem Zeitsprung schon mitten im Geschehen, sanft eingeblendet. */
  *appear(p: Person, node: number, at: XZ, face: XZ, lift = 0): Script {
    p.awake = true;
    p.inside = false;
    p.visible = true;
    p.fade = 1.4;
    p.node = node;
    [p.x, p.z] = at;
    p.lift = lift;
    p.y = floorAt(p.x, p.z) + lift;
    p.pose = 'steh';
    p.heading = p.goal = Math.atan2(face[0] - at[0], face[1] - at[1]);
    if (p.pet) Object.assign(p.pet, { x: p.x, z: p.z });
    yield;
  }
  /** Bricht ab, was jemand gerade tut, blendet ihn aus und beginnt daheim mit `next`. */
  restart(p: Person, next: Script): void {
    // `return` läuft durch alle finally-Blöcke und gibt Zebrastreifen, Plätze und Schlangen frei.
    p.script?.return();
    p.visible = false;
    p.inside = true;
    p.awake = this.between(6.5, 22);
    p.speed = 0;
    p.fade = 1.6;
    p.node = doorNode[p.home!.id]!;
    p.script = (function* (): Script {
      while (p.alpha > 0) yield;
      p.lift = 0;
      p.hold = '';
      p.pose = 'steh';
      yield* next;
    })();
  }
  /** Schickt Spaziergänger heim, die zu dieser Stunde nicht mehr in `area` gehören. */
  clear(area: (p: Person) => boolean): void {
    for (const p of this.strollers) if (p.visible && area(p)) this.restart(p, this.resident(p));
  }
  private strollers: Person[] = [];
  between(a: number, b: number): boolean {
    const h = this.w.hour;
    return a < b ? h >= a && h < b : h >= a || h < b;
  }
  *until(a: number, b: number): Script {
    while (!this.between(a, b)) yield* this.w.wait(1.5);
  }

  /* ------------------------------------------------------------ Tagesläufe */

  private *resident(p: Person): Script {
    const wake = 6 + this.rng() * 2.5, bed = 20.5 + this.rng() * 2.6;
    yield* this.w.wait(this.rng.range(0, 50));
    for (;;) {
      if (!this.between(wake, bed)) {
        if (!p.inside) yield* this.goHome(p);
        yield* this.w.wait(6);
        p.awake = false;
        yield* this.until(wake, bed);
        p.awake = true;
        yield* this.w.wait(this.rng.range(5, 25));
      }
      const r = this.rng();
      const storm = this.w.weather.kind === 'sturm';
      if (storm || r < 0.12) {
        if (!p.inside) yield* this.goHome(p);
        p.note = storm ? 'wartet den Sturm ab' : 'macht es sich gemütlich';
        yield* this.w.wait(this.rng.range(12, 35));
        continue;
      }
      yield* this.goOut(p);
      const h = this.w.hour; // erst vor der Tür: Beim Hinausgehen kann die Uhr verstellt werden
      if (h > 10 && h < 21 && r < 0.62) {
        p.note = 'bummelt zum Markt';
        yield* this.w.market.visit(p);
      } else if (r < 0.76 && h < 20) {
        yield* this.travel(p);
      } else {
        const [n, say, face] = this.rng.pick<[string, string, XZ]>([
          ['pinzette', 'bestaunt das Große Ding', TWEEZERS], ['schneemann', 'begutachtet den Schneemann', SNOWMAN], ['gärten', 'sieht nach den Gärten', [-14, 71]],
          ['kirche', 'besucht die Kirche', [-22, -20]], ['seilbahn', 'schaut den Gondeln nach', [64, -24]], ['waldrand', 'lauscht dem Wald', [-78, -20]],
        ]);
        p.note = say;
        yield* this.walkTo(p, poi[n]!);
        yield* this.spot(p, 1.2);
        yield* this.stay(p, this.rng.range(8, 22), face, 'schau');
      }
      p.note = 'ist auf dem Heimweg';
      if (p.hold || this.rng() < 0.6) yield* this.goHome(p);
      p.hold = '';
      if (p.inside) yield* this.w.wait(this.rng.range(5, 25));
    }
  }
  /** Eigener Platz neben einem Wegpunkt, damit niemand im anderen steht. */
  private *spot(p: Person, r: number): Script {
    const a = p.id * 2.39996, k = r * (0.55 + (p.id % 3) * 0.25);
    const n = walk[p.node]!;
    yield* this.line(p, [[n.x + Math.cos(a) * k, n.z + Math.sin(a) * k * 0.45]], p.pace);
  }

  private *travel(p: Person): Script {
    p.note = 'geht zum Bahnhof';
    yield* this.walkTo(p, poi['gleis' + (p.id % 5)]!);
    yield* this.line(p, [[walk[p.node]!.x + ((p.id % 7) - 3) * 0.55, 45.1 - (p.id % 2) * 0.5]], p.pace);
    p.note = 'wartet auf den Zug';
    const start = this.w.time;
    for (;;) {
      p.goal = 0;
      const t = this.w.rail.trains.find((q) => q.state === 'hält' && q.stop === 'bahnhof' && q.timer > 2 && q.timer < 12);
      if (t) {
        yield* this.line(p, [[p.x, 46.3]], 1.5);
        p.visible = false;
        p.note = `fährt mit: ${t.name}`;
        while (!rolling(t)) yield;
        while (!(halted(t) && t.timer > 1.5 + (p.id % 5))) yield;
        p.visible = true;
        p.z = 46.2;
        yield* this.line(p, [[p.x, 45.2]], 1.4);
        return;
      }
      if (this.w.time - start > 150) return;
      if (p.greet > 0) yield* this.wave(p);
      p.pose = 'steh';
      p.speed = 0;
      yield;
    }
  }

  private *baker(p: Person): Script {
    const h = p.home!;
    const work: XZ = [h.door[0] + Math.sin(h.ry) * 0.9 + Math.cos(h.ry) * 1.5, h.door[1] + Math.cos(h.ry) * 0.9 - Math.sin(h.ry) * 1.5];
    for (;;) {
      p.awake = false;
      p.note = 'schläft schon';
      yield* this.until(3.4, 19);
      p.awake = true;
      p.note = 'macht als Erster Licht';
      this.w.chronicle.log('bäcker', 'Bäcker Krume machte wieder als Erster Licht. Die Sonne reichte Beschwerde ein.', 2);
      yield* this.until(6.4, 19);
      while (this.between(6.4, 18.8)) {
        yield* this.goOut(p);
        p.hold = 'besen';
        p.note = 'fegt die Stufe';
        yield* this.line(p, [work], 1.3);
        yield* this.stay(p, 14, undefined, 'arbeit');
        yield* this.line(p, [h.door], 1.3);
        p.hold = '';
        p.visible = false;
        p.inside = true;
        p.note = 'steht am Ofen';
        yield* this.w.wait(this.rng.range(35, 70));
      }
      yield* this.w.wait(5);
    }
  }

  /** Verpasst jeden Zug, es sei denn, der Zug muss auf Strom warten. */
  private *late(p: Person): Script {
    const door = doorNode[p.home!.id]!;
    const dist = this.distance(door, poi.gleis1!);
    for (;;) {
      p.note = this.misses ? `hat ${this.misses} Züge verpasst` : 'packt in aller Ruhe';
      const seen = this.events.ankunft ?? -1;
      while ((this.events.ankunft ?? -1) === seen || !this.between(6, 22)) yield;
      const train = this.w.rail.trains.find((t) => t.state === 'hält' && t.stop === 'bahnhof' && t.timer < 1);
      if (!train) continue;
      yield* this.goOut(p);
      p.note = `rennt zum Zug „${train.name}“`;
      yield* this.walkTo(p, poi.gleis1!, clamp(dist / 20, 2.2, 3.3));
      // Kurz vor dem Ziel ist immer noch etwas
      if (!this.grace && !rolling(train) && this.w.power.level[2]! > 0.5) {
        p.note = 'bindet sich noch schnell den Schuh';
        p.pose = 'arbeit';
        while (!rolling(train) && this.w.power.level[2]! > 0.5) yield;
      }
      if (halted(train)) {
        p.note = 'ERWISCHT DEN ZUG!';
        this.w.chronicle.log('eilig', this.grace ? 'Weihnachtswunder am Gleis: Der Zug wartete auf Herrn Eilig. Er fuhr eine Runde und weinte ein bisschen.' : 'Sensation: Herr Eilig erreicht den Zug, weil dieser im Dunkeln warten musste. Er wirkte ratlos.', 9);
        yield* this.line(p, [[p.x, 46.3]], 2);
        p.visible = false;
        this.grace = false;
        while (!rolling(train)) yield;
        while (!(halted(train) && train.timer > 3)) yield;
        p.visible = true;
        p.note = 'war eine Runde fort und ist sehr stolz';
        yield* this.line(p, [[p.x, 45.2]], 1.4);
      } else {
        this.misses++;
        p.note = `verpasst Zug Nummer ${this.misses}`;
        this.w.chronicle.log('eilig', `Herr Eilig verpasste ${this.misses === 1 ? 'einen Zug' : `seinen ${this.misses}. Zug`}. „Knapp“, sagte er.`, 4);
        yield* this.stay(p, 4, undefined, 'wink');
        p.note = 'seufzt';
        yield* this.stay(p, 6, [p.x + 9, 49], 'schau');
      }
      p.note = 'schlendert heim und schaut auf die Uhr';
      yield* this.goHome(p);
      yield* this.w.wait(4);
    }
  }

  private *tour(p: Person, i: number): Script {
    const [tx, tz] = TWEEZERS;
    for (;;) {
      yield* this.until(9.5, 15.5);
      yield* this.w.wait(i * 1.4);
      yield* this.goOut(p);
      p.note = i ? 'folgt dem Schirm' : 'führt die Gruppe zum Großen Ding';
      yield* this.walkTo(p, poi.pinzette!);
      const a = i ? 0.55 + i * 0.42 : -0.05;
      const r = i ? 4.3 : 3.4;
      const at: XZ = [tx + Math.cos(a - 0.6) * r * 1.05, tz - Math.abs(Math.sin(a - 0.6)) * r * 0.55 - 1.4];
      yield* this.line(p, [at], 1.3);
      p.note = i ? this.rng.pick(['fotografiert das Große Ding', 'fragt, ob man es anfassen darf', 'tippt auf Außerirdische', 'findet es kleiner als im Prospekt']) : 'erklärt: „Herkunft unbekannt, Zweck umstritten“';
      while (this.between(9.5, 15.5)) yield* this.stay(p, 6, i ? [tx, tz] : [tx + 3, tz - 5], i ? 'schau' : 'wink');
      yield* this.line(p, [[walk[p.node]!.x, walk[p.node]!.z]], 1.3);
      yield* this.goHome(p);
    }
  }

  private *builder(p: Person, i: number): Script {
    for (;;) {
      yield* this.until(13.4, 17.4);
      yield* this.w.wait(i * 2);
      yield* this.goOut(p);
      p.note = 'rennt zum Schneemann';
      yield* this.walkTo(p, poi.schneemann!, 2.2);
      p.note = 'baut am Schneemann';
      let a = i * 2.1;
      while (this.between(13.4, 17.4)) {
        const r = 1.5 + this.snowman * 1.6;
        const [sx, sz] = SNOWMAN;
        const out: XZ = [sx + Math.cos(a) * (r + 2.6), sz + Math.sin(a) * Math.min(r + 2.6, 3.5)];
        yield* this.line(p, [out], 1.9);
        yield* this.stay(p, 1.2, undefined, 'arbeit');
        yield* this.line(p, [[sx + Math.cos(a) * r, sz + Math.sin(a) * r]], 1.3);
        yield* this.stay(p, 2.4, SNOWMAN, 'arbeit');
        this.snowman = Math.min(1, this.snowman + 0.011 * this.w.weather.cover);
        if (this.snowman > 0.6) this.w.chronicle.log('schneemann', 'Der Schneemann überragt inzwischen das Gartenhaus. Die Kinder sprechen von „Phase zwei“.', 4);
        a += 0.35;
        if (Math.sin(a) > 0.4 && r > 2.4) a += 1.6;
      }
      yield* this.line(p, [[SNOWMAN[0] + (i - 1) * 2, 66.6], [walk[p.node]!.x, walk[p.node]!.z]], 1.8);
      yield* this.goHome(p);
    }
  }

  private *lantern(p: Person, i: number, prev: Person | null): Script {
    for (;;) {
      while (!this.w.events.procession) yield* this.w.wait(0.7);
      yield* this.w.wait(i * 0.3);
      yield* this.goOut(p);
      p.note = 'geht mit der Laterne zur Kirche';
      yield* this.walkTo(p, poi.kirche!, 2.3);
      const a = (i / 10) * TAU;
      yield* this.line(p, [[-22 + Math.cos(a) * 1.9, -11.3 + Math.sin(a) * 0.6]], 1.6);
      this.gathered++;
      const t0 = this.w.time;
      while (this.gathered < 9 && this.gathered > 0 && this.w.time - t0 < 45) {
        p.goal = Math.atan2(-22 - p.x, -11 - p.z);
        yield;
      }
      yield* this.w.wait(1 + i * 0.95);
      p.follow = prev;
      p.note = i ? 'singt etwas mit „Laterne“' : 'führt den Laternenumzug an';
      for (const n of ['marktN', 'stand1', 'marktW', 'stand5', 'marktS', 'marktE', 'stand3', 'marktN', 'kirche']) yield* this.walkTo(p, poi[n]!, 1.35);
      p.follow = null;
      this.gathered = 0;
      if (i === 9) this.w.events.procession = false;
      yield* this.goHome(p);
      yield* this.w.wait(25);
    }
  }
  private gathered = 0;

  private *skater(p: Person, i: number): Script {
    for (;;) {
      yield* this.until(9.8 + i * 0.2, 20.3);
      yield* this.goOut(p);
      p.note = 'geht aufs Eis';
      yield* this.walkTo(p, poi.eis!);
      const k = 0.3 + i * 0.078;
      let a = -1.34;
      const speed = [2.7, 2.4, 2.1, 2.5, 2.8, 0.9][i]!;
      p.note = i === 5 ? 'hält sich an einem Stuhl fest. Der Stuhl kann es besser' : 'zieht Kreise auf dem See';
      if (i === 5) p.hold = 'stuhl';
      p.pose = 'eis';
      let blend = 0;
      const at = (q: number, m: number): XZ => [LAKE.x + Math.cos(q) * LAKE.rx * m, LAKE.z + Math.sin(q) * LAKE.rz * m];
      const from: XZ = [p.x, p.z];
      while (this.between(9.8, 20.3 - i * 0.1) || blend < 1 || Math.abs(((a + 1.34) % TAU) - TAU) > 0.06) {
        blend = Math.min(1, blend + DT * 0.3);
        const r = Math.hypot(Math.sin(a) * LAKE.rx * k, Math.cos(a) * LAKE.rz * k);
        a += ((speed * (0.85 + 0.15 * Math.sin(this.w.time * 0.7 + i))) / r) * DT;
        const [x, z] = at(a, k);
        const e = blend * blend * (3 - 2 * blend);
        const nx = from[0] + (x - from[0]) * e, nz = from[1] + (z - from[1]) * e;
        p.goal = Math.atan2(nx - p.x, nz - p.z) + (i === 0 && Math.sin(this.w.time * 0.21) > 0.93 ? this.w.time * 7 : 0);
        p.speed = speed;
        p.x = nx;
        p.z = nz;
        yield;
      }
      p.hold = '';
      yield* this.line(p, [[walk[poi.eis!]!.x, walk[poi.eis!]!.z]], 1.6);
      yield* this.goHome(p);
    }
  }

  private *skier(p: Person, i: number): Script {
    const o = pose();
    const HUT: XZ = [103, -2.4];
    yield* this.w.wait(i * 7);
    for (;;) {
      p.note = 'trocknet die Handschuhe';
      yield* this.until(8.4, 16.3);
      [p.x, p.z] = HUT;
      p.visible = true;
      let runs = 0;
      while (this.between(8.4, 16.3)) {
        p.note = 'steht am Lift an';
        yield* this.line(p, [[101.5, -0.4 + 0.2]], 1.3);
        while (this.list.some((q) => this.slopes.get(q.id)! < 3 && q !== p)) yield;
        p.pose = 'ski';
        p.note = 'lässt sich hinaufziehen';
        for (let s = 0; s < liftPath.len; s += 1.9 * DT * this.w.power.level[4]!) {
          this.slopes.set(p.id, s);
          liftPath.at(s, o);
          p.x = o.x;
          p.z = o.z;
          p.goal = Math.atan2(o.dx, o.dz);
          yield;
        }
        this.slopes.delete(p.id);
        yield* this.line(p, [[91, -39.2], [88.8, -38.8]], 1.3);
        while (this.list.some((q) => q !== p && this.slopes.get(q.id)! > 100 && this.slopes.get(q.id)! < 111)) yield;
        p.pose = 'ski';
        p.note = i === 1 ? 'fährt schneller, als er kann' : 'wedelt talwärts';
        let s = 0, v = 0.5;
        const top = i === 5 ? 2.6 : 3.7;
        while (s < skiPath.len - 0.1) {
          this.slopes.set(p.id, 100 + s);
          const left = skiPath.len - s;
          let lead = 99;
          for (const [id, q] of this.slopes) if (id !== p.id && q >= 100 + s) lead = Math.min(lead, q - 100 - s);
          v = damp(v, Math.min(top, left * 0.9 + 0.3, Math.max(0.2, (lead - 2) * 1.2)), 1.5, DT);
          s += v * DT;
          const amp = 1.7 * clamp(s / 5) * clamp(left / 5);
          skiPath.at(s, o, Math.sin(s * 0.75) * amp);
          p.goal = Math.atan2(o.dx, o.dz) - Math.cos(s * 0.75) * 0.75 * clamp(s / 5) * clamp(left / 5);
          p.x = o.x;
          p.z = o.z;
          p.speed = v;
          yield;
        }
        this.slopes.delete(p.id);
        if (++runs % 3 === 0) {
          yield* this.line(p, [HUT], 1.3);
          p.visible = false;
          yield* this.w.wait(12);
          p.visible = true;
        }
      }
      yield* this.line(p, [HUT], 1.3);
      p.visible = false;
    }
  }

  private *villager(p: Person, i: number): Script {
    const wake = 6 + i * 0.4;
    for (;;) {
      p.awake = this.between(wake, 21.5);
      yield* this.until(wake, 19.5);
      p.awake = true;
      yield* this.goOut(p);
      const goal = this.rng.pick(['kapelle', 'bergbahn', 'kapelle']);
      p.note = goal === 'kapelle' ? 'schaut bei der Kapelle vorbei' : 'wartet auf Besuch von unten';
      yield* this.walkTo(p, poi[goal]!);
      yield* this.spot(p, 0.9);
      yield* this.stay(p, this.rng.range(10, 24), goal === 'kapelle' ? [67.6, -24] : [61, -17], 'schau');
      yield* this.goHome(p);
      yield* this.w.wait(this.rng.range(15, 50));
    }
  }

  private *foxNight(p: Person): Script {
    const den: XZ = [-71, -26];
    const edge: XZ[] = [[-70.5, -20], [-68.5, -12], [-71.5, -5.5]];
    for (;;) {
      p.note = 'schläft im Bau';
      yield* this.until(22.6, 3.4);
      [p.x, p.z] = den;
      p.visible = true;
      p.note = 'schnürt durch den Schnee';
      yield* this.line(p, [...edge, [walk[poi.waldrand!]!.x, walk[poi.waldrand!]!.z]], 2);
      p.node = poi.waldrand!;
      yield* this.walkTo(p, poi.stand3!, 2.3);
      yield* this.line(p, [[stalls[3]!.x - 1, stalls[3]!.z + 1.3]], 1.4);
      yield* this.stay(p, 2.5, [stalls[3]!.x, stalls[3]!.z], 'schau');
      p.hold = 'wurst';
      this.w.market.steal();
      p.note = 'hat eine Wurst. Hatte er schon immer';
      this.w.chronicle.log('fuchs', 'Wieder fehlt eine Bratwurst. Zeugen beschreiben den Täter als „flauschig“. Spuren führen in den Wald.', 6);
      yield* this.line(p, [[walk[p.node]!.x, walk[p.node]!.z]], 1.8);
      yield* this.walkTo(p, poi.waldrand!, 2.6);
      yield* this.line(p, [...edge].reverse(), 2.4);
      yield* this.line(p, [den], 2);
      p.hold = '';
      p.visible = false;
      yield* this.w.wait(12);
    }
  }

  private *astronomer(p: Person): Script {
    for (;;) {
      p.goal = this.w.viewer.azimuth(p.x, p.z);
      p.pose = this.w.viewer.dist < 40 && this.w.viewer.active ? 'wink' : 'schau';
      yield;
    }
  }
  private *master(p: Person): Script {
    for (;;) {
      const at = this.w.rail.trains.some((t) => t.stop === 'bahnhof' && (t.state === 'hält' || t.state === 'abfahrbereit'));
      p.goal = at ? 0.4 : Math.PI * 0.5;
      p.pose = at && this.w.rail.trains.some((t) => t.stop === 'bahnhof' && t.state === 'abfahrbereit') ? 'wink' : 'steh';
      p.note = at ? 'hebt gleich die Kelle' : 'vergleicht zwei Uhren';
      if (p.greet > 0) yield* this.wave(p);
      yield;
    }
  }

  /* --------------------------------------------------------------- Rahmen */

  /** Wer lange beobachtet wird, merkt es irgendwann. */
  notice(x: number, z: number): void {
    if (this.w.time < this.nextNotice) return;
    const p = this.list
      .filter((q) => q.visible && q.greetable && q.kind !== 'fuchs' && q.calm <= 0 && q !== this.eilig && (q.pose === 'geh' || q.pose === 'steh' || q.pose === 'schau') && Math.hypot(q.x - x, q.z - z) < 9)
      .sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0];
    if (!p) return;
    p.greet = 3.6;
    p.calm = 40;
    this.w.viewer.waves++;
    this.nextNotice = this.w.time + 2.8;
    this.w.emit('wink', p.id);
  }
  private nextNotice = 0;

  /** 0…1: brennt Licht im Haus? */
  lit(h: House): number {
    const hour = this.w.hour;
    if (h.role === 'bäckerei') return hour > 3.4 && hour < 20 && (hour < 8 || hour > 15.6) ? 1 : 0;
    const dark = hour > 15.4 + h.seed * 1.7 || hour < 8;
    if (!dark) return 0;
    if (this.occupied === null) {
      this.occupied = new Map();
      for (const p of this.list) if (p.home) this.occupied.set(p.home.id, [...(this.occupied.get(p.home.id) ?? []), p]);
    }
    const who = this.occupied.get(h.id);
    const evening = hour > 15 && hour < 20.8 + h.seed * 2.6, morning = hour > 5.6 + h.seed * 1.5 && hour < 8;
    if (who?.some((p) => p.inside && p.awake && hour > 5)) return 1;
    return evening || morning ? 1 : 0;
  }
  private occupied: Map<number, Person[]> | null = null;

  step(dt: number): void {
    DT = dt;
    this.snowman = Math.max(0.1, this.snowman - this.w.daylight * (1 - this.w.weather.cloud) * 0.0001 * dt);
    for (const p of this.list) {
      p.greet = Math.max(0, p.greet - dt);
      p.calm -= dt;
      p.script?.next();
      p.heading = angleDamp(p.heading, p.goal, 9, dt);
      const moving = p.pose === 'geh' || p.pose === 'eis';
      const before = p.phase;
      p.phase += moving ? (p.speed * dt * 3.4) / p.size : dt;
      p.y = p.kind === 'mensch' || p.kind === 'kind' || p.kind === 'fuchs' ? damp(p.y, floorAt(p.x, p.z) + p.lift, 18, dt) : p.y;
      p.alpha = clamp(p.alpha + (p.visible ? dt : -dt) * p.fade);
      if (p.pose === 'geh' && p.visible && Math.floor(before / Math.PI) !== Math.floor(p.phase / Math.PI) && this.tracks.length < 200 && (p.kind === 'fuchs' || this.onSnow(p.x, p.z)))
        this.tracks.push({ x: p.x, z: p.z, heading: p.heading, kind: p.kind === 'fuchs' ? 'fuchs' : 'mensch' });
      if (p.pet) {
        const d = p.pet, tx = p.x - Math.sin(p.heading - 0.7) * 1.05, tz = p.z - Math.cos(p.heading - 0.7) * 1.05;
        const dx = tx - d.x, dz = tz - d.z, l = Math.hypot(dx, dz);
        if (l > 0.12) {
          const s = Math.min(l, Math.max(0.6, l * 3) * dt);
          d.x += (dx / l) * s;
          d.z += (dz / l) * s;
          d.heading = angleDamp(d.heading, Math.atan2(dx, dz), 7, dt);
          d.phase += s * 7;
        }
      }
    }
  }
  private onSnow(x: number, z: number): boolean {
    return (z > 66 && x > -48) || (x > 56 && z < -14);
  }
}
let DT = 1 / 30;
const rolling = (t: Train): boolean => t.state === 'fährt';
const halted = (t: Train): boolean => t.state === 'hält' && t.stop === 'bahnhof';

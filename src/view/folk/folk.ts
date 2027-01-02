import * as THREE from 'three';
import { TAU, angleDamp, clamp, damp, lerp, smooth } from '../../core/math.ts';
import type { Hold, Mood, Person, Pose } from '../../sim/people.ts';
import type { World } from '../../sim/world.ts';
import { geweckt, gähntMüde } from '../../sim/loeschke.ts';
import { DAUER, angesteckt, gähntSeit, weit } from '../../regions/wollweiden/land/gaehnen.ts';
import { floorAt } from '../../world/layout.ts';
import { GANZ, NICHTS, bild, dabei, sieben } from '../fein.ts';
import type { Geo } from '../geo.ts';
import type { Lamp } from '../lightmap.ts';
import { paint } from '../material.ts';
import { Props } from '../props.ts';
import { WAVES, ZIEHT, blink, cycle, trägtSchwer, greetOver, isWalking, newJoints, posting, strike, strikeCustom, yawnOver, type Act, type Ctx, type CustomPose } from './acts.ts';
import { HITCH, TUNES, beastCycle, collar, furnish, legOf, solveBeast, tallness, tune, Q, type Beast, type BeastPose } from './beasts.ts';
import { chunk, type Detail } from './cloth.ts';
import { GEAR, ITEMS, type Item } from './items.ts';
import { nachthemd, outfitOf, type Outfit } from './outfit.ts';
import { B, BONES, J, JOINTS, NECK, STRIDE, führt, newGrip, solve, type Build, type Joint } from './skeleton.ts';
import { ROOM, dress, layersOf, shapeOf } from './wardrobe.ts';

/** Die schlichte Figur: Bewohner und wer nur zum Bild gehört */
export type Figure = { x: number; y: number; z: number; heading: number; phase: number; size: number; coat: number; hat: number; pose: Pose; hold: Hold; carry: boolean; alpha: number; elf?: boolean };
/**
 * Was eine Figur zum Zeichnen braucht. Jede `Figure` und `Person` passt.
 * Der Rest ist Zugabe: eigene Haltungen und Handsachen heißen wie im Regionsvertrag („stadt/see:plumps“).
 */
export type Folk = Omit<Figure, 'pose' | 'hold'> & {
  pose: Act | (string & {}); hold: string; name?: string; kind?: string; pet?: Person['pet'];
  outfit?: Outfit; mood?: Mood; senkel?: Person['senkel']; farbnase?: Person['farbnase']; licht?: boolean; /** Eine Laterne neben ihm, die sein Gesicht erhellt: ihr Ort, und wie hell sie ist; sonst nur nachts */ schein?: readonly [x: number, y: number, z: number, hell?: number] | null; hutab?: boolean; /** Winkt noch so lange nebenbei, in Sekunden */ gruss?: number; hüpft?: boolean; /** Kippt um die Füße nach hinten, in rad: Ein steigendes Pferd hebt ihn vorn an, bei π steht er kopf. */ nick?: number; /** Rennt, wenn er geht */ rush?: boolean; /** Folgt an der Leine hinterher */ tow?: 'schlitten' | 'handwagen'; /** Wird geschoben */ push?: 'kinderwagen' | 'handwagen';
  /** Wohin der Kopf schaut, statt der Haltung zu folgen: Drehung gegen den Körper und Nicken in rad. Beim Trinken gilt der Becher. */ gaze?: { readonly turn: number; readonly nod: number };
};
const wach = (): number => 0;
/** Wo und wie das Bild jemanden zeigt, solange ihn etwas trägt, das es nur im Bild gibt: ein Karussellpferd auf Abwegen. */
export type Getragen = Pick<Folk, 'x' | 'y' | 'z' | 'heading' | 'alpha' | 'gruss' | 'nick'>;
/**
 * Die Simulation weiß davon nichts. Wer jemanden trägt, trägt ihn mit jedem Bild neu ein, sonst steht er nach wenigen Bildern wieder da, wo er hingehört:
 * So bleibt niemand hängen, wenn das Tragende verschwindet oder nicht mehr gezeichnet wird.
 */
const getragen = new WeakMap<Folk, { readonly wie: Getragen; übrig: number }>();
/** Bilder, die ein Eintrag gilt. Ein fernes Areal rechnet nur jedes vierte. */
const HÄLT = 6;
export const trage = (f: Folk, wie: Getragen): void => void getragen.set(f, { wie, übrig: HÄLT });
export const setzAb = (f: Folk): void => void getragen.delete(f);
/** Wonach jemand in der Welt mit beiden Händen greift, und wie er sich dazu dreht und beugt. `wie`: wie sehr das statt der Haltung gilt, 0…1 */
export type Griff = { readonly dreh: number; readonly neigt: number; readonly nickt: number; readonly schaut: number; readonly l: Ort; readonly r: Ort; readonly wie: number };
type Ort = { readonly x: number; readonly y: number; readonly z: number };
const griffe = new WeakMap<Folk, { readonly wie: Griff; übrig: number }>();
/** Gilt wie `trage` nur, solange man es mit jedem Bild neu einträgt. */
export const greife = (f: Folk, wie: Griff): void => void griffe.set(f, { wie, übrig: HÄLT });
/** Ein Kranz bunter Lämpchen, der Gesichter darüber von unten wärmt: Mitte und Stärke 0…1. Sein Halbmesser steht im Bild fest. */
export const kranz = { value: new THREE.Vector4() };
const KRANZ_R = 2.44;
export type Eye = { readonly camera: THREE.PerspectiveCamera; /** Bildhöhe in Punkten */ readonly height: number };
export type FolkOptions = { poses?: Readonly<Record<string, CustomPose>>; items?: Readonly<Record<string, (g: Geo) => void>>; /** Plätze für nahe und mittlere Fassungen */ near?: number; mid?: number };

/** Ab dieser Bildhöhe in Punkten die nahe und die mittlere Fassung. Zurück geht es erst 12 % darunter. */
const NEAR = 84, MID = 26, GONE = 1.5;
const WIDTH = BONES * 3;
/** Schlitz des Wunschkastens (view/market.ts), von Herrn Eilig aus gesehen */
const SLOT = { y: 1.04, z: 0.42 } as const;
/** Vorrat für ferne Fassungen je Figur im Mittel; Tiere brauchen mehr, Leute weniger */
const FAR_V = 130, FAR_I = 420;

/** Knochen aus der Textur. Die Zeile ist der Platz der Figur unter denen, die gerade gezeichnet werden (`sieben`). */
const SKIN = /* glsl */ `
attribute vec4 aSkin;
uniform highp sampler2D uBones;
mat4 boneAt(int row, float bone){
  int x = int(bone + 0.5) * 3;
  vec4 a = texelFetch(uBones, ivec2(x, row), 0), b = texelFetch(uBones, ivec2(x + 1, row), 0), c = texelFetch(uBones, ivec2(x + 2, row), 0);
  return mat4(a.x, b.x, c.x, 0.0, a.y, b.y, c.y, 0.0, a.z, b.z, c.z, 0.0, a.w, b.w, c.w, 1.0);
}
mat4 pose(){
  int row = int(getIndirectIndex(gl_DrawID) + 0.5);
  mat4 a = boneAt(row, aSkin.x);
  if (aSkin.z < 0.5) return a;
  float w = aSkin.z / 255.0;
  return a * (1.0 - w) + boneAt(row, aSkin.y) * w;
}
`;
type Bones = { value: THREE.DataTexture };
function skinned<T extends THREE.Material>(m: T, bones: Bones, hand?: { value: THREE.Vector4 }): T {
  const base = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => {
    base.call(m, s, r);
    s.uniforms.uBones = bones;
    s.vertexShader = s.vertexShader
      .replace('#include <batching_pars_vertex>', `#include <batching_pars_vertex>\n${SKIN}`)
      // Der Schatten braucht keine Normalen. Einmal gelesen wird vor beidem.
      .replace('#include <batching_vertex>', '#include <batching_vertex>\nmat4 knochen = pose();')
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = mat3(knochen) * objectNormal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = (knochen * vec4(transformed, 1.0)).xyz;');
    if (!hand) return;
    // Die Lichtkarte leuchtet den Boden aus. Ein Gesicht über einer Laterne braucht den Schein von unten vorn.
    s.uniforms.uHand = hand;
    s.uniforms.uKranz = kranz;
    s.fragmentShader = `uniform vec4 uHand, uKranz;\n${s.fragmentShader}`.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      if (uHand.w > 0.0) { vec3 to = uHand.xyz - vWp; float d = length(to);
        totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0,0.72,0.42) * uHand.w * 0.85 * (0.3 + 0.7*max(dot(wn, to/max(d,0.001)),0.0)) * smoothstep(1.5, 0.15, d); }
      if (uKranz.w > 0.0) { vec2 raus = vWp.xz - uKranz.xz; vec3 to = uKranz.xyz + vec3(raus.x, 0.0, raus.y) * (${KRANZ_R} / max(length(raus), 0.001)) - vWp; float d = length(to);
        totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0,0.74,0.46) * uKranz.w * (0.45 + 0.55*max(dot(wn, to/max(d,0.001)),0.0)) * smoothstep(3.6, 0.6, d); }`);
  };
  m.customProgramCacheKey = () => `figur${key}`;
  return m;
}

/** Statt einer Platznummer: Diese Fassung passt in keinen Platz. */
const TOO_BIG = -2;
/** Feste Zahl gleich großer Plätze im Netz. Wer lange nicht zu sehen war, gibt seinen ab. */
class Pool {
  private slots: { id: number; owner: Track | null; used: number }[] = [];
  private mesh: THREE.BatchedMesh;
  private room: { readonly v: number; readonly i: number };
  constructor(mesh: THREE.BatchedMesh, n: number, room: { readonly v: number; readonly i: number }, seed: THREE.BufferGeometry) {
    this.mesh = mesh;
    this.room = room;
    for (let k = 0; k < n; k++) this.slots.push({ id: mesh.addGeometry(seed, room.v, room.i), owner: null, used: -9 });
  }
  get(t: Track, d: 0 | 1, frame: number, build: () => THREE.BufferGeometry | null): number {
    if (t.slot[d] === TOO_BIG) return -1;
    let s = this.slots[t.slot[d]];
    if (s?.owner !== t) {
      const k = this.slots.findIndex((q) => q.used < frame - 1);
      if (k < 0) return -1;
      const g = build();
      if (!g) return -1;
      // Ein Areal darf sich Aussehen mit beliebig vielen Extras ausdenken. Was nicht passt, bleibt bei der gröberen Fassung.
      if (g.getAttribute('position').count > this.room.v || g.index!.count > this.room.i) {
        t.slot[d] = TOO_BIG;
        return -1;
      }
      s = this.slots[k]!;
      this.mesh.setGeometryAt(s.id, g);
      s.owner = t;
      t.slot[d] = k;
    }
    s.used = frame;
    return s.id;
  }
}

/** Was sich die Ansicht je Figur merkt: nur Übergänge und Schritte, nichts, wovon die Welt abhängt. */
type Track = {
  inst: number; far: number; slot: [number, number]; level: Detail; seen: number; outfit: Outfit | null; build: Build; seed: number; /** Ohne Hut angezogen */ bare: boolean; /** Im Nachthemd, und der Platz der fernen Fassung, die er gerade nicht trägt */ hemd: boolean; anderes: number | null; /** Mütze, mit der `outfit` entstand */ hat?: number;
  px: number; pz: number; heading: number; spin: number; speed: number; step: number; moving: number;
  key: string; act: string; since: number; /** Winkt seit */ greet: number; blend: number; now: Float32Array; from: Float32Array; ready: boolean; posed: boolean; grip: ReturnType<typeof newGrip>; tow: { x: number; z: number; heading: number } | null; rest: number; dogDown: boolean;
};
const BASE = new THREE.Matrix4(), M = new THREE.Matrix4(), W = new THREE.Matrix4(), P = new THREE.Vector3(), Q4 = new THREE.Quaternion(), Q5 = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(), V = new THREE.Vector3(), U = new THREE.Vector3();
const ball = new THREE.Sphere(), cone = new THREE.Frustum(), pv = new THREE.Matrix4();
const spot = (x: number, y: number, z: number, ry: number, s = 1, rx = 0): THREE.Matrix4 => M.compose(P.set(x, y, z), Q4.setFromEuler(E.set(rx, ry, 0, 'YXZ')), S.set(s, s, s));
/** 3x4-Lage aus dem Gerippe als Matrix */
const lay = (a: Float32Array, i = 0): THREE.Matrix4 => W.set(a[i]!, a[i + 1]!, a[i + 2]!, a[i + 3]!, a[i + 4]!, a[i + 5]!, a[i + 6]!, a[i + 7]!, a[i + 8]!, a[i + 9]!, a[i + 10]!, a[i + 11]!, 0, 0, 0, 1);
const fract = (v: number): number => v - Math.floor(v);

/** Bewohner und Tiere der ganzen Anlage: ein Netz, eine Knochentextur, dazu ein Netz für alles, was jemand trägt. */
export class FolkView {
  readonly group = new THREE.Group();
  readonly lamps: Lamp[] = [];
  private readonly gedrängt: number[] = [];
  readonly mesh: THREE.BatchedMesh;
  private items: Props;
  private known: Record<string, Item>;
  private poses: Readonly<Record<string, CustomPose>>;
  /** Setzt `sieben`, vor dem ersten Zeichnen ist sie leer. */
  private bones: Bones = { value: new THREE.DataTexture(new Float32Array(WIDTH * 4), WIDTH, 1, THREE.RGBAFormat, THREE.FloatType) };
  /** Licht dicht vor einem Gesicht, Windlicht oder Lämpchen: Ort und Stärke. Es gibt höchstens eines, das Windlicht geht vor. */
  private hand = { value: new THREE.Vector4() };
  /** Knochen je Platz im Netz */
  private data: Float32Array;
  /** Umkugel je Platz im Netz: x, y, z, Halbmesser */
  private readonly orte: number[] = [];
  /** In welchem von drei Bildern sich jeder regt; 3: in jedem. Siehe `show` */
  private readonly takt: number[] = [];
  /** Wie oft sich jemandes Knochen schon geregt haben */
  private readonly stand: number[] = [];
  private cap = 384;
  private tracks = new Map<object, Track>();
  private pools: [Pool, Pool];
  private frame = 0;
  private time = -1;
  private world: World | null = null;
  /** Wessen Hut gerade der Schneemann trägt */
  private bare: object | null = null;
  private budget = 0;
  /** Bei Gedränge steigt die Schwelle, damit die Plätze an die Größten im Bild gehen */
  private bar: [number, number] = [NEAR, MID];
  private room: [number, number];
  private ranks: [number[], number[]] = [[], []];
  /** Bauteile, die noch vor dem ersten Auftritt entstehen sollen */
  private todo: (() => void)[] = [];
  private tmp = newJoints();
  /** Zählung des letzten Bildes für Messungen */
  readonly stats = { near: 0, mid: 0, far: 0, triangles: 0 };

  constructor(o: FolkOptions = {}) {
    const near = o.near ?? 40, mid = o.mid ?? 110;
    this.room = [near, near + mid];
    this.poses = o.poses ?? {};
    this.known = { ...ITEMS };
    for (const k in o.items) this.known[k] = { on: 'rechts', make: o.items[k]! };
    this.data = new Float32Array(this.cap * STRIDE);
    this.mesh = new THREE.BatchedMesh(this.cap, near * ROOM[0].v + mid * ROOM[1].v + this.cap * FAR_V, near * ROOM[0].i + mid * ROOM[1].i + this.cap * FAR_I, skinned(paint({ snow: false, roughness: 0.46, roam: true }), this.bones, this.hand));
    this.mesh.customDepthMaterial = skinned(new THREE.MeshDepthMaterial(), this.bones);
    sieben(this.mesh, (i, schatten) => {
      const { orte } = this, { view, sonne } = bild, x = orte[i * 4]!, y = orte[i * 4 + 1]!, z = orte[i * 4 + 2]!, r = orte[i * 4 + 3]!;
      return !sonne || (schatten ? sonne.trifft(x, y, z, r) : view!.sieht(x, y, z, r)) ? GANZ : NICHTS;
    }, undefined, { je: STRIDE, daten: () => this.data, textur: this.bones, stand: (i) => this.stand[i] ?? 0, gruppen: 4, gruppe: (i) => this.takt[i]! });
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    const dot = dress(outfitOf('Niemand'), 2);
    this.pools = [new Pool(this.mesh, near, ROOM[0], dot), new Pool(this.mesh, mid, ROOM[1], dot)];
    this.items = new Props({ ...Object.fromEntries(Object.entries(this.known).map(([k, v]) => [k, v.make])), ...GEAR }, 900, 0, 5);
    this.group.add(this.mesh, this.items.mesh);
    for (let i = 0; i < 60; i++) this.lamps.push({ x: 0, z: 0, r: 2.8, color: new THREE.Color(0xffa040), q: -1, power: 0 });
  }
  private grow(): void {
    this.cap *= 2;
    const old = this.data;
    this.data = new Float32Array(this.cap * STRIDE);
    this.data.set(old);
    this.mesh.setInstanceCount(this.cap);
  }

  /** Ein eigener Platz im Netz für eine ferne Fassung */
  private platz(far: THREE.BufferGeometry): number {
    if (this.mesh.unusedVertexCount < 600 || this.mesh.unusedIndexCount < 2400) {
      const g = this.mesh.geometry;
      this.mesh.setGeometrySize(g.getAttribute('position').count + 256 * FAR_V, g.index!.count + 256 * FAR_I);
    }
    return this.mesh.addGeometry(far);
  }
  private meet(f: object, name: string, outfit: Outfit | null, far: THREE.BufferGeometry, joints: number): Track {
    if (this.tracks.size >= this.cap) this.grow();
    const id = this.platz(far);
    const inst = this.mesh.addInstance(id);
    let h = 7;
    for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) % 9973;
    const t: Track = {
      inst, far: id, slot: [-1, -1], level: 2, seen: -1, outfit, build: outfit ? shapeOf(outfit) : { girth: 1, head: 1, saum: 0.1, weite: 0.2 }, seed: fract(h * 0.6180339887), bare: false, hemd: false, anderes: null, px: 0, pz: 0, heading: 0, spin: 0, speed: 0, step: h % 1, moving: 0,
      key: '', act: '', since: 0, greet: 0, blend: 0, now: new Float32Array(joints), from: new Float32Array(joints), ready: false, posed: false, grip: newGrip(), tow: null, rest: 0, dogDown: false,
    };
    this.tracks.set(f, t);
    if (outfit) for (const d of [1, 0] as const) for (const l of layersOf(outfit, d)) this.todo.push(() => void chunk(l, d));
    return t;
  }
  /** Schritte, Tempo und Drehung aus der wirklichen Bewegung; nach Sprüngen wird nichts nachgeholt. */
  private follow(t: Track, x: number, z: number, heading: number, dt: number): number {
    const d = Math.hypot(x - t.px, z - t.pz);
    if (!t.ready || dt > 0.6 || d > 1 + dt * 12) {
      t.speed = t.spin = 0;
      t.key = '';
      t.tow = null;
      t.ready = true;
      t.px = x;
      t.pz = z;
      t.heading = heading;
      return 0;
    }
    if (dt > 1e-5) {
      t.speed = damp(t.speed, d / dt, 14, dt);
      let q = heading - t.heading;
      q -= Math.round(q / (Math.PI * 2)) * Math.PI * 2;
      t.spin = damp(t.spin, clamp(q / dt, -6, 6), 6, dt);
    }
    t.px = x;
    t.pz = z;
    t.heading = heading;
    return d;
  }
  /** Weich von der alten in die neue Haltung: Der Unterschied im Moment des Wechsels klingt ab. */
  private settle(t: Track, goal: Float32Array, key: string, dt: number, time: number): void {
    if (t.key !== key) {
      if (t.key && t.posed) {
        for (let i = 0; i < goal.length; i++) t.from[i] = t.now[i]! - goal[i]!;
        t.blend = time;
      } else t.blend = 0;
      t.key = key;
    }
    t.blend = Math.max(0, t.blend - dt);
    const k = smooth(0, time, t.blend);
    for (let i = 0; i < goal.length; i++) t.now[i] = goal[i]! + (k ? t.from[i]! * k : 0);
    t.posed = true;
  }
  /** Feinheit wählen und das passende Netz einhängen. false: zu klein, um etwas zu sehen */
  private show(t: Track, x: number, y: number, z: number, tall: number, eye: Eye, make: (d: 0 | 1) => THREE.BufferGeometry): boolean {
    const c = eye.camera, dist = Math.hypot(x - c.position.x, y - c.position.y, z - c.position.z);
    const px = (tall * c.projectionMatrix.elements[5]! * eye.height) / (2 * Math.max(0.1, dist));
    const seen = cone.intersectsSphere(ball.set(P.set(x, y + tall / 2, z), tall * 0.9));
    if (px < GONE) {
      this.mesh.setVisibleAt(t.inst, false);
      return false;
    }
    const was = t.seen === this.frame - 1 ? t.level : 2;
    // Wer eine Fassung schon hat, behält sie etwas länger; das verhindert Hin und Her an der Schwelle.
    const a = was === 0 ? px / 0.88 : px, b = was <= 1 ? px / 0.88 : px;
    if (seen) {
      if (a > NEAR) this.ranks[0].push(a);
      if (b > MID) this.ranks[1].push(b);
    }
    let d: Detail = !seen ? 2 : a > this.bar[0] ? 0 : b > this.bar[1] ? 1 : 2, id = -1;
    while (d < 2 && id < 0) {
      const q = d as 0 | 1;
      id = this.pools[q].get(t, q, this.frame, () => (this.budget-- > 0 ? make(q) : null));
      if (id < 0) d = (d + 1) as Detail;
    }
    if (d === 2) id = t.far;
    t.level = d;
    t.seen = this.frame;
    this.mesh.setGeometryIdAt(t.inst, id);
    this.mesh.setVisibleAt(t.inst, true);
    // Reichlich: mit Armen, Hut und allem, was einer beim Purzeln überstreicht
    const { orte } = this, o = t.inst * 4;
    orte[o] = x;
    orte[o + 1] = y + tall / 2;
    orte[o + 2] = z;
    orte[o + 3] = tall * 2 + 0.5;
    this.takt[t.inst] = d < 2 ? 3 : t.inst % 3;
    this.stats[(['near', 'mid', 'far'] as const)[d]]++;
    this.stats.triangles += this.mesh.getGeometryRangeAt(id)!.count / 3;
    // Fernes und Verdecktes bewegt sich nur jedes dritte Bild
    const regt = !t.posed || (seen && (d < 2 || (this.frame + t.inst) % 3 === 0));
    if (regt) this.stand[t.inst] = (this.stand[t.inst] ?? 0) + 1;
    return regt;
  }

  /**
   * Je Bild einmal. `extra` sind weitere Figuren (Klub, Gondel), `beasts` weitere Tiere.
   * Fuchs und Hunde der Bewohner kommen von selbst mit.
   */
  update(w: World, extra: readonly (Figure | Folk)[], quarter: (x: number, z: number) => number, eye: Eye, beasts: readonly Beast[] = []): void {
    if (this.world !== w) this.move(w);
    this.bare = w.people.hat?.p ?? null;
    this.gähnt = gähntSeit(w) === Infinity ? (f) => weit(gähntMüde(w, f), DAUER.mensch) : (f) => weit(angesteckt(w, f.x, f.z), DAUER.mensch);
    this.imHemd = (f) => geweckt(w, f);
    this.draw(w.time, [...w.people.list, ...extra], beasts, eye, (f, lit) => !lit && w.power.level[quarter(f.x, f.z)]! < 0.4 && f.y < 9, w.daylight, w.people.snowballs);
  }
  /** Wie weit jemand gerade nebenbei gähnt, 0…1 */
  private gähnt: (f: Folk) => number = wach;
  /** Hat man ihn eben aus dem Bett geholt? */
  private imHemd: (f: Folk) => boolean = () => false;
  /** In jeder Welt wohnen dieselben Leute. Wer seine Figur mitnimmt, muss beim Wechsel nicht neu genäht werden. */
  private move(w: World): void {
    const hand = (from: object | null, to: object | null): void => {
      const t = from && to && this.tracks.get(from);
      if (!t) return;
      this.tracks.delete(from);
      this.tracks.set(to, t);
    };
    this.world?.people.list.forEach((p, i) => {
      const q = w.people.list[i]!;
      hand(p, q);
      hand(p.pet, q.pet);
    });
    for (const t of this.tracks.values()) t.ready = t.posed = false;
    this.time = -1;
    this.world = w;
  }
  /** Wie `update`, aber ohne Welt: für Bühnen, Proben und Bilder. */
  draw(time: number, all: readonly Folk[], beasts: readonly Beast[], eye: Eye, dark: (f: Folk, lit: boolean) => boolean = () => false, day = 1, balls: readonly { x: number; y: number; z: number }[] = []): void {
    const dt = this.time < 0 ? 0 : Math.max(0, time - this.time);
    this.time = time;
    this.frame++;
    this.budget = 10;
    for (const end = performance.now() + 2; this.todo.length && performance.now() < end; ) this.todo.pop()!();
    Object.assign(this.stats, { near: 0, mid: 0, far: 0, triangles: 0 });
    eye.camera.updateMatrixWorld();
    cone.setFromProjectionMatrix(pv.multiplyMatrices(eye.camera.projectionMatrix, eye.camera.matrixWorldInverse), eye.camera.coordinateSystem, eye.camera.reversedDepth);
    this.items.begin();
    this.hand.value.w = 0;
    let lamps = 0;
    const light = (x: number, z: number, r: number, power: number) => {
      const q = this.lamps[lamps];
      if (!q) return;
      lamps++;
      q.x = x;
      q.z = z;
      q.r = r;
      q.power = power;
    };
    for (const f of all) {
      if (f.kind === 'fuchs') {
        this.beast(f, { kind: 'fuchs', x: f.x, y: f.y, z: f.z, heading: f.heading, pose: f.pose === 'geh' ? 'geh' : 'schau', alpha: f.alpha, wurst: f.hold === 'wurst' }, dt, time, eye);
        continue;
      }
      if (f.alpha <= 0.01) {
        const t = this.tracks.get(f);
        if (t?.seen) {
          this.mesh.setVisibleAt(t.inst, false);
          t.ready = false;
          t.seen = 0;
          t.posed = false;
          if (f.pet) this.hide(f.pet);
        }
        continue;
      }
      const g = getragen.get(f);
      if (g && g.übrig-- <= 0) getragen.delete(f);
      this.person(f, g ? { ...f, ...g.wie } : f, dt, time, eye, dark, day, light);
    }
    for (const b of beasts) this.beast(b, b, dt, time, eye);
    for (const b of balls) this.items.put('schneeball', M.makeTranslation(b.x, b.y, b.z));
    for (const t of this.tracks.values()) if (t.seen && t.seen < this.frame - 1) {
      this.mesh.setVisibleAt(t.inst, false);
      t.ready = t.posed = false;
      t.seen = 0;
    }
    // Viele Laternen auf einem Fleck: Ihr Schein liegt ineinander und soll den Schnee nicht überstrahlen.
    for (let i = 0; i < lamps; i++) {
      const q = this.lamps[i]!;
      let eng = 0;
      for (let k = 0; k < lamps; k++) {
        const { x, z } = this.lamps[k]!, weit = (x - q.x) ** 2 + (z - q.z) ** 2;
        if (k !== i && weit < q.r * q.r) eng += 1 - Math.sqrt(weit) / q.r;
      }
      this.gedrängt[i] = eng;
    }
    for (let i = 0; i < lamps; i++) this.lamps[i]!.power /= 1 + 0.25 * this.gedrängt[i]!;
    while (lamps < this.lamps.length) this.lamps[lamps++]!.power = 0;
    this.items.end();
    for (const d of [0, 1] as const) {
      const r = this.ranks[d].sort((a, b) => b - a);
      this.bar[d] = Math.max(d ? MID : NEAR, r[this.room[d]] ?? 0);
      r.length = 0;
    }
  }
  /** Zwischen den Händen einer Figur im letzten Bild oder, mit `links`, an der linken; +z zeigt nach vorn. false: Sie ist nicht zu sehen. */
  hände(f: Folk, links: boolean, out: THREE.Matrix4): boolean {
    const t = this.tracks.get(f);
    if (!t?.posed || t.seen !== this.frame) return false;
    const { l, r } = t.grip, m = (i: number): number => (links ? l[i]! : (l[i]! + r[i]!) / 2);
    out.makeTranslation(m(0), m(1), m(2)).premultiply(BASE.compose(P.set(f.x, f.y, f.z), Q4.setFromEuler(E.set(0, f.heading, 0)), S.setScalar(f.size * f.alpha)));
    return true;
  }
  /** Eine Faust einer Figur im letzten Bild, in der Welt. false: Sie ist nicht zu sehen. */
  faust(f: Folk, links: boolean, out: THREE.Vector3): boolean {
    const t = this.tracks.get(f);
    if (!t?.posed || t.seen !== this.frame) return false;
    out.fromArray(links ? t.grip.l : t.grip.r).applyMatrix4(BASE.compose(P.set(f.x, f.y, f.z), Q4.setFromEuler(E.set(0, f.heading, 0)), S.setScalar(f.size * f.alpha)));
    return true;
  }
  /** Legt über die Haltung, wonach er gerade greift. `da`: wo er steht */
  private greift(wer: Folk, t: Track, da: THREE.Matrix4): void {
    const g = griffe.get(wer);
    if (!g) return;
    if (g.übrig-- <= 0) return void griffe.delete(wer);
    const j = t.now, { wie: k } = g.wie, zu = (a: Joint, v: number): void => void (j[J[a]] = lerp(j[J[a]]!, v, k)), welt = W.copy(da).invert();
    zu('hipYaw', g.wie.dreh * 0.35);
    zu('twist', g.wie.dreh * 0.65);
    zu('turn', g.wie.schaut);
    zu('nod', g.wie.nickt);
    zu('bend', g.wie.neigt);
    zu('lean', 0);
    zu('hipZ', Math.max(0, g.wie.neigt) * 0.12);
    zu('elbowL', 0.25);
    zu('elbowR', 0.25);
    for (const r of [false, true]) { const { x, y, z } = V.copy(r ? g.wie.r : g.wie.l).applyMatrix4(welt); führt(j, t.build, r, x, y, z, k); }
  }
  /** Kopf einer Figur im letzten Bild, gebaut in Ruhelage wie alles, was am Kopf hängt. false: Sie ist nicht zu sehen. */
  kopf(f: Folk, out: THREE.Matrix4): boolean {
    const t = this.tracks.get(f);
    if (!t?.posed || t.seen !== this.frame) return false;
    out.copy(lay(t.grip.head)).premultiply(BASE.compose(P.set(f.x, f.y, f.z), Q4.setFromEuler(E.set(0, f.heading, 0)), S.setScalar(f.size * f.alpha)));
    return true;
  }
  private hide(key: object): void {
    const t = this.tracks.get(key);
    if (t) this.mesh.setVisibleAt(t.inst, false);
  }

  /** `wer` ist die Figur selbst, `f`, wie sie jetzt zu zeigen ist. */
  private person(wer: Folk, f: Folk, dt: number, time: number, eye: Eye, dark: (f: Folk, lit: boolean) => boolean, day: number, light: (x: number, z: number, r: number, power: number) => void): void {
    let t = this.tracks.get(wer);
    const bare = wer === this.bare, hemd = this.imHemd(wer), zieht = !!t && hemd !== t.hemd, change = t && (bare !== t.bare || f.hat !== t.hat || zieht);
    if (!t || f.hat !== t.hat || zieht) {
      const name = f.name ?? `Jemand ${Math.round(f.coat * 997)} ${Math.round(f.hat * 991)}`;
      const tags = f.outfit ?? outfitOf(name, { kid: f.kind ? f.kind === 'kind' : undefined, elf: f.elf, coat: f.coat, hat: f.hat }), o = hemd ? nachthemd(tags, name) : tags;
      if (t) Object.assign(t, { outfit: o, build: shapeOf(o) });
      else t = this.meet(wer, name, o, dress(o, 2), JOINTS);
      t.hat = f.hat;
      // Das Nachthemd ist weiter als mancher Mantel und passt nicht in dessen Platz: Beide haben einen eigenen, der zweite kommt beim ersten Umziehen dazu.
      if (zieht) [t.far, t.anderes] = [t.anderes ?? this.platz(dress(o, 2)), t.far];
      t.hemd = hemd;
    }
    const o = bare ? { ...t.outfit!, hat: '' as const } : t.outfit!;
    if (change || bare !== t.bare) {
      // Einmal umziehen: Hut verliehen, neue Mütze vom Markt oder eine andere Welt. Der Platz der fernen Fassung reicht, weil sie mit Hut angelegt wurde und eine Mütze nur die Farbe wechselt.
      t.bare = bare;
      t.slot = [-1, -1];
      this.mesh.setGeometryAt(t.far, dress(o, 2));
    }
    const s = f.size * f.alpha, d = this.follow(t, f.x, f.z, f.heading, dt), act = f.pose === 'geh' && f.hold === 'zugseil' ? 'zieh' : f.rush && f.pose === 'geh' ? 'renn' : f.pose;
    const v = t.speed / f.size;
    if (isWalking(act)) t.step += d / f.size / cycle(v, o.gait, act === 'renn', trägtSchwer(f.hold ?? ''));
    else if (act === 'eis') t.step += Math.min(d, 1) * 0.42;
    const key = `${act}|${f.hold}|${f.carry}`;
    // Der Ablauf zählt ab Beginn der Haltung; der Werfer lässt den Ball mittendrin los.
    t.since = act === t.act && t.key ? t.since + dt : 0;
    t.act = act;
    const y = f.y + (act === 'ski' ? 0.02 : 0);
    const base = BASE.compose(P.set(f.x, y, f.z), Q4.setFromEuler(E.set(-(f.nick ?? 0), f.heading, 0, 'YXZ')), S.set(s, s, s));
    this.mesh.setMatrixAt(t.inst, base);
    const tall = 1.3 * f.size * f.alpha;
    const live = this.show(t, f.x, y, f.z, tall, eye, (q) => dress(o, q));
    if (!live && t.seen !== this.frame) return;
    if (live) {
      const c: Ctx = { time, seed: t.seed, gait: o.gait, mood: f.mood && f.mood !== 'ruhig' ? f.mood : o.mood, hold: f.hold, carry: f.carry, step: t.step, speed: v, since: t.since, spin: t.spin, size: f.size, hatOff: f.hutab };
      const own = this.poses[act];
      if (own) strikeCustom(this.tmp, own, c);
      else strike(this.tmp, act, c);
      if (f.pet && f.hold !== 'becher') leash(this.tmp);
      if (f.push) pushing(this.tmp);
      if (f.licht && LIFTS.has(act)) aloft(this.tmp);
      if (f.gaze) {
        const sip = f.hold === 'becher' ? clamp(-this.tmp[J.item]! / 0.75) : 0;
        this.tmp[J.turn] = f.gaze.turn * (1 - sip) + this.tmp[J.turn]! * sip;
        this.tmp[J.nod]! += f.gaze.nod * (1 - sip);
      }
      const gähnt = f.gruss ? 0 : this.gähnt(f);
      if (gähnt) yawnOver(this.tmp, c, act, gähnt, !!f.pet || !!f.licht);
      t.greet = f.gruss ? t.greet + dt : 0;
      if (f.gruss) {
        const { x, z } = eye.camera.position, turn = Math.atan2(x - f.x, z - f.z) - f.heading;
        greetOver(this.tmp, c, act, smooth(0, 0.3, t.greet) * smooth(0, 0.4, f.gruss), t.greet, Math.atan2(Math.sin(turn), Math.cos(turn)), !!f.pet || !!f.licht, !!f.hüpft);
      }
      this.settle(t, this.tmp, key, dt, act === 'stolper' || act === 'hinfall' ? 0.12 : 0.38);
      this.greift(wer, t, base);
      const lid = t.level === 0 ? blink(time, t.seed) : 1, eyes = t.now[J.eyes]!;
      t.now[J.eyes] = eyes * lid;
      solve(t.now, t.build, this.data, t.inst * STRIDE, t.grip);
      t.now[J.eyes] = eyes;
      if (o.loose) this.doff(t, !!f.hutab);
    }
    const da = dabei(f.x, y, f.z, tall * 2);
    if (da) this.hang(t, base, f.hold || (OWN[act] ?? ''));
    if (da && act === 'eis' && t.level < 2)
      for (const k of [B.footL, B.footR]) {
        const x = k === B.footL ? 0.075 : -0.075;
        this.items.put('kufe', lay(this.data, t.inst * STRIDE + k * 12).multiply(M.makeTranslation(x, 0, 0)).premultiply(base));
      }
    if (f.licht && f.alpha > 0.5) {
      const l = t.grip.l;
      this.items.put('windlicht', W.makeTranslation(l[0]!, l[1]!, l[2]!).premultiply(base));
      V.set(l[0]!, l[1]! - 0.13, l[2]! + 0.05).applyMatrix4(base);
      this.hand.value.set(V.x, V.y, V.z, 1 - day);
    }
    // Das Lämpchen über dem Hebel scheint ihr ins Gesicht, hell erst, wenn der Strom wieder da ist.
    if (f.schein && !this.hand.value.w) this.hand.value.set(f.schein[0], f.schein[1], f.schein[2], f.schein[3] ?? 1 - day);
    if (act === 'hebel' && !this.hand.value.w) this.hand.value.set(...V.set(0.1, 1.45, 0.42).applyMatrix4(base).toArray(), (1 - day) * smooth(0, 0.3, t.since) * lerp(0.4, 1, smooth(1.1, 1.7, t.since)) * (1 - smooth(3, 3.2, t.since)));
    if (da && f.senkel && t.level < 2) this.laces(t, base, f.senkel === 'offen', time);
    if (f.farbnase && time >= f.farbnase.von && time < f.farbnase.bis && t.level < 2) this.items.put('farbnase', lay(this.data, t.inst * STRIDE + B.head * 12).premultiply(base));
    if (f.pet) this.dog(f, t, base, dt, time, eye);
    if (f.tow) this.pull(f, t, base, dt);
    if (f.push) {
      V.set(0, 0, 0.72).applyMatrix4(base);
      this.items.put(f.push, spot(V.x, floorAt(V.x, V.z) + (f.y - floorAt(f.x, f.z)), V.z, f.heading, s));
    }
    const lit = !!f.elf || !!f.hold, night = dark(f, lit);
    if (f.hold === 'laterne' || f.hold === 'kerze' || f.licht || night)
      light(f.x + Math.sin(f.heading) * 0.6 * f.size, f.z + Math.cos(f.heading) * 0.6 * f.size, night || f.hold === 'kerze' ? 2 : 2.9, (night ? 0.4 : f.hold === 'kerze' ? 0.45 * (1 - day) : 0.85) * f.alpha);
  }

  private hang(t: Track, base: THREE.Matrix4, hold: string): void {
    const it = this.known[hold];
    if (!it || (t.level === 2 && !it.far)) return;
    const g = t.grip;
    if (hold === 'wunschbrief') {
      this.hang(t, base, 'koffer');
      W.compose(P.set(g.l[0]!, g.l[1]!, g.l[2]!), Q4.setFromEuler(E.set(0, g.yaw, 0, 'YXZ')), S.set(1, 1, 1));
      if (t.act === 'arbeit') {
        // Kippt mit dem Siegel nach oben in die Waagerechte und verschwindet im Schlitz.
        // Die Hand kommt einen Augenblick später an, als `posting` es sagt.
        const { push } = posting(t.since), { lift } = posting(t.since - 0.12);
        Q4.setFromEuler(E.set(-1.9 * lift, g.yaw * (1 - lift), 0, 'YXZ'));
        V.set(0.05, -0.05, 0).applyQuaternion(Q4).add(U.set(0.05, SLOT.y, SLOT.z - 0.1 + push * 0.2));
        W.compose(P.set(g.l[0]!, g.l[1]!, g.l[2]!).lerp(V, lift), Q4, S);
      }
    } else if (hold === 'koffer' && (t.act === 'schuh' || t.act === 'schreck')) {
      // Steht neben ihm am Boden. Beim Aufspringen greift er ihn.
      const k = t.act === 'schreck' ? smooth(0.42, 0.75, t.since) : 0;
      W.compose(P.set(lerp(-0.34, g.r[0]!, k), lerp(KOFFER, g.r[1]!, k), lerp(-0.02, g.r[2]!, k)), Q4.setFromEuler(E.set(0, g.yaw * k, 0, 'YXZ')), S.set(1, 1, 1));
    }
    else if (it.on === 'brust') lay(g.chest);
    else if (it.on === 'kopf') lay(g.head);
    else if (it.on === 'boden') W.identity();
    else {
      const swing = hold === 'eimer' || hold === 'gießkanne' ? 0 : t.now[J.item]!;
      const h = t.act === 'handrechts' ? g.l : g.r;
      W.compose(P.set(h[0]!, h[1]!, h[2]!), Q4.setFromEuler(E.set(swing, g.yaw, 0, 'YXZ')), S.set(1, 1, 1));
    }
    this.items.put(hold, W.premultiply(base));
  }
  /** Ein loser Hut hängt am Knochen `tip`: auf dem Kopf, oder an der Krempe in der linken Hand. */
  private doff(t: Track, off: boolean): void {
    const head = t.inst * STRIDE + B.head * 12, to = t.inst * STRIDE + B.tip * 12, s = t.since;
    this.data.copyWithin(to, head, head + 12);
    const k = !off ? 0 : t.act === 'nachwink' ? smooth(0.12, 0.45, s) : t.act === 'seufz' ? 1 - smooth(4.6, 5.1, s) : t.act === 'grüßt' ? smooth(0.45, 0.75, s - ZIEHT) * (1 - smooth(3.5, 3.9, s - ZIEHT)) : 0;
    if (!k) return;
    const sad = t.act === 'seufz' ? 1 - smooth(4.2, 4.7, s) : t.act === 'nachwink' ? smooth(2.2, 3.8, s) : 0, f = t.build.head, m = lay(this.data, head);
    // Mitte und Krempe des Huts, wie er gebaut ist. Die Kuppel zeigt immer nach oben und etwas nach vorn: Beim Schwenken
    // fasst er ihn vorn, danach hinten, dann hängt er vor der Hüfte.
    const mid = U.set(0, NECK + (1.1 - NECK) * f, -0.012), brim = 0.215 * f;
    Q4.setFromRotationMatrix(m).slerp(Q5.setFromEuler(E.set(lerp(0.8, 0.24, sad), -sad * Math.PI, -Math.sin(s * WAVES) * 0.35 * (1 - sad), 'ZXY')), k);
    V.set(0, 0, -brim).applyQuaternion(Q5).add(P.set(t.grip.l[0]!, t.grip.l[1]!, t.grip.l[2]!));
    P.copy(mid).applyMatrix4(m).lerp(V, k).sub(V.copy(mid).applyQuaternion(Q4));
    const e = W.compose(P, Q4, S.set(1, 1, 1)).elements;
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) this.data[to + r * 4 + c] = e[c * 4 + r]!;
  }
  /** Schlitten oder Wagen läuft am Seil hinterher und schneidet Kurven wie in echt. */
  private pull(f: Folk, t: Track, base: THREE.Matrix4, dt: number): void {
    const reach = 1.35 * f.size + 0.2, q = (t.tow ??= { x: f.x - Math.sin(f.heading) * reach, z: f.z - Math.cos(f.heading) * reach, heading: f.heading });
    const dx = f.x - q.x, dz = f.z - q.z, d = Math.hypot(dx, dz) || 1;
    if (d > reach) {
      q.x = f.x - (dx / d) * reach;
      q.z = f.z - (dz / d) * reach;
      q.heading = angleDamp(q.heading, Math.atan2(dx, dz), 12, dt);
    }
    const y = floorAt(q.x, q.z) + (f.y - floorAt(f.x, f.z)), front = 0.42;
    this.items.put(f.tow!, spot(q.x, y, q.z, q.heading, f.alpha));
    V.set(t.grip.r[0]!, t.grip.r[1]!, t.grip.r[2]!).applyMatrix4(base);
    U.set(q.x + Math.sin(q.heading) * front, y + 0.2, q.z + Math.cos(q.heading) * front);
    this.rope(V, U, 0.05, 0.008);
  }
  /** Rote Schnürsenkel. Offen liegen die Enden am Boden, schlackern beim Laufen und sind beim Binden in den Händen. */
  private laces(t: Track, base: THREE.Matrix4, open: boolean, time: number): void {
    for (const k of [B.footR, B.footL]) {
      const at = lay(this.data, t.inst * STRIDE + k * 12).multiply(M.makeTranslation(k === B.footL ? 0.075 : -0.075, 0.09, 0.061));
      U.setFromMatrixPosition(at);
      const { x, y, z } = U;
      this.items.put('schnürung', at.premultiply(base));
      if (!open || k === B.footR) {
        this.items.put('schleife', at);
        continue;
      }
      const run = clamp(t.speed / 1.5), p = t.step * TAU * 2;
      for (const s of [-1, 1] as const) {
        const whip = Math.sin(p + s * 1.1), high = Math.abs(Math.cos(p * 0.5 + s * 0.7));
        if (t.act === 'schuh' && t.since > 0.35) V.fromArray(s > 0 ? t.grip.l : t.grip.r);
        else V.set(x + s * (0.125 + 0.05 * whip * run), Math.max(0.013, y - 0.09 + run * (0.04 + 0.15 * high)), z + lerp(0.085, -0.14 - 0.06 * whip, run) + s * 0.012);
        this.rope(U.set(x + s * 0.012, y + 0.008, z).applyMatrix4(base), V.applyMatrix4(base), t.act === 'schuh' ? 0 : -0.03, 0.0115, 'senkel');
      }
    }
  }
  /** Seil mit leichtem Durchhang aus drei Stücken */
  private rope(a: THREE.Vector3, b: THREE.Vector3, sag: number, r: number, item = 'leine'): void {
    let x = a.x, y = a.y, z = a.z;
    for (let i = 1; i <= 3; i++) {
      const u = i / 3, nx = a.x + (b.x - a.x) * u, ny = a.y + (b.y - a.y) * u - Math.sin(u * Math.PI) * sag, nz = a.z + (b.z - a.z) * u;
      const dx = nx - x, dy = ny - y, dz = nz - z, l = Math.hypot(dx, dy, dz);
      this.items.put(item, M.compose(P.set(x, y, z), Q4.setFromEuler(E.set(-Math.asin(dy / (l || 1)), Math.atan2(dx, dz), 0, 'YXZ')), S.set(r, r, l)));
      x = nx;
      y = ny;
      z = nz;
    }
  }
  private dog(f: Folk, t: Track, base: THREE.Matrix4, dt: number, time: number, eye: Eye): void {
    const p = f.pet!, kind = (['hund', 'dackel', 'spitz'] as const)[Math.floor(t.seed * 2.999)]!, own = this.tracks.get(p), eats = f.hold === 'bratwurst';
    const going = (own?.speed ?? 0) > 0.12;
    t.rest = going ? 0 : t.rest + dt;
    const pose: BeastPose = eats ? 'bettelt' : going ? 'geh' : t.rest > 2.5 ? (t.rest > 22 ? 'liegt' : 'sitz') : 'steh';
    const y = p.y;
    this.beast(p, { kind, x: p.x, y, z: p.z, heading: p.heading, pose, alpha: f.alpha, seed: t.seed, wurst: eats && fract(time / 9 + t.seed) > 0.55 }, dt, time, eye);
    if (t.level === 2) return;
    const [cy, cz] = collar(kind), at = this.tracks.get(p);
    if (!at) return;
    V.set(t.grip.l[0]!, t.grip.l[1]!, t.grip.l[2]!).applyMatrix4(base);
    // Halsband am Halsknochen, damit die Leine beim Sitzen und Liegen mitgeht
    U.set(0, cy, cz).applyMatrix4(lay(this.data, at.inst * STRIDE + 12)).applyMatrix4(spot(p.x, y, p.z, p.heading, f.alpha));
    this.rope(V, U, 0.12, 0.0075);
  }

  private beast(key: object, b: Beast, dt: number, time: number, eye: Eye): void {
    if (b.alpha <= 0.02) return;
    let t = this.tracks.get(key);
    if (!t) {
      t = this.meet(key, `${b.kind}${b.seed ?? this.tracks.size}`, null, furnish(b.kind, b.coat, 2), TUNES);
      if (b.seed !== undefined) t.seed = b.seed;
    }
    const size = b.size ?? 1, s = size * b.alpha, d = this.follow(t, b.x, b.z, b.heading, dt), v = t.speed / size / legOf(b.kind);
    t.step += d / size / beastCycle(b.kind, v);
    this.mesh.setMatrixAt(t.inst, spot(b.x, b.y, b.z, b.over ? b.heading + Math.PI : b.heading, s, b.over ? Math.PI : 0));
    const live = this.show(t, b.x, b.y, b.z, tallness(b.kind) * s, eye, (q) => furnish(b.kind, b.coat, q));
    if (live) {
      const o = this.tmp.subarray(0, TUNES);
      t.since = b.pose === t.key ? t.since + dt : 0;
      tune(o, b.kind, b.pose, { time, seed: t.seed, step: t.step, speed: v, since: t.since });
      this.settle(t, o, b.pose, dt, 0.45);
      const eyes = t.now[Q.eyes]!;
      t.now[Q.eyes] = eyes * blink(time, t.seed);
      solveBeast(t.now, b.kind, this.data, t.inst * STRIDE);
      t.now[Q.eyes] = eyes;
    }
    if (b.pulls) {
      const x = b.x - Math.sin(b.heading) * HITCH * size, z = b.z - Math.cos(b.heading) * HITCH * size;
      this.items.put(b.pulls, spot(x, floorAt(x, z) + (b.y - floorAt(b.x, b.z)), z, b.heading, s));
    }
    if (b.wurst && t.level < 2) {
      const h = lay(this.data, t.inst * STRIDE + 24), [hy, hz] = MUZZLE[b.kind] ?? [0.3, 0.4];
      this.items.put('wurst', h.multiply(M.makeTranslation(0, hy, hz)).premultiply(spot(b.x, b.y, b.z, b.heading, s)));
    }
  }
}
/** Was eine Haltung mitbringt, wenn die Hände sonst leer wären */
const OWN: Partial<Record<string, string>> = { ski: 'ski', iss: 'lebkuchen', trink: 'becher', speist: 'löffel' };
/** So hoch ist der Griff, wenn der Koffer steht */
const KOFFER = 0.386;
/** Wo die Wurst im Maul liegt */
const MUZZLE: Partial<Record<Beast['kind'], readonly [number, number]>> = { fuchs: [0.315, 0.39], hund: [0.405, 0.4], dackel: [0.25, 0.44], spitz: [0.33, 0.255] };

function leash(o: Float32Array): void {
  o[J.handLX] = 0.24;
  o[J.handLY] = 0.52;
  o[J.handLZ] = 0.1;
}
/** Haltungen, in denen er das Windlicht hochhält. Beim Winken geht es mit der Hand mit. */
const LIFTS: ReadonlySet<string> = new Set(['steh', 'geh', 'renn', 'schau', 'seufz']);
function aloft(o: Float32Array): void {
  o[J.handLX] = 0.24;
  o[J.handLY] = 0.93;
  o[J.handLZ] = 0.27;
}
function pushing(o: Float32Array): void {
  for (const k of [J.handLX, J.handRX]) o[k] = k === J.handLX ? 0.15 : -0.15;
  o[J.handLY] = o[J.handRY] = 0.64;
  o[J.handLZ] = o[J.handRZ] = 0.3;
}

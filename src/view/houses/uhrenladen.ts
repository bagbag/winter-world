import * as THREE from 'three';
import { approach, smooth } from '../../core/math.ts';
import { zugImFenster } from '../../sim/stories/zug.ts';
import type { World } from '../../sim/world.ts';
import type { Geo, Opt } from '../geo.ts';
import { Props } from '../props.ts';
import { TOY_SHAPES, WARE } from '../workshop-toys.ts';
import { type Frame, NICHE } from './facade.ts';
import { catShape } from './props.ts';
import type { Pen } from './pen.ts';

/*
 * Haus 9: der Uhrenladen, über dem Herr Eilig wohnt. Jede Uhr zeigt die Zeit der Welt.
 * Ist sein Päckchen da und er daheim, fährt vor den Uhren ein kleiner roter Zug durch beide Fenster.
 */

/** Zifferblatt: Mitte in der Welt, Schauseite +z */
export type Dial = { readonly m: THREE.Matrix4; readonly r: number };
/** Pendel, `m` ist der Aufhängepunkt */
export type Pendulum = { readonly m: THREE.Matrix4; readonly l: number };
/** Gleis hinter den Scheiben: Rahmen der Ladenfront in der Welt, Stromviertel, Fenster als Bereiche in x, ihre Unterkante und Höhe */
export type Track = { readonly q: number; readonly m: THREE.Matrix4; readonly y: number; readonly h: number; readonly panes: readonly (readonly [number, number])[] };
export type Clockwork = { readonly dials: Dial[]; readonly pendulums: Pendulum[]; readonly tracks: Track[]; readonly cats: THREE.Matrix4[] };
/** Leeres Uhrwerk zum Füllen beim Zeichnen der Häuser */
export const clockwork = (): Clockwork => ({ dials: [], pendulums: [], tracks: [], cats: [] });

const GOLD = 0xd9a83c, CREME = 0xf9f0da, TINTE = 0x1d1510, NUSS = 0x6b4423, EICHE = 0xa06a3a, DUNKEL = 0x3a2a24;
/** Drinnen liegt kein Schnee, anders als auf Holz und Metall der Fassade. */
const HOLZ: Opt = { snow: 0, stuff: 'holz' }, METALL: Opt = { snow: 0, stuff: 'metall' };
const TAU = Math.PI * 2, HALB = Math.PI / 2, RUND = { rx: HALB, snow: 0 } as const;
/** Die Lämpchen in der Auslage beleuchten die Ware. Ohne eigenes Licht wären die Uhren nachts Scherenschnitte. */
const SCHEIN = 0.2;

/* --------------------------------------------------------------- Uhren */
/** Zwölf Striche auf der Ebene z */
function marks(g: Geo, y: number, z: number, r: number): void {
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU, voll = i % 3 === 0, l = r * (voll ? 0.24 : 0.12);
    g.box(r * (voll ? 0.09 : 0.05), l, 0.003, Math.sin(a) * (r * 0.86 - l / 2), y + Math.cos(a) * (r * 0.86 - l / 2) - l / 2, z, TINTE, { rz: -a, snow: 0, glow: 0 });
  }
}
/** Zifferblatt mit goldenem Reif, Mitte bei (0, y, z). Die Zeiger setzt `Laden`. */
function dial(p: Pen, y: number, z: number, r: number): void {
  const g = p.near;
  g.cyl(r * 1.14, r * 1.14, 0.014, 0, y - 0.007, z, GOLD, { ...RUND, stuff: 'metall' }, 22);
  g.cyl(r, r, 0.012, 0, y - 0.006, z + 0.004, CREME, { ...RUND, glow: 0.45 }, 22);
  marks(g, y, z + 0.011, r);
  p.out.clockwork.dials.push({ m: p.place(0, y, z + 0.013), r });
}
type Uhr = (p: Pen, c: number) => void;
/** Kaminuhr mit rundem Buckel */
const kamin: Uhr = (p, c) => {
  const g = p.near;
  g.box(0.25, 0.025, 0.1, 0, 0, 0, DUNKEL, HOLZ);
  g.box(0.2, 0.13, 0.08, 0, 0.025, 0, c, HOLZ);
  g.cyl(0.1, 0.1, 0.08, 0, 0.115, 0, c, { ...HOLZ, rx: HALB }, 18);
  for (const s of [-1, 1]) g.ball(0.017, s * 0.105, 0.04, 0.045, GOLD, { snow: 0 }, 7);
  dial(p, 0.145, 0.042, 0.066);
};
/** Wecker mit zwei Glocken auf Beinchen */
const wecker: Uhr = (p, c) => {
  const g = p.near;
  g.cyl(0.108, 0.108, 0.075, 0, 0.115, 0, c, RUND, 22);
  for (const s of [-1, 1]) {
    g.beam([s * 0.055, 0.07, 0], [s * 0.085, 0, 0.01], 0.012, GOLD, METALL);
    g.ball(0.044, s * 0.068, 0.262, 0, GOLD, { ...METALL, rz: s * -0.5, sy: 0.72 }, 10);
  }
  g.box(0.008, 0.05, 0.008, 0, 0.255, 0, DUNKEL, { snow: 0 });
  g.box(0.045, 0.018, 0.018, 0, 0.295, 0, DUNKEL, { snow: 0 });
  dial(p, 0.152, 0.039, 0.084);
};
/** Eule: Der Bauch ist die Uhr. */
const eule: Uhr = (p, c) => {
  const g = p.near;
  g.ball(0.105, 0, 0.12, -0.01, c, { snow: 0, sy: 1.15, sz: 0.55 }, 14);
  for (const s of [-1, 1]) {
    g.cone(0.03, 0.06, s * 0.058, 0.215, -0.005, c, { snow: 0, rz: s * -0.3 }, 6);
    g.cyl(0.035, 0.035, 0.012, s * 0.038, 0.194, 0.046, CREME, RUND, 14);
    g.cyl(0.017, 0.017, 0.012, s * 0.034, 0.194, 0.054, TINTE, RUND, 10);
    g.ball(0.05, s * 0.098, 0.12, -0.005, DUNKEL, { snow: 0, sx: 0.35, sy: 1.25, sz: 0.7, rz: s * 0.14 }, 8);
    g.ball(0.02, s * 0.035, 0.008, 0.03, GOLD, { snow: 0, sy: 0.6, sz: 1.4 }, 7);
  }
  g.cone(0.014, -0.034, 0, 0.158, 0.056, GOLD, { snow: 0 }, 5);
  dial(p, 0.09, 0.05, 0.052);
};
/** Reiseuhr im Lackkasten mit Tragering */
const kasten: Uhr = (p, c) => {
  const g = p.near;
  g.box(0.2, 0.2, 0.09, 0, 0.02, 0, c, { snow: 0 });
  for (const y of [0, 0.22]) g.box(0.22, 0.02, 0.1, 0, y, 0, GOLD, METALL);
  g.torus(0.03, 0.007, 0, 0.255, 0, GOLD, METALL);
  dial(p, 0.12, 0.047, 0.074);
};
/** Standuhr mit Pendel hinter dem Türchen */
const stand: Uhr = (p, c) => {
  const g = p.near;
  g.box(0.2, 0.05, 0.1, 0, 0, 0, c, HOLZ);
  for (const s of [-1, 1]) g.box(0.03, 0.15, 0.09, s * 0.065, 0.05, 0, c, HOLZ);
  g.box(0.12, 0.15, 0.02, 0, 0.05, -0.033, DUNKEL, HOLZ);
  g.box(0.19, 0.17, 0.1, 0, 0.2, 0, c, HOLZ);
  for (const s of [-1, 1]) g.box(0.13, 0.02, 0.12, s * 0.05, 0.39, 0, DUNKEL, { ...HOLZ, rz: s * -0.5 });
  g.ball(0.018, 0, 0.44, 0, GOLD, { snow: 0 }, 8);
  p.out.clockwork.pendulums.push({ m: p.place(0, 0.2, 0.005), l: 0.11 });
  dial(p, 0.282, 0.052, 0.066);
};
/** Kuckucksuhr an der Rückwand */
const kuckuck: Uhr = (p, c) => {
  const g = p.near;
  g.box(0.17, 0.2, 0.06, 0, -0.08, 0.03, c, HOLZ);
  for (const s of [-1, 1]) g.box(0.16, 0.022, 0.1, s * 0.058, 0.128, 0.045, 0x7a2f2c, { snow: 0, rz: s * -0.72 });
  g.box(0.045, 0.034, 0.01, 0, 0.087, 0.062, 0x3f6b50, { snow: 0 });
  g.ball(0.011, 0, 0.104, 0.075, 0x44607a, { snow: 0 }, 7);
  dial(p, 0.02, 0.062, 0.056);
};
/** Wanduhr mit Messingstrahlen */
const sonne: Uhr = (p, c) => {
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU, l = i % 2 ? 0.05 : 0.08;
    p.near.box(0.014, l, 0.012, Math.sin(a) * (0.066 + l / 2), 0.035 + Math.cos(a) * (0.066 + l / 2) - l / 2, 0.012, i % 2 ? c : GOLD, { ...METALL, rz: -a });
  }
  dial(p, 0.035, 0.024, 0.062);
};
const ROT = 0xb5342f, BLAU = 0x44607a, GRÜN = 0x3f6b50, SENF = 0xd0a23e;
type Platz = readonly [x: number, uhr: Uhr, c: number];
/** Linkes und rechtes Fenster: hinten unten, auf dem Brett, an der Wand. Keine Mitte liegt hinter einer Sprosse. */
const AUSLAGE: readonly (readonly [unten: readonly Platz[], brett: readonly Platz[], wand: readonly Platz[]])[] = [
  [
    [[-0.77, kamin, NUSS], [-0.49, wecker, BLAU], [-0.15, kasten, GRÜN], [0.15, eule, EICHE], [0.49, wecker, SENF], [0.77, kamin, EICHE]],
    [[-0.77, wecker, ROT], [-0.49, kasten, NUSS], [0, stand, NUSS], [0.49, eule, 0x7a6a86], [0.77, kamin, 0x7a2f2c]],
    [[-0.63, sonne, 0xb5702f], [0.63, kuckuck, EICHE]],
  ],
  [
    [[-0.77, eule, 0x8a5a7a], [-0.49, kamin, EICHE], [-0.15, wecker, GRÜN], [0.15, kamin, NUSS], [0.49, kasten, ROT], [0.77, wecker, BLAU]],
    [[-0.77, kamin, NUSS], [-0.49, wecker, SENF], [0, stand, EICHE], [0.49, kasten, BLAU], [0.77, eule, NUSS]],
    [[-0.63, kuckuck, NUSS], [0.63, sonne, 0xb5702f]],
  ],
];
/** Füllt ein Fenster. `side` −1 ist das linke. Vorn bleibt Platz für das Gleis. */
export function clocks(p: Pen, x: number, y: number, w: number, side: number): void {
  const g = p.near, was = g.glow, k = w / 1.9, [unten, brett, wand] = AUSLAGE[side < 0 ? 0 : 1]!;
  g.glow = SCHEIN;
  g.box(w - 0.06, 0.012, 0.42, x, y + 0.012, -0.25, 0x3f1f28, { snow: 0, stuff: 'stoff' });
  for (const [reihe, h, z] of [[unten, 0.02, -0.4], [brett, 0.45, -0.39], [wand, 0.925, -NICHE + 0.02]] as const) for (const [dx, uhr, c] of reihe) p.at(x + dx * k, y + h, z, 0, () => uhr(p, c));
  g.glow = was;
}
/** Die große Uhr am Ausleger, von beiden Seiten zu lesen */
export function bigClock(p: Pen): void {
  p.trim.cyl(0.27, 0.27, 0.1, 0, -0.38, 0, NUSS, { rx: HALB }, 12);
  for (const s of [0, 1]) p.at(0, -0.33, 0, s * Math.PI, () => {
    p.trim.cyl(0.22, 0.22, 0.02, 0, -0.01, 0.06, CREME, { rx: HALB, glow: 0.7, snow: 0 }, 12);
    marks(p.near, 0, 0.072, 0.22);
    p.out.clockwork.dials.push({ m: p.place(0, 0, 0.076), r: 0.2 });
  });
}
export function track(p: Pen, F: Frame, list: readonly { x: number; y: number; w: number; h: number }[]): void {
  p.out.clockwork.tracks.push({ q: p.h.quarter, m: p.place(0, 0, F.front(0)), y: list[0]!.y, h: list[0]!.h, panes: list.map((q) => [q.x - q.w / 2, q.x + q.w / 2] as const).sort((a, b) => a[0] - b[0]) });
}

/** Die schwarze Katze vor der Tür. Im festen Netz bekäme sie eine Schneewehe auf den Bauch, wie jede Wand in Bodennähe. */
export const shopCat = (p: Pen): void => void p.out.clockwork.cats.push(p.place(0, 0, 0));

/* ----------------------------------------------------------------- Zug */
/** Maßstab des Spielzeugs aus der Fabrik, Tiefe des Gleises hinter der Scheibe, halbe Spurweite */
const KLEIN = 0.52, GLEIS = -0.185, SPUR = 0.19 * KLEIN;
/** Einheiten je Sekunde. Danach bleibt er kurz weg: Hinter der Wand muss er zurück. */
const TEMPO = 0.85, PAUSE = 0.5, HALBZUG = 0.24;
const zug = (g: Geo): void => g.at(0, 0, 0, 0, () => {
  const von = g.parts.length, rot = new THREE.Color(WARE.band);
  TOY_SHAPES['bahn:form']!(g);
  // In der Fabrik ist die Form hell und bekommt ihre Farbe erst beim Malen.
  for (const t of g.parts.slice(von)) {
    t.r *= rot.r;
    t.g *= rot.g;
    t.b *= rot.b;
    t.glow = SCHEIN;
  }
  TOY_SHAPES['bahn:zier']!(g);
  TOY_SHAPES['bahn:räder']!(g);
  // Er hat ein Federwerk und eigene Lichter: Fällt der Strom aus, leuchtet er allein durchs dunkle Fenster.
  g.ball(0.075, 0.36, 0.37, 0, 0xfff2c0, { snow: 0, glow: -3 }, 10);
  for (const s of [-1, 1]) g.box(0.14, 0.14, 0.012, -0.22, 0.335, s * 0.168, 0xffe09a, { snow: 0, glow: -1.6 });
}, KLEIN);
/** Gleis eines Fensters, `w` breit. An beiden Enden ein Tunnelmund, denn der Zug kommt aus der Wand. */
const gleis = (w: number) => (g: Geo): void => {
  g.glow = SCHEIN;
  const n = Math.round(w / 0.1), LOCH = { snow: 0, glow: 0 } as const, stein = (i: number): number => (i % 2 ? 0xcbbfa8 : 0xe3d8c2);
  for (let i = 0; i < n; i++) g.box(0.035, 0.012, 0.26, ((i + 0.5) / n - 0.5) * w, 0, 0, NUSS, HOLZ);
  for (const s of [-1, 1]) {
    g.box(w, 0.016, 0.014, 0, 0.012, s * SPUR, 0xb9c1c6, METALL);
    const x = s * (w / 2 - 0.017);
    g.box(0.008, 0.27, 0.25, x, 0, 0, 0x120d0c, LOCH);
    g.cyl(0.125, 0.125, 0.008, x, 0.266, 0, 0x120d0c, { ...LOCH, rz: HALB }, 18);
    for (let i = 0; i <= 8; i++) {
      const a = (i / 8) * Math.PI;
      g.box(0.04, 0.05, 0.056, x - s * 0.012, 0.27 + Math.sin(a) * 0.138 - 0.025, Math.cos(a) * 0.138, stein(i), { snow: 0, rx: HALB - a });
    }
    for (const z of [-1, 1]) for (let i = 0; i < 5; i++) g.box(0.04, 0.05, 0.05, x - s * 0.012, i * 0.053, z * 0.138, stein(i + 1), { snow: 0 });
  }
};
const langer = (g: Geo): void => void g.box(0.07, 0.94, 0.02, 0, -0.14, 0, TINTE);
const kurzer = (g: Geo): void => {
  g.box(0.12, 0.66, 0.02, 0, -0.12, 0, TINTE);
  g.cyl(0.09, 0.09, 0.05, 0, -0.025, 0, GOLD, { rx: HALB }, 10);
};
const pendel = (g: Geo): void => {
  g.box(0.05, 1, 0.03, 0, -1, 0, GOLD);
  g.cyl(0.17, 0.17, 0.08, 0, -1.04, 0, GOLD, { rx: HALB, glow: SCHEIN }, 14);
};

/** Ort des Zugs, `t` Sekunden nach seiner ersten Abfahrt; null: Er ist hinter der Wand. Er kommt links und fährt nach rechts. */
export function trainAt(t: number, panes: Track['panes']): number | null {
  const a = panes[0]![0] - HALBZUG, runde = (panes.at(-1)![1] + HALBZUG - a) / TEMPO + PAUSE, x = a + (((t % runde) + runde) % runde) * TEMPO;
  return panes.some(([u, v]) => x > u - HALBZUG && x < v + HALBZUG) ? x : null;
}

/* ------------------------------------------------------------- Scheibe */
/** Glas: Reif in den Ecken und schräge Lichtstreifen, die Deckkraft steht an jeder Ecke. */
function glass(tracks: readonly Track[]): THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> {
  const pos: number[] = [], col: number[] = [], v = new THREE.Vector3(), N = 8, M = 14;
  for (const t of tracks) for (const [u, w] of t.panes) for (let s = 0; s < 3; s++) {
    const b = (w - u) / 3 - 0.036, x0 = u + ((w - u) * s) / 3 + 0.018;
    const punkt = (x: number, y: number, a: number): void => {
      v.set(x0 + x, t.y + y, -0.022).applyMatrix4(t.m);
      pos.push(v.x, v.y, v.z);
      col.push(1, 1, 1, a);
    };
    const reif = (i: number, j: number): number => 0.4 * smooth(0.13 + 0.05 * Math.sin(i * 2.3 + s * 4 + u), 0, Math.hypot((Math.min(i, N - i) / N) * b * 1.25, (j / M) * t.h * 0.9));
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) {
      const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]] as const;
      if (q.some(([c, d]) => reif(c, d) > 0.01)) for (const k of [0, 1, 2, 0, 2, 3]) { const [c, d] = q[k]!; punkt((b * c) / N, (t.h * d) / M, reif(c, d)); }
    }
    for (const [o, d] of [[0.12, 0.1], [0.27, 0.035]] as const) {
      const h = t.h * 0.62, q = [[o, 0.08, 0], [o + d, 0.08, 0], [o + d + 0.2, h, 0.08], [o + 0.2, h, 0.08]] as const;
      for (const k of [0, 1, 2, 0, 2, 3]) { const [c, y, a] = q[k]!; punkt(c, y, a); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }));
  m.renderOrder = 3;
  return m;
}

/** Bis hierher sind Zeiger, Zug und Scheibe zu sehen, in Einheiten bis zur Kamera. */
const NAH = 110;
type Puff = (x: number, y: number, z: number, size: number, tone: number, life: number, vy: number) => void;
/** Bewegtes in den Schaufenstern: ein Zeichenaufruf für Zeiger, Pendel, Gleis, Zug und Katze, einer für die Scheiben, beide nur aus der Nähe. */
export class Laden {
  readonly group = new THREE.Group();
  private readonly work: Clockwork;
  private readonly props: Props | null = null;
  private readonly glass: ReturnType<typeof glass> | null = null;
  private readonly at = new THREE.Vector3();
  private readonly v = new THREE.Vector3();
  private readonly m = new THREE.Matrix4();
  private readonly n = new THREE.Matrix4();
  private world: World | null = null;
  /** 0 … 1: Das Gleis wird aufgebaut. */
  private da = 0;
  /** Weltzeit der ersten Abfahrt. Jede Fahrt beginnt links, auch nach einem Sprung in ein anderes Kapitel. */
  private ab: number | null = null;
  private dampf = 0;

  constructor(work: Clockwork) {
    this.work = work;
    this.group.visible = false;
    const [t] = work.tracks;
    if (!t) return;
    const [[a, b]] = t.panes as readonly [readonly [number, number]];
    this.at.setFromMatrixPosition(t.m);
    this.props = new Props({ zug, gleis: gleis(b - a - 0.03), langer, kurzer, pendel, katze: (g) => catShape(g, 0x26232a) }, work.dials.length * 2 + work.pendulums.length + work.cats.length + t.panes.length + 1, 0, t.q);
    this.props.mesh.castShadow = false;
    this.group.add(this.props.mesh, (this.glass = glass(work.tracks)));
  }
  /** Nach einem Sprung ist `dt` so groß, dass das Gleis sofort fertig ist. */
  update(w: World, dt: number, cam: THREE.Vector3, puff: Puff): void {
    const { props, glass: scheibe, work, m, n, v } = this, [t] = work.tracks, da = zugImFenster(w) ? 1 : 0;
    this.da = approach(this.da, da, dt * 0.8);
    if (this.world !== w || this.da < 1) this.ab = null;
    if (this.da === 1) this.ab ??= w.time;
    this.world = w;
    if (!props || !scheibe || !t) return;
    this.group.visible = cam.distanceTo(this.at) < NAH;
    if (!this.group.visible) return;
    props.begin();
    for (const d of work.dials) for (const [name, zeit, z] of [['kurzer', w.hour / 12, 0], ['langer', w.hour, 0.004]] as const)
      props.put(name, m.copy(d.m).multiply(n.makeRotationZ(-(zeit % 1) * TAU)).multiply(n.makeScale(d.r, d.r, d.r * 0.2)).setPosition(v.set(0, 0, z).applyMatrix4(d.m)));
    work.pendulums.forEach((q, i) => props.put('pendel', m.copy(q.m).multiply(n.makeRotationZ(Math.sin(w.time * 4.2 + i * 1.3) * 0.13)).multiply(n.makeScale(q.l, q.l, q.l))));
    for (const c of work.cats) props.put('katze', c);
    if (this.da > 0) for (const [a, b] of t.panes) props.put('gleis', m.copy(t.m).multiply(n.makeTranslation((a + b) / 2, t.y + 0.024, GLEIS)).multiply(n.makeScale(1, smooth(0, 1, this.da), 1)));
    const x = this.ab === null ? null : trainAt(w.time - this.ab, t.panes);
    if (x !== null) {
      props.put('zug', m.copy(t.m).multiply(n.makeTranslation(x, t.y + 0.052 + Math.abs(Math.sin(x * 31.4)) * 0.0025, GLEIS)));
      if ((this.dampf -= dt) < 0 && t.panes.some(([a, b]) => x > a && x < b - 0.2)) {
        this.dampf = 0.34;
        v.set(x + 0.24 * KLEIN, t.y + 0.05 + 0.7 * KLEIN, GLEIS).applyMatrix4(t.m);
        puff(v.x, v.y, v.z, 0.022, 0.95, 0.8, 0.16);
      }
    }
    props.end();
    // Nachts spiegelt sich in der Scheibe weniger.
    scheibe.material.opacity = 0.28 + 0.72 * w.daylight;
  }
}

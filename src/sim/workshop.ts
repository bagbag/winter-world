import { TAU, angleDamp, approach, clamp, lerp, makeRng, smooth } from '../core/math.ts';
import { heightAt } from '../world/layout.ts';
import { FLOOR, Track, within, type V3 } from './fabrikmass.ts';
import type { Parcel } from './parcels.ts';
import { Spielnacht } from './spielnacht.ts';
import { Wunsch } from './wunsch.ts';
import type { World } from './world.ts';

export { FLOOR, Track, type V3 };
export type ToyKind = 'teddy' | 'bahn' | 'kreisel' | 'haus' | 'drachen' | 'steine' | 'pferd';
export const TOYS: readonly ToyKind[] = ['bahn', 'teddy', 'kreisel', 'haus', 'drachen', 'pferd', 'steine'];

/* -------------------------------------------------------------- Fabrikplan */

/** Höhe der Rollenbahn über dem Boden */
export const BELT_H = 0.55;
export const LINE_Z = 71;
/** Höhe der Tritte an den Arbeitsplätzen. So schauen auch kleine Leute über das Band. */
export const STEP_UP = 0.72;
/** Leiter durch alle Etagen, Rutschstange vom Schlafsaal ins Erdgeschoss */
export const LADDER: readonly [number, number] = [-85.8, 66.2];
export const POLE: readonly [number, number] = [-87.1, 66.5];
export const FUNNEL: V3 = [-67, heightAt(-67, 73.4) + 1.7, 73.4];
export const LIFT: readonly [number, number] = [-99.5, 67.2];
export const LIFT_TOP = 1.05;
export const SPIRAL = { x: -66.4, z: 69.7, r: 1.3, turns: 2.5 };
export const PODIUM: V3 = [-73.5, FLOOR[0] + 0.62, 69.1];
/** Werkskreisel und Krümels Kiste, beide vorn in der Prüfabteilung */
export const STUMP: V3 = [-77.4, FLOOR[0] + 0.62, 73.4];
export const BOX: V3 = [-70.2, FLOOR[0], 73.4];
export const bed = (i: number): V3 => [-96.4 + (i % 5) * 1.98, FLOOR[1] + 0.4 + Math.floor(i / 5) * 1.35, 66];
export const SEATS: readonly (readonly [number, number, number])[] = [[-83.4, 71.6, Math.PI / 2], [-80.6, 71.6, -Math.PI / 2], [-82.7, 70.2, 0.35], [-81.3, 70.2, -0.35]];
const Y = FLOOR.map((f) => f + BELT_H) as [number, number, number, number];
/** Mindestabstand zweier Kartons auf derselben Bahn. So weit, dass sie sich auch in den Kurven nicht berühren. */
export const GAP = 1.65;

export type StationId = 'post' | 'lesen' | 'plan' | 'kran' | 'säge' | 'drehbank' | 'leim' | 'nähen' | 'stopfen' | 'dusche' | 'malen' | 'test' | 'packen' | 'schleife' | 'siegel';
export type PostId = 'lesen' | 'planen' | 'holz' | 'nähen' | 'malen' | 'testen' | 'packen';
export type Station = { id: StationId; x: number; z: number; floor: number; post: PostId | null; /** Standplatz des Wichtels */ at: readonly [number, number]; time: number | Partial<Record<ToyKind, number>> };
export type Leg = { id: string; track: Track; v: number; next: (k: ToyKind) => string; station?: Station; /** nur ein Karton im ganzen Abschnitt */ lock?: string; /** Abstand beim Einbiegen: Um eine scharfe Ecke kommen sich Kartons näher als auf gerader Bahn. */ gap: number };

const wood = (k: ToyKind): boolean => k !== 'teddy' && k !== 'drachen';
const st = (id: StationId, x: number, floor: number, post: PostId | null, dx: number, time: Station['time'], dz = 0): Station => ({ id, x, z: LINE_Z, floor, post, at: [x + dx, 69.5 + dz], time });
const spiral: V3[] = Array.from({ length: 81 }, (_, i) => {
  const a = (i / 80) * SPIRAL.turns * TAU;
  return [SPIRAL.x + Math.sin(a) * SPIRAL.r, lerp(Y[2], Y[0], i / 80), SPIRAL.z + Math.cos(a) * SPIRAL.r];
});

/** Weg eines Geschenks, flussabwärts sortiert. Jeder Karton steht immer auf genau einem Abschnitt. */
export const LEGS: Leg[] = (() => {
  const out: Leg[] = [];
  const add = (id: string, next: string | ((k: ToyKind) => string), v: number, pts: V3[], o: { station?: Station; lock?: string; round?: number; gap?: number } = {}) =>
    void out.push({ id, track: new Track(pts, o.round ?? 0), v, next: typeof next === 'string' ? () => next : next, station: o.station, lock: o.lock, gap: o.gap ?? GAP });
  const line = (id: string, next: string, f: number, a: number, s: Station, gap?: number) => add(id, next, 1.5, [[a, Y[f]!, LINE_Z], [s.x, Y[f]!, LINE_Z]], { station: s, gap });
  const [fx, fy, fz] = FUNNEL;
  add('himmel', 'rohr', 2.6, [[fx + 9, fy + 9, fz + 4.5], [fx + 3, fy + 5.5, fz + 2], [fx, fy + 2.4, fz], [fx, fy, fz]], { round: 3 });
  add('rohr', 'd1', 5.5, [[fx, fy, fz], [fx, FLOOR[3] + 3.4, fz], [fx, FLOOR[3] + 2.4, fz - 1], [fx, FLOOR[3] + 2.2, LINE_Z + 0.4], [fx, FLOOR[3] + 1.7, LINE_Z], [fx, Y[3], LINE_Z]], { round: 2, station: st('post', fx, 3, null, 0, 3.6) });
  line('d1', 'd2', 3, fx, st('lesen', -71.6, 3, 'lesen', 1.35, 6.5), GAP + 0.2);
  line('d2', 'd3', 3, -71.6, st('plan', -81, 3, 'planen', 1.5, 5));
  line('d3', 'd4', 3, -81, st('kran', -90.4, 3, null, 0, 9));
  add('d4', 'rutsche1', 1.5, [[-90.4, Y[3], LINE_Z], [-93.6, Y[3], LINE_Z]]);
  const trap: V3 = [-97.9, 8.75, 72.7];
  add('rutsche1', (k) => (wood(k) ? 'rutsche2' : 'ballon'), 2.6, [[-93.6, Y[3], LINE_Z], [-94.3, Y[3] - 0.1, LINE_Z], [-96.2, 9.1, 72.5], [-97, 8.85, 72.7], trap], { round: 3 });
  add('rutsche2', 'c1', 2.8, [trap, [-100.2, 8.45, 72.3], [-102.4, 8.2, 67.2], [-109.6, 7.45, 67], [-112.4, 6, 67.1], [-113, Y[2], 68.8], [-113, Y[2], LINE_Z]], { round: 3 });
  line('c1', 'c2', 2, -113, st('säge', -109.4, 2, 'holz', 1.5, { bahn: 5, haus: 5, steine: 6, pferd: 5 }), GAP + 0.45);
  line('c2', 'c3', 2, -109.4, st('drehbank', -105.9, 2, 'holz', 1.5, { kreisel: 8, bahn: 4 }));
  line('c3', 'c4', 2, -105.9, st('leim', -102.6, 2, 'holz', 1.5, { bahn: 5, haus: 6, pferd: 6 }));
  add('c4', 'c5', 1.5, [[-102.6, Y[2], LINE_Z], [-96.4, Y[2], LINE_Z]], { lock: 'landeplatz' });
  add('ballon', 'c5', 1.15, [trap, [-97.1, 8.4, 72.2], [-96.4, 7.2, LINE_Z], [-96.4, Y[2], LINE_Z]], { round: 3, lock: 'landeplatz' });
  line('c5', 'c6', 2, -96.4, st('nähen', -93, 2, 'nähen', 1.5, { teddy: 6, drachen: 6 }));
  line('c6', 'c7', 2, -93, st('stopfen', -88.6, 2, 'nähen', 1.5, { teddy: 6, drachen: 4 }));
  line('c7', 'c8', 2, -88.6, st('dusche', -79.4, 2, null, 0, { bahn: 5, haus: 5, steine: 5, pferd: 5, kreisel: 5, drachen: 5 }));
  line('c8', 'c9', 2, -79.4, st('malen', -73.6, 2, 'malen', 1.45, 6));
  add('c9', 'wendel', 1.5, [[-73.6, Y[2], LINE_Z], [SPIRAL.x, Y[2], LINE_Z]]);
  add('wendel', 'a1', 2.6, spiral);
  const zb = SPIRAL.z - SPIRAL.r;
  add('a1', 'a2', 1.5, [[SPIRAL.x, Y[0], zb], [-68.4, Y[0], zb], [-69.8, Y[0], LINE_Z], [PODIUM[0], Y[0], LINE_Z]], { round: 2, station: st('test', PODIUM[0], 0, 'testen', -1.5, 12, -0.3) });
  line('a2', 'a3', 0, PODIUM[0], st('packen', -83, 0, null, 0, 6));
  line('a3', 'a4', 0, -83, st('schleife', -89, 0, 'packen', 2.1, 6));
  line('a4', 'a5', 0, -89, st('siegel', -93.6, 0, null, 0, 4));
  add('a5', 'aufzug', 1.5, [[-93.6, Y[0], LINE_Z], [-98.4, Y[0], LINE_Z], [LIFT[0], Y[0], LINE_Z - 0.6], [LIFT[0], Y[0], LIFT[1] + GAP]], { round: 1 });
  add('aufzug', '', 1.6, [[LIFT[0], Y[0], LIFT[1] + GAP], [LIFT[0], Y[0], LIFT[1]], [LIFT[0], LIFT_TOP, LIFT[1]]], { lock: 'aufzug' });
  return out;
})();
const legIndex = new Map(LEGS.map((l, i) => [l.id, i]));
export const legNo = (id: string): number => legIndex.get(id)!;
/** Auf welcher Bahn eine Station liegt, und welche Stationen zu einem Posten gehören, vorn im Ablauf zuerst */
const bahnVon = new Map(LEGS.flatMap((l, i) => (l.station ? [[l.station.id, i] as const] : [])));
const stationen = new Map<PostId | null, Station[]>();
for (const { station: s } of LEGS) if (s) stationen.set(s.post, [...(stationen.get(s.post) ?? []), s]);
export const stationTime = (s: Station, k: ToyKind): number => (typeof s.time === 'number' ? s.time : (s.time[k] ?? 0));
export const EIN: Record<ToyKind, string> = { teddy: 'einen Teddy', bahn: 'eine Eisenbahn', kreisel: 'einen Kreisel', haus: 'ein Puppenhaus', drachen: 'einen Drachen', steine: 'Bauklötze', pferd: 'ein Schaukelpferd' };
const PROBE: Record<ToyKind, string> = {
  teddy: 'lässt den Teddy hüpfen. Er lacht nicht, das ist normal', bahn: 'lässt die Eisenbahn Kurven fahren. Sie ist pünktlich', kreisel: 'zählt mit, wie oft sich der Kreisel dreht', haus: 'dreht das Puppenhaus einmal herum. Niemand fällt heraus',
  drachen: 'lässt den Drachen steigen. Bis zur Decke', steine: 'rüttelt an den Bauklötzen. Sie halten', pferd: 'reitet das Schaukelpferd zur Probe. Gründlich',
};
/** Was an einer Station gerade getan wird. Ohne Eintrag arbeitet dort eine Maschine. */
const WERK: Partial<Record<StationId, (k: ToyKind) => string>> = {
  lesen: (k) => `findet ${EIN[k]} auf dem Wunschzettel`,
  plan: (k) => `zeichnet ${EIN[k]}`,
  'säge': (k) => `sägt ${EIN[k]} zurecht`,
  drehbank: (k) => `drechselt ${EIN[k]}`,
  leim: (k) => `leimt ${EIN[k]} zusammen`,
  'nähen': (k) => `näht ${EIN[k]}`,
  stopfen: (k) => (k === 'drachen' ? 'gibt dem Drachen seine Schnur' : `stopft ${EIN[k]} aus`),
  malen: (k) => `malt ${EIN[k]} an`,
  test: (k) => PROBE[k],
  schleife: () => 'bindet eine Schleife und verrät nicht, was drin ist',
};
/** Laufende Klänge und Meldungen beim Arbeitsbeginn einer Station */
const CUE: Record<StationId, string> = {
  post: 'rohrpost', lesen: 'umschlag', plan: 'zeichnen', kran: 'greifarm', 'säge': 'säge', drehbank: 'drehbank', leim: 'hammer', 'nähen': 'nähmaschine', stopfen: 'stopfen',
  dusche: 'farbdusche', malen: 'pinsel', test: 'probe', packen: 'karton', schleife: 'schleife', siegel: 'stempel',
};

/* ------------------------------------------------------------- Belegschaft */

export type ElfPose = 'steh' | 'geh' | 'arbeit' | 'sitz' | 'liegt' | 'klettert' | 'rutscht' | 'reitet' | 'wink' | 'jubel' | 'schippt' | 'fegt' | 'trägt' | 'staunt' | 'näht' | 'malt' | 'trinkt' | 'pst' | 'leuchtet' | 'kratzt' | 'rückt' | 'nickt';
export type ElfHold = '' | 'becher' | 'besen' | 'laterne' | 'buch' | 'ölkanne' | 'klemmbrett' | 'schaufel' | 'löffel' | 'pinsel' | 'hammer' | 'teddy';
export type ElfLook = 'bart' | 'zopf' | 'brille' | 'rund' | 'jung';
export type Elf = {
  id: number; name: string; job: string; x: number; y: number; z: number; floor: number; heading: number; goal: number; phase: number; pose: ElfPose; hold: ElfHold;
  /** kurzzeitige Reaktion, überdeckt die Haltung */
  act: ElfPose | null; hue: number; look: ElfLook; size: number; asleep: boolean; ready: boolean; /** lächelt in den Bart */ lacht: boolean; /** Wie klein die Laterne gedreht ist, 0…1 */ funzelt: number; /** Wie fest im Schlaf der Arm um den Teddy liegt, 0…1 */ umarmt: number; /** Farbspritzer des Tages (Farbton 0…1), nach dem Schlafen ist der Kittel wieder sauber */ kleckse: number[]; note: string;
  /** Winkt noch so lange, in Sekunden */ gruss: number; post: PostId | null; /** bedient gerade diese Station */ station: StationId | null; shift: 0 | 1; bed: number; script: Script | null; visible: boolean;
  /** steht auf dem Boden und ist damit im Weg; nicht im Bett, auf Leiter oder Stange */
  solid: boolean; /** reserviertes Ziel oder Standplatz */ dest: Spot | null; /** Warteplatz vor Leiter oder Stange */ slot: Spot | null;
};
type Spot = { floor: number; x: number; z: number };
type Script = Generator<number | void, void, void>;
const CREW: [string, PostId, ElfLook, number][] = [
  ['Tinte', 'lesen', 'brille', 0.02], ['Schnörkel', 'lesen', 'bart', 0.6],
  ['Lineal', 'planen', 'brille', 0.55], ['Tüftel', 'planen', 'zopf', 0.1],
  ['Span', 'holz', 'bart', 0.09], ['Astrid', 'holz', 'zopf', 0.33],
  ['Fingerhut', 'nähen', 'zopf', 0.9], ['Knopf', 'nähen', 'rund', 0.75],
  ['Klecks', 'malen', 'jung', 0.47], ['Tupfer', 'malen', 'bart', 0.83],
  ['Hüpf', 'testen', 'rund', 0.14], ['Probine', 'testen', 'zopf', 0.38],
  ['Masche', 'packen', 'rund', 0.96], ['Falz', 'packen', 'brille', 0.52],
];
/** Mützenfarbe je Beruf: Farbton, Sättigung, Helligkeit. Wer Pakete packt oder verlädt, trägt Weihnachtsrot. */
const MUETZE: Readonly<Record<string, readonly [number, number, number]>> = {
  lesen: [0.6, 0.5, 0.42], planen: [0.5, 0.5, 0.36], holz: [0.34, 0.46, 0.34], nähen: [0.92, 0.55, 0.55], malen: [0.13, 0.85, 0.52], testen: [0.07, 0.85, 0.5], packen: [0.99, 0.72, 0.42],
  Kesselmeister: [0.06, 0.12, 0.24], Getriebemeisterin: [0.55, 0.22, 0.45], Kakaoköchin: [0.1, 0.35, 0.86], Nachtwache: [0.66, 0.5, 0.3], Lehrling: [0.27, 0.62, 0.45],
};
const ROT = [0.99, 0.72, 0.42] as const;
export const muetze = (e: Elf): readonly [number, number, number] => MUETZE[e.post ?? e.job] ?? ROT;
/** Abstand, den alle halten; der Kittel ist am Saum 0,56 breit. */
const BODY = 0.6;
/** So weit hinter dem Arbeitsplatz beginnt der Sprung auf den Tritt. */
const TREAD = 0.85;
/** So viele Stunden je Sekunde darf die Uhr laufen, ohne dass jemand den Anschluss verliert. Der Gang „eilt“ bleibt knapp darunter. */
const RUSH = 0.24;
/** Solange das Geschenk eines Kindes auf der Bahn ist, beeilen sich alle. Sonst dauerte es bis zur Rampe fünf Minuten. */
const HURRY = 1.8;
/** So viele Farbspritzer passen auf einen Kittel */
export const KLECKSE = 9;
/** Stunde der gemeinsamen Kakaopause */
const COCOA = 16.5;
/** Rechtsverkehr im Gang hinter den Bahnen: z nach links, z nach rechts. Die Zwischenwände reichen bis 67,34. */
const LANES: readonly (readonly [number, number])[] = [[67.68, 68.3], [68.9, 69.52], [67.68, 68.3], [67.68, 68.3]];
/** So weit darf man beim Ausweichen nach hinten und vorn */
const AISLE: readonly (readonly [number, number])[] = [[67.68, 69], [67.68, 71.2], [67.68, 69], [67.68, 69]];
/** Warteplätze an Leiter und Stange, die besten zuerst */
const WAIT: readonly Spot[][] = FLOOR.map((_, floor) => (floor === 1
  ? [70.2, 70.85].flatMap((z) => [-86.4, -87.1, -85.7, -87.8, -85, -88.5, -89.2].map((x) => ({ floor, x, z })))
  : [0.9, 1.6, 2.3, 3, -0.9, 3.7].map((d) => ({ floor, x: LADDER[0] + d, z: 68.92 }))));
/** Plätze der Kakaoköchin, die sonst niemand belegt */
const KITCHEN: readonly Spot[] = [[-78.6, 68.3], [-79.4, 70.4], [-77.2, 70.9]].map(([x, z]) => ({ floor: 1, x: x!, z: z! }));
/** Leseplätze auf dem Teppich, Zuschauerplätze an der Murmelbahn */
const READING = 70.9;
const reading = (i: number) => [-96 + i * 0.95, READING] as const, marbles = (i: number) => [-74.6 + i, 67.9] as const;
/** Ausweichrichtungen gegen den Weg gemessen, rechts zuerst; die zweite Reihe löst Verklemmungen. */
const TURNS = [0, 0.45, -0.45, 0.9, -0.9, 1.4, -1.4], BACK = [2, -2, 2.6, -2.6];
type Way = 'leiter' | 'stange';
const SHIFT: readonly (readonly [number, number])[] = [[5, 13.7], [13.3, 22]];
const SLEEP: readonly (readonly [number, number])[] = [[20.6, 4.6], [22.6, 10.5]];
export const NIGHT: readonly [number, number] = [22, 5];
const RUNDGANG = 'macht die Nachtrunde';
/** Station der Nachtwache, wenn eine Folge sie führt. `schaut` wie `heading`; ohne `bleibt` wartet sie, bis `losWache` ruft. */
export type Posten = { readonly name: string; readonly floor: number; readonly x: number; readonly z: number; readonly schaut: number; readonly pose?: ElfPose; readonly bleibt?: number; readonly tempo?: number };
/** Nachtrunde: Etage, Ort und was die Nachtwache dort außer Schauen tut. Zweimal kommt sie an den Spielzeugen vorbei. */
const RUNDE: readonly (readonly [number, number, ('küche' | 'holen')?])[] = [[1, -72], [2, -88], [2, -76], [0, -88], [0, -76.4], [1, -80], [0, -76.4], [2, -88], [3, -88], [3, -76], [1, -80, 'küche'], [1, -72], [1, -78.6, 'holen']];

/* -------------------------------------------------------------- Rohstoffe */

export type Rohstoff = 'holz' | 'papier' | 'band' | 'post';
export type Bestand = { menge: number; max: number; /** füllt sich von selbst, bis eine Region liefert */ selbst: boolean };

export class Factory {
  readonly w: World;
  readonly lager: Record<Rohstoff, Bestand> = {
    holz: { menge: 9, max: 12, selbst: true }, papier: { menge: 10, max: 12, selbst: true }, band: { menge: 10, max: 12, selbst: true }, post: { menge: 6, max: 12, selbst: true },
  };
  elves: Elf[] = [];
  readonly apprentice: Elf;
  readonly nachtwache: Elf;
  /** Wo die Nachtwache steht oder hingeht, solange eine Folge sie führt */
  wache: { readonly station: string; readonly da: boolean } | null = null;
  private posten: readonly Posten[] = [];
  /** Helligkeit der Laterne, wenn die Nachtwache stehen bleibt: 1 hell, 0 ganz klein. Ohne Folge regelt sie das selbst. */
  laterne: number | null = null;
  /** Höhe der Aufzugkabine */
  cabin = Y[0];
  /** Arbeitsplätze, zu denen gerade das Geschenk eines Kindes unterwegs ist oder an denen es liegt. Dort gehen Kakao und Feierabend erst danach los. */
  private eilig: readonly Station[] = [];
  /** Wer an einem Posten zuletzt übernommen hat und noch Dienst tut */
  private readonly dienst = new Map<PostId, Elf>();
  /** Laufzeit in Sekunden, −1 = ruht */
  whistle = -1;
  cocoa = -1;
  topRun = -1;
  surprise = -1;
  /** Tag der letzten falschen Schleife */
  bowDay = -2;
  running = 0;
  made = 0;
  /** Was sich ein Kind am Wunschrad ausgesucht hat */
  readonly wunsch: Wunsch;
  /** Was die Spielzeuge treiben, wenn alle schlafen */
  readonly spiel: Spielnacht;
  private wish: { hue: number; kind: ToyKind | null } | null = null;
  private spawn = 0;
  private started = false;
  private bag: ToyKind[] = [];
  private rng = makeRng(1224);
  /** Wer Leiter und Stange gerade benutzt und wer davor wartet */
  private ways: Record<Way, { by: number; line: Elf[] }> = { leiter: { by: -1, line: [] }, stange: { by: -1, line: [] } };
  private seats = new Set<number>();
  private idle = 90;
  private turn = 0;
  /** Stunde beim letzten Schritt und wie viele Stunden die Uhr den Wichteln davongelaufen ist */
  private clock = -1;
  private ahead = 0;
  /** Neuer Tagesablauf je Wichtel, für den Start und nach einem Sprung der Uhr */
  private readonly routines: (() => Script)[] = [];

  constructor(w: World) {
    this.w = w;
    this.wunsch = new Wunsch(w);
    this.spiel = new Spielnacht(w);
    const mk = (name: string, job: string, look: ElfLook, hue: number, o: Partial<Elf> = {}): Elf => {
      const e: Elf = {
        id: this.elves.length, name, job, x: 0, y: 0, z: 68.2, floor: 0, heading: 0, goal: 0, phase: this.elves.length * 2.3, pose: 'steh', hold: '', act: null, hue, look,
        size: look === 'jung' ? 0.86 : look === 'rund' ? 1 : 0.96 + (this.elves.length % 3) * 0.04, asleep: false, ready: false, lacht: false, funzelt: 0, umarmt: 0, kleckse: [], note: '', gruss: 0, post: null, station: null, shift: 0, bed: -1, script: null, visible: true, solid: true, dest: null, slot: null, ...o,
      };
      this.elves.push(e);
      return e;
    };
    CREW.forEach(([name, post, look, hue], i) => {
      const e = mk(name, post, look, hue, { post, shift: (i % 2) as 0 | 1, bed: i });
      this.routines.push(() => this.life(e));
    });
    const res = (name: string, job: string, look: ElfLook, hue: number, fn: (e: Elf) => Script, o: Partial<Elf> = {}) => {
      const e = mk(name, job, look, hue, o);
      this.routines.push(() => fn(e));
      return e;
    };
    res('Ruß', 'Kesselmeister', 'bart', 0.07, (e) => this.stoker(e));
    res('Olga', 'Getriebemeisterin', 'zopf', 0.58, (e) => this.oiler(e));
    res('Mandel', 'Kakaoköchin', 'rund', 0.93, (e) => this.cook(e));
    this.nachtwache = res('Funzel', 'Nachtwache', 'bart', 0.64, (e) => this.watch(e), { bed: 14 });
    this.apprentice = res('Krümel', 'Lehrling', 'jung', 0.3, (e) => this.trainee(e));
    res('Rampus', 'Verlader', 'bart', 0.12, (e) => this.loader(e, -82));
    res('Karla', 'Verladerin', 'zopf', 0.7, (e) => this.loader(e, -75));
    this.reseat();
  }

  /* ---------------------------------------------------------- Schnittstelle */

  /** Rohstoff anliefern. Gibt zurück, wie viel noch ins Regal passte. */
  auffuellen(stoff: Rohstoff, menge = 1): number {
    const s = this.lager[stoff], n = clamp(menge, 0, s.max - s.menge);
    s.menge += n;
    return n;
  }
  /** Der nächste gemalte Wunsch kommt in dieser Farbe (0…1), auf Wunsch als bestimmtes Spielzeug. */
  lieblingsfarbe(hue: number, kind: ToyKind | null = null): boolean {
    if (!Number.isFinite(hue) || this.wish) return false;
    this.wish = { hue: hue - Math.floor(hue), kind };
    this.spawn = Math.min(this.spawn, 0.5);
    return true;
  }
  /** Dampfpfeife: Dampf steigt auf, alle wachen Wichtel winken. */
  dampfpfeife(): boolean {
    if (this.whistle >= 0) return false;
    this.whistle = 0;
    this.w.emit('dampfpfeife', LIFT[0] - 7);
    return true;
  }
  /** Den Werkskreisel anstoßen: Er büxt aus, Lehrling Krümel hinterher. */
  kreiselAnstossen(): boolean {
    if (this.topRun >= 0 || this.surprise >= 0) return false;
    this.topRun = 0;
    this.w.emit('kreisel', STUMP[0]);
    this.w.chronicle.log('werkstatt', 'In der Geschenkefabrik ist ein Kreisel ausgebüxt. Er kam freiwillig zurück.', 3);
    return true;
  }
  /** Kakaopause: Die Handarbeit ruht kurz, alle bekommen einen Becher. */
  kakaopause(): boolean {
    if (this.cocoa >= 0) return false;
    this.cocoa = 0;
    this.w.emit('kakao', -79);
    return true;
  }
  /** Lehrling Krümel wird versehentlich eingepackt und hüpft als Überraschung wieder heraus. */
  ueberraschungspaket(): boolean {
    if (this.surprise >= 0 || this.topRun >= 0) return false;
    this.surprise = 0;
    this.w.emit('überraschung', BOX[0]);
    this.w.chronicle.log('werkstatt', 'Lehrling Krümel wurde versehentlich eingepackt. Er fand die Schleife schön.', 4);
    return true;
  }

  /* -------------------------------------------------------- Weg der Päckchen */

  private on(i: number): Parcel[] {
    return this.w.parcels.list.filter((p) => p.state === 'werk' && p.leg === i).sort((a, b) => b.d - a.d);
  }
  /** Das vorderste davon */
  private vorn(i: number): Parcel | null {
    let v: Parcel | null = null;
    for (const p of this.w.parcels.list) if (p.state === 'werk' && p.leg === i && (!v || p.d > v.d)) v = p;
    return v;
  }
  private tail(i: number): number {
    let m = Infinity;
    for (const p of this.w.parcels.list) if (p.state === 'werk' && p.leg === i) m = Math.min(m, p.d);
    return m;
  }
  private free(i: number, k: ToyKind): boolean {
    const leg = LEGS[i]!;
    if (this.tail(i) < leg.gap - 1e-6) return false;
    if (!leg.lock) return true;
    if (LEGS.some((l, j) => l.lock === leg.lock && this.tail(j) < Infinity)) return false;
    if (leg.id === 'aufzug') return this.cabin - Y[0] < 0.01;
    return this.tail(legNo(leg.next(k))) >= GAP;
  }

  /** Bis hierhin rollt das vorderste Stück: ans Ende, oder kurz davor, wenn sich das Band danach bis hierher staut */
  private halt(i: number, k: ToyKind): number {
    const { track, next } = LEGS[i]!, n = next(k);
    return n ? track.len + Math.min(0, this.tail(legNo(n)) - LEGS[legNo(n)]!.gap) : track.len;
  }
  /** Ist auf der Bahn danach zu wenig Platz, auch wenn dort alle aufgerückt sind? `davor`: So viele rollen vor ihm noch hinüber. */
  private staut(i: number, k: ToyKind, davor: number): boolean {
    const n = LEGS[i]!.next(k), j = n ? legNo(n) : -1, da = n ? this.on(j) : [], vorn = da[0]?.kind ?? k;
    return da.length + davor > 0 && this.halt(j, vorn) - (da.length + davor - 1) * GAP < LEGS[j]!.gap - 1e-6;
  }
  private flow(dt: number, manned: (s: Station) => boolean): void {
    // Abschnitte, auf denen etwas liegt. Weiter geht es nur nach hinten, dort war die Schleife schon.
    let moving = 0, voll = 0;
    for (const p of this.w.parcels.list) if (p.state === 'werk') voll |= 1 << p.leg;
    for (let i = LEGS.length - 1; i >= 0; i--) {
      if (!(voll & (1 << i))) continue;
      const leg = LEGS[i]!, L = leg.track.len;
      let max = -1;
      for (const p of this.on(i)) {
        const next = leg.next(p.kind);
        if (max < 0) max = this.halt(i, p.kind);
        const n = Math.max(p.d, Math.min(max, p.d + leg.v * dt));
        if (n > p.d + 1e-5) moving = 1;
        p.d = n;
        max = n - GAP;
        if (n < L - 1e-6) continue;
        const s = leg.station, need = s ? stationTime(s, p.kind) * (s.id === 'schleife' && p.oops ? 3 : 1) : 0;
        if (s && need > 0 && p.u < 1) {
          if (!manned(s)) continue;
          if (p.u === 0) this.begin(p, s);
          p.u = Math.min(1, p.u + dt / need);
          if (p.u === 1 && s.id === 'malen') this.klecker(p);
          moving = 1;
          continue;
        }
        if (!next) {
          if (this.w.parcels.toBelt(p)) this.made++;
        } else if (this.free(legNo(next), p.kind)) {
          p.leg = legNo(next);
          p.d = 0;
          p.u = 0;
          if (next === 'aufzug') this.w.emit('aufzug', LIFT[0]);
        }
      }
    }
    const up = this.vorn(LEGS.length - 1);
    // Erst wieder hinab, wenn das Päckchen ganz von der Plattform gerollt ist
    const leaving = this.w.parcels.list.some((p) => p.state === 'band' && p.belt < 1.2);
    this.cabin = up ? this.position(up)[1] : leaving ? this.cabin : approach(this.cabin, Y[0], dt * 2);
    this.running = approach(this.running, moving, dt * 1.5);
  }
  /** Wer malt, wird mit jedem Geschenk ein bisschen bunter. */
  private klecker(p: Parcel): void {
    const e = this.elves.find((o) => o.station === 'malen' && o.ready);
    if (e && e.kleckse.length < KLECKSE) e.kleckse.push(p.hue);
  }
  /** Eine Station beginnt; hier wird Material wirklich verbraucht. */
  private begin(p: Parcel, s: Station): void {
    const take = (r: Rohstoff) => {
      const b = this.lager[r];
      if (b.menge < 1) return false;
      b.menge--;
      return true;
    };
    if (s.id === 'kran' && wood(p.kind)) take('holz');
    if (s.id === 'packen') p.paper = take('papier');
    if (s.id === 'schleife') {
      p.ribbon = take('band');
      if (p.oops) {
        this.bowDay = this.w.day;
        this.w.chronicle.log('werkstatt', 'Schleifenunfall in der Geschenkefabrik: Sie war größer als das Päckchen. Niemand wurde verschnürt.', 3);
      }
    }
    if (this.started) this.w.emit(CUE[s.id], s.x);
  }
  private order(): void {
    const hue = this.wish?.hue ?? HUES[this.rng.int(HUES.length)]!;
    if (!this.bag.length) this.bag = [...TOYS];
    let kind = this.wish?.kind ?? null;
    if (kind) this.bag = this.bag.filter((k) => k !== kind);
    else kind = this.bag.splice(this.started ? this.rng.int(this.bag.length) : 0, 1)[0]!;
    if (!this.w.parcels.order(kind, hue, this.rng() < 0.12)) return;
    this.lager.post.menge = Math.max(0, this.lager.post.menge - 1);
    this.wish = null;
    // Je voller Rampe und Halle, desto gemächlicher; ohne Holz oder Post halbes Tempo
    this.spawn = (13 + this.w.parcels.stock * 0.55) * (this.lager.holz.menge < 1 || this.lager.post.menge < 1 ? 2 : 1);
  }
  position(p: Parcel): V3 {
    return LEGS[p.leg]!.track.at(p.d);
  }
  /** Drehung des Kartons: Auf der Wendelrutsche dreht er sich mit, auf der Bahn danach wieder nach vorn. */
  yaw(p: Parcel): number {
    const l = LEGS[p.leg]!;
    if (l.id === 'wendel') return (p.d / l.track.len) * SPIRAL.turns * TAU;
    return l.id === 'a1' ? Math.PI * (1 + smooth(0.4, 4.4, p.d)) : 0;
  }
  station(p: Parcel): Station | null {
    const l = LEGS[p.leg]!;
    return l.station && p.d >= l.track.len - 1e-6 && stationTime(l.station, p.kind) > 0 ? l.station : null;
  }
  at(id: StationId): Parcel | null {
    const p = this.vorn(bahnVon.get(id)!);
    return p && this.station(p) ? p : null;
  }

  /** Arbeitsplätze, auf die ein Geschenk als Nächstes angewiesen ist: sein eigener, davor jeder, an dem ein anderes Stück den Weg versperrt, und der nächste danach, sonst staut es sich zurück */
  private braucht(p: Parcel): Station[] {
    const out: Station[] = [];
    let danach = false;
    for (let i = p.leg, u = p.u; ; u = 0) {
      const { station: s, next } = LEGS[i]!, weiter = next(p.kind), mein: boolean = !danach && !!s?.post && stationTime(s, p.kind) > 0 && u < 1;
      if (s?.post && (mein || (this.at(s.id)?.u ?? 1) < 1)) {
        out.push(s);
        if (danach) return out;
      }
      danach ||= mein;
      if (!weiter) return out;
      i = legNo(weiter);
    }
  }
  /** Steht dort jemand bereit? */
  besetzt(id: StationId): boolean {
    return this.elves.some((e) => e.ready && e.station === id);
  }
  /** Ist das Geschenk eines Kindes in der Fabrik? */
  private get kinderpost(): boolean {
    return this.wunsch.gift?.state === 'werk' || this.wunsch.reist?.state === 'werk';
  }
  private erwartet(post: PostId | null): boolean {
    return this.eilig.some((s) => s.post === post);
  }
  /** Wer für das Geschenk eines Kindes gebraucht wird, läuft auch schneller. */
  private eile(e: Elf): number {
    return this.erwartet(e.post) ? HURRY : 1;
  }
  /** Solange das Geschenk eines Kindes in der Fabrik ist, geht niemand, bevor die Ablösung auf der Etage ist: An der Leiter stauen sie sich. */
  private allein(e: Elf): boolean {
    return this.kinderpost && this.elves.some((o) => o !== e && o.post === e.post && within(this.w.hour, ...SHIFT[o.shift]!) && o.floor !== e.floor);
  }

  /** Alle beginnen da, wo sie zu dieser Stunde sein müssen. */
  private reseat(): void {
    this.ways = { leiter: { by: -1, line: [] }, stange: { by: -1, line: [] } };
    this.seats.clear();
    this.dienst.clear();
    this.cocoa = this.topRun = this.surprise = -1;
    this.elves.forEach((e, i) => {
      Object.assign(e, { script: this.routines[i]!(), ready: false, station: null, asleep: false, solid: true, dest: null, slot: null, pose: 'steh', hold: '', note: '' } satisfies Partial<Elf>);
    });
  }
  /** Springt oder rast die Uhr, kommt niemand zu Fuß hinterher. Danach stehen alle gleich richtig. */
  private keepTime(dt: number): void {
    const h = this.w.hour, passed = this.clock < 0 ? 0 : (h - this.clock + 24) % 24, fair = dt * RUSH;
    if (this.clock < COCOA && h >= COCOA && passed <= fair) this.kakaopause();
    if (this.clock < 0) this.spiel.stelle(h);
    this.clock = h;
    if (passed > fair) this.ahead += passed - fair;
    else if (this.ahead > 0.25) {
      this.ahead = 0;
      this.reseat();
      this.spiel.stelle(h);
    }
  }

  step(dt: number): void {
    const w = this.w, h = w.hour;
    if (!this.started) this.prewarm();
    this.keepTime(dt);
    for (const k of ['whistle', 'cocoa', 'topRun', 'surprise'] as const) if (this[k] >= 0) this[k] += dt;
    if (this.whistle > 3.4) this.whistle = -1;
    if (this.cocoa > 13) this.cocoa = -1;
    if (this.topRun > TOP_RUN) this.topRun = -1;
    if (this.surprise > SURPRISE) this.surprise = -1;
    this.refill(dt);
    const day = !within(h, ...NIGHT);
    this.spawn -= dt;
    if (day && this.spawn <= 0 && w.parcels.count('werk') < 13) this.order();
    if (day && (this.idle -= dt) <= 0 && this.topRun < 0 && this.surprise < 0) {
      this.idle = this.rng.range(150, 240);
      if (this.turn++ % 2) this.ueberraschungspaket();
      else this.kreiselAnstossen();
    }
    this.wunsch.step(dt);
    this.spiel.step(dt);
    this.nachtwache.lacht = this.spiel.starr > 0.6 || this.nachtwache.hold === 'teddy' || this.nachtwache.pose === 'pst';
    this.nachtwache.funzelt = 1 - (this.laterne ?? (this.nachtwache.pose === 'pst' ? 0 : 1));
    this.eilig = within(h, ...NIGHT) ? [] : [this.wunsch.gift, this.wunsch.reist].flatMap((p) => (p?.state === 'werk' ? this.braucht(p) : []));
    this.flow(dt * (this.kinderpost ? HURRY : 1), (s) => !s.post || ((this.cocoa < 0 || this.eilig.includes(s)) && this.besetzt(s.id)));
    for (const e of this.elves) {
      if (e.script?.next().done) e.script = null;
      e.phase += dt * (e.pose === 'geh' ? 7.2 * this.eile(e) : e.pose === 'klettert' ? 7.2 : 1);
      e.gruss = Math.max(0, e.gruss - dt);
      const { viewer } = this.w;
      e.heading = angleDamp(e.heading, e.gruss && e.pose === 'steh' ? Math.atan2(viewer.x - e.x, viewer.z - e.z) : e.goal, 7, dt);
      e.act = null;
      if (e.asleep && e.kleckse.length) e.kleckse = [];
      if (e.asleep || e.pose === 'geh' || e.pose === 'klettert' || e.pose === 'rutscht' || e.pose === 'liegt' || e === this.apprentice) continue;
      if (e.gruss) e.act = 'wink';
      else if (this.whistle > 0.15 * (e.id % 5)) e.act = 'jubel';
      else if (this.cocoa > 0.6 && this.cocoa < 12.4 && !this.eilig.some((s) => s.id === e.station)) e.act = 'trinkt';
    }
  }
  private refill(dt: number): void {
    for (const s of Object.values(this.lager)) if (s.selbst) s.menge = Math.min(s.max, s.menge + dt / 13);
  }
  /** Beim ersten Blick soll die Bahn schon laufen: Anlauf im Zeitraffer, ohne die Weltzeit zu bewegen. */
  private prewarm(): void {
    const dt = 0.05;
    for (let t = 0; t < 230; t += dt) {
      this.spawn -= dt;
      if (this.spawn <= 0 && this.w.parcels.count('werk') < 12) this.order();
      this.refill(dt);
      this.flow(dt, () => true);
      this.w.parcels.belt(dt);
    }
    this.started = true;
    this.spawn = 5;
  }

  /* ---------------------------------------------------------------- Skripte */

  /** Wäre der Wichtel an dieser Stelle jemandem zu nah? Wer schon zu nah steht, darf sich entfernen. */
  private clear(e: Elf, x: number, z: number): boolean {
    for (const o of this.elves) {
      if (o === e || !o.solid || o.floor !== e.floor) continue;
      const d = Math.hypot(o.x - x, o.z - z);
      if (d < BODY && d <= Math.hypot(o.x - e.x, o.z - e.z)) return false;
    }
    return true;
  }
  /** Hat niemand sonst diesen Platz als Ziel oder Standplatz? */
  private vacant(e: Elf, s: Spot): boolean {
    const near = (q: Spot | null) => q !== null && q.floor === s.floor && Math.hypot(q.x - s.x, q.z - s.z) < BODY;
    return !KITCHEN.some(near) && !this.elves.some((o) => o !== e && (near(o.dest) || near(o.slot)));
  }
  /** Zu Fuß zum Punkt, um andere herum. `near` genügt für Zwischenpunkte. */
  private *to(e: Elf, x: number, z: number, v = 1.9, near = 0): Script {
    if (Math.hypot(x - e.x, z - e.z) < Math.max(0.02, near)) return;
    const was = e.pose === 'geh' ? 'steh' : e.pose;
    let last = this.w.time, stuck = 0, back = 0, side = 1, best = Infinity;
    for (;;) {
      yield;
      const dt = this.w.time - last, dx = x - e.x, dz = z - e.z, d = Math.hypot(dx, dz), s = v * this.eile(e) * dt;
      last = this.w.time;
      if (near > 0 && d < near) break;
      if (d <= s && (!e.solid || this.clear(e, x, z))) {
        e.x = x;
        e.z = z;
        break;
      }
      if (d < 1e-6) continue;
      let moved = false;
      for (const t of back > 0 ? BACK : TURNS) {
        const a = t * side, c = Math.cos(a), n = Math.sin(a), ux = (dx * c - dz * n) / d, uz = (dx * n + dz * c) / d;
        const step = Math.min(s, d), nx = e.x + ux * step, nz = e.z + uz * step;
        if (e.solid) {
          // Etwas vorausschauen, damit niemand erst an der Nasenspitze abbiegt
          const far = Math.min(d, 0.25), [z0, z1] = AISLE[e.floor]!;
          if (!this.clear(e, nx, nz) || !this.clear(e, e.x + ux * far, e.z + uz * far)) continue;
          if (t !== 0 && ((nz < z0 && nz < e.z) || (nz > z1 && nz > e.z))) continue;
        }
        if (a !== 0) side = Math.sign(a);
        e.x = nx;
        e.z = nz;
        e.goal = Math.atan2(ux, uz);
        moved = true;
        break;
      }
      e.pose = moved ? 'geh' : 'steh';
      back -= dt;
      // Wer nicht näher kommt, steckt fest, auch wenn er sich bewegt: Zwei, die einander ausweichen, pendelten sonst bis zum Abend.
      const näher = d < best - 0.1;
      if (näher || back > 0) best = d;
      stuck = näher && back <= 0 ? 0 : stuck + dt;
      if (stuck > 1.5 + (e.id % 5) * 0.6) {
        back = 0.7;
        stuck = 0;
        side = -side;
      }
    }
    e.pose = was;
  }
  private *rise(e: Elf, y: number, v: number, pose: ElfPose): Script {
    const was = e.pose;
    e.pose = pose;
    let last = this.w.time;
    while (Math.abs(e.y - y) > 1e-4) {
      yield;
      e.y = approach(e.y, y, v * (this.w.time - last));
      last = this.w.time;
    }
    e.pose = was;
  }
  /** In den Gang treten, auf die Spur der eigenen Richtung */
  private *lane(e: Elf, x: number): Script {
    yield* this.to(e, x, LANES[e.floor]![x > e.x ? 1 : 0], 1.9, 0.12);
  }
  /** Anstehen und Leiter oder Stange belegen; `leave` gibt sie wieder frei. */
  private *board(e: Elf, way: Way): Script {
    const q = this.ways[way], [x, z] = way === 'leiter' ? [LADDER[0], LADDER[1] + 0.34] : [POLE[0], POLE[1] + 0.22];
    if (q.by >= 0 || q.line.length || Math.abs(x - e.x) > 2.5) {
      let slot: Spot | undefined;
      while (!(slot = WAIT[e.floor]!.find((s) => this.vacant(e, s)))) yield;
      e.slot = slot;
      yield* this.lane(e, slot.x);
      yield* this.to(e, slot.x, slot.z);
      e.goal = Math.atan2(x - e.x, z - e.z);
    }
    q.line.push(e);
    while (q.by >= 0 || q.line[0] !== e) yield;
    q.line.shift();
    q.by = e.id;
    yield* this.to(e, x, LANES[e.floor]![0], 1.9, 0.12);
    e.slot = null;
    yield* this.to(e, x, z);
    e.goal = Math.PI;
    e.solid = false;
  }
  private *leave(e: Elf, way: Way, floor: number): Script {
    e.floor = floor;
    e.solid = true;
    yield* this.to(e, e.x, LANES[floor]![0], 1.9, 0.12);
    this.ways[way].by = -1;
  }
  /** `claim` hält einen anderen Platz frei als den Punkt, an dem der Weg endet. */
  private *go(e: Elf, floor: number, x: number, z: number, claim: Spot = { floor, x, z }): Script {
    e.hold = e.hold === 'laterne' || e.hold === 'teddy' ? e.hold : '';
    e.pose = 'steh';
    while (!this.vacant(e, claim)) yield;
    e.dest = claim;
    if (e.y !== FLOOR[e.floor]) yield* this.hop(e, e.z - TREAD, FLOOR[e.floor]!);
    if (e.floor === 1 && floor === 0) {
      yield* this.board(e, 'stange');
      yield* this.rise(e, FLOOR[0], 3.6, 'rutscht');
      yield* this.leave(e, 'stange', 0);
    } else if (floor !== e.floor) {
      yield* this.board(e, 'leiter');
      yield* this.rise(e, FLOOR[floor]!, 3.4, 'klettert');
      yield* this.leave(e, 'leiter', floor);
    }
    if (Math.abs(x - e.x) > 1.2) {
      yield* this.lane(e, e.x + Math.sign(x - e.x) * 0.3);
      yield* this.lane(e, x);
    }
    yield* this.to(e, x, z);
  }
  /** Auf den Tritt oder wieder hinunter, sobald dort niemand steht */
  private *hop(e: Elf, z: number, y: number): Script {
    // Der Hüpfer dauert 0,4 s; wer geht, kommt in der Zeit noch ein Stück näher.
    const kommt = (): boolean => this.elves.some((o) => o !== e && o.solid && o.floor === e.floor && o.pose === 'geh' && Math.hypot(o.x - e.x, o.z - z) < BODY + 1.9 * this.eile(o) * 0.4);
    while (!this.clear(e, e.x, z) || kommt()) yield;
    const z0 = e.z, y0 = e.y, t0 = this.w.time;
    for (let k = 0; k < 1; ) {
      yield;
      k = Math.min(1, (this.w.time - t0) / 0.4);
      e.z = lerp(z0, z, k);
      e.y = lerp(y0, y, k) + Math.sin(k * Math.PI) * 0.3;
    }
    e.y = y;
  }
  /** Vom Boden ins eigene Bett */
  private *toBed(e: Elf): Script {
    const b = bed(e.bed), foot = { floor: 1, x: b[0], z: 67.25 };
    // Drei Betten teilen sich einen Tritt: erst im Schlafsaal beanspruchen, sonst blockiert ihn, wer noch an der Leiter ansteht
    while (e.floor !== 1 || !this.vacant(e, foot)) {
      const rest = e.floor === 1 && e.dest?.z === READING ? null : this.spot(e, 6, reading) ?? this.spot(e, 6, marbles);
      if (rest) yield* this.go(e, 1, rest.x, rest.z);
      else yield;
    }
    yield* this.go(e, 1, foot.x, foot.z);
    e.goal = Math.PI;
    yield* this.rise(e, b[1], 1.7, 'klettert');
    e.solid = false;
    e.pose = 'klettert';
    yield* this.to(e, b[0], b[2], 1.4);
    e.dest = null;
    e.pose = 'liegt';
  }
  private put(e: Elf, floor: number, x: number, z: number, heading = 0): void {
    e.floor = floor;
    e.x = x;
    e.y = FLOOR[floor]!;
    e.z = z;
    e.heading = e.goal = heading;
    e.dest = { floor, x, z };
  }
  private lieDown(e: Elf): void {
    const b = bed(e.bed);
    this.put(e, 1, b[0], b[2]);
    e.y = b[1];
    e.pose = 'liegt';
    e.asleep = true;
    e.solid = false;
    e.dest = null;
  }
  /** Seite, auf der die Ablösung wartet: weg von der Maschine */
  private relief(s: Station): Spot {
    return { floor: s.floor, x: s.at[0] + Math.sign(s.at[0] - s.x) * 1.15, z: s.at[1] - 0.5 };
  }

  private *life(e: Elf): Script {
    const h0 = this.w.hour;
    const duty = () => within(this.w.hour, ...SHIFT[e.shift]!);
    const tired = () => !duty() && within(this.w.hour, ...SLEEP[e.shift]!);
    if (duty()) {
      const s = this.pick(e);
      const at = { floor: s.floor, x: s.at[0], z: s.at[1] }, q = this.vacant(e, at) ? at : this.relief(s);
      this.put(e, q.floor, q.x, q.z);
      if (q === at) {
        e.ready = true;
        e.station = s.id;
        this.dienst.set(s.post!, e);
        this.labour(e, s, this.at(s.id));
      }
    } else if (tired()) {
      this.lieDown(e);
      while (tired()) yield;
      yield* this.getUp(e);
    } else this.put(e, 1, -97 + e.bed * 0.8, 69.2);
    let breakDay = within(h0, ...SHIFT[e.shift]!) ? this.w.day : -1;
    for (;;) {
      if (duty()) {
        const start = SHIFT[e.shift]![0] + 2.6 + (e.bed >> 1) * 0.75;
        // Abgelöst wird erst, wenn kein Geschenk eines Kindes mehr kommt
        while (duty() && this.erwartet(e.post) && (this.dienst.get(e.post!) ?? e) !== e) yield;
        // Ein angefangenes Stück wird noch fertig gemacht, und das Geschenk eines Kindes wartet nicht auf die Ablösung
        while (duty() || this.erwartet(e.post) || this.allein(e) || (e.ready && this.at(e.station!)?.u)) {
          const s = this.pick(e);
          if (!e.ready || e.station !== s.id) {
            e.ready = false;
            const mate = this.elves.find((o) => o !== e && o.post === e.post && o.ready);
            const at = { floor: s.floor, x: s.at[0], z: s.at[1] };
            if (mate || !this.vacant(e, at)) {
              // Schichtwechsel: warten, winken, übernehmen
              const q = this.relief(s);
              yield* this.go(e, q.floor, q.x, q.z);
              e.pose = 'wink';
              e.goal = Math.atan2(s.at[0] - q.x, s.at[1] - q.z);
              while ((mate?.ready || !this.vacant(e, at)) && duty()) yield;
              e.pose = 'steh';
              yield* this.w.wait(1.2);
              continue;
            }
            if (s.id === 'test') yield* this.go(e, s.floor, s.at[0], s.at[1]);
            else {
              yield* this.go(e, s.floor, s.at[0], s.at[1] - TREAD, at);
              yield* this.hop(e, s.at[1], FLOOR[s.floor]! + STEP_UP);
            }
          }
          e.ready = true;
          e.station = s.id;
          this.dienst.set(s.post!, e);
          const p = this.at(s.id);
          this.labour(e, s, p);
          if (!p && this.w.hour > start && this.w.hour < start + 2 && breakDay !== this.w.day && !this.kinderpost) {
            breakDay = this.w.day;
            e.ready = false;
            yield* this.drink(e, 12, () => this.kinderpost);
          }
          yield;
        }
        e.ready = false;
        if (this.dienst.get(e.post!) === e) this.dienst.delete(e.post!);
        e.pose = 'wink';
        yield* this.w.wait(0.8);
        e.pose = 'steh';
      } else if (tired()) {
        yield* this.toBed(e);
        yield* this.w.wait(2.5);
        e.asleep = true;
        e.note = 'schläft';
        while (tired()) yield;
        yield* this.getUp(e);
      } else yield* this.leisure(e, duty, tired);
    }
  }
  /** Vom Bett an die Kante; der Platz darunter ist schon reserviert. */
  private *climbOut(e: Elf): Script {
    let last = this.w.time;
    e.pose = 'klettert';
    while (e.z < 67.25) {
      yield;
      e.z = approach(e.z, 67.25, 1.2 * (this.w.time - last));
      last = this.w.time;
    }
  }
  private *getUp(e: Elf): Script {
    e.asleep = false;
    yield* this.w.wait(0.6 + (e.bed % 7) * 1.1);
    // Erst aussteigen, wenn unten Platz ist; drei Betten teilen sich einen Tritt
    const foot = { floor: 1, x: e.x, z: 67.25 };
    while (!this.vacant(e, foot) || !this.clear(e, foot.x, foot.z)) yield;
    e.dest = foot;
    e.solid = true;
    e.pose = 'steh';
    e.goal = 0;
    yield* this.climbOut(e);
    e.goal = Math.PI;
    yield* this.rise(e, FLOOR[1], 1.9, 'klettert');
    e.goal = 0;
    e.pose = 'jubel';
    yield* this.w.wait(1.3);
    e.pose = 'steh';
  }
  /** Wo wird der Wichtel gerade gebraucht? Das Geschenk eines Kindes geht vor, sonst was weiter vorn im Ablauf liegt. */
  private pick(e: Elf): Station {
    const mine = stationen.get(e.post)!;
    // Auch wenn es erst anrollt oder noch ein Stück davor liegt: Ginge er noch einmal weg, stünde es dort allein. Nur wenn es im Stau steckt, den er weiter vorn auflösen kann, geht er erst dorthin.
    if (this.kinderpost) for (const [n, s] of mine.entries()) {
      const i = bahnVon.get(s.id)!;
      // Auch was an der Station davor eben fertig wurde, rollt gleich hierher. Ginge er in diesem Augenblick woandershin, fehlte er hier, bis er dort war.
      const reihe = [...this.on(i), ...[this.wunsch.gift, this.wunsch.reist].filter((o) => o?.state === 'werk' && o.u === 1 && LEGS[o.leg]!.next(o.kind) === LEGS[i]!.id)] as Parcel[];
      // Das erste Stück bis zum Geschenk, an dem hier noch etwas zu tun ist
      const k = reihe.slice(0, reihe.findLastIndex((o) => this.wunsch.eigen(o)) + 1).findIndex((o) => (o.leg !== i || o.u < 1) && stationTime(s, o.kind) > 0);
      if (k < 0) continue;
      if (!this.staut(i, reihe[k]!.kind, k) || !mine.slice(n + 1).some((o) => (this.at(o.id)?.u ?? 1) < 1)) return s;
    }
    for (let n = mine.length - 1; n >= 0; n--) if (this.at(mine[n]!.id)) return mine[n]!;
    let best = mine.find((s) => Math.abs(s.at[0] - e.x) < 0.05 && s.floor === e.floor) ?? mine[0]!, bd = Infinity;
    for (const p of this.w.parcels.list) {
      if (p.state !== 'werk') continue;
      const { station: s, track } = LEGS[p.leg]!;
      if (s && mine.includes(s) && stationTime(s, p.kind) > 0 && track.len - p.d < bd) {
        bd = track.len - p.d;
        best = s;
      }
    }
    return best;
  }
  /** Haltung am Arbeitsplatz, abhängig vom Stück vor der Nase */
  private labour(e: Elf, s: Station, p: Parcel | null): void {
    e.goal = p ? Math.atan2(s.x - e.x, LINE_Z - e.z) * 0.8 : 0;
    e.hold = '';
    e.y = FLOOR[s.floor]! + (s.id === 'test' ? 0 : STEP_UP);
    e.x = s.at[0];
    e.z = s.at[1];
    e.note = (p && WERK[s.id]?.(p.kind)) ?? 'wartet auf das nächste Stück';
    if (!p) {
      e.pose = 'steh';
      return;
    }
    const work = p.u > 0 && p.u < 1;
    if (s.id === 'test') {
      const t = testPose(p);
      e.goal = 0.9;
      e.pose = t.stage < 0 ? 'steh' : p.kind === 'drachen' || p.kind === 'kreisel' ? 'staunt' : 'arbeit';
      if (p.kind === 'pferd') {
        // Aufsitzen, Probereiten, absteigen
        const on = smooth(0.13, 0.22, p.u) * (1 - smooth(0.8, 0.88, p.u));
        if (on > 0) {
          e.x = lerp(s.at[0], PODIUM[0], on);
          e.z = lerp(s.at[1], PODIUM[2], on);
          e.y = lerp(FLOOR[0], PODIUM[1] + 0.42 + t.rz * 0.1, on) + Math.sin(on * Math.PI) * 0.5;
          e.goal = Math.PI / 2;
          e.pose = 'reitet';
        }
      } else if (p.kind === 'teddy' && t.stage >= 0) e.pose = p.u > 0.45 && p.u < 0.75 ? 'jubel' : 'arbeit';
    } else if (s.id === 'malen') {
      e.pose = 'malt';
      e.hold = 'pinsel';
    } else if (s.id === 'leim') {
      e.pose = 'arbeit';
      e.hold = 'hammer';
    } else if (s.id === 'nähen') e.pose = 'näht';
    else if (s.id === 'schleife' && p.oops && p.u < 0.5) e.pose = p.u > 0.2 ? 'staunt' : 'arbeit';
    else e.pose = 'arbeit';
    if (!work) e.pose = 'steh';
  }
  private *drink(e: Elf, sec: number, until: () => boolean = () => false): Script {
    const i = SEATS.findIndex((_, k) => !this.seats.has(k));
    if (i < 0) {
      yield* this.w.wait(1);
      return;
    }
    this.seats.add(i);
    const [x, z, a] = SEATS[i]!;
    yield* this.go(e, 1, x, z);
    e.goal = a;
    e.pose = 'sitz';
    e.hold = 'becher';
    e.note = 'trinkt Kakao';
    const end = this.w.time + sec;
    while (this.w.time < end && !until()) yield;
    e.pose = 'steh';
    e.hold = '';
    this.seats.delete(i);
  }
  /** Einen der Plätze aussuchen, die gerade niemand hat */
  private spot(e: Elf, n: number, at: (i: number) => readonly [number, number]): Spot | null {
    const open = Array.from({ length: n }, (_, i) => ({ floor: 1, x: at(i)[0], z: at(i)[1] })).filter((s) => this.vacant(e, s));
    return open.length ? open[this.rng.int(open.length)]! : null;
  }
  private *leisure(e: Elf, duty: () => boolean, tired: () => boolean): Script {
    const stop = () => duty() || tired();
    const what = this.rng.int(4);
    const linger = (sec: number, w: World): Script => (function* () {
      const end = w.time + sec;
      while (w.time < end && !stop()) yield;
    })();
    if (what === 0) yield* this.drink(e, this.rng.range(16, 28), stop);
    else if (what === 1) {
      const q = this.spot(e, 6, marbles);
      if (!q) return yield* this.w.wait(1);
      yield* this.go(e, 1, q.x, q.z);
      e.goal = Math.PI + (e.id % 2 ? 0.5 : -0.5);
      e.pose = 'staunt';
      e.note = 'schaut der Murmelbahn zu';
      yield* linger(this.rng.range(14, 24), this.w);
    } else if (what === 2) {
      const q = this.spot(e, 6, reading);
      if (!q) return yield* this.w.wait(1);
      yield* this.go(e, 1, q.x, q.z);
      e.pose = 'sitz';
      e.hold = 'buch';
      e.goal = 0.3;
      e.note = 'liest ein Buch über sehr große Leute';
      yield* linger(this.rng.range(16, 28), this.w);
    } else {
      const q = this.spot(e, 12, (i) => [-91 + i * 1.7, 68.2]);
      if (!q) return yield* this.w.wait(1);
      yield* this.go(e, 1, q.x, q.z);
      e.hold = 'besen';
      e.note = 'fegt';
      for (let i = 0; i < 4 && !stop(); i++) {
        e.pose = 'fegt';
        e.goal = i % 2 ? 1.2 : -1.2;
        yield* linger(2.6, this.w);
        const next = { floor: 1, x: clamp(e.x + (i % 2 ? 0.9 : -0.9), -91, -72), z: q.z };
        if (stop() || !this.vacant(e, next)) continue;
        e.dest = next;
        yield* this.to(e, next.x, next.z, 1);
      }
    }
    e.pose = 'steh';
    e.hold = '';
  }

  private *stoker(e: Elf): Script {
    this.put(e, 0, -105.6, 69.6, 0);
    for (;;) {
      if (within(this.w.hour, 22.3, 5)) {
        yield* this.to(e, -112.4, 69.4);
        e.pose = 'sitz';
        e.goal = 0.7;
        yield* this.w.wait(3);
        e.asleep = true;
        while (within(this.w.hour, 22.3, 5)) yield;
        e.asleep = false;
      }
      e.pose = 'steh';
      yield* this.to(e, -105.2, 70.2);
      e.goal = -Math.PI / 2;
      e.hold = 'schaufel';
      e.pose = 'schippt';
      yield* this.w.wait(11);
      e.pose = 'steh';
      e.hold = '';
      yield* this.to(e, -110.6, 70.6);
      e.goal = Math.PI;
      e.pose = 'staunt';
      yield* this.w.wait(5);
      e.goal = 0;
      e.hold = 'becher';
      e.pose = 'steh';
      yield* this.w.wait(6);
      e.hold = '';
    }
  }
  private *oiler(e: Elf): Script {
    this.put(e, 1, -104, 69.6, Math.PI);
    for (;;) {
      if (within(this.w.hour, 21.6, 5.4)) {
        yield* this.to(e, -103, 70.4);
        e.pose = 'sitz';
        e.goal = -0.5;
        yield* this.w.wait(3);
        e.asleep = true;
        while (within(this.w.hour, 21.6, 5.4)) yield;
        e.asleep = false;
      }
      for (const x of [-111.6, -107.4, -104]) {
        e.pose = 'steh';
        e.hold = 'ölkanne';
        yield* this.to(e, x, 69.4, 1.5);
        e.goal = Math.PI;
        e.pose = 'arbeit';
        yield* this.w.wait(5);
        e.goal = 0;
        e.pose = 'steh';
        yield* this.w.wait(2.5);
      }
    }
  }
  private *cook(e: Elf): Script {
    this.put(e, 1, -78.6, 68.6, Math.PI);
    for (;;) {
      if (within(this.w.hour, 21.8, 5)) {
        yield* this.to(e, -77.2, 70.9);
        e.pose = 'sitz';
        e.hold = '';
        e.goal = -0.6;
        yield* this.w.wait(3);
        e.asleep = true;
        while (within(this.w.hour, 21.8, 5) || this.spiel.station === 'schoß') {
          e.hold = this.spiel.station === 'schoß' ? 'teddy' : '';
          e.umarmt = e.hold ? smooth(2, 4.2, this.spiel.t) : 0;
          yield;
        }
        e.asleep = false;
        e.hold = '';
      }
      e.pose = 'steh';
      yield* this.to(e, -78.6, 68.3);
      e.goal = Math.PI * 0.75;
      e.hold = 'löffel';
      e.pose = 'arbeit';
      yield* this.w.wait(13);
      e.pose = 'steh';
      e.hold = 'becher';
      yield* this.to(e, -79.4, 70.4, 1.4);
      e.goal = -Math.PI / 2;
      yield* this.w.wait(4);
    }
  }
  private *schau(e: Elf, f: number, x: number): Script {
    if (!this.vacant(e, { floor: f, x, z: 68.9 })) {
      yield;
      return;
    }
    yield* this.go(e, f, x, 68.9);
    e.goal = 0;
    if (this.spiel.starr >= 0) e.note = 'hat nichts gesehen. Gar nichts';
    yield* this.w.wait(3.5);
    e.note = RUNDGANG;
  }
  /** Was nachts unterwegs war, steht morgens wieder im Regal. Die Nachtwache verrät nichts. */
  private *holTeddy(e: Elf): Script {
    if (this.spiel.station !== 'schoß') return;
    yield* this.go(e, 1, -78.6, 69.4);
    e.goal = Math.PI * 0.2;
    yield* this.w.wait(0.8);
    if (this.spiel.station !== 'schoß') return;
    this.spiel.hol(e);
    e.hold = 'teddy';
    e.note = 'bringt einen Ausreißer zurück ins Regal';
    yield* this.w.wait(1.4);
    yield* this.go(e, 0, -78.2, 67.9);
    e.goal = Math.PI;
    yield* this.w.wait(0.8);
    this.spiel.stell();
    yield* this.w.wait(1.3);
    e.hold = 'laterne';
    e.note = RUNDGANG;
  }
  /** Für eine Folge: Die Nachtwache lässt ihre Runde und steht sofort an der Station `ab`. */
  führeWache(plan: readonly Posten[], ab = plan[0]!.name): void {
    this.posten = plan;
    this.losWache(ab, true);
  }
  /** Geht zur Station, oder steht `sofort` dort. */
  losWache(name: string, sofort = false): void {
    const i = this.posten.findIndex((p) => p.name === name);
    if (i < 0) throw new RangeError(`Station „${name}“ gibt es nicht`);
    const e = this.nachtwache, p = this.posten[i]!;
    this.wache = { station: name, da: sofort };
    // Gleich umsetzen: Stünde sie noch einen Schritt lang am alten Ort, sähen die Spielzeuge sie dort.
    if (sofort) this.put(e, p.floor, p.x, p.z, p.schaut);
    e.script = this.geführt(e, i, sofort);
  }
  private *geführt(e: Elf, i: number, sofort: boolean): Script {
    Object.assign(e, { hold: 'laterne', note: RUNDGANG, asleep: false, solid: true, slot: null, ready: false, station: null } satisfies Partial<Elf>);
    for (; i < this.posten.length; i++) {
      const p = this.posten[i]!;
      if (!sofort) {
        this.wache = { station: p.name, da: false };
        e.pose = 'steh';
        yield* this.to(e, p.x, p.z, p.tempo ?? 1.9);
      }
      sofort = false;
      this.wache = { station: p.name, da: true };
      e.goal = p.schaut;
      e.pose = p.pose ?? 'steh';
      if (p.bleibt === undefined) for (;;) yield;
      yield* this.w.wait(p.bleibt);
    }
    for (;;) yield;
  }
  private *watch(e: Elf): Script {
    const on = () => within(this.w.hour, 21.4, 5.6);
    const b = bed(e.bed);
    let inBed = !on();
    this.put(e, 1, b[0], 68.2);
    if (inBed) this.lieDown(e);
    for (;;) {
      if (inBed) {
        e.pose = 'liegt';
        e.asleep = true;
        while (!on()) yield;
        yield* this.getUp(e);
        inBed = false;
      }
      e.hold = 'laterne';
      e.note = RUNDGANG;
      for (const [f, x, was] of RUNDE) {
        if (!on()) break;
        if (was === 'holen') yield* this.holTeddy(e);
        else yield* this.schau(e, f, x);
        if (was === 'küche' && this.spiel.station === 'schoß') {
          // Diesmal macht der Große „Stopp!“: auf einem Bein, die Laterne ganz klein
          e.goal = Math.PI * 0.14;
          e.pose = 'pst';
          e.note = 'macht selbst Stopp. Pst';
          yield* this.w.wait(7);
          e.pose = 'steh';
          e.note = RUNDGANG;
        }
      }
      if (!on()) {
        yield* this.holTeddy(e);
        e.hold = '';
        yield* this.toBed(e);
        inBed = true;
      }
    }
  }
  private *loader(e: Elf, x: number): Script {
    e.x = x;
    e.y = 0.72;
    e.z = 57.05;
    e.solid = false;
    e.heading = e.goal = Math.PI;
    for (;;) {
      const t = this.w.rail.trains[1]!, busy = t.state === 'hält' && t.stop === 'werkstatt';
      e.pose = busy ? 'arbeit' : 'steh';
      e.hold = !busy && Math.sin(this.w.time * 0.05 + x) > 0.2 ? 'becher' : '';
      yield;
    }
  }
  private *trainee(e: Elf): Script {
    this.put(e, 0, STUMP[0] + 0.95, STUMP[2]);
    const home: XYZ = [STUMP[0] + 0.95, STUMP[2]];
    for (;;) {
      if (this.topRun >= 0) {
        e.asleep = false;
        e.y = FLOOR[0];
        e.pose = 'jubel';
        e.goal = -Math.PI / 2;
        yield* this.to(e, ...home, 3);
        while (this.topRun >= 0 && this.topRun < 1) yield;
        e.pose = 'geh';
        while (this.topRun >= 0 && this.topRun < TOP_CATCH) {
          const p = topPath(Math.max(0, this.topRun - 0.75)), q = topPath(Math.max(0, this.topRun - 0.6));
          e.x = p[0];
          e.z = p[2];
          if (Math.hypot(q[0] - p[0], q[2] - p[2]) > 0.005) e.goal = Math.atan2(q[0] - p[0], q[2] - p[2]);
          yield;
        }
        // Eingefangen: zurück auf den Baumstumpf tragen
        e.pose = 'trägt';
        yield* this.to(e, ...home, 1.9);
        e.goal = -Math.PI / 2;
        e.pose = 'arbeit';
        while (this.topRun >= 0) yield;
        e.pose = 'wink';
        yield* this.w.wait(1.5);
      } else if (this.surprise >= 0) {
        e.asleep = false;
        e.y = FLOOR[0];
        yield* this.to(e, BOX[0] - 1, BOX[2], 4.5);
        e.goal = Math.PI / 2;
        e.pose = 'staunt';
        while (this.surprise >= 0 && this.surprise < 2.6) yield;
        const hop = function* (self: Factory, t0: number, t1: number, x0: number, x1: number): Script {
          while (self.surprise >= 0 && self.surprise < t1) {
            const k = clamp((self.surprise - t0) / (t1 - t0));
            e.x = lerp(x0, x1, k);
            e.y = FLOOR[0] + 0.08 * (x1 > x0 ? k : 1 - k) + Math.sin(k * Math.PI) * 1.05;
            yield;
          }
          e.x = x1;
        };
        e.pose = 'jubel';
        yield* hop(this, 2.6, 3.4, BOX[0] - 1, BOX[0]);
        e.pose = 'sitz';
        e.goal = 0;
        while (this.surprise >= 0 && this.surprise < 10) yield;
        e.pose = 'jubel';
        e.y = FLOOR[0] + 0.3;
        while (this.surprise >= 0 && this.surprise < 13.2) yield;
        yield* hop(this, 13.2, 14, BOX[0], BOX[0] - 1);
        e.y = FLOOR[0];
        while (this.surprise >= 0) yield;
      } else if (within(this.w.hour, 21.5, 5.2)) {
        if (!e.asleep) {
          e.pose = 'steh';
          yield* this.to(e, BOX[0] - 1, BOX[2]);
          e.x = BOX[0];
          e.y = FLOOR[0] + 0.08;
          e.pose = 'sitz';
          e.goal = 0;
          e.asleep = true;
        }
        yield;
      } else {
        if (e.asleep) {
          e.asleep = false;
          e.x = BOX[0] - 1;
          e.y = FLOOR[0];
        }
        e.pose = 'steh';
        yield* this.to(e, ...home);
        e.goal = -Math.PI / 2;
        e.pose = Math.sin(this.w.time * 0.23) > 0.2 ? 'arbeit' : 'staunt';
        yield;
      }
    }
  }
  asleepCount(): number {
    return this.elves.reduce((n, e) => n + (e.asleep ? 1 : 0), 0);
  }
}
type XYZ = [number, number];

/** Papierfarben der Päckchen; Rot bleibt der Schleife vorbehalten. */
export const HUES = [0.075, 0.13, 0.3, 0.42, 0.52, 0.6, 0.74, 0.9] as const;

/* ------------------------------------------------------- Kleine Aufführungen */

export const TOP_RUN = 17;
const TOP_CATCH = 11.5;
const SURPRISE = 15;
/** Bahn des ausgebüxten Kreisels über den Hallenboden */
function topPath(t: number): V3 {
  const s = smooth(0, 11.5, t) * 0.93, x = STUMP[0] - 7.6 * (1 - Math.cos(s * TAU));
  // Freie Gasse zwischen Rollenbahn und Packtisch; davor und dahinter darf er schlingern
  const lane = lerp(STUMP[2], 72.62, smooth(0, 0.12, s)), sway = lerp(0.06, 0.3, smooth(2.2, 4, Math.abs(x + 82.6)));
  return [x, FLOOR[0] + 0.02, lane + Math.sin(s * TAU * 3) * sway * smooth(0, 0.12, s)];
}
/** Lage des Werkskreisels; `spin` Umdrehungen, `lean` Neigung */
export function topPose(f: Factory): { pos: V3; spin: number; lean: number } {
  const t = f.topRun;
  const spin = f.w.time * 9;
  if (t < 0) return { pos: STUMP, spin, lean: 0.06 };
  if (t < 0.7) {
    const k = t / 0.7, q = topPath(0.7);
    return { pos: [lerp(STUMP[0], q[0], k), lerp(STUMP[1], FLOOR[0] + 0.02, k * k) + Math.sin(k * Math.PI) * 0.4, lerp(STUMP[2], q[2], k)], spin, lean: 0.1 };
  }
  if (t < TOP_CATCH) return { pos: topPath(t), spin, lean: 0.12 + 0.35 * smooth(9, TOP_CATCH, t) };
  const e = f.apprentice, held: V3 = [e.x + Math.sin(e.heading) * 0.42, e.y + 0.62, e.z + Math.cos(e.heading) * 0.42];
  const up = smooth(TOP_CATCH, TOP_CATCH + 0.5, t), down = smooth(TOP_RUN - 1, TOP_RUN - 0.2, t), g = topPath(TOP_CATCH);
  const m = held.map((v, a) => lerp(lerp(g[a]!, v, up), STUMP[a]!, down)) as V3;
  // In der Hand steht er still; beim Loslassen dreht er weich in den laufenden Takt zurück
  const held0 = spin - (t - TOP_CATCH) * 9, rest = ((TOP_RUN - TOP_CATCH) * 9) % TAU, k = clamp((t - TOP_RUN + 0.8) / 0.8, 0, 1);
  return { pos: m, spin: held0 + rest * k * k, lean: 0.47 * (1 - up) + 0.06 * down };
}

/** Bewegung des Spielzeugs auf dem Prüfpodest relativ zum Karton. stage −1 = noch oder wieder im Karton. */
export function testPose(p: Parcel): { x: number; y: number; z: number; ry: number; rz: number; stage: number } {
  const u = p.u, a = smooth(0, 0.11, u), b = smooth(0.89, 1, u), k = a * (1 - b);
  const o = { x: 0, y: k * (PODIUM[1] - Y[0] - 0.08) + (Math.sin(a * Math.PI) + Math.sin(b * Math.PI)) * 0.9, z: k * (PODIUM[2] - LINE_Z), ry: 0, rz: 0, stage: -1 };
  if (u <= 0.11 || u >= 0.89) return o;
  const t = (u - 0.11) / 0.78, env = smooth(0, 0.12, t) * (1 - smooth(0.88, 1, t));
  o.stage = t;
  switch (p.kind) {
    case 'kreisel':
      o.ry = smooth(0, 1, t) * TAU * 14;
      o.x = Math.sin(t * TAU * 2) * 0.3 * env;
      o.z += (1 - Math.cos(t * TAU * 2)) * 0.12 * env;
      o.rz = 0.1 * env * Math.sin(t * TAU * 5);
      break;
    case 'bahn': {
      const c = t * TAU * 2;
      o.x = Math.sin(c) * 0.42 * env;
      o.z += (Math.cos(c) - 1) * 0.2 * env;
      o.ry = 0.5 * Math.sin(c * 1) * env;
      break;
    }
    case 'pferd':
      o.rz = Math.sin(t * TAU * 5) * 0.24 * env;
      break;
    case 'drachen':
      o.y += (1.7 + Math.sin(t * TAU * 2) * 0.2) * smooth(0, 0.3, t) * (1 - smooth(0.7, 1, t));
      o.x = Math.sin(t * TAU * 1.5) * 0.6 * env;
      o.rz = Math.sin(t * TAU * 3) * 0.3 * env;
      break;
    case 'teddy':
      o.y += Math.abs(Math.sin(t * TAU * 3)) * 0.75 * env;
      o.ry = Math.sin(t * TAU) * 0.5 * env;
      break;
    case 'haus':
      o.ry = smooth(0.1, 0.9, t) * TAU;
      break;
    case 'steine':
      o.rz = Math.sin(t * TAU * 4) * 0.13 * env;
      o.ry = Math.sin(t * TAU * 2) * 0.4 * env;
  }
  return o;
}

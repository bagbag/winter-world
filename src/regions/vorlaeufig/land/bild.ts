import { TAU, clamp, lerp, smooth } from '../../../core/math.ts';
import type { XZ } from '../../../core/path.ts';
import { perWorld } from '../../../core/per-world.ts';
import type { World } from '../../../sim/world.ts';

/**
 * Der Zeichenstift malt zweimal am Tag ein Bild auf den leeren Bogen und radiert es wieder aus. Ohne three.
 * Von selbst folgt er Tag und Stunde (`fahrplan`). Auf einen Tipp legt er sofort los (`stups`). Was gerade steht, sagt für alle `bild`.
 */
export const FELD = { x: 331, z: 222.6, w: 40, d: 21 } as const;
/** Hier wartet er zwischen zwei Bildern, neben dem Schild. */
export const ABSTELL: XZ = [FELD.x - 21.5, FELD.z + 7];
/** Länge eines Strichstücks */
export const STUECK = 1.15;
type P2 = readonly [x: number, y: number];

const bogen = (x: number, y: number, rx: number, ry: number, von = 0, bis = 360, n = 20): P2[] =>
  Array.from({ length: n + 1 }, (_, i) => { const a = ((von + ((bis - von) * i) / n) * TAU) / 360; return [x + Math.cos(a) * rx, y + Math.sin(a) * ry]; });
/** Weiche Linie durch die Punkte */
function weich(p: readonly P2[], zu = false): P2[] {
  const n = p.length, at = (i: number): P2 => (zu ? p[(i + n) % n]! : p[Math.min(n - 1, Math.max(0, i))]!), out: P2[] = [];
  for (let i = 0; i < (zu ? n : n - 1); i++) for (let k = 0; k < 6; k++) {
    const t = k / 6, a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
    const f = (j: 0 | 1): number => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3);
    out.push([f(0), f(1)]);
  }
  return [...out, at(zu ? 0 : n - 1)];
}
const stern = (x: number, y: number, r: number): P2[] => Array.from({ length: 11 }, (_, i) => { const a = Math.PI / 2 + (i * Math.PI) / 5, k = i % 2 ? r * 0.42 : r; return [x + Math.cos(a) * k, y + Math.sin(a) * k]; });
const spiegel = (p: readonly P2[]): P2[] => p.map(([x, y]) => [-x, y]);

/** Linienzüge um die Mitte des Felds, y nach oben. Größe höchstens 38 × 19. */
const katze: P2[][] = [
  bogen(0, -0.8, 9.2, 7.6, 148, 392, 30), bogen(0, -0.8, 9.2, 7.6, 70, 110, 5),
  [[-7.8, 3.2], [-7.9, 9.3], [-3.2, 6.4]], [[3.2, 6.4], [7.9, 9.3], [7.8, 3.2]],
  bogen(-3.5, 1, 1.2, 1.7, 0, 360, 12), bogen(3.5, 1, 1.2, 1.7, 0, 360, 12), [[-1, -2], [1, -2], [0, -3], [-1, -2]],
  bogen(-1.6, -3.2, 1.6, 1.5, 180, 360, 8), bogen(1.6, -3.2, 1.6, 1.5, 180, 360, 8),
  ...[[-1.4, 0.6], [-2.6, -2.4], [-3.8, -5.4]].flatMap(([a, b]): P2[][] => { const p: P2[] = [[6.2, a!], [17.5, b!]]; return [spiegel(p), p]; }),
];
const lok: P2[][] = [
  [[-16, -5], [-16, 8], [-6, 8], [-6, 2.6], [10, 2.6], [10, -5], [-16, -5]], [[-13.6, 2.4], [-13.6, 5.6], [-8.6, 5.6], [-8.6, 2.4], [-13.6, 2.4]],
  [[5, 2.6], [4.3, 6.6], [8.3, 6.6], [7.6, 2.6]], bogen(-0.8, 2.6, 1.7, 1.7, 0, 180, 7), [[10, -2.4], [14.5, -6.4], [10, -6.4]],
  ...[-12, -5.4, 3.6].map((x) => bogen(x, -6.2, 2.7, 2.7, 0, 360, 14)), bogen(10.6, 8, 1.3, 1.2, 0, 360, 9), bogen(14.8, 7.7, 1.9, 1.6, 0, 360, 11),
];
const wal: P2[][] = [
  weich([[-15, 1.5], [-13, -5.4], [-4, -8.4], [6, -7], [12, -2.6], [14.6, 2.6], [11.4, 3], [7.6, 0.4], [3, 2.6], [-4, 4.4], [-11, 4.2]], true),
  weich([[14, 2.6], [12, 6.4], [9.4, 7.4]]), weich([[14, 2.6], [17, 5.6], [18.6, 5.2]]), bogen(-10.4, -0.2, 1.1, 1.3, 0, 360, 10), weich([[-14.4, -2.6], [-11, -4], [-7.6, -3.2]]),
  weich([[-6, 4.8], [-6.2, 7.6], [-8.4, 9.2], [-10.4, 7.6]]), weich([[-6, 4.8], [-5.6, 7.6], [-3.4, 9.2], [-1.6, 7.6]]), weich([[-18.5, -8], [-16, -7], [-13.6, -8.2], [-11.2, -9.2]]), weich([[8, -9.2], [11, -8], [14, -9], [17, -8]]),
];
const rakete: P2[][] = [
  weich([[-8, 3.4], [2, 4], [9, 2.8], [14.4, 0], [9, -2.8], [2, -4], [-8, -3.4]]), [[-8, 3.4], [-8, -3.4]], bogen(5, 0, 1.7, 1.7, 0, 360, 12),
  [[-2.4, 3.9], [-8.4, 8.2], [-8, 3.4]], [[-2.4, -3.9], [-8.4, -8.2], [-8, -3.4]], [[-8.6, 2.2], [-13.6, 3.2], [-11.4, 1], [-17.6, 0], [-11.4, -1], [-13.6, -3.2], [-8.6, -2.2]],
  stern(13.6, 7, 2.2), stern(4, 8, 1.5), stern(15.4, -6.8, 1.7), stern(-16, 7.4, 1.6),
];
const drache: P2[][] = [
  weich([[-18, -4], [-11, -1.6], [-6, 2.2], [1, 3.4], [6.4, 1.6], [9.4, 6], [12.4, 8.6], [16.6, 7.8], [17, 5.8], [13, 5.2], [11.4, 0.6], [7.6, -4.4]]),
  [[7.6, -4.4], [7.2, -8.8], [3.8, -8.8], [3.6, -5]], weich([[3.6, -5], [-0.6, -5.6], [-5, -4.8]]), [[-5, -4.8], [-5.2, -8.8], [-8.6, -8.8], [-8.8, -4.4]], weich([[-8.8, -4.4], [-13, -4.6], [-18, -4]]),
  bogen(13.4, 7, 0.7, 0.7, 0, 360, 6), [[-8, 0.8], [-7.4, 4.6], [-4.6, 2.9], [-3, 6.4], [-0.6, 3.4], [2, 6.2], [3.4, 2.9]],
];
const schneemann: P2[][] = [
  bogen(0, -5, 4.6, 4.2, 128, 412, 22), bogen(0, 1.5, 3, 2.7, 130, 410, 18), bogen(0, 6, 2.1, 1.9, 0, 360, 14), [[-2.8, 7.6], [2.8, 7.6]], [[-1.7, 7.6], [-1.7, 9.6], [1.7, 9.6], [1.7, 7.6]], [[0, 6.1], [2.9, 5.5], [0, 5.4]],
  [[-2.8, 2.2], [-8, 5.2]], [[-6.4, 4.3], [-7.8, 3]], [[2.8, 2.2], [8, 5.2]], [[6.4, 4.3], [6.6, 6.2]],
  ...[-14, 14].map((x): P2[] => [[x - 0.6, -9], [x - 0.6, -7], [x - 4, -7], [x - 1.4, -2.6], [x - 2.8, -2.6], [x, 3], [x + 2.8, -2.6], [x + 1.4, -2.6], [x + 4, -7], [x + 0.6, -7], [x + 0.6, -9]]), stern(-14, 7, 1.5), stern(14, 7, 1.5),
];
/** Was es wird, steht auf dem Schild. Sicher ist er sich nie. */
export const MOTIVE = [
  { text: 'Wird eine Katze. Vermutlich', zuege: katze }, { text: 'Wird eine Lok. Oder Suppe', zuege: lok }, { text: 'Wird ein Wal. Papier reicht knapp', zuege: wal },
  { text: 'Wird eine Rakete. Bitte Abstand', zuege: rakete }, { text: 'Wird ein Drache. Ein kleiner', zuege: drache }, { text: 'Wird ein Schneemann. Hält besser', zuege: schneemann },
] as const;

/** Strichstück: Mitte, Richtung, Länge und von wo bis wo auf dem Weg es entsteht */
export type Strich = { readonly x: number; readonly z: number; readonly ry: number; readonly l: number; readonly ab: number; readonly bis: number };
type Knick = { readonly x: number; readonly z: number; readonly s: number; readonly malt: boolean };
export type Weg = { readonly striche: readonly Strich[]; readonly knicke: readonly Knick[]; readonly len: number };
/** Weg des Stifts: vom Abstellplatz durch alle Linien und zurück. Leerfahrten mit gehobener Spitze gehen doppelt so schnell. */
function weg(zuege: readonly (readonly P2[])[]): Weg {
  const striche: Strich[] = [], knicke: Knick[] = [{ x: ABSTELL[0], z: ABSTELL[1], s: 0, malt: false }];
  let s = 0;
  const zu = (x: number, z: number, malt: boolean): void => {
    const a = knicke.at(-1)!, l = Math.hypot(x - a.x, z - a.z), ab = s;
    if (l < 1e-4) return;
    s += malt ? l : l / 2;
    knicke.push({ x, z, s, malt });
    if (malt) striche.push({ x: (a.x + x) / 2, z: (a.z + z) / 2, ry: Math.atan2(a.z - z, x - a.x), l, ab, bis: s });
  };
  for (const zug of zuege) {
    const p = zug.map(([x, y]): P2 => [FELD.x + x, FELD.z - y]);
    zu(p[0]![0], p[0]![1], false);
    // Lange Geraden werden zu mehreren Stücken, sehr kurze Stücke zusammengefasst.
    let last = p[0]!;
    p.slice(1).forEach((q, i) => {
      const l = Math.hypot(q[0] - last[0], q[1] - last[1]);
      if (l < 0.6 && i < p.length - 2) return;
      const n = Math.max(1, Math.round(l / STUECK));
      for (let k = 1; k <= n; k++) zu(last[0] + ((q[0] - last[0]) * k) / n, last[1] + ((q[1] - last[1]) * k) / n, true);
      last = q;
    });
  }
  zu(ABSTELL[0], ABSTELL[1], false);
  return { striche, knicke, len: s };
}
export const WEGE: readonly Weg[] = MOTIVE.map((m) => weg(m.zuege));

/** Stunden: malen von … bis, radieren von … bis. Das zweite Bild bleibt über Nacht und leuchtet. */
const FRUEH = { malt: [7, 10.9], weg: [11.9, 13.4] } as const, SPAET = { malt: [13.7, 17.4], weg: [5.2, 6.4] } as const, WENDE = 0.3;
export type Bild = {
  /** Nummer in MOTIVE */ readonly motiv: number;
  /** Zu sehen ist der Weg von `ab` bis `bis`, 0…1. */ readonly ab: number; readonly bis: number;
  /** 0 Mine unten … 1 Radiergummi unten */ readonly gummi: number;
  /** Nach einem Tipp wischt er in Bahnen über den ganzen Bogen: von wo, und wie weit er ist, 0…1 */ readonly wisch: { readonly von: XZ; readonly u: number } | null;
};
const anteil = (h: number, [a, b]: readonly [number, number]): number => clamp((h - a) / (b - a)), reihum = (n: number): number => ((n % MOTIVE.length) + MOTIVE.length) % MOTIVE.length;
/** Was er ohne Tipp täte */
export function fahrplan(day: number, h: number): Bild {
  const nachts = h < SPAET.weg[1] + WENDE, frueh = !nachts && h < FRUEH.weg[1] + WENDE, n = nachts ? day * 2 - 1 : frueh ? day * 2 : day * 2 + 1;
  const weg = nachts ? SPAET.weg : frueh ? FRUEH.weg : null, malt = nachts ? null : frueh ? FRUEH.malt : SPAET.malt;
  return {
    motiv: reihum(n), ab: weg ? anteil(h, weg) : 0, bis: malt ? anteil(h, malt) : 1, wisch: null,
    gummi: weg ? smooth(weg[0] - WENDE, weg[0], h) - smooth(weg[1], weg[1] + WENDE, h) : 0,
  };
}

/* ------------------------------------------------------------------ Wischen */
/** Vier Bahnen von vorn nach hinten, an den Enden im Bogen gewendet. Er endet links, wo er wartet. Weiter vorn führe sein Wagen ins Schild. */
const BAHN = { n: 4, breit: 4.7, halb: FELD.w / 2 - 1.2 } as const;
const BAHNEN: readonly XZ[] = Array.from({ length: BAHN.n }, (_, i): XZ[] => {
  const z = FELD.z + (BAHN.n / 2 - i - 0.5) * BAHN.breit, hin = i % 2 ? -1 : 1, r = BAHN.breit / 2, innen = BAHN.halb - r;
  const kehre = i === BAHN.n - 1 ? [] : Array.from({ length: 7 }, (_, k): XZ => { const a = ((k + 1) / 8) * Math.PI; return [FELD.x + hin * (innen + Math.sin(a) * r), z - r + Math.cos(a) * r]; });
  return [[FELD.x - hin * innen, z], [FELD.x + hin * innen, z], ...kehre];
}).flat();
/** Der ganze Weg eines Wischs mit der Strecke bis zu jedem Punkt. Gewischt wird zwischen `ab` und `bis`. */
function wischweg(von: XZ): { readonly p: readonly { readonly x: number; readonly z: number; readonly s: number }[]; readonly len: number; readonly ab: number; readonly bis: number } {
  let s = 0;
  const p = [von, ...BAHNEN, ABSTELL].map(([x, z], i, alle) => { if (i) s += Math.hypot(x - alle[i - 1]![0], z - alle[i - 1]![1]); return { x, z, s }; });
  return { p, len: s, ab: p[1]!.s, bis: p.at(-2)!.s };
}
/** Strecke vom Beginn der ersten Bahn, nach der der Gummi über diese Stelle kommt */
function dran(x: number, z: number): number {
  const i = Math.min(BAHN.n - 1, Math.max(0, Math.floor((FELD.z - z) / BAHN.breit + BAHN.n / 2))), innen = BAHN.halb - BAHN.breit / 2;
  return i * STRECKE + clamp((x - FELD.x) * (i % 2 ? -1 : 1), -innen, innen) + innen;
}
/** Länge einer Bahn samt Kehre */
const STRECKE = BAHNEN.slice(1, 10).reduce((s, [x, z], i) => s + Math.hypot(x - BAHNEN[i]![0], z - BAHNEN[i]![1]), 0);
/** Wann jedes Strichstück unter den Gummi kommt, je Motiv */
const DRAN: readonly (readonly number[])[] = WEGE.map((w) => w.striche.map((s) => dran(s.x, s.z)));
/** Welche Strichstücke dieses Bilds gerade stehen */
export function steht({ motiv, ab, bis, wisch }: Bild): (i: number) => boolean {
  const { striche, len } = WEGE[motiv]!, w = wisch && wischweg(wisch.von), s = w ? wisch.u * w.len - w.ab : -Infinity;
  return (i) => { const q = striche[i]; return !!q && q.ab < bis * len && q.bis > ab * len && DRAN[motiv]![i]! >= s; };
}

/* --------------------------------------------------------------- Der Tipp */
/** Was er nach einem Tipp tut, bis er mit dem Fahrplan wieder übereinstimmt */
type Lauf = {
  motiv: number; was: 'malt' | 'wischt' | 'steht';
  /** Anteil des Wegs, der getan ist, und bei welchem Anteil des Bilds das Wischen begann */ u: number; ab: number; von: XZ;
  /** 0 Mine unten … 1 Radiergummi unten, gleichmäßig gezählt */ dreh: number;
  /** Einheiten je Sekunde, und wie oft er zur Eile gestupst ist */ tempo: number; eile: number;
};
/** `versatz`: um so viele Bilder ist er dem Fahrplan durch Tippen voraus. Ohne Tipp steht hier nichts, und nichts geschieht. */
const buch = perWorld('vorlaeufig/land/zeichenstift', (): { versatz: number; lauf: Lauf | null } => ({ versatz: 0, lauf: null }));
/** Sekunden für ein ganzes Bild, für das Wischen und für das Umschwenken. Jeder weitere Tipp treibt ihn an, bis er nicht schneller kann. */
const DAUER = { malt: 21, wischt: 2.6 } as const, SCHWENK = 0.45, EILE = { malt: [1, 1.5, 2.1], wischt: [1, 1.1, 1.2] } as const, SCHNELLER = EILE.malt.length - 1, BREMST = 60;
export const ZEICHENSTIFT = 'ding:zeichenstift';

const länge = (l: Lauf): number => (l.was === 'wischt' ? wischweg(l.von).len : WEGE[l.motiv]!.len);
/** Was auf dem Bogen steht und was der Stift gerade tut. Alle fragen hier: Bild, Schild, Licht, Ton, Kamera und Film. */
export function bild(w: World): Bild {
  const { versatz, lauf: l } = buch(w);
  if (!l) {
    const f = fahrplan(w.day, w.hour);
    return versatz ? { ...f, motiv: reihum(f.motiv + versatz) } : f;
  }
  return { motiv: l.motiv, ab: l.was === 'wischt' ? l.ab : 0, bis: l.was === 'malt' ? l.u : 1, gummi: smooth(0, 1, l.dreh), wisch: l.was === 'wischt' ? { von: l.von, u: l.u } : null };
}
/** Ein Tipp: Er malt sofort los oder weiter, ein fertiges Bild wischt er weg und malt das nächste. Ist er schon dabei, beeilt er sich. */
export function stups(w: World): void {
  const s = buch(w), l = s.lauf;
  if (l && l.was !== 'steht') return void (l.eile = Math.min(SCHNELLER, l.eile + 1));
  const b = bild(w), { x, z } = stiftAt(b), leer = b.ab === 1;
  s.lauf = {
    motiv: leer ? reihum(b.motiv + 1) : b.motiv, was: leer || b.bis < 1 ? 'malt' : 'wischt', u: b.bis < 1 ? b.bis : 0, ab: b.ab, von: [x, z],
    // Umkehrung von `smooth`: Er schwenkt aus der Lage weiter, in der er ist.
    dreh: 0.5 - Math.sin(Math.asin(1 - 2 * b.gummi) / 3), tempo: 2, eile: 0,
  };
}
/** Was der letzte Tipp ausgelöst hat, für den Satz dazu */
export const tut = (w: World): { readonly was: Lauf['was']; readonly eile: number } => buch(w).lauf ?? { was: 'steht', eile: 0 };
/** Ein Zeitschritt der Welt */
export function stiftSchritt(w: World, dt: number): void {
  const s = buch(w), l = s.lauf;
  if (!l) return;
  // Ist alles weg, dreht er sich schon auf dem Heimweg um.
  const heim = l.was === 'wischt' && l.u * länge(l) > wischweg(l.von).bis, ziel = l.was === 'wischt' && !heim ? 1 : 0;
  if (l.dreh !== ziel) {
    l.dreh = l.dreh < ziel ? Math.min(1, l.dreh + dt / SCHWENK) : Math.max(0, l.dreh - dt / SCHWENK);
    if (!heim) return;
  }
  if (l.was === 'steht') {
    // Zurück zum Fahrplan geht es erst, wenn auch dort ein fertiges Bild steht: Dann ändert sich nichts, was man sieht.
    const f = fahrplan(w.day, w.hour);
    if (f.ab === 0 && f.bis === 1 && f.gummi === 0) Object.assign(s, { versatz: reihum(l.motiv - f.motiv), lauf: null });
    return;
  }
  const len = länge(l), soll = Math.min((len / DAUER[l.was]) * EILE[l.was][l.eile]!, Math.sqrt(2 * BREMST * (1 - l.u) * len) + 1);
  l.tempo += (soll - l.tempo) * (1 - Math.exp(-6 * dt));
  l.u = Math.min(1, l.u + (l.tempo * dt) / len);
  if (l.u < 1) return;
  if (l.was === 'malt') l.was = 'steht';
  else Object.assign(l, { was: 'malt', motiv: reihum(l.motiv + 1), u: 0, ab: 0, tempo: 2 });
}

/** Für den Speicherstand; null: Niemand hat getippt. */
export const merkeStift = (w: World): unknown => { const s = buch(w); return s.lauf || s.versatz ? { versatz: s.versatz, ...(s.lauf && { lauf: { ...s.lauf } }) } : null; };
/** Setzt fort, was gespeichert war. Unsinn wird übergangen: Dann gilt der Fahrplan. */
export function setzeStift(w: World, raw: unknown): void {
  if (typeof raw !== 'object' || raw === null) return;
  const { versatz, lauf } = raw as Record<string, unknown>, zahl = (v: unknown, a: number, b: number): v is number => typeof v === 'number' && v >= a && v <= b, nr = (v: unknown, n: number): v is number => zahl(v, 0, n - 1) && Number.isInteger(v);
  if (!nr(versatz, MOTIVE.length)) return;
  const s = buch(w);
  s.versatz = versatz;
  if (typeof lauf !== 'object' || lauf === null) return;
  const { motiv, was, u, ab, von, dreh, tempo, eile } = lauf as Record<string, unknown>;
  if (!nr(motiv, MOTIVE.length) || (was !== 'malt' && was !== 'wischt' && was !== 'steht') || !zahl(u, 0, 1) || !zahl(ab, 0, 1) || !zahl(dreh, 0, 1) || !zahl(tempo, 0, 200) || !nr(eile, SCHNELLER + 1)) return;
  if (!Array.isArray(von) || !zahl(von[0], FELD.x - FELD.w, FELD.x + FELD.w) || !zahl(von[1], FELD.z - FELD.d, FELD.z + FELD.d)) return;
  s.lauf = { motiv, was, u, ab, von: [von[0], von[1]], dreh, tempo, eile };
}

/** Ob er gerade malt oder radiert */
export const malt = ({ ab, bis, wisch }: Bild): boolean => (ab > 0 && ab < 1) || bis < 1 || wisch !== null;
/** Wie viel vom Bild steht, 0…1. Danach richtet sich sein Licht. */
export const voll = ({ ab, bis, wisch }: Bild): number => (bis - ab) * (1 - (wisch?.u ?? 0));
/** Wo die Spitze steht und wie weit sie gehoben ist */
export function stiftAt({ motiv, ab, bis, wisch }: Bild): { x: number; z: number; hebt: number } {
  if (wisch) {
    const { p, len, ab: von, bis: zu } = wischweg(wisch.von), s = wisch.u * len, i = Math.max(1, p.findIndex((q) => q.s >= s)), a = p[i - 1]!, b = p[i]!, k = clamp((s - a.s) / (b.s - a.s || 1));
    return { x: lerp(a.x, b.x, k), z: lerp(a.z, b.z, k), hebt: smooth(0, 0.6, s) * (1 - smooth(von - 0.8, von, s)) + smooth(zu, zu + 1.5, s) * (1 - smooth(len - 1.5, len, s)) };
  }
  const { knicke, len } = WEGE[motiv]!, s = (ab > 0 && ab < 1 ? ab : bis < 1 ? bis : 0) * len;
  const i = Math.max(1, knicke.findIndex((k) => k.s >= s)), a = knicke[i - 1]!, b = knicke[i]!, k = clamp((s - a.s) / (b.s - a.s));
  return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, hebt: b.malt || s <= 0 ? 0 : smooth(a.s, a.s + 0.6, s) - smooth(b.s - 0.6, b.s, s) };
}

import type { Blick } from '../regions/shots.ts';
import { hügel } from '../regions/wollweiden/land/miene.ts';
import { amKopf, amTisch, aufWolle } from '../regions/wollweiden/land/wolle.ts';
import { MITTE, TOR } from '../regions/wollweiden/schafweide/masse.ts';
import { zählung } from '../regions/wollweiden/schafweide/zaehlen.ts';
import { smooth } from '../core/math.ts';
import { VERNEIGT, atem, verneigung } from '../sim/gesten.ts';
import { am, gerade, type Anker, type Auftritt, type Halt, type Lage } from '../sim/regie.ts';
import type { World } from '../sim/world.ts';
import { heightAt } from '../world/layout.ts';
import { HÜGEL } from '../regions/wollweiden/land/lage.ts';
import type { Figur, Folge, Kapitel } from './typen.ts';

/** Folge 3, Drehbuch in docs/film/folge-3.md. Zwirn und Krümel führt die Regie, die Miene des Hügels steht in wollweiden/land/miene.ts. */
type V3 = readonly [number, number, number];
const setze = (p: { set: (x: number, y: number, z: number) => unknown }, v: V3): void => void p.set(...v);
/** Fest von `pos` nach `look`; hochkant von weiter weg, falls angegeben */
const fest = (pos: V3, look: V3, hochkant?: readonly [pos: V3, look: V3]): Blick => ({
  free: true, ap: 0.4,
  frame: (_, __, p, l) => { setze(p, pos); setze(l, look); },
  ...(hochkant && { hochkant: (_, __, p, l) => { setze(p, hochkant[0]); setze(l, hochkant[1]); } }),
});
const schneit = (w: World, stunde: number): void => {
  w.hour = stunde;
  w.events.auto = w.people.auto = false;
  w.weather.auto = false;
  w.weather.set('schnee', 1e9);
};
const richtung = (von: readonly [number, number], nach: readonly [number, number]): number => Math.atan2(nach[0] - von[0], nach[1] - von[1]);

/* ----------------------------------------------------------- Krümel */
/** Auf der Weide, Maße wie in schafweide/masse.ts, `hoch` über dem Boden */
const weide = (x: number, z: number, hoch = 0): V3 => [MITTE[0] + x, heightAt(MITTE[0] + x, MITTE[1] + z) + hoch, MITTE[1] + z];
const steht = (x: number, z: number, nach: readonly [number, number]): Anker => { const [a, y, b] = weide(x, z), ry = richtung([x, z], nach); return () => ({ x: a, y, z: b, ry }); };
/** Sekunden je Hüpfer, wie HÜPFER in schaf.ts. Der Weg liegt ganz in der Zeit, in der er in der Luft ist. */
const HOPS = 0.95;
const sprung = (u: number): number => { const q = Math.max(0, Math.min(1, (u - 0.2) / 0.62)); return q; };
/** `n` Hüpfer über die Weide. In der Luft kommt er voran, am Boden dreht er sich in die neue Richtung. */
const hüpft = (n: number): Pick<Halt, 'dauer' | 'bahn' | 'unterwegs'> => ({
  dauer: n * HOPS, unterwegs: 'hüpfen',
  bahn: (u, von, nach) => {
    const k = Math.min(n - 1e-6, u * n), i = Math.floor(k), s = (i + sprung(k - i)) / n, g = gerade(s, von, nach), hin = richtung([von.x, von.z], [nach.x, nach.z]);
    const ry = gerade(Math.min(1, k / 0.25), von, { ...von, ry: hin }).ry;
    return { x: g.x, y: heightAt(g.x, g.z), z: g.z, ry: u > 1 - 0.18 / n ? gerade((u - 1 + 0.18 / n) / (0.18 / n), { ...von, ry }, nach).ry : ry };
  },
});
/** Geduckt geradeaus, am Boden */
const schleicht = (dauer: number): Pick<Halt, 'dauer' | 'bahn' | 'unterwegs'> => ({ dauer, unterwegs: 'schleicht', bahn: (u, von, nach): Lage => {
  const g = gerade(u, von, nach), hin = { ...von, ry: richtung([von.x, von.z], [nach.x, nach.z]) };
  // Am Boden liegt die Schwelle des Gatters, darüber steigt er.
  return { ...g, y: heightAt(g.x, g.z) + 0.14 * Math.max(0, 1 - ((g.z - MITTE[1] - TOR.z) / 0.55) ** 2), ry: u < 0.5 ? gerade(Math.min(1, u / 0.15), von, hin).ry : gerade(Math.max(0, (u - 0.85) / 0.15), hin, nach).ry };
} });
const krümel = (w: World): Figur | null => { const k = w.regie.lage('krümel'); return k && { x: k.x, y: k.y, z: k.z, hoch: 0.75, heading: k.ry }; };

/** `n` Hüpfer über gewölbten Boden: `boden(s)` ist der Fußpunkt nach dem Anteil `s` des Wegs. */
const hüpftÜber = (n: number, boden: (s: number, w: World) => V3): Pick<Halt, 'dauer' | 'bahn' | 'unterwegs'> => ({
  dauer: n * HOPS, unterwegs: 'hüpfen',
  bahn: (u, von, nach, w) => {
    const k = Math.min(n - 1e-6, u * n), i = Math.floor(k), s = (i + sprung(k - i)) / n, [x, y, z] = boden(s, w), hin = { ...von, ry: richtung([von.x, von.z], [nach.x, nach.z]) };
    return { x, y, z, ry: u > 1 - 0.2 / n ? gerade((u - 1) * n * 5 + 1, hin, nach).ry : gerade(Math.min(1, k / 0.25), von, hin).ry };
  },
});
/** Alles auf dem Hügel geht mit seinem Atem mit. */
const mischt = (a: V3, b: V3, s: number): V3 => [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s, a[2] + (b[2] - a[2]) * s];
type Leib = readonly [x: number, z: number];
const aufLeib = ([x, z]: Leib, dreht = 0): Anker => (w) => { const [a, y, b] = aufWolle(x, z, atem(w.time)); return { x: a, y, z: b, ry: HÜGEL.ry + dreht }; };
const überLeib = (n: number, von: Leib, nach: Leib) => hüpftÜber(n, (s, w) => aufWolle(von[0] + (nach[0] - von[0]) * s, von[1] + (nach[1] - von[1]) * s, atem(w.time)));
const aufKopf = ([x, y, z]: V3, dreht = 0): Anker => (w) => { const [a, h, b] = amKopf(x, y, z, atem(w.time)); return { x: a, y: h, z: b, ry: HÜGEL.ry + dreht }; };
const überKopf = (n: number, von: V3, nach: V3) => hüpftÜber(n, (s, w) => amKopf(...mischt(von, nach, s), atem(w.time)));
/** Von der Mütze über Stirn und Nase, im Maß des Kopfes. Gemessen am gebauten Kopf, test/folge-3-bahn.test.ts wacht darüber. */
export const RUTSCHE: readonly V3[] = [
  [-0.85, 2.14, 2.1], [-0.75, 1.95, 2.3], [-0.6, 1.76, 2.6], [-0.4, 1.59, 2.9], [-0.2, 1.43, 3.2], [-0.05, 1.16, 3.5], [0, 0.74, 3.8], [0, 0.49, 3.95], [0, 0.37, 4.25], [0, 0.15, 4.55], [0, -0.03, 4.7],
];
/** Wo er auf Stirn und Mütze steht */
export const PLÄTZE = { stirn: [0, 1.04, 3.6], dahinter: [0, 2.51, 0.2], lugt: [0, 2.51, 1.6], bommel: [2.9, 1.99, 0.3], auge: RUTSCHE[0]! } as const satisfies Record<string, V3>;
const auf = (weg: readonly V3[], s: number): V3 => { const k = Math.min(weg.length - 1.0001, s * (weg.length - 1)), i = Math.floor(k); return mischt(weg[i]!, weg[i + 1]!, k - i); };

/* ------------------------------------------------------------ Zwirn */
const zwirn = (w: World) => w.people.list.find((p) => p.name === 'Schäfer Zwirn')!;
const zwirnGanz = (w: World): Figur => { const { x, y, z, heading } = zwirn(w); return { x, y, z, hoch: 1.35, heading }; };
/** Boden neben dem Hügel, längs und quer zu ihm */
const amHügel = (x: number, z: number, hoch = 0): V3 => { const [a, , b] = amTisch(x, 0, z); return [a, heightAt(a, b) + hoch, b]; };
const xz = ([x, , z]: V3): readonly [number, number] => [x, z];

/* -------------------------------------------------------- Kapitel 1 */
const KRÜMEL_1: readonly Halt[] = [
  { name: 'herde', ort: steht(-2.1, 5.3, [0, 5.4]), haltung: 'schauen', bleibt: 0.4 },
  { name: 'beine', ort: steht(0.55, 5.5, [0.6, 7.6]), ...hüpft(3), haltung: 'schauen', bleibt: 0.1 },
  { name: 'nah', ort: steht(0.6, 7.2, [-0.2, 10]), ...hüpft(2), haltung: 'schauen' },
  { name: 'gatter', ort: steht(4.3, 10.9, [4.2, 14]), haltung: 'schauen', bleibt: 0.7 },
  { name: 'draußen', ort: steht(4.15, 13.7, [8, 13]), ...schleicht(1.9), haltung: 'schauen', bleibt: 0.6 },
  { name: 'schaut', ort: steht(4.0, 14.1, [3.3, 16.6]), ...hüpft(1), haltung: 'schauen' },
];
const ZWIRN_1: readonly Auftritt[] = [{ name: 'hügel', ort: xz(amHügel(-8.2, 0)), schaut: xz(amHügel(-14, -0.4)), dort: { pose: 'daumen', mood: 'froh', note: 'erklärt den Hügel' } }];
const GESICHT: Figur = { x: amKopf(0, null, 3)[0], y: amKopf(0, null, 3)[1], z: amKopf(0, null, 3)[2], hoch: 5 };
const derHügel: Kapitel = {
  id: '1', titel: 'Der Hügel', bild: 'hügel', einstieg: null, lage: (w) => schneit(w, 11.8), vorlauf: 30,
  aufstellung: (w) => {
    w.regie.führe('zwirn', zwirn(w), ZWIRN_1);
    w.regie.bewege('krümel', KRÜMEL_1);
  },
  einstellungen: [
    { id: '1.1', dauer: 7, blick: fest(weide(-0.3, 9.7, 0.5), weide(0.1, 6, 0.5)), figur: krümel, text: 'Das ist Krümel. Er ist das kleinste Schaf.' },
    { id: '1.2', dauer: 7, davor: 'blende', blick: fest(amHügel(-12.6, -0.5, 1.1), amHügel(-8, 0, 0.8)), figur: zwirnGanz, text: 'Schäfer Zwirn sagt: „Das da ist ein Hügel.“' },
    { id: '1.3', dauer: 8, blick: fest(amKopf(-4, 0.4, 20.7), amKopf(0, 0.3, 4.7), [amKopf(-3, 1, 22.7), amKopf(0, 0.3, 4.7)]), figur: () => GESICHT, text: 'Und was sagst du?' },
    { id: '1.4', dauer: 6, davor: 'blende', beginn: (w) => w.regie.stelle('krümel', 'gatter'), blick: fest(weide(3.3, 16.6, 0.55), weide(4.2, 12.6, 0.4)), figur: krümel, text: 'Schwupp! Unter dem Gatter durch.' },
  ],
};

/* -------------------------------------------------------- Kapitel 2 */
/** Punkt neben einem Bauwerk der Weide: quer, hoch, nach vorn */
const bei = (x: number, z: number, ry: number) => (a: number, hoch: number, b: number): V3 => weide(x + a * Math.cos(ry) + b * Math.sin(ry), z - a * Math.sin(ry) + b * Math.cos(ry), hoch);
const RAHMEN = bei(8.9, 16.6, 0.1), LÖFFEL = bei(8.5, -5.5, -0.2), PANTOFFEL = bei(-2.6, 15.8, 1);
const ort = (v: V3, nach: V3): Anker => { const ry = richtung(xz(v), xz(nach)); return () => ({ x: v[0], y: v[1], z: v[2], ry }); };
const VORN = PANTOFFEL(0.5, 0, 3.3), LINSE = PANTOFFEL(0.1, 0.95, 6.3), VOR_DEM_RAND = PANTOFFEL(-0.95, 0, 1.58);
/** Standort `weit` weg von einem Punkt auf der Wolle, auf der Seite, von der Krümel vor dem dunklen Zimmer steht */
const seitlich = ([x, y, z]: V3, weit: number, hoch: number): V3 => [x + Math.sin(HÜGEL.ry - 0.85) * weit, y + hoch, z + Math.cos(HÜGEL.ry - 0.85) * weit];
const HANG: readonly Leib[] = [[-5.4, -4.4], [-4.1, -3.1], [-4.7, -3.7], [-2.7, -1.7]];
const ZWIRN_2: readonly Auftritt[] = [
  { name: 'rahmen', ort: xz(RAHMEN(0.2, 0, 0.62)), schaut: xz(RAHMEN(0, 0, 0)), dort: { pose: 'sitz', lift: 0.26, mood: 'staunt', note: 'vermisst jemanden' } },
  { name: 'löffel', ort: xz(LÖFFEL(-0.35, 0, 1.05)), schaut: xz(LÖFFEL(-1.2, 0, -0.4)), dort: { pose: 'beugt', note: 'sucht Krümel' } },
  { name: 'pantoffel', ort: xz(VOR_DEM_RAND), schaut: xz(PANTOFFEL(0.1, 0, 0.3)), dort: { pose: 'steckt', note: 'sucht Krümel' }, frist: 60, bleibt: (w) => { const k = w.regie.lage('krümel'); return !!k && k.station === 'weg' && k.u > 0.45; } },
  { name: 'raus', ort: xz(VOR_DEM_RAND), schaut: xz(LINSE), dort: { mood: 'staunt', note: 'sucht Krümel' } },
];
const KRÜMEL_2: readonly Halt[] = [
  { name: 'wartet', ort: ort(PANTOFFEL(-8, 0, 8), VORN), haltung: 'schauen' },
  { name: 'start', ort: ort(PANTOFFEL(-3.2, 0, 3), VORN), haltung: 'schauen', bleibt: 0.2 },
  { name: 'vorn', ort: ort(VORN, LINSE), ...hüpft(3), haltung: 'schauen', bleibt: 1 },
  { name: 'guckt', ort: ort(PANTOFFEL(0.6, 0, 3.2), VOR_DEM_RAND), ...hüpft(1), haltung: 'schauen', bleibt: 2 },
  { name: 'weg', ort: ort(PANTOFFEL(4.4, 0, 2.9), PANTOFFEL(9, 0, 3)), ...hüpft(3), haltung: 'schauen' },
  { name: 'hang', ort: aufLeib(HANG[0]!, 0.8), haltung: 'schauen', bleibt: 0.4 },
  { name: 'halb', ort: aufLeib(HANG[1]!, 0.8), ...überLeib(2, HANG[0]!, HANG[1]!), haltung: 'schauen', bleibt: 0.25 },
  { name: 'rutscht', ort: aufLeib(HANG[2]!, 0.8), dauer: 0.9, unterwegs: 'schauen', haltung: 'schauen', bleibt: 0.35, bahn: (u, von, nach, w) => { const q = u * u * (3 - 2 * u), [x, y, z] = aufWolle(HANG[1]![0] + (HANG[2]![0] - HANG[1]![0]) * q, HANG[1]![1] + (HANG[2]![1] - HANG[1]![1]) * q, atem(w.time)); return { x, y, z, ry: gerade(q, von, nach).ry }; } },
  { name: 'höher', ort: aufLeib(HANG[3]!, 0.8), ...überLeib(3, HANG[2]!, HANG[3]!), haltung: 'schauen' },
];
const HANGMITTE = aufWolle(-4.1, -3.1), AM_HANG = seitlich(HANGMITTE, 5.4, 0.7), AM_HANG_HOCH = seitlich(HANGMITTE, 4.2, 0.7);
/** Geht ein Stück mit, sonst hopste er oben hinaus. */
const mitKrümel = (pos: V3): Blick['frame'] => (_, w, p, l) => { const k = w.regie.lage('krümel'); setze(p, pos); setze(l, k ? mischt(HANGMITTE, [k.x, k.y + 0.4, k.z], 0.7) : HANGMITTE); };
const amHang: Blick = { free: true, ap: 0.4, frame: mitKrümel(AM_HANG), hochkant: mitKrümel(AM_HANG_HOCH) };
const woIst: Kapitel = {
  id: '2', titel: 'Wo ist Krümel?', bild: 'perle', einstieg: 'Krümel ist unter dem Gatter durchgeschlüpft.', lage: (w) => schneit(w, 12.6), vorlauf: 30,
  aufstellung: (w) => {
    w.regie.führe('zwirn', zwirn(w), ZWIRN_2);
    w.regie.bewege('krümel', KRÜMEL_2);
    zählung(w).perlen = 12;
  },
  // Die letzte bunte Perle rutscht im Bild hinüber. Dann ist nur noch die gelbe übrig.
  ablauf: (w, t) => { if (t > 1.3) zählung(w).perlen = 13; },
  einstellungen: [
    { id: '2.1', dauer: 8, blick: fest(RAHMEN(-1.1, 1.2, -2.9), RAHMEN(-0.3, 1.25, 0), [RAHMEN(-1.3, 1.3, -4), RAHMEN(-0.5, 1.1, 0)]), figur: zwirnGanz, text: 'Eine Perle bleibt übrig, die gelbe. Wer fehlt da?' },
    { id: '2.2', dauer: 7, davor: 'blende', beginn: (w) => w.regie.stelle('zwirn', 'löffel'), blick: fest(LÖFFEL(-0.9, 2, -4.7), LÖFFEL(-0.7, 0.78, 0), [LÖFFEL(-6.5, 2.65, -2.05), LÖFFEL(-0.95, 1.1, 0.15)]), figur: zwirnGanz, text: 'Krümel, bist du im Löffel?' },
    { id: '2.3', dauer: 7, davor: 'blende', beginn: (w) => w.regie.stelle('zwirn', 'pantoffel'), blick: fest(PANTOFFEL(-4.6, 1.9, 3.4), PANTOFFEL(0, 0.88, 0), [PANTOFFEL(-4.9, 2.4, 4.4), PANTOFFEL(0, 1.1, 0)]), figur: zwirnGanz, text: 'Bist du im Pantoffel? Wuff!' },
    { id: '2.4', dauer: 12, beginn: (w) => w.regie.stelle('krümel', 'start'), blick: fest(LINSE, PANTOFFEL(0.1, 0.6, 0), [PANTOFFEL(0.05, 1.5, 8), PANTOFFEL(0, 0.55, 1.5)]), textWenn: (w) => w.regie.lage('krümel')?.station !== 'start' && (w.regie.lage('krümel')?.station !== 'vorn' || w.regie.ist('krümel', 'vorn')), text: 'Hinter dir, Zwirn!' },
    { id: '2.5', dauer: 6.6, davor: 'blende', beginn: (w) => w.regie.stelle('krümel', 'hang'), blick: amHang, figur: krümel, text: null },
  ],
};

/* -------------------------------------------------------- Kapitel 3 */
/** Auf dicker Wolle federt es: doppelt so hoch wie auf der Weide */
const federt = (o: Anker): Anker => (w) => {
  const l = o(w), t = Math.max(0, w.time - (w.regie.stand('krümel')?.seit ?? w.time)) / HOPS, i = Math.floor(t), q = sprung(t - i), dreh = (k: number) => (k % 2 ? 0.5 : -0.5);
  return { ...l, y: l.y + 1.8 * q * (1 - q), ry: l.ry + dreh(i) + (dreh(i + 1) - dreh(i)) * q };
};
const VOR = 7;
const vorKopf = (x: number, z: number): readonly [number, number] => xz(amKopf(x, null, z));
/** Dicht vor der Nase, etwas über Zwirns Gesicht: So sieht ihn der Hügel. */
const NAH = fest(amKopf(-0.35, -1.35, 4.95), amKopf(0, -2, VOR), [amKopf(-0.3, -1.3, 4.95), amKopf(0, -2.05, VOR)]);
/** Vier Hüpfer und einer in der Luft: Während Zwirn sich umdreht, ist Krümel schon unterwegs. */
const KRÜMEL_3: readonly Halt[] = [
  { name: 'oben', ort: federt(aufLeib([0, 1], -1.2)), haltung: 'hüpfen' },
  { name: 'stirn', ort: aufKopf(PLÄTZE.stirn), haltung: 'hüpfen', bleibt: 4 * HOPS },
  { name: 'dahinter', ort: aufKopf(PLÄTZE.dahinter), ...überKopf(2, PLÄTZE.stirn, PLÄTZE.dahinter), haltung: 'sitzt' },
];
const ZWIRN_3: readonly Auftritt[] = [
  { name: 'wartet', ort: vorKopf(0, VOR), schaut: vorKopf(0.4, 14), dort: { note: 'sucht Krümel' } },
  { name: 'sucht', ort: vorKopf(0, VOR), schaut: vorKopf(0.4, 14), dort: { note: 'sucht Krümel' }, bleibt: 4.1 },
  { name: 'dreht', ort: vorKopf(0, VOR), schaut: vorKopf(0.1, 0), dort: { mood: 'staunt', note: 'sieht nichts' } },
  { name: 'lehnt', ort: xz(amHügel(-7.85, -2)), schaut: xz(amHügel(-14, -2)), dort: { pose: 'angelehnt', note: 'wundert sich' } },
];
const OBEN = aufWolle(0, 1);
const boing: Kapitel = {
  id: '3', titel: 'Boing!', bild: 'boing', einstieg: 'Zwirn sucht Krümel. Du weißt, wo er ist.', lage: (w) => schneit(w, 13), vorlauf: 30,
  aufstellung: (w) => {
    w.regie.führe('zwirn', zwirn(w), ZWIRN_3);
    w.regie.bewege('krümel', KRÜMEL_3);
  },
  einstellungen: [
    { id: '3.1', dauer: 8, blick: fest(seitlich(OBEN, 5, 1), [OBEN[0], OBEN[1] + 0.75, OBEN[2]], [seitlich(OBEN, 4.2, 0.9), [OBEN[0], OBEN[1] + 0.8, OBEN[2]]]), figur: krümel, text: 'Boing, boing! So ein weicher Hügel!' },
    { id: '3.2', dauer: 6.6, davor: 'blende', beginn: (w) => { w.regie.stelle('zwirn', 'sucht'); w.regie.stelle('krümel', 'stirn'); }, blick: fest(amKopf(-0.8, -1, 17.8), amKopf(0, -0.45, 4), [amKopf(-0.4, -1, 13.6), amKopf(0, -0.5, 4)]), figur: zwirnGanz, text: 'Hinter dir!' },
    { id: '3.2b', dauer: 5, blick: NAH, figur: zwirnGanz, textWenn: (w) => w.regie.ist('zwirn', 'dreht') && w.time - w.regie.stand('zwirn')!.seit > 3.4, text: 'Hm. Nichts.' },
    { id: '3.3', dauer: 10, davor: 'blende', beginn: (w) => w.regie.stelle('zwirn', 'lehnt'), blick: fest(amHügel(-9.6, 3.2, 0.9), amHügel(-8, -2, 1.1), [amHügel(-9.6, 3.2, 0.9), amHügel(-8, -2, 1.3)]), figur: zwirnGanz, text: 'Der Hügel ist warm. Und er schnauft! „Komisch“, sagt Zwirn.' },
  ],
};

/* -------------------------------------------------------- Kapitel 4 */
/** Krümel auf Zwirns Armen, `hoch` und `vor` wie bei `am`. Verneigt sich Zwirn, geht er mit. */
const imArm = (hoch: number, vor: number, dreht: number): Anker => (w) => {
  const p = zwirn(w), s = w.regie.stand('zwirn'), k = s?.station === 'verneigt' && s.da ? verneigung(w.time - s.seit) : 0, q = VERNEIGT * k, HÜFTE = 0.42, h = hoch - HÜFTE;
  return { ...am(p, HÜFTE + h * Math.cos(q) - vor * Math.sin(q), vor * Math.cos(q) + h * Math.sin(q) + 0.06 * k)(w), ry: p.heading + dreht };
};
/** Schräg im Arm: Sein Faden hängt so neben Zwirn vorbei, nicht durch ihn hindurch. */
const TRÄGT = imArm(0.52, 0.36, 1.05);
const KRÜMEL_4: readonly Halt[] = [
  { name: 'sitzt', ort: aufKopf(PLÄTZE.bommel, -0.3), haltung: 'schauen' },
  { name: 'bommel', ort: aufKopf(PLÄTZE.bommel, -0.3), haltung: 'schauen', bleibt: 7.3 },
  { name: 'drüber', ort: aufKopf(PLÄTZE.lugt), ...überKopf(2, PLÄTZE.bommel, PLÄTZE.lugt), haltung: 'schauen', bleibt: 0 },
  { name: 'auge', ort: aufKopf(PLÄTZE.auge), ...überKopf(1, PLÄTZE.lugt, PLÄTZE.auge), haltung: 'schauen' },
  { name: 'rand', ort: aufKopf(PLÄTZE.auge), haltung: 'sitzt', bleibt: 0.5 },
  {
    name: 'arm', ort: TRÄGT, an: 'zwirn', dauer: 2.3, unterwegs: 'sitzt', haltung: 'baumelt', beginn: (w) => w.regie.los('zwirn', 'hält'),
    // Erst langsam, dann schwupp über die Nase. Von der Nasenspitze fällt er im Bogen in die Arme.
    bahn: (u, von, nach, w) => {
      const ab = 0.72, k = Math.min(1, u / ab), [x, y, z] = amKopf(...auf(RUTSCHE, k * k * 0.75 + k * 0.25), atem(w.time)), f = Math.max(0, (u - ab) / (1 - ab)), hin = gerade(f, { x, y, z, ry: von.ry }, nach);
      return { ...hin, y: hin.y + 1.1 * f * (1 - f) };
    },
  },
];
const ARM = { hold: 'lamm', note: 'hat Krümel im Arm' } as const;
const ZWIRN_4: readonly Auftritt[] = [
  { name: 'bewundert', ort: vorKopf(0, VOR), schaut: vorKopf(0, 0), dort: { pose: 'hochschau', note: 'bewundert die Mütze' } },
  { name: 'zuckt', ort: vorKopf(0, VOR), schaut: vorKopf(-0.3, 4), dort: { pose: 'zuckt', note: 'hat eine Erklärung' } },
  { name: 'fängt', ort: vorKopf(0, VOR), schaut: vorKopf(0, 0), dort: { pose: 'fängt', note: 'fängt Krümel auf' } },
  { name: 'hält', ort: vorKopf(0, VOR), schaut: vorKopf(-0.5, 4), dort: { pose: 'beschaut', mood: 'froh', ...ARM } },
];
const AUGE: Figur = { x: amKopf(-0.98, null, 3)[0], y: amKopf(0, 0.3, 3)[1], z: amKopf(-0.98, null, 3)[2], hoch: 1.1 };
/** Die rote Bommel und Krümel zusammen */
const BOMMELN: Figur = { x: amKopf(3.15, null, 0.2)[0], y: amKopf(3.15, 0.5, 0.2)[1], z: amKopf(3.15, null, 0.2)[2], hoch: 2.1 };
/** Schräg von vorn: Beide Gesichter sind frei. */
const ZU_ZWEIT = fest(amKopf(-2.4, -1.5, 5.7), amKopf(-0.1, -2.16, VOR), [amKopf(-2.5, -1.45, 5.5), amKopf(-0.15, -1.95, VOR - 0.12)]);
/** Schaut Krümel nach und kommt bei Zwirn an: Dort ist der Fang, groß und über dem Text. Auch im Fallen bleibt Krümel im Bild. */
const folgtRutsch = (pos: V3, start: V3, ziel: V3): Blick['frame'] => (_, w, p, l) => {
  const k = w.regie.lage('krümel')!, s = k.station === 'arm' ? k.u : 0, da = TRÄGT(w), neben = (a: V3, b: { x: number; y: number; z: number }): V3 => [a[0] - b.x, a[1] - b.y, a[2] - b.z];
  const [x, y, z] = mischt(neben(start, aufKopf(PLÄTZE.auge)(w)), neben(ziel, da), smooth(0.2, 1, s));
  setze(p, pos); setze(l, [k.x + x, k.y + y, k.z + z]);
};
const rutschtMit: Blick = { free: true, ap: 0.4, frame: folgtRutsch(amKopf(-3.9, -0.95, 7.2), amKopf(-0.3, 1.25, 3.3), amKopf(0, -2, 6.9)), hochkant: folgtRutsch(amKopf(-4.6, -0.7, 7.6), amKopf(-0.3, 1.1, 2.7), amKopf(0, -1.4, 6.8)) };
const dieMütze: Kapitel = {
  id: '4', titel: 'Die Mütze', bild: 'bommeln', einstieg: 'Krümel sitzt auf dem Hügel.', lage: (w) => schneit(w, 13.2), vorlauf: 30,
  aufstellung: (w) => {
    w.regie.führe('zwirn', zwirn(w), ZWIRN_4);
    w.regie.bewege('krümel', KRÜMEL_4);
  },
  einstellungen: [
    { id: '4.1', dauer: 8, blick: fest(amKopf(-2.2, -1.5, 18), amKopf(0.5, -0.25, 4), [amKopf(-1.4, -1.5, 17), amKopf(1.1, 0.5, 4)]), figur: () => GESICHT, text: 'Zwirn sagt: „Der Hügel hat eine Mütze auf.“' },
    { id: '4.2', dauer: 6, beginn: (w) => w.regie.stelle('zwirn', 'zuckt'), blick: NAH, figur: zwirnGanz, textWenn: (w) => w.regie.ist('zwirn', 'zuckt') && w.time - w.regie.stand('zwirn')!.seit > 1.7, text: '„Na ja, es ist kalt.“' },
    { id: '4.3', dauer: 8, davor: 'blende', beginn: (w) => w.regie.stelle('krümel', 'bommel'), blick: fest(amKopf(4.7, 2.2, 7), amKopf(2.8, 1.65, 0), [amKopf(6, 5, 12), amKopf(1.85, 1.4, 0)]), figur: () => BOMMELN, text: 'Eine rote Bommel. Und eine gelbe … mit Beinen?' },
    { id: '4.4', dauer: 6, beginn: (w) => Object.assign(hügel(w), { auf: w.time + 0.5, blick: { x: 0, y: 1 } }), blick: fest(amKopf(-1.5, 0.9, 7), amKopf(-0.7, 1.52, 2.8)), figur: () => AUGE, text: null },
    { id: '4.5', dauer: 5.2, beginn: (w) => { w.regie.stelle('zwirn', 'fängt'); w.regie.stelle('krümel', 'rand'); }, blick: rutschtMit, figur: (w) => (w.regie.ist('krümel', 'arm') ? zwirnGanz(w) : null), text: null },
    { id: '4.6', dauer: 5, blick: ZU_ZWEIT, figur: zwirnGanz, text: 'Hoppla! „Krümel, da bist du ja!“' },
  ],
};
/* -------------------------------------------------------- Kapitel 5 */
const KRÜMEL_5: readonly Halt[] = [
  { name: 'arm', ort: TRÄGT, an: 'zwirn', haltung: 'baumelt' },
  // Nase an Nase, zu uns gedreht: Sein Gesicht gehört zum Witz.
  { name: 'hoch', ort: imArm(0.52, 0.42, 1.95), an: 'zwirn', dauer: 0.8, unterwegs: 'baumelt', haltung: 'baumelt' },
  { name: 'zurück', ort: TRÄGT, an: 'zwirn', dauer: 0.8, unterwegs: 'baumelt', haltung: 'baumelt' },
];
const ZWIRN_5: readonly Auftritt[] = [
  { name: 'steht', ort: vorKopf(0, VOR), schaut: vorKopf(0, 0), dort: { pose: 'beschaut', mood: 'froh', ...ARM }, bleibt: 1.4 },
  { name: 'verneigt', ort: vorKopf(0, VOR), schaut: vorKopf(0, 0), dort: { pose: 'verneigt', mood: 'froh', hold: 'lamm', note: 'bedankt sich beim Hügel' }, bleibt: 3.6 },
  { name: 'schaut', ort: vorKopf(0, VOR), schaut: vorKopf(0, 0), dort: { pose: 'beschaut', mood: 'staunt', ...ARM } },
  { name: 'gleich', ort: vorKopf(0, VOR), schaut: vorKopf(-3, 9), dort: { pose: 'beschaut', mood: 'froh', ...ARM }, bleibt: 0.8 },
  { name: 'geht', ort: vorKopf(-9, 7.6), schaut: vorKopf(-12, 8), tempo: 1.15, dort: { mood: 'froh', ...ARM }, unterwegs: { mood: 'froh', ...ARM } },
];
/**
 * Erst alle, dann heran an das Gesicht des Hügels: Das letzte Bild gehört seinem Zwinkern.
 * Zwei Einstellungen, die im selben Blick enden und beginnen, also ohne sichtbaren Schnitt. Bei weniger Bewegung steht jede still, die zweite schon nah.
 */
const ALLE = [[amKopf(-0.8, -0.8, 18.5), amKopf(-0.8, -1.05, 4)], [amKopf(-0.8, -0.9, 17), amKopf(-0.3, 0.5, 4)]] as const;
const rückt = (a: readonly [V3, V3], b: readonly [V3, V3]): Blick['frame'] => (u, _, p, l) => { const s = smooth(0, 0.46, u); setze(p, mischt(a[0], b[0], s)); setze(l, mischt(a[1], b[1], s)); };
const heran: Blick = {
  free: true, ap: 0.4,
  frame: rückt(ALLE[0], [amKopf(-0.6, 0.3, 12.2), amKopf(0, 0.3, 4)]),
  hochkant: rückt(ALLE[1], [amKopf(-0.6, 0.3, 14.5), amKopf(0, 0.5, 4)]),
};
const danke: Kapitel = {
  id: '5', titel: 'Danke, Hügel', bild: 'danke', einstieg: 'Zwirn hat Krümel gefunden.', lage: (w) => schneit(w, 13.6), vorlauf: 30,
  aufstellung: (w) => {
    w.regie.führe('zwirn', zwirn(w), ZWIRN_5);
    w.regie.bewege('krümel', KRÜMEL_5);
    // Wach ist er seit dem vorigen Kapitel.
    Object.assign(hügel(w), { auf: w.time - 60, blick: { x: 0, y: -0.6 } });
  },
  // Mit beiden Augen schaut er uns an.
  ablauf: (w) => { const h = hügel(w); if (h.schiebt > 0 && w.time > h.schiebt) h.blick = { x: 0, y: 0 }; },
  einstellungen: [
    { id: '5.1', dauer: 7, blick: fest(amKopf(-9, -0.6, 9.8), amKopf(0, -0.65, 5.2), [amKopf(-4.6, -0.9, 14.2), amKopf(0, -0.36, 5.5)]), figur: zwirnGanz, text: '„Alle da! Danke, Hügel“, sagt Zwirn.' },
    { id: '5.2', dauer: 5.5, beginn: (w) => Object.assign(hügel(w), { mäht: w.time + 0.6, rutscht: w.time + 0.6 }), blick: fest(amKopf(-1.4, 0.8, 13.5), amKopf(0.2, 0.26, 3.5), [amKopf(-1, 0.6, 14.5), amKopf(0.05, 0.85, 3.5)]), figur: () => GESICHT, textWenn: (w) => w.time > hügel(w).mäht + 0.35, text: 'Määäh!' },
    { id: '5.3', dauer: 10, beginn: (w) => w.regie.los('krümel', 'hoch'), blick: fest(amKopf(-2.5, -1.55, 5.5), amKopf(0, -2.1, 6.8), [amKopf(-2.7, -1.5, 5.5), amKopf(-0.05, -1.9, 6.7)]), figur: zwirnGanz, textWenn: (w) => w.regie.ist('krümel', 'hoch') && w.time - w.regie.stand('krümel')!.seit > 2.4, text: '„Krümel“, sagt Zwirn, „was hast du für eine tiefe Stimme!“' },
    { id: '5.4', dauer: 4, beginn: (w) => { w.regie.los('krümel', 'zurück'); w.regie.los('zwirn', 'gleich'); }, blick: fest(...ALLE[0], ALLE[1]), figur: () => GESICHT, text: null },
    { id: '5.4b', dauer: 5.6, beginn: (w) => Object.assign(hügel(w), { schiebt: w.time + 1.4, zwinkert: w.time + 3.2, hält: 1.1 }), blick: heran, figur: () => GESICHT, text: null },
  ],
};

export const hügelMäht: Folge = { id: 'hügel', titel: 'Der Hügel macht Mäh', bild: 'hügel', kapitel: [derHügel, woIst, boing, dieMütze, danke] };

import type * as THREE from 'three';
import { lerp, smooth } from '../core/math.ts';
import type { Blick } from '../regions/shots.ts';
import { FLOOR } from '../sim/fabrikmass.ts';
import type { Posten } from '../sim/workshop.ts';
import type { World } from '../sim/world.ts';
import type { Figur, Folge, Kapitel } from './typen.ts';

/** Folge 5, Drehbuch in docs/film/folge-5.md. Die Spielzeuge spielt sim/spielnacht.ts, Funzel führt die Werkstatt selbst (`führeWache`). */
type V3 = readonly [number, number, number];
type Stand = readonly [pos: V3, look: V3];
const setze = (p: THREE.Vector3, a: V3, b: V3, u: number): void => void p.set(lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u));
const sanft = (u: number): number => u * u * (3 - 2 * u);
/** Von `a` nach `b`, ohne `b` fest. Hochkant ein eigener Weg. */
const blick = (a: Stand, b: Stand = a, hochkant: Stand = a, bis: Stand = hochkant): Blick => ({
  free: true, ap: 0.4,
  frame: (u, _, p, l) => { setze(p, a[0], b[0], sanft(u)); setze(l, a[1], b[1], sanft(u)); },
  hochkant: (u, _, p, l) => { setze(p, hochkant[0], bis[0], sanft(u)); setze(l, hochkant[1], bis[1], sanft(u)); },
});
const [E, G] = FLOOR;
const teddy = (w: World): Figur => { const { x, y, z, ry } = w.workshop.spiel.haltung(0); return { x, y, z, hoch: 0.66, heading: ry }; };
const funzel = (w: World): Figur => { const { x, y, z, heading } = w.workshop.nachtwache; return { x, y, z, hoch: 1.15, heading }; };
const nacht = (stunde: number) => (w: World): void => {
  w.hour = stunde;
  w.events.auto = w.people.auto = false;
  w.workshop.spiel.frei = false;
  w.workshop.laterne = 1;
};
const köchin = (w: World) => w.workshop.elves.find((e) => e.name === 'Mandel')!;
/** Beide Gesichter: der Teddy auf dem Schoß und Mandel darüber */
const beide = (w: World): Figur => ({ ...teddy(w), hoch: 0.8 });

/* -------------------------------------------------------- Kapitel 1 */
const WACHE_1: readonly Posten[] = [
  { name: 'flur', floor: 0, x: -86, z: 68.9, schaut: Math.PI / 2 },
  { name: 'tür', floor: 0, x: -76.1, z: 69.2, schaut: 0.5, pose: 'leuchtet' },
];
const STOPP = 'Licht! Nachtwache Funzel kommt! Er darf nichts merken. Und alle: Stopp!';
const nochWach: Kapitel = {
  id: '1', titel: 'Noch wach', bild: 'teddy', einstieg: null, lage: nacht(22.8), vorlauf: 20,
  aufstellung: (w) => w.workshop.führeWache(WACHE_1),
  einstellungen: [
    { id: '1.1', dauer: 8, blick: blick([[-95.2, G + 1.9, 73.2], [-95, G + 1.8, 66]], [[-91.4, G + 2.1, 77.4], [-91.4, G + 2.2, 66]], [[-95.6, G + 1.9, 74.4], [-95.6, G + 1.8, 66]], [[-91, G + 2, 76.6], [-91, G + 2, 66]]), text: 'Es ist Nacht. Alle Wichtel schlafen. Alle?' },
    { id: '1.2', dauer: 9, davor: 'blende', beginn: (w) => w.workshop.spiel.start('wach'), blick: blick([[-77.95, E + 2.85, 68], [-78.15, E + 2.68, 65.6]]), figur: teddy, text: 'Der Teddy ist noch wach. Sein Regal ist so hart!' },
    { id: '1.3', dauer: 7.6, davor: 'blende', beginn: (w) => w.workshop.spiel.start('unten'), blick: blick([[-74, E + 0.6, 75.9], [-74, E + 0.4, 73.3]], [[-73.8, E + 0.9, 78], [-73.6, E + 0.45, 73.3]], [[-74.1, E + 0.6, 76.3], [-74, E + 0.4, 73.3]], [[-75.6, E + 1, 77.2], [-73.9, E + 0.4, 73.3]]), figur: teddy, text: 'Plopp! Da sind auch die anderen. Jetzt wird getanzt!' },
    { id: '1.4', dauer: 11, wenn: (w) => w.workshop.wache?.station === 'tür', frist: 6, ersatz: { text: STOPP }, blick: blick([[-73.6, E + 0.8, 76], [-74.85, E + 0.65, 71]], undefined, [[-73.2, E + 1, 76.8], [-74.85, E + 0.6, 71.8]]), figur: teddy, text: STOPP },
  ],
  ablauf: (w) => {
    const { spiel, wache } = w.workshop;
    if (spiel.station === 'tanz' && spiel.t > 0.5 && wache?.station === 'flur') w.workshop.losWache('tür');
  },
};

/* -------------------------------------------------------- Kapitel 2 */
const WACHE_2: readonly Posten[] = [
  { name: 'flur', floor: 0, x: -82, z: 72, schaut: Math.PI / 2 },
  { name: 'schaut', floor: 0, x: -74.8, z: 72, schaut: 0.1, pose: 'leuchtet' },
  { name: 'kreisel', floor: 0, x: -72.6, z: 72.3, schaut: 0.35, bleibt: 0.7 },
  { name: 'hm', floor: 0, x: -72.6, z: 72.3, schaut: 0.35, pose: 'kratzt', bleibt: 1.7 },
  { name: 'rückt', floor: 0, x: -72.6, z: 72.3, schaut: 0.2, pose: 'rückt', bleibt: 0.9 },
  { name: 'nickt', floor: 0, x: -72.6, z: 72.3, schaut: 0.5, pose: 'nickt', bleibt: 1.3 },
  { name: 'weg', floor: 0, x: -83, z: 72, schaut: -Math.PI / 2, tempo: 2.5 },
];
/** Alle nebeneinander; hochkant nur der Teddy auf dem Pferd und Funzel */
const FOTO = blick([[-74.1, E + 0.95, 77.9], [-74.1, E + 0.6, 73]], undefined, [[-75.3, E + 1, 77], [-75.2, E + 0.65, 73]]);
const keinerWackelt: Kapitel = {
  id: '2', titel: 'Keiner wackelt', bild: 'kreisel', einstieg: 'Nachts tanzen die Spielzeuge.', lage: nacht(23), vorlauf: 20,
  aufstellung: (w) => {
    const { spiel } = w.workshop;
    w.workshop.führeWache(WACHE_2);
    spiel.start('tanz');
    spiel.mal = 1;
  },
  einstellungen: [
    { id: '2.1', dauer: 7, blick: blick([[-75.2, E + 0.7, 76.9], [-74, E + 0.4, 73.3]], [[-72.8, E + 0.7, 76.9], [-74, E + 0.4, 73.3]]), figur: teddy, text: 'Funzel ist weg. Weiter geht’s! Hopp, hopp, hopp!' },
    { id: '2.2', dauer: 9.5, wenn: (w) => w.workshop.spiel.starr >= 0, frist: 4, ersatz: { text: 'Stopp! Und keiner wackelt. Auch du nicht!' }, blick: FOTO, figur: teddy, text: 'Stopp! Und keiner wackelt. Auch du nicht!' },
    { id: '2.3', dauer: 8, wenn: (w) => w.workshop.wache?.station === 'schaut' && w.workshop.wache.da, frist: 4, beginn: (w) => w.workshop.losWache('kreisel'), blick: blick([[-70.6, E + 1, 75.3], [-73.66, E + 0.6, 72.73]], undefined, [[-72, E + 0.9, 76], [-72.5, E + 0.6, 72.6]]), figur: funzel, text: null },
    { id: '2.4', dauer: 7, wenn: (w) => w.workshop.wache?.station !== 'schaut', blick: FOTO, figur: teddy, text: 'Er ist weg. Und alle: Plumps!', textWenn: (w) => w.workshop.spiel.plumps >= 0 },
  ],
  ablauf: (w, t) => {
    const { spiel, wache } = w.workshop;
    if (t > 6.3 && wache?.station === 'flur') w.workshop.losWache('schaut');
    if (wache?.station === 'rückt' && wache.da && spiel.gerade < 0) spiel.gerade = 0;
  },
};

/* -------------------------------------------------------- Kapitel 3 */
const FERN: readonly Posten[] = [{ name: 'flur', floor: 1, x: -92, z: 69, schaut: Math.PI / 2 }];
const weicherPlatz: Kapitel = {
  id: '3', titel: 'Ein weicher Platz', bild: 'lehnstuhl', einstieg: 'Die Spielzeuge haben getanzt.', lage: nacht(23.6), vorlauf: 20,
  aufstellung: (w) => {
    const { spiel } = w.workshop;
    w.workshop.führeWache(FERN);
    spiel.start('allein');
    spiel.hält = 'platz';
  },
  einstellungen: [
    { id: '3.1', dauer: 8, blick: blick([[-76.7, E + 0.5, 75.4], [-74.3, E + 0.35, 73.3]], [[-77.4, E + 0.5, 74.9], [-75.8, E + 0.3, 72.9]]), figur: teddy, text: 'Die anderen sind müde. Der Teddy sucht einen weichen Platz.' },
    { id: '3.2', dauer: 10, davor: 'blende', beginn: (w) => { w.workshop.spiel.start('küche'); w.workshop.spiel.hält = 'tür'; }, blick: blick([[-80.6, G + 1.7, 75.6], [-81.6, G + 0.9, 69]], [[-82.3, G + 0.7, 69.9], [-84, G + 0.38, 68.6]]), text: 'Hier ist es warm. Und es riecht nach Kakao.' },
    { id: '3.3', dauer: 10, davor: 'blende', wenn: (w) => köchin(w).asleep, frist: 12, beginn: (w) => w.workshop.spiel.vorDenSessel(), blick: blick([[-79.4, G + 0.35, 73], [-78.3, G + 0.35, 71.4]], [[-79.4, G + 0.35, 73], [-77.7, G + 0.75, 71.1]]), figur: teddy, text: 'Das ist Mandel, die Köchin. Sie sieht sehr weich aus.' },
    { id: '3.4', dauer: 9, davor: 'blende', beginn: (w) => { w.workshop.spiel.start('schoß'); w.workshop.spiel.augen = 0; }, blick: blick([[-78.5, G + 0.45, 73.6], [-77.25, G + 0.8, 71.2]]), figur: beide, text: 'Hier ist es weich. Hier bleibt er.' },
  ],
  ablauf: (w, t) => { if (t > 5.4 && w.workshop.spiel.hält === 'platz') w.workshop.spiel.hält = 'band'; },
};

/* -------------------------------------------------------- Kapitel 4 */
const WACHE_4: readonly Posten[] = [
  { name: 'flur', floor: 1, x: -90, z: 68.9, schaut: Math.PI / 2 },
  { name: 'küche', floor: 1, x: -79.4, z: 69.3, schaut: 0.5, pose: 'pst' },
];
/** Wann in dieser Filmwelt 4.3 und 4.4 begonnen haben */
const klein = new WeakMap<World, number>(), müde = new WeakMap<World, number>();
const seit = (m: WeakMap<World, number>, w: World): number => w.time - (m.get(w) ?? w.time);
/** Funzel ganz, daneben Mandel mit dem Teddy */
const ZU_ZWEIT = blick([[-78.4, G + 0.9, 74.2], [-78.15, G + 0.65, 70.3]], undefined, [[-76.5, G + 0.95, 75], [-78, G + 0.7, 70.6]]);
const pst: Kapitel = {
  id: '4', titel: 'Pst', bild: 'laterne', einstieg: 'Der Teddy hat einen weichen Platz gefunden.', lage: nacht(0.2), vorlauf: 20,
  aufstellung: (w) => {
    const { spiel } = w.workshop;
    w.workshop.führeWache(WACHE_4);
    spiel.start('schoß');
    spiel.t = 10;
    spiel.augen = 0.55;
  },
  einstellungen: [
    { id: '4.1', dauer: 7, blick: blick([[-78.2, G + 0.6, 72.9], [-77.24, G + 0.8, 71.3]]), figur: teddy, text: 'Oh, da ist wieder Licht. Funzel kommt!' },
    { id: '4.2', dauer: 11, wenn: (w) => w.workshop.nachtwache.pose === 'pst', frist: 6, ersatz: { text: 'Und wer macht jetzt Stopp? Funzel! Pst …' }, blick: ZU_ZWEIT, figur: funzel, text: 'Und wer macht jetzt Stopp? Funzel! Pst …' },
    { id: '4.3', dauer: 9, beginn: (w) => void klein.set(w, w.time), blick: ZU_ZWEIT, figur: funzel, text: 'Er macht das Licht ganz klein. Ganz leise.' },
    { id: '4.4', dauer: 12, beginn: (w) => void müde.set(w, w.time), blick: blick([[-78, G + 0.7, 72.5], [-77.24, G + 0.82, 71.3]]), figur: teddy, text: 'Jetzt hat der Teddy einen weichen Platz. Du auch.' },
  ],
  ablauf: (w, t) => {
    const { workshop } = w, { wache, nachtwache, spiel } = workshop;
    if (t > 0.3 && wache?.station === 'flur') workshop.losWache('küche');
    // Halb eingenickt, dann reißt ihm der Schein die Augen auf. Zuletzt fallen sie ganz langsam zu.
    spiel.augen = müde.has(w) ? smooth(3.5, 8, seit(müde, w)) : 0.55 * (1 - smooth(-85.5, -84.3, nachtwache.x));
    workshop.laterne = 1 - smooth(1, 6.5, seit(klein, w));
  },
};

export const stopptanz: Folge = { id: 'stopp', titel: 'Stopp!', bild: 'teddy', kapitel: [nochWach, keinerWackelt, weicherPlatz, pst] };

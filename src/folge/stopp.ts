import type * as THREE from 'three';
import { TAU, lerp, smooth } from '../core/math.ts';
import type { Blick } from '../regions/shots.ts';
import { FLOOR } from '../sim/fabrikmass.ts';
import { SCHLAG } from '../sim/spielnacht.ts';
import type { Posten } from '../sim/workshop.ts';
import type { World } from '../sim/world.ts';
import type { Figur, Folge, Kapitel } from './typen.ts';

/** Folge 5, Drehbuch in docs/film/folge-5.md. Die Spielzeuge spielt sim/spielnacht.ts, Funzel führt die Werkstatt selbst (`führeWache`). */
type V3 = readonly [number, number, number];
type Stand = readonly [pos: V3, look: V3];
const setze = (p: THREE.Vector3, a: V3, b: V3, u: number): void => void p.set(lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u));
const sanft = (u: number): number => u * u * (3 - 2 * u);
/** Von `a` nach `b`, ohne `b` fest. Hochkant ein eigener Weg. `gang`: wann auf dem Weg was zu sehen ist */
const blick = (a: Stand, b: Stand = a, hochkant: Stand = a, bis: Stand = hochkant, gang = sanft): Blick => ({
  free: true, ap: 0.4,
  frame: (u, _, p, l) => { setze(p, a[0], b[0], gang(u)); setze(l, a[1], b[1], gang(u)); },
  hochkant: (u, _, p, l) => { setze(p, hochkant[0], bis[0], gang(u)); setze(l, hochkant[1], bis[1], gang(u)); },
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
  { name: 'flur', floor: 0, x: -90.5, z: 68.9, schaut: Math.PI / 2 },
  { name: 'tür', floor: 0, x: -78, z: 69.2, schaut: 0.8, pose: 'leuchtet' },
];
const LICHT = 'Licht! Nachtwache Funzel kommt! Er darf nichts merken.', STOPP = 'Stopp! Alle sind ganz still.';
/** Tanzzeiten, zu denen sie das Licht bemerken: Dann steht jeder am schiefsten und fast am Boden. */
const STILL_1 = (TAU * 10.5 + 1.25) / SCHLAG, STILL_2 = (TAU * 15 + 1.25) / SCHLAG;
/** Tanz, Licht und „Stopp!“ in einem einzigen Bild: Vorn die fünf, hinten die Tür. Beim „Stopp!“ steht auch die Kamera still. */
const TANZBILD = blick([[-69.95, E + 1.95, 75.8], [-75, E + 0.5, 72.65]], undefined, [[-70.75, E + 1.7, 75.2], [-74.6, E + 0.6, 72.72]]);
const nochWach: Kapitel = {
  id: '1', titel: 'Noch wach', bild: 'teddy', einstieg: null, lage: nacht(22.8), vorlauf: 20,
  aufstellung: (w) => w.workshop.führeWache(WACHE_1),
  einstellungen: [
    { id: '1.1', dauer: 8, blick: blick([[-95.2, G + 1.9, 73.2], [-95, G + 1.8, 66]], [[-91.4, G + 2.1, 77.4], [-91.4, G + 2.2, 66]], [[-95.6, G + 1.9, 74.4], [-95.6, G + 1.8, 66]], [[-91, G + 2, 76.6], [-91, G + 2, 66]]), text: 'Es ist Nacht. Alle Wichtel schlafen. Alle?' },
    { id: '1.2', dauer: 9, davor: 'blende', beginn: (w) => w.workshop.spiel.start('wach'), blick: blick([[-77.95, E + 2.85, 68], [-78.15, E + 2.68, 65.6]]), figur: teddy, text: 'Der Teddy ist noch wach. Sein Regal ist so hart!' },
    { id: '1.3', dauer: 7.6, davor: 'blende', beginn: (w) => { w.workshop.spiel.start('unten'); w.workshop.spiel.stoppBei = STILL_1; }, blick: blick([[-74, E + 0.6, 75.9], [-74, E + 0.4, 73.3]], [[-74, E + 0.9, 78], [-74, E + 0.45, 73.3]], [[-71.05, E + 1.45, 75.1], [-74.6, E + 0.15, 73]], [[-70.75, E + 1.7, 75.2], [-74.6, E + 0.6, 72.72]]), figur: teddy, text: 'Plopp! Da sind auch die anderen. Jetzt wird getanzt!' },
    // Der Schein wächst hinter ihnen, während sie noch tanzen: Das Kind weiß es eher als sie. 1.5 hat denselben Blick, es gibt keinen Schnitt.
    { id: '1.4', dauer: 9, bis: (w) => w.workshop.spiel.starr >= 0, wenn: (w) => w.workshop.wache?.station === 'tür', frist: 6, ersatz: { text: LICHT }, blick: TANZBILD, figur: teddy, text: LICHT },
    { id: '1.5', dauer: 8, wenn: (w) => w.workshop.spiel.starr >= 0, frist: 4, ersatz: { text: STOPP }, blick: TANZBILD, figur: teddy, text: STOPP },
  ],
  ablauf: (w) => {
    const { spiel, wache } = w.workshop;
    if (spiel.station === 'tanz' && spiel.t > 0.9 && wache?.station === 'flur') w.workshop.losWache('tür');
  },
};

/* -------------------------------------------------------- Kapitel 2 */
const WACHE_2: readonly Posten[] = [
  { name: 'flur', floor: 0, x: -87, z: 72, schaut: Math.PI / 2 },
  { name: 'schaut', floor: 0, x: -75.5, z: 71.95, schaut: 0.4, pose: 'leuchtet' },
  { name: 'kreisel', floor: 0, x: -73.1, z: 73.5, schaut: 0.35, bleibt: 0.7 },
  { name: 'hm', floor: 0, x: -73.1, z: 73.5, schaut: 0.35, pose: 'kratzt', bleibt: 1.7 },
  { name: 'rückt', floor: 0, x: -73.1, z: 73.5, schaut: 0.2, pose: 'rückt', bleibt: 0.9 },
  { name: 'nickt', floor: 0, x: -73.1, z: 73.5, schaut: 0.5, pose: 'nickt', bleibt: 1.3 },
  { name: 'weg', floor: 0, x: -87, z: 72, schaut: -Math.PI / 2, tempo: 2.5 },
];
/** Der Turm und die Tür, durch die Funzel kommt; nach dem „Stopp!“ steht er daneben */
const TURMBILD = blick([[-72.7, E + 1.45, 77], [-75.1, E + 0.72, 73]], undefined, [[-74, E + 1.4, 76.8], [-75.75, E + 0.75, 72.8]]);
/** Dicht vor allen fünf. Erst der ganze Turm, dann senkt sich der Blick mit ihm auf den Boden. */
const PLUMPS = blick([[-71.3, E + 1.6, 75.85], [-74.65, E + 0.5, 73.2]], [[-71.3, E + 1.6, 75.85], [-74.5, E + 0.2, 73.2]],
  [[-72.15, E + 1.5, 75.3], [-74.98, E + 0.38, 73.3]], [[-71.95, E + 1.55, 75.38], [-74.7, E - 0.06, 73.2]], (u) => smooth(0.2, 0.45, u));
const keinerWackelt: Kapitel = {
  id: '2', titel: 'Keiner wackelt', bild: 'kreisel', einstieg: 'Nachts tanzen die Spielzeuge.', lage: nacht(23), vorlauf: 20,
  aufstellung: (w) => {
    const { spiel } = w.workshop;
    w.workshop.führeWache(WACHE_2);
    spiel.mal = 1;
    spiel.start('tanz');
    spiel.stoppBei = STILL_2;
  },
  einstellungen: [
    { id: '2.1', dauer: 4.2, blick: blick([[-75.1, E + 1.3, 77.6], [-74.9, E + 0.7, 73.3]], [[-73.8, E + 1.4, 77.6], [-75, E + 0.8, 73.3]], [[-74.8, E + 1.15, 76.6], [-74.3, E + 0.5, 73.2]], [[-75, E + 1.15, 76.7], [-75.5, E + 0.66, 73.2]], (u) => smooth(0.12, 0.5, u)), figur: teddy, text: 'Funzel ist weg. Weiter geht’s! Hopp, hopp, hopp!' },
    // Wieder ein einziges Bild: Der Turm schwankt, das Licht kommt, und dann hält alles an.
    { id: '2.2', dauer: 11, blick: TURMBILD, figur: teddy, text: 'Stopp! Und keiner wackelt. Auch du nicht!', textWenn: (w) => w.workshop.spiel.starr >= 0 },
    { id: '2.3', dauer: 8, wenn: (w) => w.workshop.wache?.station === 'schaut' && w.workshop.wache.da, frist: 4, beginn: (w) => w.workshop.losWache('kreisel'), blick: blick([[-71.2, E + 1.15, 77.6], [-73.35, E + 0.66, 73.6]], undefined, [[-72, E + 1.05, 77], [-73.1, E + 0.5, 73.7]]), figur: (w) => (w.workshop.wache?.station === 'weg' ? null : funzel(w)), text: null },
    { id: '2.4', dauer: 6.5, wenn: (w) => w.workshop.wache?.station !== 'schaut', blick: PLUMPS, figur: teddy, text: 'Er ist weg. Und alle: Plumps!' },
  ],
  ablauf: (w, t) => {
    const { spiel, wache } = w.workshop;
    if (t > 2.4 && wache?.station === 'flur') w.workshop.losWache('schaut');
    if (wache?.station === 'rückt' && wache.da && spiel.gerade < 0) spiel.gerade = 0;
  },
};

/* -------------------------------------------------------- Kapitel 3 */
/** Der Teddy, wie er sitzt und wie er losgeht. Von der Seite des Bands, sonst steht das müde Schaukelpferd vor ihm. Die Kamera wartet auf ihn. */
const MÜDE: Stand = [[-76.9, E + 0.7, 71.6], [-74.2, E + 0.38, 73]], LOS: Stand = [[-78.5, E + 0.6, 71.7], [-76.2, E + 0.38, 72.6]];
const FERN: readonly Posten[] = [{ name: 'oben', floor: 3, x: -92, z: 68.9, schaut: Math.PI / 2 }];
const weicherPlatz: Kapitel = {
  id: '3', titel: 'Ein weicher Platz', bild: 'lehnstuhl', einstieg: 'Die Spielzeuge haben getanzt.', lage: nacht(23.6), vorlauf: 20,
  aufstellung: (w) => {
    const { spiel } = w.workshop;
    w.workshop.führeWache(FERN);
    spiel.start('allein');
    spiel.hält = 'platz';
  },
  einstellungen: [
    { id: '3.1', dauer: 8, blick: blick(MÜDE, LOS, MÜDE, LOS, (u) => smooth(0.68, 1, u)), figur: teddy, text: 'Die anderen sind müde. Der Teddy sucht einen weichen Platz.' },
    // Erst, was warm ist und duftet, dann, wer da staunt
    { id: '3.2', dauer: 10, davor: 'blende', beginn: (w) => { w.workshop.spiel.start('küche'); w.workshop.spiel.hält = 'tür'; }, blick: blick([[-80.4, G + 1.15, 72.2], [-79.1, G + 0.95, 66.8]], [[-82.2, G + 0.6, 69.6], [-84, G + 0.38, 68.6]], [[-79.6, G + 1.15, 71.8], [-78.55, G + 0.95, 66.8]], [[-82.1, G + 0.6, 69.6], [-84, G + 0.35, 68.6]], (u) => smooth(0.3, 0.62, u)), ruhig: 1, text: 'Hier ist es warm. Und es riecht nach Kakao.' },
    { id: '3.3', dauer: 10, davor: 'blende', wenn: (w) => köchin(w).asleep, frist: 12, beginn: (w) => w.workshop.spiel.vorDenSessel(), blick: blick([[-77, G + 1.05, 75.3], [-77.85, G + 0.76, 71.2]], [[-76.95, G + 1.05, 74.9], [-77.75, G + 0.8, 71.2]], [[-77, G + 1.05, 75.2], [-77.78, G + 0.72, 71.2]], [[-77, G + 1.05, 75], [-77.75, G + 0.74, 71.2]]), figur: teddy, text: 'Das ist Mandel, die Köchin. Sie sieht sehr weich aus.' },
    { id: '3.4', dauer: 9, davor: 'blende', beginn: (w) => { w.workshop.spiel.start('schoß'); w.workshop.spiel.augen = 0; }, blick: blick([[-77.85, G + 1.2, 74], [-77.4, G + 0.88, 71.1]]), figur: beide, text: 'Hier ist es weich. Hier bleibt er.' },
  ],
  ablauf: (w, t) => { if (t > 5.4 && w.workshop.spiel.hält === 'platz') w.workshop.spiel.hält = 'band'; },
};

/* -------------------------------------------------------- Kapitel 4 */
const WACHE_4: readonly Posten[] = [
  { name: 'flur', floor: 1, x: -90, z: 68.9, schaut: Math.PI / 2 },
  { name: 'küche', floor: 1, x: -78.72, z: 69.3, schaut: 1.05, pose: 'pst' },
];
/** Wann in dieser Filmwelt 4.3 und 4.4 begonnen haben */
const klein = new WeakMap<World, number>(), müde = new WeakMap<World, number>();
const seit = (m: WeakMap<World, number>, w: World): number => w.time - (m.get(w) ?? w.time);
/** Funzel, wie er hereinkommt und anhält, daneben Mandel mit dem Teddy. Alle drei bleiben im Bild, breit und hochkant. */
const ZU_DRITT: Stand = [[-78, G + 1.05, 74.75], [-77.95, G + 0.8, 70.3]], ZU_DRITT_HOCH: Stand = [[-77.75, G + 1.1, 75.5], [-77.82, G + 0.62, 70.3]];
const pst: Kapitel = {
  id: '4', titel: 'Pst', bild: 'laterne', einstieg: 'Der Teddy hat einen weichen Platz gefunden.', lage: nacht(0.2), vorlauf: 20,
  aufstellung: (w) => {
    const { spiel } = w.workshop;
    w.workshop.führeWache(WACHE_4);
    spiel.start('schoß');
    spiel.t = 10;
    spiel.augen = 1;
  },
  einstellungen: [
    { id: '4.1', dauer: 6.7, blick: blick([[-77.1, G + 1, 73.8], [-77.45, G + 0.98, 71.1]]), figur: teddy, text: 'Oh, da ist wieder Licht. Funzel kommt!', textWenn: (w) => w.workshop.nachtwache.x > -87.5 },
    { id: '4.2', dauer: 11, wenn: (w) => w.workshop.nachtwache.x > -81.4, frist: 6, ersatz: { text: 'Und wer macht jetzt Stopp? Funzel! Pst …' }, blick: blick(ZU_DRITT, undefined, ZU_DRITT_HOCH), figur: funzel, text: 'Und wer macht jetzt Stopp? Funzel! Pst …' },
    { id: '4.3', dauer: 9, beginn: (w) => void klein.set(w, w.time), blick: blick(ZU_DRITT, undefined, ZU_DRITT_HOCH), figur: funzel, text: 'Er macht das Licht ganz klein. Ganz leise.' },
    { id: '4.4', dauer: 12, beginn: (w) => { müde.set(w, w.time); w.workshop.nachtwache.pose = 'steh'; }, blick: blick([[-77.85, G + 1.1, 73.8], [-77.42, G + 0.98, 71.1]]), figur: teddy, text: 'Jetzt hat der Teddy einen weichen Platz. Du auch.', textWenn: (w) => w.workshop.spiel.augen! > 0.05 },
  ],
  ablauf: (w, t) => {
    const { workshop } = w, { wache, nachtwache, spiel } = workshop;
    if (t > 2.3 && wache?.station === 'flur') workshop.losWache('küche');
    // Eingenickt, dann reißt ihm der Schein die Augen auf. Zuletzt werden sie erst schwer, dann fallen sie zu: lange halb zu wirkt er streng.
    spiel.augen = müde.has(w) ? 0.08 * smooth(3.5, 4.5, seit(müde, w)) + 0.92 * smooth(6.8, 8, seit(müde, w)) : 1 - smooth(-85.5, -84.8, nachtwache.x);
    workshop.laterne = 1 - smooth(1, 6.5, seit(klein, w));
  },
};

export const stopptanz: Folge = { id: 'stopp', titel: 'Stopp!', bild: 'teddy', kapitel: [nochWach, keinerWackelt, weicherPlatz, pst] };

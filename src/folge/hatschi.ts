import type * as THREE from 'three';
import { lerp, smooth } from '../core/math.ts';
import { böe, filmfahrt, imBoot, imRumpf } from '../regions/harzmeer/fahrplan.ts';
import { KISTE, RUDER, anBord } from '../regions/harzmeer/mitfahren.ts';
import { life as kante } from '../regions/harzmeer/kante/life.ts';
import { NEST } from '../regions/harzmeer/kante/masse.ts';
import { WACH, tuchAmNest, type Maustun } from '../regions/harzmeer/kante/mausfilm.ts';
import { platschen } from '../regions/harzmeer/platsch.ts';
import { SCHUB, SÜDRAND, katzennase, type Katzentun } from '../regions/klemmenau/katzenwarte/schnupfen.ts';
import type { Blick } from '../regions/shots.ts';
import type { Hold, Pose } from '../sim/people.ts';
import { gerade, type Halt, type Lage } from '../sim/regie.ts';
import type { World } from '../sim/world.ts';
import { SEA } from '../world/table/shapes.ts';
import type { Figur, Folge, Kapitel } from './typen.ts';

/**
 * Folge 2, Drehbuch in docs/film/folge-2.md. Die Regie führt Katze, Tuch, Maus und Socke; wie sie dabei aussehen, steht in
 * katzenwarte/schnupfen.ts, view/taschentuch.ts und harzmeer/kante/mausfilm.ts. Das Boot fährt auf `filmfahrt`.
 */
type V3 = readonly [number, number, number];
type Stand = readonly [pos: V3, look: V3];
const setze = (p: THREE.Vector3, a: V3, b: V3, u: number): void => void p.set(lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u));
const sanft = (u: number): number => u * u * (3 - 2 * u);
/** Von `a` nach `b`, ohne `b` fest. Hochkant ein eigener Weg. `gang`: wie weit nach welchem Anteil der Dauer */
const blick = (a: Stand, b: Stand = a, hochkant: Stand = a, bis: Stand = hochkant, gang = sanft): Blick => ({
  free: true, ap: 0.4,
  frame: (u, _, p, l) => { setze(p, a[0], b[0], gang(u)); setze(l, a[1], b[1], gang(u)); },
  hochkant: (u, _, p, l) => { setze(p, hochkant[0], bis[0], gang(u)); setze(l, hochkant[1], bis[1], gang(u)); },
});
/** Uhr im ersten Bild. Nichts Seltenes kommt dazwischen. */
const klar = (stunde: number, vorlauf: number) => (w: World): void => {
  w.hour = stunde - (vorlauf * 24) / 660;
  w.events.auto = w.people.auto = false;
  w.weather.auto = false;
  w.weather.set('klar', 1e9);
};

/* ----------------------------------------------------------- Katze */
/** Sie sitzt immer am selben Platz. Was sie dort tut, ruft das Drehbuch. */
const KATZE: readonly Halt[] = (['kitzelt', 'holt Luft mit Flocke', 'niest', 'schaut'] as const satisfies readonly Katzentun[]).map((tun) => ({ name: tun, ort: () => SÜDRAND, haltung: tun }));
const katze = (tun: Katzentun) => (w: World): void => w.regie.stelle('katze', tun);
/** Kinn bis Ohren */
const KOPF: Figur = { x: SÜDRAND.x, y: SÜDRAND.y + 13, z: SÜDRAND.z - 3, hoch: 14 };
const GANZ: Figur = { x: SÜDRAND.x, y: SÜDRAND.y, z: SÜDRAND.z - 3, hoch: 27 };
/** Der Wind vom Nieser läuft als Reihe von Ringen über das Meer, vom Ufer auf uns zu. */
const windÜbersMeer = (w: World): void => {
  for (let i = 0; i < 7; i++) platschen(w, { x: SÜDRAND.x - 3 * i + (i % 2 ? 5 : -5), y: SEA.level, z: 203 - i * 6 }, w.time + 0.35 + i * 0.32);
};

/* --------------------------------------------------------- Swantje */
const swantje = (w: World) => w.people.list.find((p) => p.name === 'Fährfrau Swantje')!;
/** Sie steht auf ihrer Kiste am Ruder, `ry` dreht sie gegenüber dem Bug. */
function swantjeTut(w: World, pose: Pose, hold: Hold = '', ry = 0): void {
  const p = swantje(w);
  p.day = null;
  w.people.übernimm(p, anBord(w.people, p, { at: [RUDER.at[0], RUDER.at[1] + KISTE, RUDER.at[2]], ry }, pose, () => false, imRumpf));
  p.hold = hold;
}
const swantjeGanz = (w: World): Figur => { const { x, y, z, heading } = swantje(w); return { x, y, z, hoch: 1.4, heading }; };
/** Platz im Boot in Tischkoordinaten */
const amBoot = (w: World, at: V3): V3 => { const l = imBoot(w, { at, ry: 0 }); return [l.x, l.y, l.z]; };
const zwischen = (a: V3, b: V3, u: number): V3 => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
/** Fährt mit dem Boot mit, dabei von `a` nach `b` */
const amBootEntlang = (a: Stand, b: Stand, hochkant: Stand, bis: Stand, gang = sanft): Blick => ({
  free: true, ap: 0.4,
  frame: (u, w, p, l) => { p.set(...amBoot(w, zwischen(a[0], b[0], gang(u)))); l.set(...amBoot(w, zwischen(a[1], b[1], gang(u)))); },
  hochkant: (u, w, p, l) => { p.set(...amBoot(w, zwischen(hochkant[0], bis[0], gang(u)))); l.set(...amBoot(w, zwischen(hochkant[1], bis[1], gang(u)))); },
});
/** Fest am Boot, fährt also mit */
const mitBoot = (pos: V3, look: V3, hochkant: Stand = [pos, look]): Blick => amBootEntlang([pos, look], [pos, look], hochkant, hochkant);

/* -------------------------------------------------------- Kapitel 1 */
const { x: X } = SÜDRAND;
const VORLAUF = 30;
const VOR_IHR: Stand = [[X, 12, 210], [X, 11.5, 246]], VOR_IHR_HOCH: Stand = [[X, 12.5, 201], [X, 11, 246]];
/** Vom Meer aus: Wellen vorn, sie dahinter */
const WEIT: Stand = [[X - 5, 1.2, 172], [X, 5.5, 246]], WEIT_HOCH: Stand = [[X - 3, 3, 160], [X, 4, 246]];
const haaa: Kapitel = {
  id: '1', titel: 'Haaa …', bild: 'nase', einstieg: null, lage: klar(9.8, VORLAUF), vorlauf: VORLAUF,
  aufstellung: (w) => {
    w.regie.bewege('katze', KATZE);
    filmfahrt(w, 'hin');
    swantjeTut(w, 'arbeit');
  },
  einstellungen: [
    { id: '1.1', dauer: 8, blick: { ...blick([[X + 0.6, 13.9, 236.5], [X + 0.05, 14.35, 246]]), fov: [19, 24] }, text: 'Auf einer Nase sitzt eine Flocke. Wem gehört die Nase?' },
    { id: '1.2', dauer: 7, blick: blick([[X, 13.5, 224], [X, 13.5, 246]], WEIT, [[X, 14, 218], [X, 13, 246]], WEIT_HOCH), figur: () => GANZ, text: 'Der Katze! Oh, das kitzelt …' },
    { id: '1.3', dauer: 6, beginn: katze('holt Luft mit Flocke'), blick: blick(VOR_IHR, VOR_IHR, VOR_IHR_HOCH), figur: () => KOPF, text: 'Haaa … haaa …' },
    { id: '1.4', dauer: 7, beginn: (w) => { katze('niest')(w); windÜbersMeer(w); }, blick: blick(VOR_IHR, WEIT, VOR_IHR_HOCH, WEIT_HOCH, (u) => smooth(0.06, 0.27, u)), figur: () => GANZ, text: 'Hatschi! Gesundheit, Katze!' },
    { id: '1.5', dauer: 8, davor: 'blende', beginn: (w) => { katze('schaut')(w); swantjeTut(w, 'steh', 'taschentuch', -2.1); }, blick: { ...mitBoot([-1.75, 1.5, -5.2], [-1.7, 1.75, 0], [[-0.75, 1.5, -6.2], [-1.02, 1.75, 0]]), fov: [30, 40] }, figur: swantjeGanz, text: 'Fährfrau Swantje hat ein Taschentuch. Es ist ein bisschen klein.' },
  ],
};

/* ------------------------------------------------------ Tuch und Maus */
const boot = (w: World) => imBoot(w, { at: [0, 0, 0], ry: 0 });
const maus = (name: string, haltung: Maustun, mehr: Partial<Halt> = {}): Halt => ({ name, ort: tuchAmNest, haltung, ...mehr });
/** Aus dem Nest unter dem Dach hervor, hoch über das Wasser und von oben an den Mast */
const HIN: Halt = { name: 'segel', ort: boot, haltung: 'segel', dauer: 6.5, unterwegs: 'zum Segel', bahn: (u, von, nach) => {
  const e = sanft(u), g = gerade(e, von, nach);
  return { ...g, x: g.x + 2.5 * Math.sin(Math.PI * e), y: g.y + 7 * Math.sin(Math.PI * Math.max(0, e - 0.06) / 0.94) };
} };
const TUCH_AB_NEST: readonly Halt[] = [{ name: 'decke', ort: tuchAmNest, haltung: 'Decke' }, { name: 'pfoten', ort: tuchAmNest, haltung: 'in den Pfoten' }, HIN];
const NEST_NAH = blick([[56.2, -3.1, 81], [58.5, -3.5, 75]], undefined, [[55.7, -2.9, 84.8], [58, -3.6, 75]]);
const MAUS: Figur = { x: NEST[0] - 1.6, y: NEST[1] + 0.2, z: NEST[2] + 0.6, hoch: 3 };

/** Beim Nest geht gerade niemand vorbei: Vor der Maus soll keiner stehen. */
const stegFrei = (w: World): void => { for (const p of w.people.list) if (KANTE.includes(p.name)) Object.assign(p, { script: null, day: null, visible: false }); };
const KANTE: readonly string[] = kante.people!.map((p) => p.name);

/* -------------------------------------------------------- Kapitel 2 */
const MAUS_2: readonly Halt[] = [
  maus('schläft', 'schläft'),
  // Erst nach der Blende weht es herein.
  maus('träumt', 'schläft', { bleibt: 1.3 }), maus('geweckt', 'geweckt'), maus('überlegt', 'überlegt'),
  maus('will', 'entschließt sich', { bleibt: 3.8 }), maus('gibt', 'hält das Tuch', { bleibt: 1.2, beginn: (w) => w.regie.stelle('tuch', 'pfoten') }), maus('schaut nach', 'schaut', { beginn: (w) => w.regie.los('tuch', 'segel') }),
];
/** Ist sie wach? Erst dann verrät der Satz, wer da wohnt. */
const mausWach = (w: World): boolean => { const l = w.regie.lage('nachbarin')!; return l.haltung === 'geweckt' && w.time - l.seit > WACH + 0.2; };
const niestGleich = (name: string, luft: number): readonly Halt[] => [{ name, ort: () => SÜDRAND, haltung: 'holt Luft', bleibt: luft }, { name: `${name}: Nieser`, ort: () => SÜDRAND, haltung: 'niest' }];
const werWohntDa: Kapitel = {
  id: '2', titel: 'Wer wohnt da?', bild: 'zelt', einstieg: 'Die Katze hat Schnupfen.', lage: klar(15.1, VORLAUF), vorlauf: VORLAUF,
  aufstellung: (w) => {
    w.regie.bewege('katze', [...niestGleich('erst', 2.7), ...niestGleich('dann', 1.9)]);
    stegFrei(w);
    w.regie.bewege('nachbarin', MAUS_2);
    w.regie.bewege('tuch', TUCH_AB_NEST);
    filmfahrt(w, 'hin');
    swantjeTut(w, 'arbeit');
  },
  einstellungen: [
    { id: '2.1', dauer: 8, blick: blick([[X + 15, 13.5, 219], [X, 12.5, 243]], [[X + 11, 9, 212], [74, -1, 110]], [[X + 13, 14.5, 209], [X, 12, 243]], [[X + 10, 10, 206], [76, -1, 110]], (u) => smooth(0.44, 0.72, u)), ruhig: 0, text: 'Haaa … hatschi! Der Nieser saust davon.' },
    { id: '2.2', dauer: 7, davor: 'blende', beginn: (w) => { böe(w); swantjeTut(w, 'festhalten'); }, blick: mitBoot([-1.5, 1.9, 3.4], [-0.3, 1.35, -1.6], [[-1.4, 2.1, 4.6], [-0.55, 1.35, -1.5]]), figur: swantjeGanz, text: 'Über das Meer! Halt dich fest, Swantje!' },
    { id: '2.3', dauer: 7, davor: 'blende', beginn: (w) => w.regie.stelle('nachbarin', 'träumt'), blick: blick([[56.4, -3.1, 84.6], [58.7, -3.7, 75]], undefined, [[56.4, -2.8, 87.5], [58.5, -3.7, 75]]), figur: () => MAUS, text: 'Oh, da wohnt jemand. Es ist die Maus!', textWenn: mausWach },
    { id: '2.3a', dauer: 3.2, beginn: (w) => w.regie.stelle('katze', 'dann'), blick: blick(VOR_IHR, undefined, VOR_IHR_HOCH), figur: () => KOPF, text: null },
    { id: '2.4', dauer: 8, beginn: (w) => w.regie.stelle('nachbarin', 'überlegt'), blick: NEST_NAH, figur: () => MAUS, text: 'Die Katze braucht ein großes Taschentuch. Siehst du eins?' },
    { id: '2.5', dauer: 5.6, beginn: (w) => { filmfahrt(w, 'hin'); w.regie.stelle('nachbarin', 'will'); }, blick: blick([[56.6, -2.7, 82.6], [58.4, -3.5, 75]], undefined, [[56, -2.6, 86], [58.2, -3.6, 75]]), figur: () => MAUS, text: 'Das bekommt die Katze!' },
    { id: '2.6', dauer: 5.5, blick: { ...blick([[60.4, -1.95, 71.6], [61.7, -3.1, 82]], undefined, [[60.2, -1.95, 71.6], [62.6, -3, 82]]), fov: [40, 54] }, text: 'Huiii!' },
  ],
};

/** Stationen der Katze: was sie nacheinander tut, mit Dauer. Ohne Dauer wartet sie, bis das Drehbuch ruft. */
const katzenplan = (...plan: readonly (readonly [Katzentun, number?])[]): readonly Halt[] => plan.map(([tun, bleibt]) => ({ name: tun, ort: () => SÜDRAND, haltung: tun, bleibt }));

/* ------------------------------------------------- Tuch über das Meer */
/** Sekunden seit dem Losreißen: Bis HERAN fliegt es zu ihr und schwebt dann. Bei SOG holen alle Luft, da zieht es bis FAST_DA vor die Nase. Landen darf es erst im nächsten Kapitel. */
const FLUG = 22.5, HERAN = 8.5, SOG = 14.5, FAST_DA = 17.8;
/** Neben ihrem Kopf, bis alle Luft holen, dann vor der Nase */
const NEBEN_IHR = [-11.5, 0.5, -6] as const, FAST = [-0.8, 1.2, -3.2] as const;
const ZUR_NASE: Halt = { name: 'nase', ort: katzennase, haltung: 'nase', dauer: FLUG, unterwegs: 'zur Nase', bahn: (u, von, nach) => {
  const t = u * FLUG, e = smooth(0, HERAN, t), s = smooth(SOG, FAST_DA, t), schwebt = smooth(HERAN - 2, HERAN, t) * (1 - s), v = zwischen(NEBEN_IHR, FAST, s);
  const da: Lage = { x: nach.x + v[0], y: nach.y + v[1] + schwebt * 0.7 * Math.sin(t * 1.7), z: nach.z + v[2], ry: nach.ry };
  const g = gerade(e, von, da);
  return { ...g, y: g.y + 9 * Math.sin(Math.PI * e) };
} };
/** Mitte des Tuchs. Als Segel hängt sie hoch über dem Boot. */
const tuchmitte = (w: World): V3 => {
  const l = w.regie.lage('tuch')!, hängt = l.da ? 1 : 1 - smooth(0, 0.18, l.u);
  return [l.x, l.y + 4.2 * hängt, l.z];
};
/** Dicht hinter dem Tuch her, auf die Katze zu: `ab` Abstand, `seit` seitlich, `über` höher. Zuletzt von vorn, `vor` ihrer Nase: Katze und Tuch nebeneinander. */
const hinterher = (ab: number, seit: number, über: number, zurKatze: number, vor: V3) => (u: number, w: World, p: THREE.Vector3, l: THREE.Vector3): void => {
  const [x, y, z] = tuchmitte(w), k = katzennase(w), dx = k.x - x, dz = k.z - z, d = Math.hypot(dx, dz) || 1;
  p.set(x - (dx / d) * ab - (dz / d) * seit, y + über, z - (dz / d) * ab + (dx / d) * seit);
  l.set(lerp(x, k.x, zurKatze), lerp(y, k.y, zurKatze), lerp(z, k.z, zurKatze));
  const vorn = smooth(0.42, 0.98, u);
  p.set(lerp(p.x, k.x + vor[0], vorn), lerp(p.y, k.y + vor[1], vorn), lerp(p.z, k.z + vor[2], vorn));
  l.set(lerp(l.x, k.x + vor[0], vorn), lerp(l.y, k.y - 2, vorn), lerp(l.z, k.z, vorn));
};

/* -------------------------------------------------------- Kapitel 3 */
const MIT_TUCH = blick([[X - 2.5, 14, 203], [X - 3, 13.5, 246]], undefined, [[X - 4, 14, 181], [X - 4.2, 13.5, 246]]), ALLE = 'Helft ihr! Alle holen ganz tief Luft: Haaa …';
const schnell: Kapitel = {
  id: '3', titel: 'Schnell!', bild: 'segel', einstieg: 'Das Taschentuch ist unterwegs zur Katze.', lage: klar(15.1, VORLAUF), vorlauf: VORLAUF,
  aufstellung: (w) => {
    // Ein Nieser, der nicht darf: Sie hält sich die Nase zu, saugt das Tuch heran, schaut uns an und holt mit uns noch einmal Luft.
    const sitzt = (name: string, haltung: Katzentun, bleibt?: number): Halt => ({ name, ort: () => SÜDRAND, haltung, bleibt });
    w.regie.bewege('katze', [sitzt('schaut', 'schaut'), sitzt('haaa', 'holt Luft', 2.6), sitzt('kneift', 'verkneift'), sitzt('saugt', 'holt Luft'), sitzt('bittet', 'schaut', 1.9), sitzt('zusammen', 'holt Luft')]);
    stegFrei(w);
    w.regie.bewege('nachbarin', [maus('schaut nach', 'schaut'), maus('hilft', 'holt Luft')]);
    w.regie.bewege('tuch', [{ name: 'segel', ort: boot, haltung: 'segel' }, ZUR_NASE]);
    filmfahrt(w, 'hin');
    swantjeTut(w, 'arbeit');
  },
  einstellungen: [
    { id: '3.1', dauer: 8, blick: { ...amBootEntlang([[-1.7, 1.5, 2.6], [-0.4, 1.6, -1.4]], [[-3.4, 1.7, 9.8], [0, 3.1, 0]], [[-1.5, 1.6, 3.4], [-0.5, 1.6, -1.4]], [[-2.6, 1.8, 12.5], [0, 3, 0]], (u) => smooth(0.44, 0.8, u)), fov: [40, 46] }, ruhig: 1, text: 'Das Taschentuch wird ein Segel. Schnell, Swantje!' },
    { id: '3.2', dauer: 6, davor: 'blende', beginn: (w) => w.regie.stelle('katze', 'haaa'), blick: blick(VOR_IHR, VOR_IHR, VOR_IHR_HOCH), figur: () => KOPF, text: 'Haaa …' },
    { id: '3.3', dauer: 9, davor: 'blende', beginn: (w) => { w.regie.stelle('katze', 'saugt'); w.regie.los('tuch', 'nase'); }, ruhig: 1, blick: { free: true, ap: 0.4, frame: hinterher(15, -5.5, 1, 0.55, [-4, 1, -40]), hochkant: hinterher(21, -4.2, 0.5, 0.55, [-5.8, 1, -57]), fov: [40, 52] }, text: 'Noch nicht niesen, Katze! Oh, sie pustet rückwärts!' },
    { id: '3.4', dauer: 4.2, davor: 'blende', beginn: (w) => w.regie.stelle('katze', 'bittet'), blick: MIT_TUCH, figur: () => KOPF, text: ALLE },
    { id: '3.4a', dauer: 2.4, beginn: (w) => w.regie.stelle('nachbarin', 'hilft'), blick: NEST_NAH, figur: () => MAUS, text: ALLE },
    { id: '3.4b', dauer: 3, blick: MIT_TUCH, figur: () => KOPF, text: ALLE },
  ],
};

/* -------------------------------------------------------- Kapitel 4 */
const NAH: Stand = [[X, 12.2, 217], [X, 12, 246]], NAH_HOCH: Stand = [[X, 13, 204], [X, 12, 246]];
const trööt: Kapitel = {
  id: '4', titel: 'Trööööt!', bild: 'taschentuch', einstieg: 'Gleich ist das Taschentuch da.', lage: klar(15.1, VORLAUF), vorlauf: VORLAUF,
  aufstellung: (w) => {
    // Es landet nach 2,6 Sekunden. Sie hält still, setzt an, und das Trööt fällt an den Anfang von 4.2.
    w.regie.bewege('katze', katzenplan(['holt Luft', 2.6], ['lauscht', 1.2], ['schnäuzt'], ['frei']));
    w.regie.bewege('tuch', [
      { name: 'vor ihr', ort: () => { const n = katzennase(w); return { ...n, x: n.x - 4.6, y: n.y + 3.6, z: n.z - 5 }; }, bleibt: 0 },
      { name: 'landet', ort: katzennase, haltung: 'nase', dauer: 2.6, unterwegs: 'zur Nase', bahn: (u, von, nach) => gerade(sanft(u), von, nach) }, { name: 'fort', ort: katzennase },
    ]);
    stegFrei(w);
    w.regie.bewege('nachbarin', [maus('wartet', 'schaut'), maus('horcht', 'schaut', { bleibt: 1.6 }), maus('gern', 'nickt', { bleibt: 1.4 }), maus('ist stolz', 'horcht')]);
    filmfahrt(w, 'hin');
    swantjeTut(w, 'steh');
  },
  einstellungen: [
    { id: '4.1', dauer: 6, blick: blick(NAH, undefined, NAH_HOCH), figur: () => KOPF, text: null },
    { id: '4.2', dauer: 6, blick: blick(NAH, undefined, NAH_HOCH), figur: () => KOPF, text: 'Trööööt!' },
    { id: '4.3', dauer: 7, davor: 'blende', beginn: (w) => { böe(w); swantjeTut(w, 'applaudiert'); }, blick: { ...mitBoot([-1.35, 1.55, 1.7], [-0.5, 1.5, -1.45], [[-1.15, 1.6, 2.5], [-0.58, 1.45, -1.45]]), fov: [34, 38] }, figur: swantjeGanz, text: 'Swantje klatscht. Was für ein Trööt!' },
    { id: '4.4', dauer: 6, davor: 'blende', beginn: (w) => { w.regie.stelle('tuch', 'fort'); w.regie.stelle('katze', 'frei'); }, blick: blick(NAH, [[X, 12.6, 220], [X, 12.4, 246]], NAH_HOCH), figur: () => KOPF, text: 'Die Nase ist wieder frei.' },
    { id: '4.5', dauer: 5, davor: 'blende', beginn: (w) => w.regie.stelle('nachbarin', 'horcht'), blick: NEST_NAH, figur: () => MAUS, text: 'Danke, liebe Maus!' },
  ],
};

/* -------------------------------------------------------- Kapitel 5 */
/** Vor ihren Pfoten auf dem Rand, und so weit, wie die Pfote sie schiebt */
const amRand = (vor: number) => (): Lage => ({ x: SÜDRAND.x + 4, y: SÜDRAND.y, z: SÜDRAND.z - 6.4 - vor, ry: Math.PI });
/** Das Bündel steht im Bug, vor dem Mast: Man sieht es, und man sieht noch, wer steuert. */
const imBug = (w: World) => imBoot(w, { at: [0.32, 0.42, 1.3], ry: Math.PI - 0.5 });
const socke: Kapitel = {
  id: '5', titel: 'Größe sechsundachtzig', bild: 'socke', einstieg: 'Die Maus hat ihr Taschentuch verschenkt.', lage: klar(19, VORLAUF), vorlauf: VORLAUF,
  aufstellung: (w) => {
    w.regie.bewege('katze', katzenplan(['schaut'], ['schiebt'], ['erschrickt']));
    stegFrei(w);
    w.regie.bewege('nachbarin', [
      maus('wartet', 'schaut', { bleibt: 1.4 }), maus('friert', 'friert', { bleibt: 3.4 }), maus('hofft', 'schaut'), maus('freut sich', 'nickt', { bleibt: 1.4 }), maus('sitzt warm', 'horcht'),
      maus('kitzelt', 'schaut', { bleibt: 0.5 }), maus('haaa', 'holt Luft'), maus('hatschi', 'niest'), maus('hört zu', 'horcht', { bleibt: 4.6 }), maus('dankt', 'nickt', { bleibt: 1.4 }), maus('ist froh', 'horcht'),
    ]);
    w.regie.bewege('socke', [
      { name: 'wartet', ort: amRand(0), haltung: 'Geschenk' }, { name: 'gleich', ort: amRand(0), haltung: 'Geschenk', bleibt: SCHUB.ab },
      { name: 'geschoben', ort: amRand(SCHUB.weit), haltung: 'Geschenk', unterwegs: 'Geschenk', dauer: SCHUB.bis - SCHUB.ab, bahn: (u, von, nach) => gerade(sanft(u), von, nach) },
      { name: 'bündel', ort: imBug, haltung: 'Bündel' }, { name: 'an', ort: tuchAmNest, haltung: 'angezogen' },
    ]);
    w.regie.bewege('tuch', [{ name: 'fort', ort: katzennase }]);
    filmfahrt(w, 'zurück');
    swantjeTut(w, 'arbeit');
  },
  einstellungen: [
    { id: '5.1', dauer: 5, blick: NEST_NAH, figur: () => MAUS, text: 'Brr! Jetzt friert die Maus.' },
    { id: '5.1a', dauer: 4.5, davor: 'blende', beginn: (w) => { w.regie.stelle('katze', 'schiebt'); w.regie.stelle('socke', 'gleich'); }, blick: blick([[X - 6, 13, 182], [X + 2, 7, 243]], undefined, [[X - 4, 14, 190], [X + 1.5, 8, 243]]), figur: () => KOPF, text: null },
    { id: '5.2', dauer: 7, davor: 'blende', beginn: (w) => w.regie.stelle('socke', 'bündel'), blick: { ...mitBoot([-4, 2.2, 6.2], [-0.4, 1.9, 0.2], [[-5.6, 2.6, 9.6], [-0.05, 2.4, 0.4]]), fov: [36, 42] }, figur: (w) => ({ ...boot(w), hoch: 3.7 }), text: 'Aber da kommt schon etwas. Etwas Warmes!' },
    { id: '5.3', dauer: 10, davor: 'blende', beginn: (w) => { w.regie.stelle('socke', 'an'); w.regie.stelle('nachbarin', 'freut sich'); }, blick: blick([[56.4, -3.1, 84.6], [58.7, -3.7, 75]], undefined, [[56.1, -2.7, 91.5], [58.4, -3.6, 75]]), figur: () => MAUS, text: 'Eine Socke von der Katze. Größe sechsundachtzig! Passt genau.' },
    { id: '5.4', dauer: 4, beginn: (w) => w.regie.stelle('nachbarin', 'kitzelt'), blick: blick([[56, -3.1, 80], [58.1, -3.4, 75]], undefined, [[55.7, -3, 82.6], [57.8, -3.5, 75]]), figur: () => MAUS, text: 'Haaa … haaa …' },
    { id: '5.4a', dauer: 1.3, beginn: (w) => w.regie.stelle('nachbarin', 'hatschi'), blick: blick([[56, -3.1, 80], [58.1, -3.4, 75]], undefined, [[55.7, -3, 82.6], [57.8, -3.5, 75]]), figur: () => MAUS, text: '… hatschi.' },
    { id: '5.5', dauer: 4, beginn: (w) => w.regie.stelle('katze', 'erschrickt'), blick: blick([[X, 13, 212], [X, 13.2, 246]], undefined, [[X, 13.5, 201], [X, 12, 246]]), figur: () => KOPF, text: null },
    { id: '5.6', dauer: 9, davor: 'blende', beginn: (w) => w.regie.stelle('nachbarin', 'hört zu'), blick: blick([[56.2, -3.1, 81], [58.5, -3.5, 75]], undefined, [[56, -2.8, 87.2], [58.4, -3.6, 75]]), figur: () => MAUS, text: 'Und jetzt alle: Gesundheit, Maus!' },
  ],
};

export const hatschi: Folge = { id: 'hatschi', titel: 'Hatschi!', bild: 'nase', kapitel: [haaa, werWohntDa, schnell, trööt, socke] };

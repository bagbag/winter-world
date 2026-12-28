import type * as THREE from 'three';
import { lerp, smooth } from '../core/math.ts';
import { böe, filmfahrt, imBoot, imRumpf } from '../regions/harzmeer/fahrplan.ts';
import { KISTE, RUDER, anBord } from '../regions/harzmeer/mitfahren.ts';
import { NEST } from '../regions/harzmeer/kante/masse.ts';
import { tuchAmNest, type Maustun } from '../regions/harzmeer/kante/mausfilm.ts';
import { platschen } from '../regions/harzmeer/platsch.ts';
import { SÜDRAND, type Katzentun } from '../regions/klemmenau/katzenwarte/schnupfen.ts';
import type { Blick } from '../regions/shots.ts';
import type { Hold, Pose } from '../sim/people.ts';
import { gerade, type Halt } from '../sim/regie.ts';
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
/** Fest am Boot, fährt also mit */
const mitBoot = (pos: V3, look: V3, hochkant: Stand = [pos, look]): Blick => ({
  free: true, ap: 0.4,
  frame: (_, w, p, l) => { p.set(...amBoot(w, pos)); l.set(...amBoot(w, look)); },
  hochkant: (_, w, p, l) => { p.set(...amBoot(w, hochkant[0])); l.set(...amBoot(w, hochkant[1])); },
});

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
const MAUS: Figur = { x: NEST[0] - 1.6, y: NEST[1] + 0.2, z: NEST[2] + 0.6, hoch: 3 };

/* -------------------------------------------------------- Kapitel 2 */
const MAUS_2: readonly Halt[] = [
  maus('schläft', 'schläft'),
  // Erst nach der Blende bläht der Wind das Tuch.
  maus('träumt', 'schläft', { bleibt: 1.5 }), maus('geweckt', 'geweckt'),
  maus('grübelt', 'schaut', { bleibt: 3.6 }), maus('weiß es', 'horcht'),
  maus('nickt', 'nickt', { bleibt: 1.4 }), maus('gibt', 'hält das Tuch', { bleibt: 1.5, beginn: (w) => w.regie.stelle('tuch', 'pfoten') }), maus('schaut nach', 'schaut', { beginn: (w) => w.regie.los('tuch', 'segel') }),
];
const werWohntDa: Kapitel = {
  id: '2', titel: 'Wer wohnt da?', bild: 'zelt', einstieg: 'Die Katze hat Schnupfen.', lage: klar(15.1, VORLAUF), vorlauf: VORLAUF,
  aufstellung: (w) => {
    w.regie.bewege('katze', [{ name: 'luft', ort: () => SÜDRAND, haltung: 'holt Luft', bleibt: 2.7 }, { name: 'niest', ort: () => SÜDRAND, haltung: 'niest' }]);
    w.regie.bewege('nachbarin', MAUS_2);
    w.regie.bewege('tuch', TUCH_AB_NEST);
    filmfahrt(w, 'hin');
    swantjeTut(w, 'arbeit');
  },
  einstellungen: [
    { id: '2.1', dauer: 8, blick: blick([[X + 13, 25, 270], [X - 16, 5, 150]], undefined, [[X + 7, 28, 280], [X - 10, 5, 150]]), text: 'Haaa … hatschi! Der Nieser saust davon.' },
    { id: '2.2', dauer: 7, davor: 'blende', beginn: (w) => { böe(w); swantjeTut(w, 'festhalten'); }, blick: mitBoot([-1.5, 1.9, 3.4], [-0.3, 1.35, -1.6], [[-1.4, 2.1, 4.6], [-0.55, 1.35, -1.5]]), figur: swantjeGanz, text: 'Über das Meer! Halt dich fest, Swantje!' },
    { id: '2.3', dauer: 8, davor: 'blende', beginn: (w) => w.regie.stelle('nachbarin', 'träumt'), blick: blick([[56.4, -3.1, 84.6], [58.7, -3.7, 75]], undefined, [[55.6, -2.8, 87.5], [57.9, -3.7, 75]]), figur: () => MAUS, text: 'Oh, da wohnt jemand. Es ist die Maus!' },
    { id: '2.4', dauer: 9, beginn: (w) => w.regie.stelle('nachbarin', 'grübelt'), blick: blick([[56.2, -3.1, 81.4], [58.7, -3.4, 75]], undefined, [[55.8, -3, 84.6], [58.4, -3.5, 75]]), figur: () => MAUS, text: 'Die Katze braucht ein großes Taschentuch. Siehst du eins?' },
    { id: '2.5', dauer: 8, beginn: (w) => { filmfahrt(w, 'hin'); w.regie.stelle('nachbarin', 'nickt'); }, blick: { ...blick([[59, -2.1, 71.7], [59.4, -2.9, 80]], undefined, [[59.3, -2, 71.6], [59.35, -3, 80]]), fov: [48, 66] }, text: 'Das bekommt die Katze! Huiii!' },
  ],
};

export const hatschi: Folge = { id: 'hatschi', titel: 'Hatschi!', bild: 'nase', kapitel: [haaa, werWohntDa] };

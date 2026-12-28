import type * as THREE from 'three';
import { lerp, smooth } from '../core/math.ts';
import { filmfahrt, imBoot } from '../regions/harzmeer/fahrplan.ts';
import { KISTE, RUDER, anBord } from '../regions/harzmeer/mitfahren.ts';
import { platschen } from '../regions/harzmeer/platsch.ts';
import { SÜDRAND, type Katzentun } from '../regions/klemmenau/katzenwarte/schnupfen.ts';
import type { Blick } from '../regions/shots.ts';
import type { Hold, Pose } from '../sim/people.ts';
import type { Halt } from '../sim/regie.ts';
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
  w.people.übernimm(p, anBord(w.people, p, { at: [RUDER.at[0], RUDER.at[1] + KISTE, RUDER.at[2]], ry }, pose, () => false, imBoot));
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

export const hatschi: Folge = { id: 'hatschi', titel: 'Hatschi!', bild: 'nase', kapitel: [haaa] };

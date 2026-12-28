import type { Blick } from '../regions/shots.ts';
import { amKopf, amTisch } from '../regions/wollweiden/land/wolle.ts';
import { MITTE } from '../regions/wollweiden/schafweide/masse.ts';
import { gerade, type Anker, type Auftritt, type Halt, type Lage } from '../sim/regie.ts';
import type { World } from '../sim/world.ts';
import { heightAt } from '../world/layout.ts';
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
  return { ...g, y: heightAt(g.x, g.z), ry: u < 0.5 ? gerade(Math.min(1, u / 0.15), von, hin).ry : gerade(Math.max(0, (u - 0.85) / 0.15), hin, nach).ry };
} });
const krümel = (w: World): Figur | null => { const k = w.regie.lage('krümel'); return k && { x: k.x, y: k.y, z: k.z, hoch: 0.75, heading: k.ry }; };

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
    { id: '1.3', dauer: 8, blick: fest(amKopf(-4, 0.4, 19), amKopf(0, 0.3, 3), [amKopf(-3, 1, 21), amKopf(0, 0.3, 3)]), figur: () => GESICHT, text: 'Und was sagst du?' },
    { id: '1.4', dauer: 6, davor: 'blende', beginn: (w) => w.regie.stelle('krümel', 'gatter'), blick: fest(weide(3.3, 16.6, 0.55), weide(4.2, 12.6, 0.4)), figur: krümel, text: 'Schwupp! Unter dem Gatter durch.' },
  ],
};

export const hügelMäht: Folge = { id: 'hügel', titel: 'Der Hügel macht Mäh', bild: 'hügel', kapitel: [derHügel] };

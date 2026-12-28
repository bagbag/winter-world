import type { XZ } from '../core/path.ts';
import { amBahnhof, amSchuh, hinterher, nebenher, zuSpät } from '../regions/stadt/bahnhof/film.ts';
import { clamp, smooth } from '../core/math.ts';
import type { Blick } from '../regions/shots.ts';
import type { Pose } from '../sim/people.ts';
import type { World } from '../sim/world.ts';
import { karussellFährt, zebraFrei, zugHält } from './aufstellung.ts';
import type { Figur, Folge, Kapitel } from './typen.ts';

/** Herr Eilig vom Fuß bis zum Hut */
const eilig = (w: World): Figur | null => {
  const e = w.people.eilig;
  return e.visible ? { x: e.x, y: e.y, z: e.z, hoch: 1.3, heading: e.heading } : null;
};
/** Was er gerade tut, an der Haltung abgelesen */
const rennt = (w: World): boolean => w.people.eilig.visible && w.people.eilig.rush;
const tut = (...haltungen: readonly Pose[]) => (w: World): boolean => w.people.eilig.visible && haltungen.includes(w.people.eilig.pose);
const draußen = (w: World): boolean => w.people.eilig.visible;
/** Beim Schnitt steht er schon ganz in der Tür, statt in ihr zu wachsen. */
const ganz = (w: World): void => { w.people.eilig.alpha = 1; };
/** Klares Wetter, keine Überraschungen, und Herr Eilig bleibt daheim, bis das Kapitel ihn ruft. */
const klar = (w: World, stunde: number): void => {
  w.hour = stunde;
  w.events.auto = w.people.auto = false;
  w.weather.auto = false;
  w.weather.set('klar', 1e9);
};
/** Eine Wolke zieht vor die Sonne. Ihr weiches Licht macht ein Gesicht im Schatten lesbar, sie braucht etwa 5 s zum Kommen und Gehen. */
const wolke = (w: World, da: boolean): void => w.weather.set(da ? 'wolken' : 'klar', 1e9);

/** Die Zebrastreifen auf seinen Wegen: zum Bahnhof, und zum Markt und von dort zum Bahnhof */
const ZUM_BAHNHOF: readonly XZ[] = [[-6.6, 36]], ÜBER_DEN_MARKT: readonly XZ[] = [[-12, 30.6], [-12, 23.4], [-17.4, 18], [-17.4, 36]];

/** 1.1, 7.4: der Uhrenladen, auf Kinderhöhe */
const uhrenladen: Blick = {
  free: true, ap: 0.5,
  frame: (u, _, p, l) => {
    p.set(5.5 - u * 0.6, 1.15 - u * 0.15, 37.9 - u * 1.5);
    l.set(4.6 + u * 0.1, 1.1 - u * 0.2, 32);
  },
};
const schuh: Kapitel = {
  id: '1', titel: 'Der Schuh', bild: 'schuh', einstieg: null, lage: (w) => klar(w, 7.6), vorlauf: 60,
  aufstellung: (w) => {
    zugHält(w, 6.5);
    zebraFrei(w, ZUM_BAHNHOF);
  },
  ablauf: (w, t) => {
    if (!w.people.misses) w.people.aufbruch('schuh');
    // Vor dem Bahnhof scheint nie die Sonne.
    wolke(w, t > 4 && t < 17);
  },
  einstellungen: [
    { id: '1.1', dauer: 7, bis: draußen, blick: uhrenladen, text: 'Hier wohnt Herr Eilig. Siehst du die Katze?' },
    { id: '1.2', dauer: 8, wenn: draußen, frist: 20, beginn: ganz, blick: nebenher, figur: eilig, text: 'Tuuut, der Zug kommt! Lauf, Herr Eilig, lauf!' },
    { id: '1.3', dauer: 2.4, wenn: (w) => rennt(w) && amBahnhof(w), frist: 6, blick: hinterher, figur: eilig, text: 'Der Zug steht noch da. Schafft er es?' },
    // Er rennt auf uns zu. Der Satz bleibt stehen, bis er kniet.
    { id: '1.3a', dauer: 1.2, wenn: (w) => rennt(w) && w.people.eilig.z > 44.3 && w.people.eilig.x < -12.6, frist: 3, blick: amSchuh, figur: eilig, text: 'Der Zug steht noch da. Schafft er es?' },
    // Das Kind sieht den Zug losrollen, er noch nicht.
    { id: '1.4', dauer: 5, wenn: tut('schuh'), frist: 5, beginn: (w) => zebraFrei(w, ZUM_BAHNHOF, true), blick: amSchuh, figur: eilig, text: null },
    { id: '1.5', dauer: 7, wenn: tut('nachwink', 'seufz'), frist: 9, ersatz: { text: null }, blick: zuSpät, figur: eilig, text: 'Der Zug ist weg. Alle zusammen: Zu spät!' },
  ],
};

/** 2.1: neben ihm her, der Brief auf unserer Seite */
const mitBrief: Blick = {
  free: true, ap: 0.5,
  frame: (_, w, p, l) => {
    const e = w.people.eilig;
    p.set(e.x - 2.3, 0.95, 35.4);
    l.set(e.x - 0.1, 0.78, e.z);
  },
};
/** 2.2: Kasten und Hand groß */
const amKasten: Blick = {
  free: true, ap: 0.5,
  frame: (u, _, p, l) => {
    p.set(4.5 - u * 0.3, 1.1, 11.3);
    l.set(1.1, 0.85, 11.75);
  },
};
/** 2.3: auf seinem Weg vor ihm her, durch die Gasse und den Lichterbogen, über den Köpfen der anderen */
const überDenMarkt: Blick = {
  free: true, ap: 0.5,
  frame: (_, w, p, l) => {
    const e = w.people.eilig, gasse = 13;
    const voraus = clamp(1 - e.x, 0, gasse) + (e.x < -11 ? clamp(e.z - 9.2, 0, 5) : 0) + 3.4, um = Math.max(0, voraus - gasse);
    p.set(1 - Math.min(voraus, gasse), 1.75, 9.6 + Math.min(um, 8));
    l.set(e.x, 0.6, e.z);
  },
};
const brief: Kapitel = {
  id: '2', titel: 'Der Brief', bild: 'brief', einstieg: 'Herr Eilig verpasst immer den Zug.', lage: (w) => klar(w, 5.8), vorlauf: 60,
  aufstellung: (w) => {
    zebraFrei(w, ÜBER_DEN_MARKT);
    w.people.aufbruch('brief');
  },
  ablauf: (w, t) => {
    if (w.people.eile.lage === 'brief') wolke(w, t > 7);
  },
  einstellungen: [
    { id: '2.1', dauer: 7, wenn: draußen, frist: 5, beginn: ganz, blick: mitBrief, figur: eilig, text: 'Herr Eilig hat einen Brief. Er wünscht sich etwas.' },
    // Unter der Blende rückt der Zug heran: Wie lange der Weg zum Kasten dauert, weiß niemand vorher.
    { id: '2.2', dauer: 6, davor: 'blende', wenn: tut('arbeit'), frist: 45, beginn: (w) => zugHält(w, 6.2), blick: amKasten, figur: eilig, text: 'Plumps, drin ist er.', textWenn: (w) => w.people.eilig.hold !== 'wunschbrief' },
    { id: '2.3', dauer: 5.8, wenn: rennt, frist: 6, beginn: (w) => wolke(w, false), blick: überDenMarkt, figur: eilig, text: 'Tuuut, der Zug! Lauf, Herr Eilig, lauf!' },
    { id: '2.4', dauer: 8, davor: 'blende', wenn: tut('nachwink', 'seufz'), frist: 25, ersatz: { text: null }, beginn: (w) => zebraFrei(w, ÜBER_DEN_MARKT, true), blick: zuSpät, figur: eilig, text: 'Er rennt und rennt und … Zu spät!' },
  ],
};

/** Sekunden, seit die Katze kommt, sonst negativ */
const katze = (w: World): number => w.events.t.katze!;
/** 5.1, 5.4: das Karussell zwischen den Buden */
const karussell: Blick = {
  free: true, ap: 0.5,
  frame: (u, _, p, l) => {
    // An der Säule vorbei: Hochkant bliebe von den Reitern sonst nichts übrig.
    p.set(-14.3 - u * 0.4, 1.7, 3.9);
    l.set(-19, 1.15, 3.5);
  },
};
/** 5.2: vom Dorfplatz am Tischrand langsam hoch zu ihren Augen */
const katzeKommt: Blick = {
  free: true, ap: 0.2,
  frame: (_, w, p, l) => {
    // Mit ihr zusammen: Sie richtet sich auf, und das Gesicht bleibt im Bild.
    const hoch = smooth(6.8, 9, katze(w));
    p.set(352, 4.8, 24);
    l.set(390, 2 + hoch * 9, 19);
  },
};
/** 5.3: die Pfote über den Hebeln */
const pfote: Blick = {
  free: true, ap: 0.2,
  frame: (_, __, p, l) => {
    p.set(357, 6.5, 40);
    l.set(387, 6.6, 24.5);
  },
};
const strom = (w: World): boolean => w.power.level[2]! > 0.5;
const pfoten: Kapitel = {
  id: '5', titel: 'Pfoten', bild: 'pfote', einstieg: 'Heute Abend fährt noch ein Zug.', lage: (w) => klar(w, 17.1), vorlauf: 60,
  aufstellung: (w) => karussellFährt(w, 40),
  // Die Katze braucht 5 s, bis sie hinter dem Rand hervorschaut. Sie kommt nur einmal.
  ablauf: (w, t) => { if (t > 3.7 && t < 4.2 && katze(w) < 0) w.events.trigger('katze'); },
  einstellungen: [
    { id: '5.1', dauer: 8, blick: karussell, text: 'Abends leuchten alle Lichter. Das Karussell dreht sich.' },
    { id: '5.2', dauer: 6.3, davor: 'blende', wenn: (w) => katze(w) > 5.4 && katze(w) < 9, frist: 6, ersatz: { text: null, blick: karussell }, blick: katzeKommt, text: 'Da sind zwei Ohren. Und zwei Augen … Hallo, Katze!' },
    { id: '5.3', dauer: 4, wenn: (w) => katze(w) > 11.5 && strom(w), frist: 3, bis: (w) => !strom(w), blick: pfote, text: 'Nein, Katze, nicht anfassen!' },
    { id: '5.4', dauer: 7, wenn: (w) => !strom(w), frist: 5, ersatz: { tu: (w) => void w.events.trigger('stromausfall') }, blick: karussell, text: 'Klick, alles ist dunkel. Das Karussell steht still.' },
  ],
};

export const eiligsNacht: Folge = { id: 'eilig', titel: 'Die Nacht, in der der Zug wartete', bild: 'zug', kapitel: [schuh, brief, pfoten] };

import { amSchuh, hinterher, nebenher, zurück, zuSpät } from '../regions/stadt/bahnhof/film.ts';
import type { Blick } from '../regions/shots.ts';
import type { Pose } from '../sim/people.ts';
import type { World } from '../sim/world.ts';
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
const klar = (w: World, stunde: number): void => {
  w.hour = stunde;
  w.weather.auto = false;
  w.weather.set('klar', 1e9);
};

/** 1.1, 7.4: der Uhrenladen, auf Kinderhöhe */
const uhrenladen: Blick = {
  free: true, ap: 0.5,
  frame: (u, _, p, l) => {
    p.set(5.5 - u * 0.6, 1.15 - u * 0.15, 37.9 - u * 1.5);
    l.set(4.6 + u * 0.1, 1.1 - u * 0.2, 32);
  },
};
const schuh: Kapitel = {
  id: '1', titel: 'Der Schuh', bild: 'schuh', einstieg: null, lage: (w) => klar(w, 6.4), vorlauf: 94,
  einstellungen: [
    { id: '1.1', dauer: 7, bis: draußen, blick: uhrenladen, text: 'Hier wohnt Herr Eilig. Siehst du die Katze?' },
    { id: '1.2', dauer: 8, wenn: draußen, frist: 20, beginn: ganz, blick: nebenher, figur: eilig, text: 'Tuuut, der Zug kommt! Lauf, Herr Eilig, lauf!' },
    { id: '1.3', dauer: 5, wenn: (w) => rennt(w) && zurück(w), frist: 6, blick: hinterher, figur: eilig, text: 'Der Zug steht noch da. Schafft er es?' },
    { id: '1.4', dauer: 6, wenn: tut('schuh'), frist: 5, blick: amSchuh, figur: eilig, text: null },
    { id: '1.5', dauer: 7, wenn: tut('nachwink', 'seufz'), frist: 6, ersatz: { text: null }, blick: zuSpät, figur: eilig, text: 'Der Zug ist weg. Alle zusammen: Zu spät!' },
  ],
};

export const eiligsNacht: Folge = { id: 'eilig', titel: 'Die Nacht, in der der Zug wartete', kapitel: [schuh] };

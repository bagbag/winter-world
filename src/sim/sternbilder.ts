import type { XZ } from '../core/path.ts';
import { perWorld } from '../core/per-world.ts';
import type { World } from './world.ts';

/*
 * Durchs Fernrohr schauen: Neben Astronomin Lupe tippt man helle Sterne an, bis ein Bild daraus wird. Es wird lebendig und steht danach bis zum Morgen am Himmel über dem Tisch.
 * Nach dem letzten Bild dreht Lupe das Rohr um, und im Glas schaut einen das Große Auge an.
 * Wie die Bilder aussehen und was sie tun, zeichnet view/sternbild. Ohne Tipp geschieht nichts, gespeichert wird nichts: Am nächsten Abend ist der Himmel wieder leer.
 */
export type Figur = 'katze' | 'zug' | 'schaf';
/** In dieser Reihenfolge */
export const FIGUREN: readonly Figur[] = ['katze', 'zug', 'schaf'];
/** So viele Sterne tippt man je Bild an. */
export const STERNE: Readonly<Record<Figur, number>> = { katze: 6, zug: 7, schaf: 6 };
/** So lange ist ein fertiges Bild im Fernrohr lebendig, in Sekunden. Danach steht es am Himmel. */
export const LEBT = 9.5;
/** Nach dem letzten Bild bleibt das Große Auge so lange im Glas. */
export const AUGE = 9.5;
/** Ab so vielen Wolken sieht man durchs Rohr nichts, bis jemand pustet. */
const DICHT = 0.6;

type Stand = {
  figur: Figur; /** Wann jeder Stern angetippt wurde */ an: (number | null)[]; fertig: number | null;
  himmel: { readonly figur: Figur; readonly ab: number; readonly nacht: number }[];
  /** Wann der Gast sich zuletzt meldete, und wo Lupe steht */ gast: number; platz: XZ;
  /** Wolken vor dem Rohr: seit der Gast da ist, und wann sie jemand fortgepustet hat */ trüb: boolean; gepustet: number;
  /** Das Große Auge: ob es schon da war, und sein letztes Blinzeln */ auge: boolean; blinzelt: number;
};
const leer = (figur: Figur): Pick<Stand, 'figur' | 'an' | 'fertig' | 'auge'> => ({ figur, an: Array.from({ length: STERNE[figur] }, () => null), fertig: null, auge: false });
const buch = perWorld('sternbilder', (): Stand => ({ ...leer(FIGUREN[0]!), himmel: [], gast: -Infinity, platz: [0, 0], trüb: false, gepustet: -Infinity, blinzelt: -Infinity }));
/** Nummer der Nacht. Sie wechselt mittags, denn um Mitternacht soll nichts verschwinden. */
const nacht = (w: World): number => Math.floor(w.day + (w.hour - 12) / 24);

/** Der Platz am Okular meldet sich in jedem Bild. Nur dann zeigt das Rohr in den Himmel statt auf das Große Auge, und Lupe steht bei `platz`, gerechnet ab der Kuppelmitte. */
export function dabei(w: World, platz: XZ): void {
  const b = buch(w);
  if (amRohr(w) === null) b.trüb = w.weather.cloud > DICHT;
  Object.assign(b, { gast: w.time, platz });
  if (!b.auge && auge(w) >= 0) {
    b.auge = true;
    w.emit('großesauge', 0);
  }
}
/** Wo Lupe neben dem Gast steht; null: Niemand sitzt am Okular. */
export const amRohr = (w: World): XZ | null => (w.time - buch(w).gast < 0.3 ? buch(w).platz : null);

/** Ein neues Bild. Wer mitten darin aufgestanden ist, findet seine Sterne wieder. */
export function beginne(w: World): void {
  const b = buch(w);
  if (b.fertig !== null) Object.assign(b, leer(FIGUREN[(FIGUREN.indexOf(b.figur) + 1) % FIGUREN.length]!));
}
/** Was im Fernrohr steht: `an` sagt je Stern, seit wie vielen Sekunden er leuchtet (−1: noch nicht), `lebt`, seit wann das Bild fertig ist (−1: noch nicht). */
export function bild(w: World): { readonly figur: Figur; readonly an: readonly number[]; readonly lebt: number } {
  const { figur, an, fertig } = buch(w);
  return { figur, an: an.map((t) => (t === null ? -1 : w.time - t)), lebt: fertig === null ? -1 : w.time - fertig };
}
/** Seit wie vielen Sekunden das Große Auge im Glas ist; −1: Es ist nicht da. */
export function auge(w: World): number {
  const { figur, fertig } = buch(w), t = fertig === null ? -1 : w.time - fertig - LEBT;
  return figur === FIGUREN.at(-1) && t >= 0 && t < AUGE + 1 ? t : -1;
}
/** Es blinzelt, wenn man es antippt. */
export function blinzle(w: World): void {
  buch(w).blinzelt = w.time;
  w.emit('augenblinzeln', 0);
}
export const geblinzelt = (w: World): number => w.time - buch(w).blinzelt;

/** Wolken vor dem Rohr: 0 klar … 1 dicht. `seit`: Sekunden, seit jemand gepustet hat */
export function wolken(w: World): { readonly dicht: boolean; readonly seit: number } {
  const { trüb, gepustet } = buch(w);
  return { dicht: trüb, seit: w.time - gepustet };
}
export function puste(w: World): void {
  Object.assign(buch(w), { trüb: false, gepustet: w.time });
  w.emit('wolkenpusten', 0);
}

/** Ein Stern geht an. Rückgabe: Damit ist das Bild fertig. */
export function leuchte(w: World, i: number): boolean {
  const b = buch(w);
  if (b.an[i] !== null) return false;
  b.an[i] = w.time;
  w.emit('stern', b.an.filter((t) => t !== null).length - 1);
  if (b.an.includes(null)) return false;
  b.fertig = w.time;
  b.himmel = [...b.himmel.filter((q) => q.figur !== b.figur), { figur: b.figur, ab: w.time + LEBT - 1, nacht: nacht(w) }];
  w.emit('sternbild', FIGUREN.indexOf(b.figur));
  return true;
}
/** Was in dieser Nacht am Himmel steht, und seit wie vielen Sekunden */
export const amHimmel = (w: World): readonly { readonly figur: Figur; readonly seit: number }[] =>
  buch(w).himmel.filter((q) => q.nacht === nacht(w) && w.time >= q.ab).map((q) => ({ figur: q.figur, seit: w.time - q.ab }));
/** Der Mond dieser Nacht: 0 neu, 0,5 voll, bis 1. Voll ist er am 24. Dezember, denn da braucht ihn einer. */
export const mond = (w: World): number => (((nacht(w) - 24) / 29.5 + 0.5) % 1 + 1) % 1;

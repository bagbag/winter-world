import { approach } from '../../core/math.ts';
import { BESUCH, type Besuchsart } from '../../regions/klemmenau/katzenwarte/haltungen.ts';
import { KATZENKOPF } from '../../regions/klemmenau/katzenwarte/lage.ts';
import type { World } from '../world.ts';
import type { Tale } from './index.ts';

/* G9. Die Katze tippt aufs Schaltpult, Klemmenau bietet Fisch, und mit der Zeit wird Freundschaft daraus. Verspielt bleibt sie. */

const WINDE = 'klemmenau/katzenwarte:winde', WARTE = 'ort:katzenwarte', PULT = 'ort:schaltpult';
/** So viel Vertrauen braucht sie, um am Tischrand einzuschlafen. */
const VERTRAUT = 5;
/** Nach so vielen braven Besuchen will sie spielen. Tafel und Stoffmaus zeigen es vorher an. */
const BRAV = 4;
/** Weltstunden, bis Schnurr auf die Idee mit dem Fisch kommt: am nächsten Vormittag */
const EINFALL = 10;
/** Sekunden an der Kurbel für einen Weg der Dose und je Fisch */
const WEG = 14, FISCH = 2;
/** Ab hier zählt ein Besuch: Sie hat gefressen oder getippt. */
const ZÄHLT = 25;
/** So viele Sekunden muss man ruhig zu ihr hinsehen, damit sie schneller Vertrauen fasst, und so nah muss der Blick liegen. */
const BLICK = 5, NAH = 45;
/** Pfoten auf der Warntafel, solange sie da ist */
const PFOTEN: Readonly<Record<Besuchsart, number>> = { abwehr: 4, verspielt: 4, annäherung: 2, freundschaft: 0 };
/** In so vielen Sekunden ist die Dose leer. */
const FRISST = 6;
type F = Record<'vertrauen' | 'brav' | 'da' | 'blick' | 'dose' | 'fische' | 'tafel' | 'hand', number>;

const fressen = (art: Besuchsart, t: number): boolean => {
  const { schritte } = BESUCH[art], i = schritte.findIndex(([, was]) => was === 'fressen');
  return i >= 0 && t > schritte[i]![0] + schritte[i]![2] && t < schritte[i + 1]![0] - 1;
};
export const katzen: Tale<F> = {
  id: 'geschichte:katze', title: 'Katzendiplomatie', who: ['Katzenwart Schnurr', 'Ingenieurin Ohmke', WARTE], kind: 'diplomatie',
  facts: { vertrauen: 0, brav: 0, /** 0 fort, 1 da, 2 lange genug da */ da: 0, blick: 0, /** 0 am Kran … 1 auf dem Rahmen */ dose: 0, fische: 3, /** Zeiger der Warntafel */ tafel: 1, /** Jemand hat die Kurbel gefasst, 0…1 */ hand: 0 },
  awake: (w) => w.people.visits.rooms.has(WINDE),
  states: {
    abwehr: (t) => {
      if (!besucht(t)) return;
      t.go('schaden');
      t.tell('abdruck', 0, true);
    },
    schaden: (t) => {
      besucht(t);
      if (t.age < EINFALL || t.s.facts.da) return;
      kurbeln(t.w, t.s.facts, t.dt);
      if (t.s.facts.dose < 1) return;
      t.go('angebot');
      t.tell('angebot');
    },
    angebot: (t) => {
      if (!friedlich(t)) return;
      t.go('annäherung');
      t.tell('fisch');
    },
    annäherung: (t) => {
      if (friedlich(t) && t.s.facts.vertrauen >= VERTRAUT) t.go('vertraut');
    },
    // Sie ist so weit. Erzählt wird es erst, wenn sie wirklich schläft.
    vertraut: (t) => {
      friedlich(t);
      const q = t.w.events.t.katze!;
      if (besuchsart(t.w) !== 'freundschaft' || q < 58) return;
      t.go('freundschaft');
      t.tell('schläft');
    },
    freundschaft: (t) => void friedlich(t),
  },
  beats: {
    abdruck: { at: PULT, weight: 8, text: () => 'Stromausfall. Auf dem Schaltpult fand man einen Abdruck: vier Zehen, sehr weich.' },
    angebot: { at: WARTE, weight: 5, text: () => 'Klemmenau bietet Verhandlungen an. Und Fisch.' },
    fisch: { at: WARTE, weight: 7, text: () => 'Die Katze nahm den Fisch und ließ das Licht an. Katzenwart Schnurr spricht von einem Durchbruch.' },
    verspielt: { at: PULT, weight: 8, text: (n) => (n % 2 ? 'Die Katze wollte spielen und erwischte das Licht. Es tut ihr leid. Man sah es an den Ohren.' : 'Kurz dunkel, dann ein sehr schuldbewusster Blick. Die Beziehungen gelten weiter als gut.') },
    schläft: { at: WARTE, weight: 10, text: () => 'Die Katze schläft am Tischrand. Bitte fahren Sie leise.' },
  },
  open: ({ state }) => ({ schaden: 'Was mag eine Katze lieber als Schalter?', angebot: 'Mag sie Fisch?', annäherung: 'Kommt sie wieder?', vertraut: 'Kommt sie wieder?', freundschaft: 'Wann will sie wieder spielen?' })[state] ?? null,
};
type T = Parameters<Tale<F>['states'][string]>[0];

/** War sie da und ist jetzt fort? */
function besucht({ w, dt, s: { facts: f } }: T): boolean {
  const t = w.events.t.katze!, art = besuchsart(w);
  f.tafel = approach(f.tafel, t >= 0 ? PFOTEN[art] : art === 'verspielt' ? 3 : art === 'freundschaft' ? 0 : 1, dt * 0.8);
  f.hand = approach(f.hand, anDerKurbel(w) ? 1 : 0, dt);
  if (t >= 0) f.da = Math.max(f.da, t < ZÄHLT ? 1 : 2);
  else if (f.da) {
    const lange = f.da === 2;
    f.da = 0;
    return lange;
  }
  return false;
}
/** Besuch bei gefüllter Dose. Wahr, wenn sie gefressen hat und wieder gegangen ist. */
function friedlich(k: T): boolean {
  const { w, dt, s: { facts: f }, tell } = k, t = w.events.t.katze!, art = besuchsart(w), fort = besucht(k);
  if (t < 0 && !fort) kurbeln(w, f, dt);
  if (t >= 0) {
    // Hängt die Dose noch am Haken, lässt der Kran sie ab, während die Katze sich umsieht.
    f.dose = Math.min(1, f.dose + dt / 10);
    if (fressen(art, t)) f.fische = Math.max(0, f.fische - (dt * 3) / FRISST);
    if (w.viewer.dwell > BLICK && Math.hypot(w.viewer.fx - KATZENKOPF[0], w.viewer.fz - KATZENKOPF[1]) < NAH) f.blick = 1;
  }
  if (!fort) return false;
  if (art === 'verspielt') {
    f.brav = f.blick = 0;
    tell('verspielt', w.day);
    return false;
  }
  f.vertrauen = Math.min(VERTRAUT, f.vertrauen + 1 + f.blick);
  f.brav++;
  f.blick = 0;
  return true;
}
const anDerKurbel = (w: World): boolean => w.people.visits.at(WINDE).some((p) => p.visible && p.pose === 'arbeit');
/** Die Dose bewegt sich nur, wenn jemand an der Winde steht: leer herüber, füllen, voll wieder hinaus. */
function kurbeln(w: World, f: { -readonly [K in keyof F]: number }, dt: number): void {
  if (!anDerKurbel(w)) return;
  if (f.fische >= 3) f.dose = Math.min(1, f.dose + dt / WEG);
  else if (f.dose > 0) f.dose = Math.max(0, f.dose - dt / WEG);
  else f.fische = Math.min(3, f.fische + dt / FISCH);
}

/** Wie der laufende oder nächste Besuch verläuft. Während sie da ist, ändert sich das nicht. */
export function besuchsart(w: World): Besuchsart {
  const { state, facts: f } = w.stories.get(katzen);
  if (state === 'abwehr' || state === 'schaden') return 'abwehr';
  if (f.brav >= BRAV) return 'verspielt';
  return state === 'vertraut' || state === 'freundschaft' ? 'freundschaft' : 'annäherung';
}

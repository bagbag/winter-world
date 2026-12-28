import { dort } from '../../regions/wollweiden/dort.ts';
import type { LineVehicle } from '../line.ts';
import type { World } from '../world.ts';
import type { Tale } from './index.ts';

/* G2. Mutter Masche strickt einen langen Schal, der Zug nimmt ihn mit, und jemand Großes friert weniger. */

const BANK = 'wollweiden/spinnerei:strickbank', HALT = 'ort:masche';
/** Zwölf Streifen, einer je Schaf */
const SCHAFE = 12;
/** So viele Weltstunden Stricken braucht ein ganzer Schal: gut fünf Nachmittage. Bei Schnee strickt sie schneller. */
const STUNDEN = 32, EILE = 1.5, SEKUNDEN = 27.5;
/** So viel strickt sie an einem Tag, an dem niemand zusieht. */
const TAG = 6 / STUNDEN;
/** So viele Stunden liegt der fertige Schal mindestens am Gleis. */
const LIEGT = 6;
/** Jeder dritte verhakt sich am Zug: So viel bleibt übrig, und so viele Sekunden dauert das Aufribbeln. Danach reißt der Faden und rutscht dem Zug hinterher. */
const REST = 0.4, RIBBELN = 22, RUTSCHT = 6;

/** Wer friert, in dieser Reihenfolge. `halt`: Dort lädt der Zug den Schal ab. Neue hinten anhängen, gespeichert ist die Nummer. */
const TRÄGER = [
  { id: 'schneemann', halt: 'ort:kragenknopf', da: (): boolean => true },
  { id: 'pinzette', halt: 'ort:kragenknopf', da: (): boolean => true },
  { id: 'zwinge', halt: 'ort:vorläufig', da: (w: World): boolean => w.people.visits.rooms.has('vorlaeufig/rathaus:zwinge') },
] as const;
type Träger = (typeof TRÄGER)[number]['id'];
type F = Record<'länge' | 'gemeldet' | 'fertig' | 'zug' | 'für' | Träger, number>;

const facts: F = {
  /** 0…1 */ länge: 7 / SCHAFE,
  /** Zuletzt gemeldete Länge in Schafen */ gemeldet: 7,
  /** Schals, die Masche schon hergegeben hat */ fertig: 0,
  /** Welcher Zug ihn lädt, und für wen: Nummer in TRÄGER */ zug: 0, für: 0,
  /** Schals je Träger */ schneemann: 0, pinzette: 0, zwinge: 0,
};

const hält = (w: World, v: LineVehicle | undefined, halt: string): boolean => v?.state === 'hält' && w.ring.line.stopOf(v)?.place === halt;
/** Wer am wenigsten hat, ist dran. */
const nächster = (w: World, f: F): number => TRÄGER.reduce((best, q, i) => (q.da(w) && f[q.id] < f[TRÄGER[best]!.id] ? i : best), 0);
const verhakt = (f: F): boolean => f.fertig % 3 === 2;
const ZAHL = ['null', 'ein', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn', 'elf', 'zwölf'];
const zahl = (n: number): string => ZAHL[n] ?? String(n);

export const schal: Tale<F> = {
  id: 'geschichte:schal', title: 'Der lange Schal', who: ['Mutter Masche', 'ort:deichbank'], kind: 'schal', facts,
  awake: (w) => w.people.visits.rooms.has(BANK),
  states: {
    strickt: ({ w, s: { facts: f }, dt, go, tell }) => {
      const sitzt = dort(w, BANK), schafe = Math.floor(f.länge * SCHAFE + 1e-6);
      if (sitzt) f.länge += (dt / SEKUNDEN / STUNDEN) * (w.weather.snowfall > 0.2 ? EILE : 1);
      if (f.länge >= 1) {
        f.länge = 1;
        go('fertig');
        tell('fertig');
      } else if (!sitzt && schafe > f.gemeldet) {
        // Gemessen wird, wenn sie aufsteht.
        f.gemeldet = schafe;
        tell('misst', schafe);
      }
    },
    fertig: ({ w, s: { facts: f }, age, go }) => {
      const zug = w.ring.line.vehicles.findIndex((v) => hält(w, v, HALT) && v.timer < 1);
      if (zug < 0 || age < LIEGT) return;
      f.zug = zug;
      f.für = nächster(w, f);
      go('lädt');
    },
    // Der Zug steht am Halt Masche. Der Schal rollt sich hinein, oder nur eine Franse bleibt hängen.
    lädt: ({ w, s: { facts: f }, go, tell }) => {
      if (hält(w, w.ring.line.vehicles[f.zug], HALT)) return;
      if (verhakt(f)) {
        go('verhakt');
        tell('verhakt');
      } else {
        f.länge = f.gemeldet = 0;
        go('unterwegs');
        tell('unterwegs', f.für);
      }
    },
    verhakt: ({ s: { facts: f }, dt, go }) => {
      f.länge = Math.max(REST, f.länge - ((1 - REST) / RIBBELN) * dt);
      if (f.länge > REST) return;
      f.gemeldet = Math.floor(REST * SCHAFE);
      f.fertig++;
      go('gerissen');
    },
    gerissen: ({ age, go }) => {
      if (age * SEKUNDEN >= RUTSCHT) go('strickt');
    },
    unterwegs: ({ w, s: { facts: f }, go }) => {
      if (hält(w, w.ring.line.vehicles[f.zug] ?? w.ring.line.vehicles[0], (TRÄGER[f.für] ?? TRÄGER[0]).halt)) go('angekommen');
    },
    // Frühestens am nächsten Morgen trägt ihn der Empfänger.
    angekommen: ({ w, s: { facts: f }, age, go, tell }) => {
      if (w.day * 24 <= w.stamp - age || w.hour < 7 || w.hour > 20) return;
      const { id } = TRÄGER[f.für] ?? TRÄGER[0];
      f[id]++;
      f.fertig++;
      go('strickt');
      tell(id, f[id]);
    },
  },
  away: ({ s }, days) => {
    if (s.state === 'strickt') s.facts.länge = Math.min(1, s.facts.länge + days * TAG);
  },
  beats: {
    misst: { at: 'ort:deichbank', weight: 3, text: (n) => `Der Schal von Mutter Masche misst jetzt ${zahl(n)} ${n === 1 ? 'Schaf' : 'Schafe'}.` },
    fertig: { at: 'ort:deichbank', weight: 5, text: () => 'Mutter Masche ist fertig. Für wen der Schal ist, sagt sie nicht. Er friert offenbar viel.' },
    verhakt: { at: 'ort:deichbank', weight: 7, text: () => 'Der Schal blieb am Zug hängen. Ein Stück ist noch da. Der Rest ist Faden.' },
    unterwegs: { at: 'ort:deichbank', weight: 6, text: (n) => (TRÄGER[n]?.halt === 'ort:kragenknopf' ? 'Der Schal ist abgereist. Sein Ziel liegt nebenan, der Zug fährt aber außen herum.' : 'Der Schal ist abgereist. Er fährt ohne Fahrkarte.') },
    schneemann: { at: 'ort:schneemann', weight: 8, text: (n) => (n > 1 ? 'Der Schneemann hat den Schal gewechselt. Man sieht es nur, wenn man es weiß.' : 'Der Schneemann hat jetzt einen richtigen Schal. Er wirkt gefasster.') },
    pinzette: { at: 'ort:pinzette', weight: 8, text: (n) => (n > 1 ? 'Das Große Ding trägt einen frischen Schal. Herkunft diesmal bekannt.' : 'Das Große Ding trägt jetzt Schal. Fremdenführerin Oda braucht dafür einen Satz mehr.') },
    zwinge: { at: 'ort:schraubzwinge', weight: 8, text: (n) => (n > 1 ? 'Die Schraubzwinge hat einen neuen Schal. Den alten gab sie ungern her.' : 'Die Schraubzwinge trägt Schal. Sie hält ihn sehr fest.') },
  },
  open: ({ state }) => ({ strickt: 'Für wen strickt sie?', fertig: 'Wann kommt der nächste Zug?', unterwegs: 'Wo steigt er aus?', angekommen: 'Wer trägt ihn morgen?' })[state] ?? null,
};

/** Was Bild und Orte vom Schal wissen müssen */
export type Schalbild = {
  /** Reihen auf dem Deich, 0…1, und wie viel davon der wartende Zug schon hat, 0…1 */ readonly länge: number; readonly eingeholt: number;
  /** An diesem Zug hängt der Faden. `los`: So viel davon ist nach dem Reißen schon verschwunden, 0…1. */ readonly faden: { readonly v: LineVehicle; readonly los: number } | null;
};
export function schalbild(w: World): Schalbild {
  const { state, since, facts: f } = w.stories.get(schal), v = w.ring.line.vehicles[f.zug];
  return { länge: f.länge, eingeholt: state === 'lädt' && !verhakt(f) && v ? Math.min(1, v.timer / 12) : 0, faden: v && (state === 'verhakt' || state === 'gerissen') ? { v, los: state === 'verhakt' ? 0 : Math.min(1, ((w.stamp - since) * SEKUNDEN) / RUTSCHT) } : null };
}
export const trägtSchal = (w: World, wer: Träger): boolean => w.stories.get(schal).facts[wer] > 0;

import { perWorld } from '../../../core/per-world.ts';
import type { XZ } from '../../../core/path.ts';
import type { Person } from '../../../sim/people.ts';
import type { Acting, Script, Stand } from '../../../sim/visit.ts';
import type { World } from '../../../sim/world.ts';
import type { Life } from '../../contract.ts';
import { ARBEIT, geht, tut } from '../ablauf.ts';
import { HALLE } from './plan.ts';

const [X, , Z] = HALLE, am = (x: number, z: number): XZ => [X + x, Z + z];
/** Von der Palette neben der Bude zum Stapel gleicher Farbe. Band, Mehl und Glas stehen hinter den Fadenbündeln. */
const WEGE = [
  { ware: 'holz', text: 'Gelb zu Gelb', via: [am(2.4, -2), am(2.4, 3)], at: am(0.3, 2.95), face: am(0, 1.95), zurück: am(0.5, 3.35) },
  { ware: 'papier', text: 'Blau zu Blau', via: [am(2.4, -2), am(2.4, 0)], at: am(1.2, 0), face: am(0, 0), zurück: am(1.75, 0) },
  { ware: 'salz', text: 'Rosa zu Rosa', via: [am(2.35, -2.95)], at: am(1.2, -2.95), face: am(0, -2.95), zurück: am(1.75, -2.95) },
] as const;
export type Ware = (typeof WEGE)[number]['ware'];
const hand = perWorld('streichholzwald/kragenknopf', (): { ware: Ware; wer: Person | null } => ({ ware: 'holz', wer: null }));
/** Welches Stück Stapel gerade trägt */
export const last = (w: World): { ware: Ware; wer: Person } | null => {
  const { ware, wer } = hand(w);
  return wer?.carry ? { ware, wer } : null;
};
/** Herrn Eiligs Koffer steht nur neben der Bank, wenn er selbst da ist und ihn nicht in der Hand hat. */
export const kofferDa = ({ people: { eilig } }: World): boolean => eilig.visible && eilig.hold !== 'koffer' && Math.hypot(eilig.x - X, eilig.z - Z - 6.6) < 3;

function* stapeln(p: Person, a: Acting, s: Stand | null): Script {
  const w = a.world;
  try {
    for (let i = p.circle.visit.int(WEGE.length); !a.over(p); i++) {
      const g = WEGE[i % WEGE.length]!, hin = [am(2.3, -5.9), ...g.via];
      yield* tut(p, a, 2.5, 'sucht das nächste Stück nach der Farbe aus, nicht nach dem Ziel', 'arbeit', s!.face);
      if (a.over(p)) break;
      Object.assign(hand(w), { ware: g.ware, wer: p });
      p.carry = true;
      yield* geht(p, a, `trägt ${g.text}`, [...hin, g.at]);
      p.goal = Math.atan2(g.face[0] - p.x, g.face[1] - p.z);
      yield* w.wait(0.4);
      p.carry = false;
      yield* a.stay(p, 1.5, `legt ${g.text}. Wohin es soll, steht auf der Rückseite`, 'arbeit', g.face);
      yield* a.line(p, g.zurück, 0.8);
      yield* tut(p, a, 2.5, 'tritt zurück und sieht, dass es schief ist', 'schau', g.face);
      yield* a.line(p, g.at, 0.8);
      yield* tut(p, a, 2, 'rückt es gerade', 'arbeit', g.face);
      yield* geht(p, a, 'holt das nächste Stück', [...hin].reverse().concat([s!.at]));
    }
  } finally {
    p.carry = false;
    hand(w).wer = null;
  }
}

const bank = [-0.4, 0.4].map((x): Stand => ({ at: am(x, 6.6), face: am(x, 12), via: [am(-1.57, 5.8), am(-1.57, 7.3), am(x, 7.3)], lift: 0.22 }));
export const life: Life = {
  people: [
    { name: 'Umlademeister Stapel', home: 'bude', coat: 0.12, day: [
      { hour: 5, text: 'fängt an', unterwegs: true, visit: 'streichholzwald/kragenknopf:stapeln' },
      { hour: 12, text: 'macht Mittag', visit: 'streichholzwald/kragenknopf:bank' },
      { hour: 13, text: 'macht weiter', visit: 'streichholzwald/kragenknopf:stapeln' },
      { hour: 21, text: 'schläft, die Socken nach Farben sortiert', at: 'heim', asleep: true },
    ] },
    { name: 'Lehrling Fädchen', home: 'bude', coat: 0.97, day: [
      { hour: 6.6, text: 'holt den Besen', unterwegs: true, visit: 'streichholzwald/kragenknopf:fegen' },
      { hour: 9, text: 'hat gerade nichts zu tun', unterwegs: true, visit: ['spielen', 'schauen', 'sitzen'] },
      { hour: 14, text: 'holt den Besen', unterwegs: true, visit: 'streichholzwald/kragenknopf:fegen' },
      { hour: 16.5, text: 'hat gerade nichts zu tun', unterwegs: true, visit: ['spielen', 'schauen', 'sitzen'] },
      { hour: 20, text: 'schläft', at: 'heim', asleep: true },
    ] },
  ],
  offers: [
    { id: 'streichholzwald/kragenknopf:stapeln', kind: 'helfen', node: 'bude', room: [{ at: am(2.1, -6.6), face: am(1.4, -6.6), via: [am(2.3, -5.9)] }], ...ARBEIT, roofed: true, notes: ['sieht die Palette durch'], script: stapeln },
    { id: 'streichholzwald/kragenknopf:fegen', kind: 'helfen', node: 'bank', room: [{ at: am(1.2, 4.7), face: am(0.6, 5.3) }], ...ARBEIT, roofed: true, pose: 'arbeit', hold: 'besen', notes: ['fegt Fadenreste zusammen. Rot zu Rot'] },
    { id: 'streichholzwald/kragenknopf:bank', kind: 'sitzen', node: 'bank', room: bank, stay: [18, 40], hours: [6, 21], notes: ['sitzt auf der Wartebank und wartet auf nichts Bestimmtes', 'hält einen Platz für Herrn Eilig frei. Vorsorglich'] },
    { id: 'streichholzwald/kragenknopf:ringgleis', kind: 'schauen', node: 'bank', room: [5, 6].map((z): Stand => ({ at: am(-2.37, z), face: am(-8, z) })), stay: [14, 30], hours: [6, 21], notes: ['schaut das Gleis entlang, bis es um die Kurve ist', 'legt das Ohr in den Wind. Kein Zug. Vielleicht doch'] },
  ],
};

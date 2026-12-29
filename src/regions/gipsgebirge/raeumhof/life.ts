import type { Vehicle } from '../../../sim/traffic.ts';
import type { World } from '../../../sim/world.ts';
import type { Person } from '../../../sim/people.ts';
import type { Acting, PlanStep, Script, Stand } from '../../../sim/visit.ts';
import { floorAt } from '../../../world/layout.ts';
import type { Life } from '../../contract.ts';
import { DIENST } from '../ort.ts';
import { BANK, BANK_H, BANK_RY, HOCKER, HOCKER_H, KISTE, LAGE, P, TAFEL, TISCH } from './masse.ts';

const A = 'gipsgebirge/raeumhof:';
/** Der Pflug dieses Hofs */
export const lawine = (w: World): Vehicle | undefined => w.traffic.cars.find((c) => c.name === 'Winterdienst „Lawine“');
/** Der Pflug ruft ihn kurz vor der Abfahrt und gibt ihn frei, sobald er wieder in der Bucht steht. */
const unterwegs = (w: World): boolean => lawine(w)?.called ?? false;

/** Links an der Theke vorbei nach hinten */
const HINTER = [P(-0.9, 1.9), P(-1.27, -0.3), P(-1.5, -0.7), P(-1.5, -1.55)];
const sitz = (u: number, v: number, via: Stand['via']): Stand => ({ at: P(u, v), face: P(TISCH[0], TISCH[1]), sitz: HOCKER_H, ...(via && { via }) });
/** Auf der Bank: `s` längs, `v` nach vorn */
const bank = (s: number, v: number) => P(BANK[0] + s * Math.cos(BANK_RY) + v * Math.sin(BANK_RY), BANK[1] - s * Math.sin(BANK_RY) + v * Math.cos(BANK_RY));
const TÜR = P(1.02, 5.4);

/** Was Schipper tut, solange die Straßen frei sind. Er rechnet jede Sekunde mit Schnee. */
type Handgriff = { readonly weg: readonly (readonly [number, number])[]; readonly face: readonly [number, number]; readonly note: string; readonly hold: 'schaufel' | 'becher' | 'besen' | '' ; readonly pose: 'arbeit' | 'steh' | 'schau' };
const RUNDE: readonly Handgriff[] = [
  { weg: [P(6.2, 4.2), P(7.4, 3.9)], face: P(7.6, 0), note: 'schaufelt Streusalz. Das meiste landet in der Schaufel', hold: 'schaufel', pose: 'arbeit' },
  { weg: [P(3.4, 4.7)], face: P(3.4, 11), note: 'wartet auf Schnee und tut, als hoffe er auf Sonne', hold: '', pose: 'schau' },
  { weg: [P(-1.6, 4.9)], face: P(-1.6, 7), note: 'poliert den Pflug. Er soll ja glänzen, wenn er im Dreck steckt', hold: '', pose: 'arbeit' },
  { weg: [P(-4.6, 3.6)], face: P(-5.4, 1.6), note: 'schiebt den Schnee vor dem Haus von links nach rechts. Morgen dann zurück', hold: 'schaufel', pose: 'arbeit' },
];
/** Fährt der Pflug, sitzt Schipper darin: Dort zeichnet ihn die Ansicht des Fahrzeugs. */
function* mitfahren(p: Person, a: Acting): Script {
  const w = a.world;
  p.note = 'steigt in den Pflug';
  yield* a.line(p, TÜR);
  p.visible = false;
  try {
    p.note = 'räumt die Landstraßen. Hinter ihm ist die Welt gleich wieder weiß';
    while (unterwegs(w)) yield 0.5 + w.time;
  } finally { p.visible = true; }
  p.note = 'steigt aus und zählt die Schneestangen. Es fehlt nur eine';
  yield* a.line(p, P(0, 4.2));
}
function* bereitschaft(p: Person, a: Acting): Script {
  const w = a.world;
  for (let i = 0; !a.over(p); i++) {
    const g = RUNDE[i % RUNDE.length]!, bis = w.time + p.circle.visit.range(14, 24);
    p.hold = g.hold;
    for (const q of g.weg) yield* a.line(p, q);
    while (w.time < bis && !a.over(p)) yield* a.stay(p, 0.5, g.note, g.pose, g.face);
  }
  p.hold = '';
  yield* a.line(p, P(0, 4.4));
}

const theke = (hour: number, text: string): PlanStep => ({ hour, text, visit: `${A}theke` });
const dienst = (hour: number): PlanStep => ({ hour, text: 'hat Bereitschaft', visit: `${A}bereitschaft` });
export const life: Life = {
  people: [
    { name: 'Wirtin Nachschlag', home: 'kanne', coat: 0.94, hat: 0.13, day: [
      { hour: 5, text: 'heizt den Ofen an', visit: `${A}ofen` }, theke(5.8, 'kocht die Suppe'), { hour: 10, text: 'schreibt die Speisekarte', visit: `${A}tafel` },
      theke(10.7, 'steht am Topf'), { hour: 15, text: 'lüftet kurz', visit: `${A}vortuer` }, theke(15.6, 'steht am Topf'), { hour: 21.6, text: 'schläft über der Suppe', at: 'heim', asleep: true },
    ] },
    { name: 'Pflugfahrer Schipper', home: 'kanne', coat: 0.58, hat: 0.13, ruf: { wann: unterwegs, node: 'hof', tut: mitfahren }, day: [
      dienst(4.8), { hour: 12.2, text: 'isst Suppe', visit: `${A}stube` }, dienst(13.2), { hour: 18.6, text: 'isst noch einmal Suppe', visit: `${A}stube` }, dienst(19.4),
      { hour: 20.7, text: 'schläft in Stiefeln', at: 'heim', asleep: true },
    ] },
  ],
  offers: [
    { ...DIENST, id: `${A}ofen`, kind: 'helfen', node: 'hof', roofed: true, room: [{ at: P(-1.2, 0.95), face: P(-1.85, 0.15), via: [P(-0.6, 2)] }], pose: 'arbeit', notes: ['heizt den Ofen an. Er bekommt sein Frühstück immer zuerst'] },
    { ...DIENST, id: `${A}theke`, kind: 'helfen', node: 'hof', roofed: true, room: [{ at: P(0.45, -1.55), face: P(0.45, 2), via: HINTER, lift: KISTE }], pose: 'arbeit', notes: ['rührt um. Einmal am Tag kommt etwas Neues hinein: Wasser', 'teilt aus. Die Kelle fasst genau einen Hunger', 'kostet die Suppe. Sie ist noch da'] },
    { ...DIENST, id: `${A}tafel`, kind: 'helfen', node: 'hof', room: [{ at: P(3.05, 3.7), face: P(TAFEL[0], TAFEL[1]), via: [P(2.2, 4.1)] }], pose: 'arbeit', notes: ['schreibt die Speisekarte. Lange überlegen muss sie nicht'] },
    { ...DIENST, id: `${A}vortuer`, kind: 'helfen', node: 'hof', room: [{ at: P(-1.5, 3.5), face: P(-1.5, 11) }], pose: 'steh', hold: 'becher', notes: ['schaut nach, ob es noch Winter ist'] },
    { ...DIENST, id: `${A}bereitschaft`, kind: 'helfen', node: 'hof', roofed: true, room: 1, notes: ['hat Bereitschaft'], script: bereitschaft },

    { id: `${A}stube`, kind: 'essen', node: 'hof', roofed: true, hours: [6, 21], room: [sitz(...(HOCKER[0] as [number, number]), [P(0.1, 2.3)]), sitz(...(HOCKER[1] as [number, number]), [P(0.1, 2.3), P(0.35, 0.3), P(1.3, -0.1)])], pose: 'speist', stay: [30, 60], notes: ['isst Suppe. Es gab auch etwas anderes, nämlich mehr Suppe', 'löffelt langsam, damit draußen noch etwas Winter vergeht'], appeal: (_, w) => (w.weather.kind === 'schnee' || w.hour > 16 ? 2 : 1) },
    { id: `${A}tresen`, kind: 'essen', node: 'hof', roofed: true, hours: [6, 21], room: [{ at: P(-0.35, -0.2), face: P(-0.2, -2), via: [P(-0.5, 2)] }], pose: 'schau', hold: 'becher', stay: [15, 35], notes: ['trinkt Suppe aus dem Becher. Sie ist zum Mitnehmen, aber niemand geht', 'fragt nach dem Rezept. Es ist geheim und heißt Wasser'] },
    { id: `${A}bank`, kind: 'sitzen', node: 'hof', hours: [7, 20], room: [-0.42, 0.42].map((s) => ({ at: bank(s, 0.05), face: bank(s, 5), via: [P(-3.4, 4)], sitz: LAGE[1] + BANK_H - floorAt(...bank(s, 0.05)) })), stay: [25, 60], notes: ['hält die Füße in den warmen Schnee neben der Kanne', 'wartet auf den Bus und hofft, dass er sich Zeit lässt'] },
    { id: `${A}salz`, kind: 'spielen', node: 'salz', hours: [8, 18], room: [{ at: P(5.4, 2.9), face: P(7.4, 1.4) }], pose: 'arbeit', stay: [10, 20], appeal: (p) => (p.kind === 'kind' ? 2 : 0), notes: ['probiert, ob rosa Salz nach Erdbeere schmeckt. Nein', 'baut eine Burg aus Streusalz. Sie hält sogar bei Tauwetter'] },
  ],
};

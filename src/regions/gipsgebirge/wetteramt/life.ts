import type { XZ } from '../../../core/path.ts';
import type { Hold, Person, Pose } from '../../../sim/people.ts';
import type { Acting, Script } from '../../../sim/visit.ts';
import type { Life } from '../../contract.ts';
import { DIENST, at, type Lage } from '../ort.ts';
import { KURBEL, vorhersage } from './dienst.ts';
import { LAGE } from './masse.ts';

/** Punkt auf dem Sieb, von seiner Mitte aus, und Punkt in der Schreibstube */
const S = (u: number, v: number): XZ => at(LAGE, u, v);
const STUBE: Lage = [S(2.7, -2.3)[0], LAGE[1], S(2.7, -2.3)[1], 0.06];
const I = (u: number, v: number): XZ => at(STUBE, u, v);

const WORT = { klar: 'Sonne', wolken: 'Wolken', schnee: 'Schnee', sturm: 'Sturm', nebel: 'Nebel' } as const;
type Gang = { readonly weg: readonly XZ[]; readonly face: XZ; readonly note: string; readonly pose: Pose; readonly hold?: Hold };
/** Hinter der Stube ist es eng: links die Tafel, rechts die Wand, davor das Barometer. */
const NORD: readonly XZ[] = [S(0.9, 1.3), S(0.85, -0.3), S(0, -1.6), S(-0.25, -2.5), S(-0.3, -4.2)];
const RUNDE: readonly Gang[] = [
  { weg: NORD, face: S(-0.4, -6.2), note: 'zählt die Umdrehungen des Windmessers. Bei hundert verzählt sie sich nie', pose: 'schau', hold: 'fähnchen' },
  { weg: [...NORD].reverse().concat([S(-0.4, 1.2)]), face: S(-0.35, -0.2), note: 'klopft ans Barometer. Es klopft nicht zurück', pose: 'arbeit' },
  { weg: [S(-7.3, 1.5), S(-7.3, 0), S(-12.2, 0)], face: S(-15, 0), note: 'prüft die Winde vom Ballon', pose: 'arbeit' },
  { weg: [S(-7.3, 0), S(-7.3, 1.5), S(-3.7, 1.5)], face: S(-3.7, -2.5), note: 'vergleicht „Jetzt“ mit jetzt', pose: 'schau', hold: 'brief' },
];

/** Von Messung zu Messung, bis es Zeit für etwas anderes ist. Endet dort, wo die Runde beginnt. */
function* runde(p: Person, a: Acting): Script {
  while (!a.over(p)) for (const g of RUNDE) {
    p.hold = g.hold ?? '';
    for (const q of g.weg) yield* a.line(p, q);
    // Wer geht, geht den Weg zu Ende, bleibt aber nirgends mehr stehen.
    if (!a.over(p)) yield* a.stay(p, p.circle.visit.range(7, 12), g.note, g.pose, g.face);
  }
  p.hold = '';
}
/** Um 17 Uhr klappt „Nachher“ um. Sie sagt es an, das Wetter daneben sagt etwas anderes. */
function* ausruf(p: Person, a: Acting): Script {
  const w = a.world, tafel = S(-2.3, -1.2);
  while (!a.over(p)) {
    if (w.hour < 17) yield* a.stay(p, 1, 'wartet, bis „Nachher“ umklappt', 'schau', tafel);
    else {
      const v = WORT[vorhersage(w.stamp)], jetzt = WORT[w.weather.kind];
      yield* a.stay(p, 4, `ruft ins Tal: „Morgen ${v}!“ ${v === jetzt ? 'Heute auch, das macht sie misstrauisch' : `Es ist gerade ${jetzt}`}`, 'wink', S(-2.3, 9));
    }
  }
}
/** Hinter der Tafel steht, wie oft es stimmte. */
function* strichliste(p: Person, a: Acting): Script {
  const w = a.world, v = WORT[vorhersage(w.stamp - 24)], jetzt = WORT[w.weather.kind], stimmt = v === jetzt;
  w.chronicle.log('vorhersage', stimmt ? `Das Wetteramt sagte ${v} voraus, und es kam ${v}. Wetterwartin Siebeck prüft, wie das passieren konnte.` : `Das Wetteramt sagte ${v} voraus. Es kam ${jetzt}. Die Messung war einwandfrei.`, stimmt ? 5 : 3);
  p.note = stimmt ? 'macht links einen Strich. Links stehen wenige' : 'macht rechts einen Strich. Rechts wird der Platz knapp';
  while (!a.over(p)) yield* a.stay(p, 2, p.note, 'arbeit', S(-3.8, -2.5));
}
/** Haken stellt den Topf unten in den Korb, sie nimmt ihn oben heraus. */
function* suppe(p: Person, a: Acting): Script {
  const korb = S(-6.3, 5.4), da = a.world.time + 9;
  while (!a.over(p)) {
    const warten = a.world.time < da;
    p.hold = warten ? '' : 'becher';
    yield* a.stay(p, 1, warten ? 'zieht den Suppenkorb herauf' : 'isst Hakens Suppe. Windstärke null', warten ? 'arbeit' : 'steh', warten ? korb : S(-5, 9));
  }
  p.hold = '';
}

const HAUS = [S(-3.05, 1.7), S(-3.05, 5.75)] as const;
export const life: Life = {
  people: [{
    name: 'Wetterwartin Siebeck', home: 'stube', coat: 0.52, hat: 0.15,
    day: [
      { hour: 5, text: 'liest die Messhütte ab', visit: 'gipsgebirge/wetteramt:messhuette' },
      { hour: 6, text: 'geht die Messrunde', visit: 'gipsgebirge/wetteramt:runde' },
      { hour: 7.7, text: 'räumt das Sieb', visit: KURBEL },
      { hour: 9.1, text: 'misst alles noch einmal', visit: 'gipsgebirge/wetteramt:runde' },
      { hour: 11, text: 'schreibt die Werte ab', visit: 'gipsgebirge/wetteramt:schreibtisch' },
      { hour: 12.9, text: 'wartet auf die Suppe', visit: 'gipsgebirge/wetteramt:suppe' },
      { hour: 14, text: 'schaut nach Süden', visit: 'gipsgebirge/wetteramt:suedblick' },
      { hour: 16.7, text: 'klappt die Vorhersage um', visit: 'gipsgebirge/wetteramt:ausruf' },
      { hour: 17.5, text: 'schreibt die Vorhersage', visit: 'gipsgebirge/wetteramt:schreibtisch' },
      { hour: 20, text: 'führt die Strichliste', visit: 'gipsgebirge/wetteramt:strichliste' },
      { hour: 21, text: 'schläft. Der Hahn hat Dienst', at: 'heim', asleep: true },
    ],
  }],
  offers: [
    { ...DIENST, id: 'gipsgebirge/wetteramt:messhuette', kind: 'helfen', node: 'aussicht', room: [{ at: S(4.65, 5.65), face: S(4.95, 4), via: [S(3.4, 5.7)] }], pose: 'schau', hold: 'brief', notes: ['liest die Messhütte ab und schreibt mit. Auf drei Stellen genau'] },
    { ...DIENST, id: 'gipsgebirge/wetteramt:runde', kind: 'helfen', node: 'tafel', room: 1, notes: ['geht die Messrunde'], script: runde },
    { ...DIENST, id: KURBEL, kind: 'helfen', node: 'steg', room: [{ at: S(0.25, 6.2), face: S(-1, 6.4), via: [S(0.3, 2), S(0.3, 5)] }], pose: 'arbeit', notes: ['kurbelt das Sieb frei. Unten hält man das für Wetter'] },
    { ...DIENST, id: 'gipsgebirge/wetteramt:schreibtisch', kind: 'helfen', node: 'steg', roofed: true, room: [{ at: I(0.72, 0.12), face: I(1.22, 0.72), via: [I(0, 3), I(0.05, 1.2), I(0.1, 0.2)], lift: 0.23 }], pose: 'sitz', notes: ['tippt die Vorhersage. Sie ist sehr genau', 'verdächtigt schriftlich das Große Auge'] },
    { ...DIENST, id: 'gipsgebirge/wetteramt:suppe', kind: 'essen', node: 'tafel', room: [{ at: S(-5, 5.7), face: S(-6.3, 5.4), via: HAUS }], notes: ['wartet auf die Suppe'], script: suppe },
    { ...DIENST, id: 'gipsgebirge/wetteramt:suedblick', kind: 'schauen', node: 'aussicht', room: [{ at: S(0.9, 6.95), face: S(0, 30) }], notes: ['schaut nach Süden. Irgendwer dort dreht am Wetter', 'sucht am Himmel das Große Auge'] },
    { ...DIENST, id: 'gipsgebirge/wetteramt:ausruf', kind: 'helfen', node: 'tafel', room: [{ at: S(-2.3, 1.5), face: S(-2.3, -1.2) }], notes: ['wartet, bis „Nachher“ umklappt'], script: ausruf },
    { ...DIENST, id: 'gipsgebirge/wetteramt:strichliste', kind: 'helfen', node: 'steg', room: [{ at: S(-3.8, -4.1), face: S(-3.8, -2.5), via: NORD }], notes: ['führt die Strichliste'], script: strichliste },

    { id: 'gipsgebirge/wetteramt:tafel', kind: 'schauen', node: 'tafel', hours: [7, 20], room: [-4.8, -3.7].map((u) => ({ at: S(u, 1), face: S(u, -2.5) })), pose: 'schau', stay: [12, 25], notes: ['liest die Vorhersage und zieht vorsichtshalber das Gegenteil an', 'vergleicht die Vorhersage mit dem Himmel'] },
    { id: 'gipsgebirge/wetteramt:aussicht', kind: 'schauen', node: 'aussicht', hours: [7, 20], room: [{ at: S(2.6, 6.95), face: S(3, 30) }, { at: S(3.9, 6.3), face: S(8, 30) }], stay: [20, 40], notes: ['schaut bis zum Tischrand', 'zeigt auf die Stadt. Sie liegt genau dort, wo man sie vermutet hat'] },
    { id: 'gipsgebirge/wetteramt:haeuschen', kind: 'schauen', node: 'tafel', hours: [7, 20], room: [{ at: S(-3.7, 6.2), face: S(-4.9, 4), via: HAUS }], stay: [10, 20], notes: ['fragt das Wetterhäuschen. Es liegt öfter richtig'] },
    { id: 'gipsgebirge/wetteramt:ballon', kind: 'schauen', node: 'ballon', hours: [7, 20], room: [{ at: S(-11.4, 0), face: S(-15, 0) }], pose: 'schau', stay: [15, 25], notes: ['schaut dem Ballon beim Schweben zu'], open: (w) => w.weather.wind < 0.5 },
    { id: 'gipsgebirge/wetteramt:schneemann', kind: 'spielen', node: 'treppenfuß', hours: [7, 18], room: [{ at: S(-1.1, 8.3), face: S(-0.9, 5.3) }], stay: [15, 30], notes: ['besucht den Schneemann unter dem Sieb. Er hat als Einziger einen Schirm'], appeal: (p) => (p.kind === 'kind' ? 2 : 0.4) },
  ],
};

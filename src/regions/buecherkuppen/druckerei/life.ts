import type { XZ } from '../../../core/path.ts';
import type { Person } from '../../../sim/people.ts';
import type { Acting, Offer, Script, Stand } from '../../../sim/visit.ts';
import type { Life } from '../../contract.ts';
import { ARBEIT, GROSSE, bleib, interview, platz, reihum, type Tat } from '../ablauf.ts';
import { punkt } from '../ort.ts';
import { ANRUF, STAND as S } from './masse.ts';
import { druckerei } from './zustand.ts';

type Ablauf = NonNullable<Offer['script']>;
const s = (x: number, z: number): XZ => punkt(S, x, z);
/** Vor dem Sicherungskasten am rechten Pfeiler */
export const KASTEN: Stand = platz(S, [4.6, 4.4], [4.6, 3.4]);
/** Solange drinnen jemand arbeitet, brennt das Licht. */
const beiLicht = (run: Ablauf): Ablauf => function* (p, a, stand) {
  const d = druckerei(a.world);
  d.arbeiten++;
  try {
    yield* run(p, a, stand);
  } finally {
    d.arbeiten--;
  }
};
const tippen: readonly Tat[] = [
  { sec: 9, note: 'tippt, was stimmt. Es wird kurz', pose: 'werkelt' }, { sec: 6, note: 'liest nach, was gut klingt', pose: 'sitz', hold: 'brief', mood: 'froh' },
  { sec: 5, note: 'sieht die Zettelwand nicht an. Der Drache sieht zurück', pose: 'sitz' }, { sec: 4, note: 'trinkt kalten Kaffee', pose: 'sitz', hold: 'becher' },
];
const redaktion = beiLicht(function* (p, a, stand) {
  const w = a.world, face = stand!.face;
  for (let i = 0; !a.over(p); i++) {
    const t = tippen[i % tippen.length]!, seit = w.hour - ANRUF;
    p.hold = '';
    if (seit >= 0 && seit < 0.2) {
      p.mood = 'grantig';
      yield* bleib(p, a, 1, 'lässt es dreimal läuten. Es ist bestimmt Lupe', 'sitz', face);
    } else if (seit >= 0.2 && seit < 0.5) {
      p.mood = 'staunt';
      p.hold = 'brief';
      yield* bleib(p, a, 1, 'schreibt auf, was Lupe gesehen haben will. Rein vorsorglich', 'sitz', face);
    } else {
      p.hold = t.hold ?? '';
      p.mood = t.mood ?? 'ruhig';
      // Kurz vor dem Anruf nichts Langes mehr anfangen
      yield* bleib(p, a, seit < 0 && seit > -0.4 ? 1 : t.sec, t.note, t.pose, face);
    }
  }
  p.hold = '';
});
/** Gedruckt wird von halb fünf bis Viertel vor sechs, aber nur, wenn jemand den Hebel umlegt. */
const ANDRUCK = 4.5, SCHLUSS = 5.75;
const presse = beiLicht(function* (p, a, stand) {
  const w = a.world, d = druckerei(w), face = stand!.face, laeuft = () => w.hour >= ANDRUCK && w.hour < SCHLUSS;
  try {
    while (!a.over(p)) {
      if (laeuft() && !d.druckt) {
        yield* a.stay(p, 1.5, 'legt den Hebel um', 'arbeit', face);
        d.druckt = true;
      } else if (!laeuft() && d.druckt) {
        yield* a.stay(p, 1.5, 'hält die Presse an', 'arbeit', face);
        d.druckt = false;
      } else if (d.druckt && w.power.failed[QUARTIER(p)]) yield* a.stay(p, 2, 'wartet auf Strom. Das kommt morgen auf Seite eins', 'steh', face);
      else yield* a.stay(p, 1.5, d.druckt ? 'sieht zu, wie es wahr wird' : w.hour < ANDRUCK ? 'liest ein letztes Mal Korrektur' : 'findet den ersten Druckfehler', 'schau', face);
    }
  } finally {
    d.druckt = false;
  }
});
const QUARTIER = (p: Person): number => p.home!.quarter;

const BRIEFKASTEN = s(-6.6, 5.9);
function* einwerfen(p: Person, a: Acting, note: string): Script {
  druckerei(a.world).klappe = a.world.time;
  yield* a.stay(p, 1.8, note, 'arbeit', BRIEFKASTEN);
  p.hold = '';
}
/** Fußnote wirft seine Korrektur ein, geht drei Schritte, kehrt um und berichtigt sie. */
function* leserbrief(p: Person, a: Acting, stand: Stand | null): Script {
  yield* einwerfen(p, a, 'wirft einen Leserbrief ein');
  if (p.name !== 'Bruder Fußnote') return;
  yield* a.line(p, s(-6.2, 9.2));
  yield* a.stay(p, 2, 'bleibt stehen. Da fehlte ein Komma', 'steh', s(-6, 14));
  p.hold = 'brief';
  yield* a.line(p, stand!.at);
  yield* einwerfen(p, a, 'wirft die Berichtigung der Berichtigung ein');
  a.world.chronicle.log('korrektur', 'Bruder Fußnote berichtigt die gestrige Berichtigung. Die Redaktion dankt und berichtigt den Dank.', 3);
}
/** Eine Runde: läuten, dann rufen. Was in der Zeitung steht, erfährt man beim Kauf. */
function* ausrufen(p: Person, a: Acting, stand: Stand | null): Script {
  for (let i = 0; !a.over(p); i++) {
    p.hold = '';
    druckerei(a.world).ruf = a.world.time;
    yield* a.stay(p, 2.2, 'läutet die Botenglocke', 'wink', stand!.face);
    p.hold = 'noten';
    yield* bleib(p, a, 6, ['ruft: „Extrablatt!“ Es ist das normale', 'ruft: „Neues vom Tisch!“ Es ist von gestern', 'ruft die Überschrift. Den Rest muss man kaufen'][i % 3]!, 'singt', stand!.face);
  }
  p.hold = '';
}

const STUHL = platz(S, [-6.26, -0.5], [-6.26, 4], { via: [[-6.7, 2.05], [-7.83, 1.45], [-7.83, -0.4]], sitz: 0.53 });
export const life: Life = {
  people: [
    {
      name: 'Redakteurin Agathe Letter', home: 'redaktion', coat: 0.02, day: [
        { hour: 3, text: 'schreibt die Morgenausgabe', visit: 'buecherkuppen/druckerei:redaktion' }, { hour: 4.4, text: 'lässt drucken', visit: 'buecherkuppen/druckerei:presse' },
        { hour: 6, text: 'schläft unter der Ausgabe von gestern', at: 'heim', asleep: true }, { hour: 11, text: 'führt Interviews an der Laderampe', visit: 'buecherkuppen/druckerei:interview' },
        { hour: 16, text: 'führt Interviews an der Fliegerrampe', visit: 'buecherkuppen/bibliothek:interview' }, { hour: 20.4, text: 'leert den Briefkasten', visit: 'buecherkuppen/druckerei:kasten' },
        { hour: 20.9, text: 'sortiert nach Wahrheit und Klang', visit: 'buecherkuppen/druckerei:redaktion' }, { hour: 22.5, text: 'schläft unter der Ausgabe von gestern', at: 'heim', asleep: true },
      ],
    },
    {
      name: 'Setzer Blocksatz', home: 'satzspiegel', coat: 0.62, day: [
        { hour: 3.1, text: 'setzt die Titelseite', visit: 'buecherkuppen/druckerei:setztisch' }, { hour: 4.9, text: 'prüft die Bündel', visit: 'buecherkuppen/druckerei:bündel' },
        { hour: 6.4, text: 'sieht nach den Buchstaben', unterwegs: true, visit: 'buecherkuppen/buchstabenweide:hüten' }, { hour: 7.4, text: 'schläft bündig', at: 'heim', asleep: true }, { hour: 12.5, text: 'sieht nach den Buchstaben', unterwegs: true, visit: 'buecherkuppen/buchstabenweide:hüten' }, { hour: 19.3, text: 'ordnet seine Löffel nach Größe', at: 'heim' }, { hour: 21, text: 'schläft bündig', at: 'heim', asleep: true },
      ],
    },
    {
      name: 'Zeitungsbote Zwiebelfisch', home: 'satzspiegel', coat: 0.12, day: [
        { hour: 6, text: 'ruft den Tischrand-Boten aus', visit: 'buecherkuppen/druckerei:ausrufen' }, { hour: 9.5, text: 'ruht die Stimme aus', at: 'heim' }, { hour: 12, text: 'spaziert schweigend', unterwegs: true, visit: ['sitzen', 'schauen'] }, { hour: 16.4, text: 'gibt ein Interview. Laut', visit: 'buecherkuppen/bibliothek:befragt' },
        { hour: 18.5, text: 'liest endlich selbst die Zeitung', at: 'heim' }, { hour: 20, text: 'schläft. Leise', at: 'heim', asleep: true },
      ],
    },
  ],
  offers: [
    { id: 'buecherkuppen/druckerei:redaktion', kind: 'helfen', node: 'tür:redaktion', room: [STUHL], roofed: true, notes: ['setzt sich an die Schreibmaschine'], script: redaktion, ...ARBEIT },
    { id: 'buecherkuppen/druckerei:presse', kind: 'helfen', node: 'presse', room: [platz(S, [-2.95, 2.75], [-2.95, 1.7], { via: [[-1.8, 3.9]] })], roofed: true, notes: ['steht an der Presse'], script: presse, ...ARBEIT },
    {
      id: 'buecherkuppen/druckerei:setztisch', kind: 'helfen', node: 'presse', room: [platz(S, [-3.8, 3.05], [-4, 1.6], { via: [[-3, 3.9]] })], roofed: true, notes: ['setzt Blei'], ...ARBEIT,
      script: beiLicht((p, a, stand) => reihum(p, a, stand!.face, [{ sec: 9, note: 'setzt die Titelseite, spiegelverkehrt', pose: 'arbeit' }, { sec: 5, note: 'sucht ein E. Es sind immer die E', pose: 'arbeit' }, { sec: 4, note: 'liest rückwärts Korrektur', pose: 'steh', hold: 'brief' }])),
    },
    {
      id: 'buecherkuppen/druckerei:bündel', kind: 'helfen', node: 'presse', room: [platz(S, [6.1, 3.5], [6.1, 2.4], { via: [[5.8, 4.3]] })], roofed: true, notes: ['prüft die Bündel'], ...ARBEIT,
      script: beiLicht((p, a, stand) => reihum(p, a, stand!.face, [{ sec: 7, note: 'klopft den Stapel gerade', pose: 'arbeit' }, { sec: 5, note: 'prüft den Rand. Der Inhalt ist Agathes Sache', pose: 'steh', hold: 'noten' }])),
    },
    { id: 'buecherkuppen/druckerei:ausrufen', kind: 'helfen', node: 'aushang', room: [platz(S, [6.33, 6.35], [6.33, 12], { via: [[5.6, 7.3]], lift: 0.3 })], notes: ['ruft die Zeitung aus'], script: ausrufen, ...ARBEIT },
    { id: 'buecherkuppen/druckerei:zeitung', kind: 'kaufen', node: 'aushang', room: [platz(S, [6.9, 7.6], [6.33, 6.35])], hours: [6, 9.5], stay: [4, 8], open: (w) => w.people.visits.at('buecherkuppen/druckerei:ausrufen').length > 0, appeal: GROSSE, take: 'noten', notes: ['kauft eine Zeitung und fragt, ob es stimmt'] },
    { id: 'buecherkuppen/druckerei:aushang', kind: 'schauen', node: 'aushang', room: [platz(S, [4.1, 7.5], [4.4, 6.3]), platz(S, [4.9, 7.6], [4.6, 6.3])], hours: [7, 20], stay: [10, 22], notes: ['liest die Vermisstenanzeige. Es ist eine Bratwurst', 'liest die Überschrift und nickt'] },
    { id: 'buecherkuppen/druckerei:leserbrief', kind: 'helfen', node: 'leserbriefe', room: [platz(S, [-6.45, 6.75], [-6.6, 5.9])], hours: [7, 21], stay: [20, 30], bring: 'brief', notes: ['bringt einen Leserbrief'], script: leserbrief, appeal: () => 0 },
    {
      id: 'buecherkuppen/druckerei:kasten', kind: 'helfen', node: 'leserbriefe', room: [platz(S, [-6.45, 6.75], [-6.6, 5.9])], stay: [900, 900], take: 'brief', notes: ['leert den Briefkasten'], appeal: () => 0,
      script: function* (p, a, stand) {
        druckerei(a.world).klappe = a.world.time;
        yield* a.stay(p, 2, 'leert den Briefkasten', 'arbeit', stand!.face);
        p.hold = 'brief';
        p.mood = 'lacht';
        yield* bleib(p, a, 5, 'liest Fußnotes Korrektur. Die schönste wird gedruckt', 'steh', stand!.face);
      },
    },
    { id: 'buecherkuppen/druckerei:interview', kind: 'helfen', node: 'presse', room: [platz(S, [7.35, 2.42], [8.2, 3], { via: [[6.9, 4.3], [7.35, 3.2]], sitz: 0.48 })], notes: ['führt Interviews'], script: interview('buecherkuppen/druckerei:befragt'), ...ARBEIT },
    { id: 'buecherkuppen/druckerei:befragt', kind: 'sitzen', node: 'presse', room: [platz(S, [8.55, 2.42], [7.7, 3], { via: [[7.9, 4.3], [8.5, 3.2]], sitz: 0.48 })], hours: [10.5, 13.5], stay: [30, 45], notes: ['erzählt Agathe etwas. Es klingt gut', 'möchte anonym bleiben. Alle grüßen'] },
  ],
};

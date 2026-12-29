import type { XZ } from '../../../core/path.ts';
import type { Hold, Person, Pose } from '../../../sim/people.ts';
import type { Acting, Offer, PlanStep, Script } from '../../../sim/visit.ts';
import type { Life } from '../../contract.ts';
import { LAGER, NEST, REEL, REEL_TOP, STECKER, TAPE, WHEEL } from './masse.ts';
import { plan } from './plan.ts';

const NODES = plan.walk!.nodes, Z = TAPE.z, SEA = 130, WAND = Z - 0.55;
const never = (): number => 0;
const WORK = { stay: [900, 900], appeal: never } as const;
type Station = { readonly node: string; readonly at: XZ; readonly face: XZ; readonly pose: Pose; readonly hold?: Hold; readonly note: string };

/** Runde von Station zu Station, bis die Zeit um ist. Endet am Wegpunkt der letzten. */
const runde = (stationen: readonly Station[]) => function* (p: Person, a: Acting): Script {
  const w = a.world, P = w.people, own = p.note;
  for (let i = p.circle.visit.int(stationen.length); !a.over(p); i++) {
    const s = stationen[i % stationen.length]!;
    p.note = own;
    yield* a.walk(p, `harzmeer/kante:${s.node}`);
    if (a.over(p)) return;
    yield* P.line(p, [s.at], p.pace);
    p.note = s.note;
    p.hold = s.hold ?? '';
    const till = w.time + p.circle.visit.range(16, 28);
    yield* P.stay(p, () => w.time >= till || a.over(p), s.face, s.pose);
    p.hold = '';
    yield* P.line(p, [NODES[s.node]!], p.pace);
  }
};
/** Platz dicht an der Wand, `dx` neben dem Wegpunkt */
const vor = (node: string, dx: number, note: string, pose: Pose = 'arbeit'): Station => {
  const x = NODES[node]![0] + dx;
  return { node, at: [x, WAND], face: [x, 74], pose, note };
};

const offers: readonly Offer[] = [
  { ...WORK, id: 'harzmeer/kante:messen', kind: 'helfen', node: 'ende', room: 1, notes: ['misst nach, ob der Tisch noch so lang ist wie gestern'], script: runde([
    vor('ende', -1.2, 'liest siebzig ab und ist erleichtert', 'schau'), vor('rad', 3.6, 'misst den Wasserfall. Er hält nicht still'), vor('papier', 0.8, 'liest die Wand. Sie ist mitten im Satz abgerissen', 'schau'),
    vor('anfang', 1.6, 'sieht nach, ob die Null noch da ist', 'schau'), { node: 'nest', at: [NEST[0] + 1.6, Z + 0.4], face: [NEST[0], 74], pose: 'schau', note: 'schätzt die Nachbarin auf vier Zentimeter. Ohne Schwanz' },
  ]) },
  { ...WORK, id: 'harzmeer/kante:pflege', kind: 'helfen', node: 'feld', room: 1, notes: ['klopft die Kante ab. Sie klopft nicht zurück'], script: runde([
    vor('rad', -3.6, 'ölt das Rad. Ein Tropfen für das Lager, einer für das Gewissen'), vor('papier', -2.6, 'klopft an den Pfosten. Er klingt nach Pfosten'), vor('rolle', 2.6, 'streicht ein Brett. Es war schon gestrichen, aber anders'),
    vor('papier', 1.4, 'stopft Zeitung nach. Die von gestern hält am besten'), { node: 'rad', at: [WHEEL[0] + 1.5, Z + 0.4], face: [WHEEL[0], 75], pose: 'schau', note: 'sieht dem Rad zu. Es ist sein Feierabend, nur früher' },
  ]) },
  { id: 'harzmeer/kante:nest', kind: 'schauen', node: 'nest', room: [-1.7, -0.6, 0.5].map((x) => ({ at: [NEST[0] + x, WAND + 0.1] as XZ, face: [NEST[0] - 0.6, 74] as XZ })), stay: [24, 48], notes: ['zählt mit, wie sie atmet. Bei zwölf muss man selbst gähnen', 'steht ganz still vor dem Nest', 'legt ihr einen Krümel hin, für später'] },
  { ...WORK, id: 'harzmeer/kante:rolle', kind: 'spielen', node: 'rolle', room: [{ at: [REEL[0], REEL[1] + 0.05], face: [REEL[0], SEA], via: [[REEL[0], Z - 0.05]], sitz: REEL_TOP }], pose: 'sitz', notes: ['angelt mit einem Faden. Bisher hat das Meer nicht angebissen'] },
  { id: 'harzmeer/kante:wasserfall', kind: 'schauen', node: 'rad', room: [-1.6, -0.5].map((x) => ({ at: [WHEEL[0] + x, Z + 0.35] as XZ, face: [WHEEL[0], 75] as XZ })), stay: [20, 45], notes: ['schaut dem See beim Auslaufen zu. Er wird nicht weniger'] },
  { ...WORK, id: 'harzmeer/kante:lager', kind: 'helfen', node: 'lager', room: 1, notes: ['führt die Liste. Alles ist doppelt, nur er nicht'], script: runde([
    vor('lager', 2.2, 'staubt den Mond ab. Er scheint zurück'), vor('lager', -2.8, 'zählt die Tannen. Es sind immer noch drei'), vor('lager', -0.3, 'prüft den Schnee. Fein ist fein und grob ist grob', 'schau'),
    vor('stecker', 2.4, 'horcht am Stecker. Er summt etwas Weihnachtliches', 'schau'), { node: 'stube', at: [-46.2, 77.6], face: [-46.2, SEA], pose: 'schau', note: 'schaut aufs Meer. Davon gibt es nur eins' },
  ]) },
  { id: 'harzmeer/kante:mond', kind: 'schauen', node: 'lager', room: [1.3, 3.6].map((x) => ({ at: [LAGER[0] + x, WAND] as XZ, face: [LAGER[0] + 2.75, 73.7] as XZ })), stay: [22, 45], notes: ['fragt, ob man den Mond auch leihen kann', 'winkt dem Ersatzmond. Er hat ja sonst keinen'] },
  { id: 'harzmeer/kante:stecker', kind: 'schauen', node: 'stecker', room: [-0.9, 0.5].map((x) => ({ at: [STECKER[0] + x, WAND + 0.25] as XZ, face: [STECKER[0], 75] as XZ })), stay: [18, 36], notes: ['liest das Schild am Stecker und nimmt die Hände in die Taschen', 'überlegt, was wohl passiert. Und geht dann doch lieber'] },
];
const visit = (hour: number, text: string, what: Offer['id'] | readonly Offer['kind'][]): PlanStep => ({ hour, text, visit: what });
const home = (hour: number, text: string): PlanStep => ({ hour, text, at: 'heim' });
const bed = (hour: number): PlanStep => ({ hour, text: 'schläft', at: 'heim', asleep: true });

export const life: Life = {
  offers,
  people: [
    { name: 'Frau Elle', home: 'kapsel', coat: 0.13, hat: 0.58, day: [
      home(6.2, 'misst den Kaffee ab, auf den Strich'), visit(7.4, 'geht nachmessen', 'harzmeer/kante:messen'), home(12.1, 'isst zu Mittag und rundet auf'), visit(13.6, 'misst noch einmal, zur Sicherheit rückwärts', 'harzmeer/kante:messen'),
      visit(17.6, 'isst am Hafen', 'harzmeer/hafen:tisch'), visit(19.2, 'bringt der Nachbarin einen Krümel', 'harzmeer/kante:nest'), home(20.4, 'trägt ein: Der Tisch ist noch da'), bed(22),
    ] },
    { name: 'Kantenwart Dübel', home: 'duebel', coat: 0.02, hat: 0.33, day: [
      home(5.8, 'horcht an der Wand'), visit(6.6, 'macht die Runde', 'harzmeer/kante:pflege'), home(12.3, 'isst Suppe und klopft auf Holz'), visit(13.4, 'macht die zweite Runde', 'harzmeer/kante:pflege'), visit(17.4, 'schaut bei der Nachbarin vorbei', 'harzmeer/kante:nest'), home(18.4, 'schnitzt einen kleineren Dübel'), bed(21.6),
    ] },
    { name: 'Lagerist Übrig', home: 'lager', coat: 0.36, hat: 0.09, day: [
      home(6.8, 'brüht Kaffee und stellt eine zweite Tasse dazu'), visit(8.2, 'schließt das Lager auf', 'harzmeer/kante:lager'), visit(12.2, 'isst am Hafen', 'harzmeer/hafen:tisch'), visit(13.6, 'macht Bestand', 'harzmeer/kante:lager'), home(18, 'schreibt ab, was da ist'), visit(19.4, 'sagt dem Mond gute Nacht', 'harzmeer/kante:mond'), home(20.2, 'flickt einen Sack Schnee'), bed(22.4),
    ] },
    { name: 'Dorle Dübel', home: 'duebel', kind: 'kind', coat: 0.55, hat: 0.12, day: [
      home(7.2, 'frühstückt am Fenster und winkt den Möwen'), visit(8.8, 'sagt der Nachbarin guten Morgen, ganz leise', 'harzmeer/kante:nest'), visit(9.6, 'geht angeln', 'harzmeer/kante:rolle'), home(12.4, 'isst Suppe und berichtet: nichts gefangen'),
      visit(14, 'geht hüpfen', 'harzmeer/hafen:hüpfen'), visit(15.2, 'fragt den Stecker, ob es kitzelt', 'harzmeer/kante:stecker'), visit(16, 'geht noch einmal angeln', 'harzmeer/kante:rolle'), home(18.2, 'erzählt, wie groß der Fisch gewesen wäre'), bed(19.8),
    ] },
  ],
};

import { TAU, makeRng } from '../core/math.ts';
import type { XZ } from '../core/path.ts';
import { LAKE, SNOWMAN, TWEEZERS, doorNode, houseOf, houses, poi, walk } from '../world/layout.ts';
import { path } from './paths.ts';
import { halted, rolling, type People, type Person } from './people.ts';
import { HOME, type Acting, type Offer, type OfferId, type OfferKind, type PlanStep, type Script, type Stand } from './visit.ts';
import { CRIB } from './wild.ts';
import { townHouses } from './homes.ts';

/**
 * Was man in der Stadt tun kann und wer es wann tut. Oben die Orte, in der Mitte die Tagespläne, unten eigene Abläufe.
 * Ein Ort gehört dem Areal in seiner Kennung und zieht später dorthin um.
 */

/* ---------------------------------------------------------------- Wege */

/** Lagerfeuer der Burgruine (view/buildings.ts) */
export const FIRE: XZ = [-76.6, -34.2];
path('ruine', [[-73, -5], [-73, -10.4], [-75.6, -12.4], [-76.2, -15.5], [-77.8, -19.5], [-78, -25], [-76.7, -28.9]], 'waldrand');
path('krippe', [[-71.6, 10.5], [-72.4, 13], [-70.7, 15.6], [-70.8, 21.5], [-69.6, 24.2], [-67.4, 24.4], [-65.8, 26.4], [-65.9, 28.6], [-67.4, 30.4]]);
path('forstwagen', [[-83.6, 0.6], [-86.5, 2], [-90.5, 2.3], [-95, 1], [-97.2, -1.4]]);
path('schulhof', [[-36.1, -0.7]]);

/* ---------------------------------------------------------------- Orte */

const row = (n: number, x: number, z: number, dx: number, face: (x: number) => XZ, via?: (x: number) => XZ[]): Stand[] =>
  Array.from({ length: n }, (_, i) => ({ at: [x + i * dx, z] as const, face: face(x + i * dx), ...(via && { via: via(x + i * dx) }) }));
const at = (list: readonly XZ[], face: XZ, via?: readonly XZ[]): Stand[] => list.map((p) => ({ at: p, face, ...(via && { via }) }));
/** Stämme am Feuer (regions/stadt/burgruine/hof.ts), Oberkante LOG. Der Weg führt durch das Tor und auf kurzem Weg außen um die Sitzenden herum. */
const LOG = 0.21;
const ring: Stand[] = [0, -70, -103, -136, 191, 160].map((deg) => {
  const q = (a: number, r: number): XZ => [FIRE[0] + Math.cos((a / 180) * Math.PI) * r, FIRE[1] + Math.sin((a / 180) * Math.PI) * r];
  const gate = 113, n = Math.ceil(Math.abs(gate - deg) / 32);
  return { at: q(deg, 1.42), face: FIRE, via: [[-76.99, -29.98], [-77.36, -30.86], [-77.71, -31.69], ...Array.from({ length: n + 1 }, (_, k) => q(gate + ((deg - gate) * k) / n, 2))], lift: LOG - 0.3 };
});
/** Bänke am Bahnsteig (regions/stadt/bahnhof/bahnsteig.ts) */
const BENCHES = [-24.6, -22.9, -19.1, -17.1, -13.8, -5.2];
const TRACKS = ['gleis0', 'gleis1', 'gleis2', 'gleis3', 'gleis4'];

const MARKET = 'stadt/weihnachtsmarkt:bummel', SCHOOL = 'stadt/post-schule:schule', SNOW = 'stadt/post-schule:schneeball', FIREPLACE = 'stadt/burgruine:feuer', CHURCH = 'stadt/altstadt:kirche';
const child = (p: Person) => p.kind === 'kind';
const never = () => 0;

function places(P: People, acts: Record<'reise' | 'führung' | 'schneemann' | 'eis' | 'feuer' | 'schneeball' | 'heu' | 'ausfahrt' | 'bergpost', NonNullable<Offer['script']>>): Offer[] {
  const w = P.w;
  return [
    // Altstadt und Markt
    { id: MARKET, kind: 'essen', node: ['marktN', 'marktS', 'marktW', 'marktE'], room: 40, stay: [600, 600], hours: [9.8, 20.2], notes: ['bummelt über den Markt'], appeal: () => 5, script: (p) => w.market.visit(p) },
    { id: 'stadt/altstadt:bäckerei', kind: 'kaufen', node: 'bäckerei', inside: 'bäckerei', room: 4, stay: [5, 10], hours: [6.3, 18.6], notes: ['nimmt das vorletzte Brötchen', 'riecht sich erst einmal satt'], take: 'tüte' },
    { id: 'stadt/altstadt:gasthof', kind: 'essen', node: 'gasthof', inside: 'gasthof', room: 14, stay: [28, 62], hours: [11, 22.6], notes: ['isst Suppe. Gestern auch', 'sitzt am Kachelofen und bleibt noch', 'bestellt dasselbe wie immer'], appeal: (p) => (child(p) ? 0.3 : w.weather.kind === 'sturm' ? 4 : 1.6) },
    { id: CHURCH, kind: 'feiern', node: 'kirche', inside: 'kirche', room: 26, stay: [22, 38], hours: [8.6, 20], notes: ['sitzt in der dritten Reihe', 'zündet eine Kerze an', 'summt das zweite Lied'], appeal: () => (w.hour > 17 && w.hour < 18.9 ? 3 : 0.5) },
    { id: 'stadt/altstadt:kirchendienst', kind: 'helfen', node: 'kirche', inside: 'kirche', room: 1, stay: [900, 900], hours: [7, 20], notes: ['sucht das richtige Lied'], appeal: never },
    { id: 'stadt/altstadt:kirchentür', kind: 'helfen', node: 'kirche', room: at([[-20.75, -12.7]], [-21.6, -10]), pose: 'wink', stay: [16, 24], hours: [9, 20], notes: ['begrüßt jeden mit Handschlag, notfalls zweimal'], appeal: never },
    // Post und Schule
    { id: 'stadt/post-schule:post', kind: 'kaufen', node: 'post', inside: 'post', room: 5, stay: [7, 14], hours: [8, 18], notes: ['klebt eine Marke auf. Eine zweite zur Sicherheit', 'gibt einen Wunschzettel auf'], bring: 'brief' },
    { id: SCHOOL, kind: 'helfen', node: 'schule', inside: 'schule', room: 24, stay: [900, 900], hours: [7.7, 13], notes: ['rechnet mit Lebkuchen', 'schaut aus dem Fenster, ob es schneit', 'lernt ein Gedicht mit zu vielen Strophen'], appeal: never },
    { id: SNOW, kind: 'spielen', node: 'schulhof', hours: [13, 17.2], stay: [22, 45], notes: ['zielt', 'formt den perfekten Schneeball', 'behauptet, das galt nicht'], appeal: (p) => (child(p) ? 3 : 0), script: acts.schneeball,
      room: [-5.6, -4.6, -3.6, -2.6].flatMap((z): Stand[] => [{ at: [-38, z], face: [-34, z] }, { at: [-34.3, z], face: [-38, z] }]) },
    // Bahnhof
    { id: 'stadt/bahnhof:reise', kind: 'schauen', node: TRACKS, room: 12, stay: [900, 900], hours: [6.4, 21.4], notes: ['wartet auf den Zug'], script: acts.reise },
    { id: 'stadt/bahnhof:bank', kind: 'sitzen', node: TRACKS, stay: [18, 40], hours: [7, 21.5], notes: ['schaut den Zügen nach', 'ruht die Füße aus', 'wartet auf niemanden bestimmten'],
      room: BENCHES.flatMap((x) => [-0.35, 0.35].map((u): Stand => ({ at: [x + u, 43.84], face: [x + u, 50], via: [[x + u, 45]] }))) },
    { id: 'stadt/bahnhof:bahnsteig', kind: 'schauen', node: TRACKS, stay: [14, 30], hours: [7, 21], notes: ['schaut auf die Uhr, dann in die falsche Richtung', 'winkt jedem Zug'], pose: 'steh', appeal: (p) => (child(p) ? 1 : 0.4),
      room: row(16, -27.4, 45.95, 1.85, (x) => [x, 52], (x) => [[x, 45.3]]) },
    // Tischrand und Gärten
    { id: 'stadt/tischrand:führung', kind: 'schauen', node: 'pinzette', room: 6, stay: [900, 900], hours: [9.5, 15.5], notes: ['folgt dem Schirm'], appeal: never, script: acts.führung },
    { id: 'stadt/tischrand:pinzette', kind: 'schauen', node: 'pinzette', stay: [12, 26], notes: ['bestaunt das Große Ding', 'glaubt nicht, was auf der Tafel steht', 'sucht den Griff'], hours: [7, 21], room: at([[-40.7, 67.9], [-41.4, 69.1], [-41.6, 70.4], [-41.1, 71.6]], TWEEZERS, [[-39.6, 66.5]]) },
    { id: 'stadt/tischrand:schneemann', kind: 'spielen', node: 'schneemann', room: 3, stay: [900, 900], hours: [13.4, 17.4], notes: ['baut am Schneemann'], appeal: never, script: acts.schneemann },
    { id: 'stadt/tischrand:staunen', kind: 'schauen', node: 'schneemann', stay: [12, 24], hours: [7, 21], notes: ['begutachtet den Schneemann', 'grüßt den Schneemann. Sicher ist sicher'], room: [...at([[1.4, 67.6], [0.7, 68.8]], SNOWMAN, [[2.6, 66.6]]), ...at([[11.2, 68.2], [11.7, 69.5]], SNOWMAN, [[10.2, 67.3]])] },
    { id: 'stadt/tischrand:bank', kind: 'sitzen', node: 'schneemann', stay: [18, 40], hours: [7, 21], notes: ['sitzt und schaut dem Schneemann beim Wachsen zu', 'macht Pause vom Spazieren'], room: [7.82, 8.58].map((x): Stand => ({ at: [x, 66.52], face: [x - 1, 71], via: [[7, 67.2], [x, 67.1]], lift: 0.2 })) },
    { id: 'stadt/schrebergaerten:zaun', kind: 'schauen', node: 'gärten', stay: [10, 24], hours: [7, 20], notes: ['sieht nach den Gärten', 'zählt die Zwerge. Einer fehlt', 'lobt fremden Kohl'], room: row(4, -20.4, 66.3, 0.95, (x) => [x, 71]) },
    { id: 'stadt/schrebergaerten:tor', kind: 'schauen', node: 'gärten2', stay: [10, 24], hours: [7, 20], notes: ['schaut über den Zaun', 'vergleicht Zwerge'], room: row(4, 20.6, 66.3, 0.95, (x) => [x, 71]) },
    { id: 'stadt/schrebergaerten:bank', kind: 'sitzen', node: 'gärten', stay: [18, 42], hours: [7, 21], notes: ['sitzt vor den Gärten und grüßt jeden zweimal', 'hält das Gesicht in die Sonne'], room: [-14.18, -13.42].map((x): Stand => ({ at: [x, 66.6], face: [x, 60], via: [[x, 66.05]], lift: 0.2 })) },
    // See
    { id: 'stadt/see:eislauf', kind: 'spielen', node: 'eis', room: 6, stay: [900, 900], hours: [9.8, 20.3], notes: ['zieht Kreise auf dem See'], appeal: never, script: acts.eis },
    { id: 'stadt/see:ufer', kind: 'schauen', node: 'seeufer', stay: [16, 34], hours: [9, 20], notes: ['schaut den Läufern zu und friert für sie mit', 'vergibt Noten für die Pirouetten'], room: at([[80.2, 17.2], [81.2, 17.5], [84.2, 17.5], [85.1, 17.2]], [LAKE.x, LAKE.z]) },
    // Bergdorf, erreichbar mit der Seilbahn
    { id: 'stadt/bergdorf:aussicht', kind: 'schauen', node: 'bergbahn', stay: [16, 34], hours: [8.5, 20], notes: ['sieht von hier oben das eigene Dach', 'winkt der Stadt. Sie winkt nicht zurück'], room: row(4, 64.4, -17.7, 0.9, () => [40, 20]), appeal: () => 1.6 },
    { id: 'stadt/bergdorf:kapelle', kind: 'feiern', node: 'kapelle', inside: 'kapelle', room: 6, stay: [12, 26], hours: [7, 20.5], notes: ['läutet die kleinste Glocke der Platte'], appeal: () => 0.7 },
    { id: 'stadt/bergdorf:seilbahn', kind: 'schauen', node: 'bergbahn', stay: [12, 26], hours: [7, 21], notes: ['wartet auf Besuch von unten', 'zählt die Gondeln. Sechs, wie gestern'], room: at([[59.7, -20], [60.3, -21.2]], [61.2, -16.6]), appeal: (p) => (p.home?.role === 'chalet' ? 2 : 0.2) },
    { id: 'stadt/bergdorf:bergpost', kind: 'helfen', node: 'seilbahn', room: 1, stay: [900, 900], hours: [7, 19], notes: ['holt die Päckchen fürs Bergdorf'], open: () => w.parcels.waiting > 0, appeal: never, script: acts.bergpost },
    // Burgruine
    { id: FIREPLACE, kind: 'feiern', node: 'ruine', room: ring, stay: [70, 130], hours: [16.6, 22.4], notes: ['hält Stockbrot ins Feuer', 'kennt die Geschichte schon und lacht trotzdem', 'wärmt sich die Hände'], appeal: (p) => (child(p) ? 0 : 6), script: acts.feuer },
    // Westwald
    { id: 'stadt/westwald:waldrand', kind: 'schauen', node: 'waldrand', stay: [10, 22], hours: [8, 18], notes: ['lauscht dem Wald', 'hat ein Reh gesehen. Oder einen Ast'], room: at([[-75.6, -4.8], [-75, -5.7]], [-82, -20], [[-73, -4.8]]) },
    { id: 'stadt/westwald:krippe', kind: 'helfen', node: 'krippe', room: at([[-70.15, 31.75]], CRIB, [[-68.9, 31.2]]), bring: 'heu', stay: [40, 60], notes: ['legt Heu in die Krippe'], appeal: never, script: acts.heu },
    { id: 'stadt/westwald:zählen', kind: 'helfen', node: 'waldrand', room: at([[-73.8, -6.2]], [-80, -9], [[-73, -4.6]]), stay: [30, 40], hours: [8, 16.5], notes: ['zählt Bäume und kommt wieder auf eine andere Zahl'], appeal: never },
    { id: 'stadt/westwald:ausfahrt', kind: 'helfen', node: 'forstwagen', room: 1, stay: [900, 900], hours: [9, 17], notes: ['steigt in den Wagen'], appeal: never, script: acts.ausfahrt },
  ];
}

/* ---------------------------------------------------------- Tagespläne */

const visit = (hour: number, text: string, what: OfferId | readonly OfferKind[]): PlanStep => ({ hour, text, visit: what });
const home = (hour: number, text: string): PlanStep => ({ hour, text, at: HOME });
const bed = (hour: number): PlanStep => ({ hour, text: 'schläft', at: HOME, asleep: true });
const STROLL: readonly OfferKind[] = ['schauen', 'sitzen'];
const FEAST: readonly OfferKind[] = ['essen', 'feiern'];
const INN = 'stadt/altstadt:gasthof', POST = 'stadt/post-schule:post', TRAIN = 'stadt/bahnhof:reise';

/** Fünf Lebensarten für die Bewohner der Altstadt. Jede Figur verschiebt ihren Plan um ein paar Minuten. */
const TOWNSFOLK: readonly (readonly PlanStep[])[] = [
  [home(6.2, 'setzt Kaffee auf'), visit(7.2, 'holt Brötchen', 'stadt/altstadt:bäckerei'), visit(9, 'vertritt sich die Beine', STROLL), visit(11.8, 'geht etwas essen', INN), visit(14.2, 'bummelt zum Markt', FEAST), visit(18, 'geht zur Andacht', CHURCH), visit(19, 'macht noch eine Runde', FEAST), bed(21.4)],
  [home(6.8, 'sucht den zweiten Handschuh'), visit(8.6, 'bringt einen Brief zur Post', POST), visit(10, 'fährt eine Runde mit dem Zug', TRAIN), visit(12.4, 'hat Hunger', FEAST), visit(15.5, 'geht spazieren', STROLL), visit(17.8, 'geht zum Feuer in der Ruine', FIREPLACE), bed(22.2)],
  [home(7, 'liest die Zeitung von hinten'), visit(9.4, 'will hoch hinaus', 'stadt/bergdorf:aussicht'), visit(12, 'schlendert zum Markt', FEAST), home(14.6, 'hält einen Mittagsschlaf'), visit(16, 'geht spazieren', STROLL), visit(18, 'geht zur Andacht', CHURCH), visit(19.1, 'kehrt noch ein', INN), bed(22.6)],
  [home(6.4, 'schippt in Gedanken schon Schnee'), visit(7.8, 'geht früh aus dem Haus', ['kaufen']), visit(9.6, 'dreht eine Runde', STROLL), visit(11.4, 'bummelt zum Markt', FEAST), visit(15, 'fährt Zug, weil gerade einer kommt', TRAIN), visit(16.8, 'geht noch auf den Markt', FEAST), bed(21)],
  [home(8, 'frühstückt bis zehn'), visit(10.2, 'bringt Wunschzettel zur Post', POST), visit(11.2, 'geht unter Leute', FEAST), visit(14, 'macht den großen Spaziergang', STROLL), visit(17.4, 'geht zum Feuer in der Ruine', FIREPLACE), bed(22.8)],
];
const PUPIL: readonly PlanStep[] = [home(6.8, 'findet die Mütze nicht'), visit(8, 'trödelt zur Schule', SCHOOL), visit(13.6, 'hat endlich Schulschluss', SNOW), visit(14.2, 'streunt durch die Stadt', ['essen', 'spielen', 'schauen']), home(18.4, 'erzählt alles, nur nichts von der Schule'), bed(20)];
/** Schultag mit eigenem Nachmittag */
const pupil = (from: number, ...rest: PlanStep[]): PlanStep[] => [...PUPIL.slice(0, 3), home(from, 'isst zu Mittag, mit Nachtisch'), ...rest, bed(20)];

/** Bergleute: mal oben, mal mit der Seilbahn hinunter */
const VILLAGE: readonly (readonly PlanStep[])[] = [
  [home(6, 'melkt'), visit(8.4, 'schaut nach dem Rechten', STROLL), home(12, 'isst Käsebrot'), visit(14, 'fährt hinunter zum Markt', MARKET), visit(18.5, 'schaut noch einmal hinaus', STROLL), bed(20.5)],
  [home(6.4, 'heizt ein'), visit(9, 'fährt zur Bäckerei hinunter', 'stadt/altstadt:bäckerei'), visit(12, 'hält einen Plausch', ['schauen', 'feiern']), home(16, 'schneidet Käse'), bed(21)],
  [home(6, 'poliert die Glocke'), visit(7.6, 'läutet den Tag ein', 'stadt/bergdorf:kapelle'), visit(10, 'bringt die Bergpost ins Tal', POST), visit(13.4, 'holt die Päckchen von der Talstation', 'stadt/bergdorf:bergpost'), visit(18, 'läutet den Abend ein', 'stadt/bergdorf:kapelle'), bed(20.8)],
  [home(7, 'strickt'), visit(10.5, 'fährt hinunter in die Stadt', FEAST), home(16, 'strickt weiter'), visit(17.5, 'schaut den Lichtern zu', 'stadt/bergdorf:aussicht'), bed(21)],
  [home(7.4, 'wachst die Ski'), visit(9, 'wartet auf Besuch', 'stadt/bergdorf:seilbahn'), home(12, 'wartet auf die Suppe'), visit(15, 'geht zur Seilbahn', ['schauen', 'feiern']), bed(21.5)],
  [home(6.8, 'zählt die Ziegen'), visit(9.6, 'geht an die Luft', ['schauen', 'feiern']), home(13, 'macht Butter'), visit(17.8, 'fährt zur Andacht hinunter', CHURCH), bed(21)],
];
const FORESTER: readonly PlanStep[] = [
  home(6, 'kocht Kaffee im Forsthaus'), visit(7.8, 'trägt Heu zur Krippe', 'stadt/westwald:krippe'), visit(10.6, 'geht Bäume zählen', 'stadt/westwald:zählen'), home(12, 'isst Eintopf'),
  visit(13.6, 'geht zum Wagen', 'stadt/westwald:ausfahrt'), visit(17.6, 'sieht nach dem Feuer in der Ruine', FIREPLACE), bed(22),
];
const PASTOR: readonly PlanStep[] = [
  home(6.5, 'feilt an der Predigt'), visit(8.8, 'schließt die Kirche auf', 'stadt/altstadt:kirchendienst'), visit(17.5, 'stellt sich an die Kirchentür', 'stadt/altstadt:kirchentür'),
  visit(18.2, 'hält die Andacht', 'stadt/altstadt:kirchendienst'), visit(19.1, 'verabschiedet alle', 'stadt/altstadt:kirchentür'), bed(20.4),
];
/** Schule und Andacht haben ihre feste Zeit, alles andere darf wandern. */
const shift = (steps: readonly PlanStep[], by: number): PlanStep[] =>
  steps.map((s) => ('visit' in s && (s.visit === SCHOOL || s.visit === SNOW || s.visit === CHURCH) ? s : { ...s, hour: s.hour + by }));

/* ------------------------------------------------------ Eigene Abläufe */

export type Cast = Record<'tour' | 'builders' | 'lanterns' | 'skaters' | 'townsfolk' | 'village', Person[]>;

/** Richtet die Angebote ein und gibt allen ihren Tagesplan. */
export function settle(P: People, cast: Cast): void {
  const w = P.w, V = P.visits, rng = makeRng(5050);
  const back = (p: Person): XZ => [walk[p.node]!.x, walk[p.node]!.z];
  for (const r of ['bäckerei', 'gasthof', 'post', 'schule'] as const) {
    const h = houseOf(r);
    poi[r] = doorNode[h.id]!;
    V.door(r, poi[r], h.door, h.ry, h);
  }
  V.door('kirche', poi.kirche!, [-22, -13.1], 0);
  V.door('kapelle', poi.kapelle!, [66.8, -22.75], 0);

  /** Fährt eine Runde mit dem Zug und steigt am selben Gleis wieder aus. Sitzt beim Warten, wenn eine Bank frei ist. */
  function* travel(p: Person, a: Acting): Script {
    const bench = rng() < 0.6 ? V.claim(p, 'stadt/bahnhof:bank') : null, seat = bench ?? V.claim(p, 'stadt/bahnhof:bahnsteig');
    if (!seat) return;
    const s = seat.stand!, start = w.time, train = () => w.rail.trains.find((q) => q.state === 'hält' && q.stop === 'bahnhof' && q.timer > 2 && q.timer < 12);
    try {
      yield* P.line(p, [...(s.via ?? []), s.at], p.pace);
      yield* P.stay(p, () => !!train() || w.time - start > 150 || a.over(p), s.face, bench ? 'sitz' : 'steh');
      const t = train();
      if (t) {
        yield* P.line(p, [[s.at[0], 46.3]], 1.5);
        seat.free();
        p.visible = false;
        p.aboard = t.name;
        p.note = `fährt mit: ${t.name}`;
        while (!rolling(t)) yield;
        while (!(halted(t) && t.timer > 1.5 + (p.id % 5))) yield;
        p.aboard = '';
        p.visible = true;
        p.z = 46.2;
        p.note = 'ist wieder da und hat viel erlebt';
      }
      yield* P.line(p, [[s.at[0], 45.3], back(p)], 1.4);
    } finally {
      p.aboard = '';
      seat.free();
    }
  }

  function* tour(p: Person, a: Acting): Script {
    const i = Math.max(0, cast.tour.indexOf(p)), [tx, tz] = TWEEZERS, ang = i ? 0.55 + i * 0.42 : -0.05, r = i ? 4.3 : 3.4;
    p.hold = i ? '' : 'schirm';
    yield* P.line(p, [[tx + Math.cos(ang - 0.6) * r * 1.05, tz - Math.abs(Math.sin(ang - 0.6)) * r * 0.55 - 1.4]], 1.3);
    p.note = i ? rng.pick(['fotografiert das Große Ding', 'fragt, ob man es anfassen darf', 'tippt auf Außerirdische', 'findet es kleiner als im Prospekt']) : 'erklärt: „Herkunft unbekannt, Zweck umstritten“';
    while (!a.over(p)) yield* P.stay(p, 6, i ? [tx, tz] : [tx + 3, tz - 5], i ? 'schau' : 'wink');
    p.hold = '';
    yield* P.line(p, [back(p)], 1.3);
  }

  const digging: (XZ | null)[] = [];
  function* build(p: Person, a: Acting): Script {
    const i = Math.max(0, cast.builders.indexOf(p)), [sx, sz] = SNOWMAN;
    let ang = i * 2.1;
    while (!a.over(p)) {
      const r = 1.5 + P.snowman * 1.6, spot = (q: number): XZ => [sx + Math.cos(ang) * q, sz + Math.sin(ang) * q];
      for (let k = 0; k < 17 && digging.some((q, j) => q && j !== i && Math.hypot(q[0] - spot(r)[0], q[1] - spot(r)[1]) < 1.1); k++) ang += 0.35;
      digging[i] = spot(r);
      yield* P.line(p, [[sx + Math.cos(ang) * (r + 2.6), sz + Math.sin(ang) * Math.min(r + 2.6, 3.5)]], 1.9);
      yield* P.stay(p, 1.2, undefined, 'arbeit');
      yield* P.line(p, [spot(r)], 1.3);
      yield* P.stay(p, 2.4, SNOWMAN, 'arbeit');
      P.snowman = Math.min(1, P.snowman + 0.011 * w.weather.cover);
      if (P.snowman > 0.6) w.chronicle.log('schneemann', 'Der Schneemann überragt inzwischen das Gartenhaus. Die Kinder sprechen von „Phase zwei“.', 4);
      ang += 0.35;
      if (Math.sin(ang) > 0.4 && r > 2.4) ang += 1.6;
    }
    digging[i] = null;
    yield* P.line(p, [[sx + (i - 1) * 2, 66.6], back(p)], 1.8);
  }

  function* skate(p: Person, a: Acting): Script {
    const i = Math.max(0, cast.skaters.indexOf(p)), m = 0.3 + i * 0.078, speed = [2.7, 2.4, 2.1, 2.5, 2.8, 0.9][i]!;
    p.note = i === 5 ? 'hält sich an einem Stuhl fest. Der Stuhl kann es besser' : 'zieht Kreise auf dem See';
    p.hold = i === 5 ? 'stuhl' : '';
    let ang = -1.34, blend = 0;
    const from: XZ = [p.x, p.z];
    while (!a.over(p) || blend < 1 || Math.abs(((ang + 1.34) % TAU) - TAU) > 0.06) {
      p.pose = 'eis';
      blend = Math.min(1, blend + P.dt * 0.3);
      ang += ((speed * (0.85 + 0.15 * Math.sin(w.time * 0.7 + i))) / Math.hypot(Math.sin(ang) * LAKE.rx * m, Math.cos(ang) * LAKE.rz * m)) * P.dt;
      const e = blend * blend * (3 - 2 * blend), x = from[0] + (LAKE.x + Math.cos(ang) * LAKE.rx * m - from[0]) * e, z = from[1] + (LAKE.z + Math.sin(ang) * LAKE.rz * m - from[1]) * e;
      p.goal = Math.atan2(x - p.x, z - p.z) + (i === 0 && Math.sin(w.time * 0.21) > 0.93 ? w.time * 7 : 0);
      p.speed = speed;
      p.x = x;
      p.z = z;
      yield;
    }
    p.hold = '';
    yield* P.line(p, [back(p)], 1.6);
  }

  /** Reihum steigt einer auf seinen Stamm und erzählt, alle hören zu, am Schluss lachen alle. */
  function* fireside(p: Person, a: Acting, s: Stand | null): Script {
    const own = p.note, sip = rng() < 0.5;
    while (!a.over(p)) {
      const all = V.at(FIREPLACE).filter((q) => q.lift < 0 || q.pose === 'plauder').sort((x, y) => x.id - y.id), t = w.time % 21;
      const teller = all.length > 2 && t < 17 ? all[Math.floor(w.time / 21) % all.length] : undefined, up = teller === p && t > 1 && t < 12.6;
      const laugh = !!teller && t > 13 && t < 16.4, look = teller && teller !== p && t < 13 ? [(teller.x + FIRE[0]) / 2, (teller.z + FIRE[1]) / 2] as const : FIRE;
      p.pose = up ? 'plauder' : 'sitz';
      p.lift = up ? LOG : s!.lift!;
      p.goal = Math.atan2(look[0] - p.x, look[1] - p.z);
      p.mood = laugh ? 'lacht' : !teller ? 'ruhig' : t > 9 && !up ? 'staunt' : 'froh';
      p.hold = sip && !up ? 'becher' : '';
      p.note = up ? 'erzählt die Geschichte vom verlorenen Schraubenzieher' : own;
      if (teller === p && laugh && t - P.dt <= 13) w.emit('lachen', p.id);
      if (p.greet > 0) yield* P.wave(p);
      yield;
    }
    p.hold = '';
  }

  /** Zwei Reihen, fünf Schritte Abstand. Wer getroffen wird, lacht. */
  function* snowballs(p: Person, a: Acting, s: Stand | null): Script {
    while (!a.over(p)) {
      yield* P.stay(p, rng.range(1.2, 3.4), s!.face, 'arbeit');
      const foes = V.at(SNOW).filter((q) => q.pose !== 'geh' && Math.abs(q.x - p.x) > 3);
      if (!foes.length) {
        yield* P.stay(p, 1, s!.face);
        continue;
      }
      const q = rng.pick(foes), hit = rng() < 0.45;
      p.goal = Math.atan2(q.x - p.x, q.z - p.z);
      p.speed = 0;
      p.pose = 'wirf';
      p.hold = 'schneeball';
      yield* w.wait(0.62);
      p.hold = '';
      P.toss(p, [q.x + (hit ? 0 : rng.range(-0.9, 0.9)), q.z + (hit ? 0 : rng.range(-0.6, 0.6))], hit ? q : null);
      yield* w.wait(0.5);
      p.pose = 'steh';
    }
  }

  function* feed(p: Person, a: Acting): Script {
    yield* P.stay(p, 6, CRIB, 'arbeit');
    P.wild.hay = 1;
    p.hold = '';
    w.chronicle.log('wald', 'Förster Tann füllte die Krippe. Die Rehe kamen, sobald sie dachten, er sähe es nicht.', 3);
    yield* P.line(p, [[-68.9, 31.2], [-67.4, 30.4], [-65.7, 28.4]], 1.4);
    p.note = 'steht ganz still und wartet auf die Rehe';
    yield* P.stay(p, () => a.over(p), CRIB, 'steh');
    yield* P.line(p, [[-67.4, 30.4]], 1.4);
  }

  /** Setzt sich ans Steuer. Der Wagen fährt sein eigenes Programm und bringt ihn zurück. */
  function* drive(p: Person): Script {
    const f = w.traffic.forest, o = { x: 0, y: 0, z: 0, dx: 0, dz: 1 };
    p.note = 'sieht unterwegs nach dem Rechten';
    p.visible = false;
    p.aboard = f.car.name;
    f.called = true;
    try {
      while (f.called || f.out) {
        w.traffic.pose(f.car, o);
        p.x = o.x;
        p.z = o.z;
        yield;
      }
    } finally {
      p.aboard = '';
      f.called = false;
    }
    [p.x, p.z] = back(p);
    p.visible = true;
  }

  /** Trägt die Päckchen des Tages von der Talstation hinauf. */
  function* haul(p: Person): Script {
    try {
      yield* P.line(p, [[59.8, 4.3]], p.pace);
      const ids = w.parcels.pick(p.id);
      p.carry = ids.length > 0;
      yield* P.stay(p, 1, [59.8, 3]);
      yield* P.line(p, [back(p)], p.pace);
      for (const id of ids) {
        const h = houses[id]!;
        p.note = `bringt ein Päckchen zu ${h.name}`;
        yield* P.walkTo(p, doorNode[id]!);
        w.parcels.drop(id);
        p.carry = id !== ids.at(-1);
        yield* P.stay(p, 1.6, h.door, 'wink');
      }
    } finally {
      p.carry = false;
      w.parcels.giveBack(p.id);
    }
  }

  V.add(...places(P, { reise: travel, führung: tour, schneemann: build, eis: skate, feuer: fireside, schneeball: snowballs, heu: feed, ausfahrt: drive, bergpost: haul }));

  /** Laternenumzug: geht jedem Tagesplan vor. */
  let gathered = 0;
  function* lantern(p: Person, i: number): Script {
    yield* w.wait(i * 0.3);
    yield* P.goOut(p);
    p.hold = 'laterne';
    p.note = 'geht mit der Laterne zur Kirche';
    yield* P.walkTo(p, poi.kirche!, 2.3);
    const a = (i / 10) * TAU;
    yield* P.line(p, [[-22 + Math.cos(a) * 1.9, -11.3 + Math.sin(a) * 0.6]], 1.6);
    gathered++;
    const t0 = w.time;
    while (gathered < 9 && gathered > 0 && w.time - t0 < 45) {
      p.goal = Math.atan2(-22 - p.x, -11 - p.z);
      yield;
    }
    yield* w.wait(1 + i * 0.95);
    p.follow = i ? cast.lanterns[i - 1]! : null;
    p.note = i ? 'singt etwas mit „Laterne“' : 'führt den Laternenumzug an';
    try {
      for (const n of ['marktN', 'stand1', 'marktW', 'stand5', 'marktS', 'marktE', 'stand3', 'marktN', 'kirche']) yield* P.walkTo(p, poi[n]!, 1.35);
    } finally {
      p.follow = null;
    }
    gathered = 0;
    p.note = 'trägt die Laterne heim';
    if (i === 9) w.events.procession = false;
    yield* P.goHome(p);
    p.hold = '';
    while (w.events.procession) yield* w.wait(1);
  }

  /* Wer wie lebt */
  cast.townsfolk.forEach((p, i) => P.settle(p, child(p) ? shift(PUPIL, rng.range(-0.2, 0.3)) : shift(TOWNSFOLK[i % TOWNSFOLK.length]!, rng.range(-0.5, 0.5))));
  cast.tour.forEach((p, i) => P.settle(p, [
    home(7.5, 'liest den Reiseführer'), visit(9.6, i ? 'folgt dem Schirm' : 'führt die Gruppe zum Großen Ding', 'stadt/tischrand:führung'), visit(15.6, i ? 'will noch etwas erleben' : 'hat Feierabend', i % 2 ? ['essen', 'schauen'] : FEAST),
    ...(i % 3 === 1 ? [visit(18.4, 'sucht das Lagerfeuer', FIREPLACE)] : []), bed(21.6 + i * 0.1),
  ]));
  cast.builders.forEach((p) => P.settle(p, [...PUPIL.slice(0, 2), visit(15.6, 'rennt zum Schneemann', 'stadt/tischrand:schneemann'), home(17.4, 'taut auf'), bed(20)]));
  cast.lanterns.forEach((p, i) => P.settle(p, i
    ? pupil(14, ...(i % 3 ? [visit(15 + (i % 4) * 0.2, 'geht noch einmal hinaus', ['schauen', 'spielen', 'essen'])] : []))
    : [home(7, 'putzt die Laternen'), visit(10, 'macht Besorgungen', ['kaufen', 'schauen']), home(12.6, 'näht Laternen'), visit(14.2, 'gönnt sich etwas', ['essen']), home(16, 'zündet die Laternen an'), bed(22)],
  { due: () => w.events.procession, run: () => lantern(p, i) }));
  cast.skaters.forEach((p, i) => P.settle(p, [home(7.6, 'schleift die Kufen'), visit(9.9 + i * 0.2, 'geht aufs Eis', 'stadt/see:eislauf'), home(20.3 - i * 0.1, 'taut auf'), bed(22)]));
  cast.village.forEach((p, i) => P.settle(p, shift(VILLAGE[i]!, rng.range(-0.3, 0.3))));

  P.settle(P.add('Förster Tann', 0.33, { home: houseOf('hütte'), hat: 0.3 }), FORESTER);
  const near = townHouses.filter((h) => h.role === 'wohn').sort((a, b) => Math.hypot(a.x + 22, a.z + 14) - Math.hypot(b.x + 22, b.z + 14))[0]!;
  P.settle(P.add('Der Pfarrer', 0.66, { home: near, hat: 0.66 }), PASTOR);
}

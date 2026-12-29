import { TAU, makeRng } from '../core/math.ts';
import type { XZ } from '../core/path.ts';
import { HUT } from '../regions/stadt/see/masse.ts';
import { LAKE, SNOWMAN, TWEEZERS, doorNode, floorAt, houseOf, houses, poi, walk, type House } from '../world/layout.ts';
import { join, path } from './paths.ts';
import { HAUFEN } from './schneebau.ts';
import { summit } from './summit.ts';
import { FLIGHT, halted, rolling, type People, type Person } from './people.ts';
import { HOME, hub, type Acting, type Call, type Offer, type OfferId, type OfferKind, type PlanStep, type Script, type Stand } from './visit.ts';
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
// Durch die Bahnhofshalle, der kurze Weg zum Bahnsteig
path('halle', [[-12, 41.7]], 'bahnhof');
join('halle', 'gleis2');
// Der Gehweg führt an der Tür vorbei. Wer von Osten kommt, biegt gleich ab.
path('vorplatz', [[-12, 39.1], [-12, 39.2]]);
join('vorplatz', 'bahnhof');
// Schrebergärten: von der Straße bis hinter die Pforte
path('garten:kohl', [[-23.3, 66.4], [-23.2, 67.6]]);
path('garten:bahn', [[-16.6, 66.8], [-16.7, 67.8]]);
path('garten:vögel', [[-8.9, 66.4], [-8.7, 67.8]]);
path('garten:eis', [[18.75, 66.8], [18.6, 67.8]], 'gärten2');
path('garten:zwerge', [[21, 66.3], [26.2, 66.4]], 'gärten2');
path('garten:grill', [[32.6, 66.5], [32.6, 67.8]], 'garten:zwerge');
path('garten:igel', [[38.8, 66.4], [40.1, 67.2], [40.2, 68]], 'garten:zwerge');
path('kante:west', [[-28.2, 66.4], [-28.2, 73]]);
path('kante:mitte', [[-2.3, 66.4], [-2.3, 72.8]]);
// See: am Westufer entlang zum Steg und zu Ansgar
path('steg', [[62.4, 12.4], [62.4, 19.4], [60.8, 20.4], [55.8, 21.6], [54.5, 24], [54.3, 33], [54.5, 38], [57.2, 43.2], [60.3, 45.6]]);

/* ---------------------------------------------------------------- Orte */

const row = (n: number, x: number, z: number, dx: number, face: (x: number) => XZ, via?: (x: number) => XZ[]): Stand[] =>
  Array.from({ length: n }, (_, i) => ({ at: [x + i * dx, z] as const, face: face(x + i * dx), ...(via && { via: via(x + i * dx) }) }));
const at = (list: readonly XZ[], face: XZ, via?: readonly XZ[]): Stand[] => list.map((p) => ({ at: p, face, ...(via && { via }) }));
/** Platz vor der Wunschpost, Lindenhof, Bergdorf und Skihütte (Maße aus den Plänen der Areale) */
path('wunschpost', [[9.1, -0.4], [12.5, -1.8]]);
path('linde', [[5.2, -9.4], [6.2, -12.6], [8, -14.2]]);
path('dorfplatz', [[64.6, -20.7], [64.6, -21.8]]);
path('sonnenterrasse', [[65.2, -20.8], [65.7, -18.9], [67, -18.7]]);
path('alm', [[70.2, -18.5]], 'sonnenterrasse');
path('übungshang', [[84, 4.9], [88.4, 2.2]]);
path('skihütte', [[91, 1.5], [93.4, 1.5], [96, 0.7], [100.5, 1.8], [103.4, 1.9]], 'übungshang');
const LINDEN: XZ = [9.6, -16.2];
/** Rutsche im Schulhof (regions/stadt/post-schule/hof.ts): Fuß der Leiter, Podest, Auslauf */
const SLIDE = { x: -39.05, foot: -5.75, top: -5.2, edge: -4.86, end: -2.25, high: 2.12, low: 0.2 } as const;

/** Stämme am Feuer (regions/stadt/burgruine/hof.ts), Oberkante LOG. Der Weg führt durch das Tor und auf kurzem Weg außen um die Sitzenden herum. */
const LOG = 0.21;
const sitz = (deg: number, höhe = LOG): Stand => {
  const q = (a: number, r: number): XZ => [FIRE[0] + Math.cos((a / 180) * Math.PI) * r, FIRE[1] + Math.sin((a / 180) * Math.PI) * r];
  const gate = 113, n = Math.ceil(Math.abs(gate - deg) / 32);
  return { at: q(deg, 1.52), face: FIRE, via: [[-76.99, -29.98], [-77.36, -30.86], [-77.71, -31.69], ...Array.from({ length: n + 1 }, (_, k) => q(gate + ((deg - gate) * k) / n, 2))], sitz: höhe };
};
const ring: readonly Stand[] = [-103, -136, 191, 160].map((deg) => sitz(deg));
/** Zwei Kinder sitzen je auf einem eigenen Stamm. Zwischen ihnen bleibt ein Platz für den Zuschauer (view/mittendrin/feuer.ts). */
const kids: readonly Stand[] = [sitz(0), sitz(-70, 0.26)];
export const FEUERPLATZ = { mitte: FIRE, /** Winkel ab +x nach +z */ frei: (-35 / 180) * Math.PI } as const;
/** Bänke am Bahnsteig (regions/stadt/bahnhof/bahnsteig.ts) */
const BENCHES = [-24.6, -22.9, -19.1, -17.1, -13.8, -5.2];
const GRILL: readonly XZ[] = [[32.6, 69.5], [33, 71.4], [33, 72.6]];
/** Musikpavillon (regions/stadt/see/masse.ts) */
const MUSIC: XZ = [96.4, 19.5];
/** Bohlen des Stegs */
const DOCK_Y = 0.27;
/** Von der Halle in den Wartesaal */
const WAITING: readonly XZ[] = [[-14.6, 41.6], [-16.1, 41.4]];
const TRACKS = ['gleis0', 'gleis1', 'gleis2', 'gleis3', 'gleis4'];

const MARKET = 'stadt/weihnachtsmarkt:bummel', SCHOOL = 'stadt/post-schule:schule', SNOW = 'stadt/post-schule:schneeball', FIREPLACE = 'stadt/burgruine:feuer', KINDERFEUER = 'stadt/burgruine:stockbrot', CHURCH = 'stadt/altstadt:kirche';
const child = (p: Person) => p.kind === 'kind';
const never = () => 0;

function places(P: People, acts: Record<'reise' | 'steg' | 'tor' | 'rutsche' | 'schneemann' | 'staunen' | 'eis' | 'feuer' | 'stockbrot' | 'schneeball' | 'heu' | 'ausfahrt' | 'bergpost', NonNullable<Offer['script']>>): Offer[] {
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
    { id: 'stadt/bahnhof:reise', kind: 'schauen', node: 'halle', room: 12, stay: [900, 900], hours: [6.4, 21.4], notes: ['wartet auf den Zug'], script: acts.reise },
    { id: 'stadt/bahnhof:bank', kind: 'sitzen', node: TRACKS, stay: [18, 40], hours: [7, 21.5], notes: ['schaut den Zügen nach', 'ruht die Füße aus', 'wartet auf niemanden bestimmten'],
      room: BENCHES.flatMap((x) => [-0.35, 0.35].map((u): Stand => ({ at: [x + u, 43.84], face: [x + u, 50], via: [[x + u, 45]] }))) },
    { id: 'stadt/bahnhof:bahnsteig', kind: 'schauen', node: TRACKS, stay: [14, 30], hours: [7, 21], notes: ['schaut auf die Uhr, dann in die falsche Richtung', 'winkt jedem Zug'], pose: 'steh', appeal: (p) => (child(p) ? 1 : 0.4),
      room: row(16, -27.4, 45.95, 1.85, (x) => [x, 52], (x) => [[x, 45.3]]) },
    { id: 'stadt/bahnhof:wartesaal', kind: 'sitzen', node: 'halle', stay: [20, 60], hours: [6, 21.5], notes: ['wärmt sich im Wartesaal auf', 'wartet, obwohl kein Zug angesagt ist', 'liest den Fahrplan vom letzten Winter'],
      room: [...[-18.1, -17.4, -16.3].map((x): Stand => ({ at: [x, 40.52], face: [x, 44], via: [...WAITING, [x, 41.15]] })), { at: [-19.4, 42.73], face: [-19.4, 38], via: [...WAITING, [-17.5, 41], [-18.4, 41.5]] }, { at: [-18.7, 42.88], face: [-18.7, 38], via: [...WAITING, [-17.5, 42.5], [-18.7, 42.7]] },
        ...[-16.9, -16.25].map((x): Stand => ({ at: [x, 42.88], face: [x, 38], via: [...WAITING, [x, 42.4]] })), { at: [-18.72, 40.92], face: [-14, 40.92], via: [...WAITING, [-18.2, 41.15]], sitz: 0.37 }] },
    { id: 'stadt/bahnhof:partie', kind: 'spielen', node: 'halle', stay: [45, 90], hours: [9, 21], notes: ['zieht nach langem Nachdenken denselben Stein', 'spielt weiß. Oder schwarz, je nach Lage'], pose: 'sitz', appeal: (p) => (child(p) ? 0.3 : 1),
      room: [{ at: [-18.46, 41.87], face: [-17.04, 41.78], via: [...WAITING, [-17.8, 41.3]] }, { at: [-17.04, 41.78], face: [-18.46, 41.87], via: WAITING, sitz: 0.35 }] },
    { id: 'stadt/bahnhof:schalter', kind: 'kaufen', node: 'halle', stay: [6, 12], hours: [6.2, 20.8], notes: ['kauft eine Fahrkarte. Hin und zurück, zur Sicherheit', 'fragt nach dem Fernzug'], pose: 'steh', room: [{ at: [-14.02, 41.55], face: [-14.02, 38], via: [[-13.4, 41.9]], swap: true }] },
    { id: 'stadt/bahnhof:tafel', kind: 'schauen', node: 'halle', stay: [5, 10], hours: [6, 21.5], notes: ['schaut den Klappziffern zu', 'liest die Tafel und dann noch einmal'], room: at([[-12.75, 42.4], [-11.2, 42.4]], [-12, 38]) },
    { id: 'stadt/bahnhof:kiosk', kind: 'kaufen', node: ['gleis4', 'gleis3'], stay: [7, 14], hours: [6.2, 20.8], notes: ['kauft eine Zeitung wegen der Rückseite', 'nimmt, was übrig ist'], pose: 'steh', take: 'tüte', room: at([[-0.95, 43.75]], [-0.95, 40], [[-0.95, 44.6]]) },
    { id: 'stadt/bahnhof:karten', kind: 'schauen', node: 'gleis4', stay: [8, 15], hours: [7, 21], notes: ['dreht den Kartenständer einmal ganz herum', 'sucht eine Karte ohne Schnee'], room: at([[0.55, 44.05]], [0.35, 43], [[0.55, 44.7]]) },
    { id: 'stadt/bahnhof:fundbüro', kind: 'helfen', node: 'bahnhof', stay: [8, 20], hours: [7, 20.5], notes: ['holt einen Handschuh ab. Es ist wieder ein linker', 'gibt einen Schirm ab, der ihm nachgelaufen ist'], pose: 'steh', room: [{ at: [-3.95, 41.5], face: [-8, 41.5], via: [[-3.6, 39.6]] }] },
    { id: 'stadt/bahnhof:gepäck', kind: 'helfen', node: 'gleis0', stay: [7, 12], hours: [7, 20.5], notes: ['gibt einen Koffer ab, der tickt. Es ist ein Wecker'], pose: 'arbeit', room: at([[-25.55, 43.6]], [-25.55, 40], [[-25.65, 44.7]]) },
    // Kirchplatz und Lindenhof. Auf der linken Hälfte jeder Kirchbank liegt Schnee.
    { id: 'stadt/altstadt:brunnenbank', kind: 'sitzen', node: 'kirche', stay: [20, 40], hours: [8, 20.5], notes: ['sitzt am Brunnen und zählt die Eiszapfen', 'ruht die Füße aus'], room: [{ at: [-26.95, -18.2], face: [-26.95, -10], via: [[-27.4, -12.3], [-28.7, -14.3], [-28.2, -16.6]], sitz: 0.47 }] },
    { id: 'stadt/altstadt:turmbank', kind: 'sitzen', node: 'kirche', stay: [20, 40], hours: [8, 20.5], notes: ['wartet, bis die Turmuhr schlägt', 'hört den Tauben zu'], room: [{ at: [-18.35, -16.05], face: [-10, -16.05], via: [[-19.2, -12.4], [-17.6, -14], [-17.6, -16.05]], sitz: 0.47 }] },
    { id: 'stadt/altstadt:aushang', kind: 'schauen', node: 'kirche', stay: [6, 11], hours: [7, 20.5], notes: ['liest, wann Andacht ist', 'liest den Aushang bis zum Kleingedruckten'], room: at([[-26.3, -12.1], [-25.6, -12.1]], [-25.95, -13], [[-24, -11.6]]) },
    { id: 'stadt/altstadt:linde', kind: 'sitzen', node: 'linde', stay: [20, 45], hours: [8, 20.5], notes: ['sitzt unter der Linde. Die Katze war zuerst da', 'schaut den Lichtern in der Linde zu'], room: [-90, -45, 0].map((deg): Stand => {
      const out = (r: number): XZ => [LINDEN[0] + Math.sin((deg / 180) * Math.PI) * r, LINDEN[1] + Math.cos((deg / 180) * Math.PI) * r];
      return { at: out(0.79), face: out(5), via: [out(1.5)], sitz: 0.48 };
    }) },
    // Wunschpost und Schulhof
    { id: 'stadt/post-schule:schalter', kind: 'kaufen', node: 'wunschpost', stay: [8, 14], hours: [8, 18], notes: ['gibt ein Paket auf, das nicht ganz zu ist', 'fragt, wie lange ein Brief zum Tischrand braucht'], bring: 'brief', pose: 'steh', room: at([[13.37, -2.55]], [13.37, -5]) },
    { id: 'stadt/post-schule:wunschkasten', kind: 'spielen', node: 'wunschpost', stay: [5, 9], hours: [8, 19], notes: ['wirft einen Wunschzettel ein. Und noch einen'], bring: 'brief', pose: 'arbeit', appeal: (p) => (child(p) ? 1.5 : 0), room: at([[12.1, -2.35]], [11.8, -4]) },
    { id: 'stadt/post-schule:schaufenster', kind: 'schauen', node: 'wunschpost', stay: [8, 16], hours: [7, 21], notes: ['schaut der Rohrpost beim Looping zu', 'sucht den eigenen Brief im Haufen'], room: at([[14.9, -2.3], [15.7, -2.3]], [15.3, -5]) },
    { id: 'stadt/post-schule:schneefiguren', kind: 'schauen', node: 'schulhof', stay: [8, 14], hours: [8, 18], notes: ['vergibt Punkte an die Schneefiguren', 'findet die Pfütze am schönsten'], // Links und rechts der Reihe, damit niemand vor den Figuren steht.
      room: at([[-41.45, -1.05], [-37.4, -1.15]], [-39.6, -2], [[-38.3, -0.6]]) },
    { id: 'stadt/post-schule:rutsche', kind: 'spielen', node: 'schulhof', room: 1, stay: [22, 45], hours: [12.6, 17.8], notes: ['rutscht das Lineal hinunter. Noch einmal'], appeal: (p) => (child(p) ? 2 : 0), script: acts.rutsche },
    // Übungshang und Skihütte
    { id: 'stadt/seilbahn-piste:zaun', kind: 'schauen', node: 'übungshang', stay: [20, 40], hours: [8.6, 16.2], notes: ['schaut zu, wer stürzt', 'feuert die Skischule an'], room: at([[87.3, 1.5], [88.1, 1.4], [88.9, 1.3]], [90.5, -4]) },
    { id: 'stadt/seilbahn-piste:hütte', kind: 'essen', node: 'skihütte', stay: [30, 60], hours: [10.5, 21.8], notes: ['trinkt etwas Warmes und fühlt sich sportlich', 'erzählt von einer Abfahrt, die immer steiler wird'], hold: 'becher', pose: 'steh', appeal: () => 1.6, room: at([[103.8, 0.1], [104.5, -0.1], [105.3, -0.05]], [106.3, 0.6], [[103.7, 0.6]]).map((s) => ({ ...s, lift: 0.22 })) },
    // Tischrand und Gärten
    { id: 'stadt/tischrand:führung', kind: 'schauen', node: 'pinzette', stay: [900, 900], hours: [9.5, 15.5], notes: ['erklärt: „Herkunft unbekannt, Zweck umstritten“'], hold: 'schirm', pose: 'wink', appeal: never, room: [tour(-0.05, 3.4, [TWEEZERS[0] + 3, TWEEZERS[1] - 5])] },
    { id: 'stadt/tischrand:gruppe', kind: 'schauen', node: 'pinzette', stay: [900, 900], hours: [9.5, 15.5], notes: ['fotografiert das Große Ding', 'fragt, ob man es anfassen darf', 'tippt auf Außerirdische', 'findet es kleiner als im Prospekt'], appeal: never, room: [1, 2, 3, 4, 5].map((i) => tour(0.55 + i * 0.42, 4.3, TWEEZERS)) },
    { id: 'stadt/tischrand:pinzette', kind: 'schauen', node: 'pinzette', stay: [12, 26], notes: ['bestaunt das Große Ding', 'glaubt nicht, was auf der Tafel steht', 'sucht den Griff'], hours: [7, 21], room: at([[-40.7, 67.9], [-41.4, 69.1], [-41.6, 70.4], [-41.1, 71.6]], TWEEZERS, [[-39.6, 66.5]]) },
    { id: 'stadt/tischrand:schneemann', kind: 'spielen', node: 'schneemann', room: 3, stay: [900, 900], hours: [13.4, 17.4], notes: ['baut am Schneemann'], appeal: never, script: acts.schneemann },
    { id: 'stadt/tischrand:staunen', kind: 'schauen', node: 'schneemann', stay: [12, 24], hours: [7, 21], notes: ['begutachtet den Schneemann', 'grüßt den Schneemann. Sicher ist sicher', 'fragt den Schneemann nach dem Wetter', 'schaut den Zügen nach'], appeal: (_, w) => (w.people.hat ? 2.6 : 1.6), script: acts.staunen,
      room: [...at([[1.4, 67.6], [0.7, 68.8], [0.3, 70.1]], SNOWMAN, [[2.6, 66.6]]), ...at([[11.2, 68.2], [11.7, 69.5], [12, 70.8]], SNOWMAN, [[10.2, 67.3]])] },
    { id: 'stadt/tischrand:bank', kind: 'sitzen', node: 'schneemann', stay: [18, 40], hours: [7, 21], notes: ['sitzt und schaut dem Schneemann beim Wachsen zu', 'macht Pause vom Spazieren'], appeal: () => 1.8, room: [7.82, 8.58].map((x): Stand => ({ at: [x, 66.52], face: [x - 1, 71], via: [[7, 67.2], [x, 67.1]], sitz: 0.5 })) },
    { id: 'stadt/schrebergaerten:zaun', kind: 'schauen', node: 'gärten', stay: [10, 24], hours: [7, 20], notes: ['sieht nach den Gärten', 'zählt die Zwerge. Einer fehlt', 'lobt fremden Kohl'], room: row(4, -20.4, 66.3, 0.95, (x) => [x, 71]) },
    { id: 'stadt/schrebergaerten:tor', kind: 'schauen', node: 'gärten2', stay: [10, 24], hours: [7, 20], notes: ['schaut über den Zaun', 'vergleicht Zwerge'], room: row(4, 20.6, 66.3, 0.95, (x) => [x, 71]) },
    { id: 'stadt/schrebergaerten:bank', kind: 'sitzen', node: 'gärten', stay: [18, 42], hours: [7, 21], notes: ['sitzt vor den Gärten und grüßt jeden zweimal', 'hält das Gesicht in die Sonne'], room: [-14.18, -13.42].map((x): Stand => ({ at: [x, 66.6], face: [x, 60], via: [[x, 66.05]], sitz: 0.5 })) },
    { id: 'stadt/schrebergaerten:kante', kind: 'schauen', node: 'kante:west', stay: [15, 40], hours: [7, 20], notes: ['schaut über die Tischkante. Unten ist es dunkel', 'fragt sich, was da unten wohnt'], room: at([[-28.4, 73.9], [-27.5, 73.9]], [-28, 80]) },
    { id: 'stadt/schrebergaerten:aussicht', kind: 'schauen', node: 'kante:mitte', stay: [15, 40], hours: [7, 20], notes: ['schaut aufs Meer. Es ist ein Teppich', 'lauscht. Unten knarzt eine Diele'], room: at([[-4.5, 73.9], [-3.4, 73.9]], [-4, 80]) },
    { id: 'stadt/schrebergaerten:messen', kind: 'helfen', node: 'garten:kohl', stay: [12, 25], hours: [8, 17], notes: ['misst den Kohl. Er ist gewachsen', 'schreibt die Größe auf und rundet auf'], pose: 'arbeit', room: at([[-24.75, 71.6]], [-22.8, 71.9], [[-22.8, 69.7]]) },
    { id: 'stadt/schrebergaerten:bahn', kind: 'schauen', node: 'garten:bahn', stay: [20, 45], hours: [8, 19], notes: ['schaut dem kleinsten Zug der Platte zu', 'sucht sich selbst in der Modellstadt'], room: [-18.9, -17.6].map((x): Stand => ({ at: [x, 69.9], face: [x, 73], via: [[-16.8, 69.3]] })) },
    { id: 'stadt/schrebergaerten:füttern', kind: 'helfen', node: 'garten:vögel', stay: [10, 20], hours: [8.5, 16.2], notes: ['streut Körner', 'zählt die Meisen, sie halten nicht still'], pose: 'arbeit', room: [{ at: [-9.9, 73.3], face: [-8.9, 72.6], via: [[-8.9, 71.4], [-9.8, 72.2]] }, { at: [-8, 73.3], face: [-8.9, 72.6], via: [[-8.9, 71.4], [-8, 72.1]] }] },
    { id: 'stadt/schrebergaerten:ordnung', kind: 'schauen', node: 'gärten', stay: [8, 15], hours: [8, 19], notes: ['liest die Gartenordnung und hält sich daran', 'zählt die Zwerge und schaut noch einmal auf den Aushang'], room: at([[-4.8, 68.2], [-3.9, 68.2]], [-4.3, 70], [[-4.8, 66.6]]) },
    { id: 'stadt/schrebergaerten:thron', kind: 'sitzen', node: 'garten:eis', stay: [6, 9], hours: [8, 19], notes: ['sitzt auf dem Eisthron. Nicht lange'], room: [{ at: [16.7, 69.75], face: [17.3, 73], sitz: 0.42 }] },
    { id: 'stadt/schrebergaerten:grill', kind: 'essen', node: 'garten:grill', stay: [30, 60], hours: [11.5, 20.8], notes: ['wendet, was schon dreimal gewendet wurde', 'wartet auf die Wurst'], hold: 'becher', pose: 'steh', room: [{ at: [31.75, 73], face: [31.6, 71.5], via: GRILL }, { at: [32.65, 72.75], face: [31.6, 71.8], via: GRILL }] },
    { id: 'stadt/schrebergaerten:igel', kind: 'schauen', node: 'garten:igel', stay: [8, 15], hours: [8, 19], notes: ['ist ganz leise. Der Igel schläft', 'flüstert dem Igel Gute Nacht zu'], room: [41, 41.8].map((x): Stand => ({ at: [x, 73.5], face: [41.4, 71.5], via: [[40.9, 69.6], [39.5, 72.1], [39.9, 73.1]] })) },
    // See
    { id: 'stadt/see:eislauf', kind: 'spielen', node: 'eis', room: 6, stay: [900, 900], hours: [9.8, 20.3], notes: ['zieht Kreise auf dem See'], appeal: never, script: acts.eis },
    { id: 'stadt/see:ufer', kind: 'schauen', node: 'seeufer', stay: [16, 34], hours: [9, 20], notes: ['schaut den Läufern zu und friert für sie mit', 'vergibt Noten für die Pirouetten'], room: at([[80.2, 17.2], [81.2, 17.5], [84.2, 17.5], [85.1, 17.2]], [LAKE.x, LAKE.z]) },
    { id: 'stadt/see:bank', kind: 'sitzen', node: 'seeufer', stay: [15, 40], hours: [8, 21], notes: ['schnürt die Schuhe wieder auf', 'schaut auf das Eis und bleibt lieber sitzen'], room: [78.9, 79.7].map((x): Stand => ({ at: [x, 14.7], face: [78, 30], via: [[81.2, 15.8], [x, 15.6]], sitz: 0.34 })) },
    { id: 'stadt/see:kakao', kind: 'essen', node: 'eis', stay: [12, 26], hours: [9.5, 20.4], notes: ['trinkt Kakao mit mehr Sahne als Kakao', 'verbrennt sich die Zunge und lächelt'], hold: 'becher', pose: 'steh', appeal: () => 1.5, room: at([[87, 19.1], [87.7, 19.1], [88.4, 19.1]], [87.7, 16], [[85.8, 20.1], [87.7, 19.9]]) },
    { id: 'stadt/see:verleih', kind: 'kaufen', node: 'eis', stay: [8, 15], hours: [9.5, 20], notes: ['leiht Kufen in zwei verschiedenen Größen', 'gibt die Kufen zurück, beide'], pose: 'steh', room: at([[89.4, 19.1], [90.3, 19.1]], [89.8, 16], [[85.8, 20.1], [89.8, 19.9]]) },
    { id: 'stadt/see:musik', kind: 'feiern', node: 'eis', stay: [30, 80], hours: [10, 20], notes: ['hört dem Grammophon zu', 'wippt mit, fast im Takt'], pose: 'schau', room: at([[93.6, 22.7], [94.4, 23.3], [95.3, 23.7]], MUSIC, [[85.8, 20.1], [91.4, 20.4], [93, 22]]) },
    { id: 'stadt/see:tor', kind: 'spielen', node: 'eis', stay: [60, 120], hours: [13, 18], notes: ['schießt auf das Tor. Der Schneemann hält', 'zählt die Tore anders als die anderen'], appeal: (p) => (child(p) ? 2 : 0), script: acts.tor, room: at([[95.6, 33], [97.4, 33], [95.6, 35.4], [97.4, 35.4]], [96.6, 30.4], [[86.1, 23.1], [92.2, 31], [93.4, 33.8], [94.6, 34.1]]) },
    { id: 'stadt/see:steg', kind: 'schauen', node: 'steg', stay: [18, 40], hours: [8, 20], notes: ['steht am Ende des Stegs, weiter geht es nicht', 'hört das Eis singen'], script: acts.steg, room: [{ at: [64.6, 42.4], face: [78, 34] }, { at: [63.8, 43], face: [78, 34] }] },
    { id: 'stadt/see:besuch', kind: 'sitzen', node: 'steg', stay: [40, 90], hours: [8, 20], notes: ['sitzt bei Ansgar. Beide schweigen', 'fragt nicht, ob etwas beißt'], room: [{ at: [62.35, 38.2], face: [61.6, 39.5], via: [[61.8, 43.5], [62.7, 41.6], [63.3, 39.6]], sitz: 0.34 }] },
    // Bergdorf, erreichbar mit der Seilbahn
    { id: 'stadt/bergdorf:aussicht', kind: 'schauen', node: 'bergbahn', stay: [16, 34], hours: [8.5, 20], notes: ['sieht von hier oben das eigene Dach', 'winkt der Stadt. Sie winkt nicht zurück'], room: row(4, 64.4, -17.7, 0.9, () => [40, 20]), appeal: () => 1.6 },
    { id: 'stadt/bergdorf:terrasse', kind: 'essen', node: 'sonnenterrasse', stay: [40, 90], hours: [9, 20], notes: ['trinkt Almdudler in der Sonne', 'isst Käse, wo er herkommt'], hold: 'becher', pose: 'sitz', appeal: () => 1.4,
      room: [{ at: [66.7, -20.65], face: [70, -20.65], via: [[65.9, -18.9], [66, -20.6]], sitz: 0.595 }, { at: [67.8, -20.65], face: [64, -20.65], via: [[67.7, -18.9], [67.7, -20.3]], sitz: 0.595 }] },
    { id: 'stadt/bergdorf:brunnen', kind: 'schauen', node: 'dorfplatz', stay: [10, 20], hours: [7, 21], notes: ['bewundert den Eisbart am Brunnen', 'probiert das Wasser. Es ist kalt'], room: at([[63.95, -22.3], [64.65, -22.3]], [63.8, -23.7]) },
    { id: 'stadt/bergdorf:käserei', kind: 'schauen', node: 'alm', stay: [15, 26], hours: [7, 19], notes: ['schaut in den Kessel', 'fragt, warum eine Ziege auf dem Dach steht'], room: at([[70.6, -18.6], [71.4, -18.6], [72.2, -18.6]], [71.4, -21]) },
    { id: 'stadt/bergdorf:kapelle', kind: 'feiern', node: 'kapelle', inside: 'kapelle', room: 6, stay: [12, 26], hours: [7, 20.5], notes: ['läutet die kleinste Glocke der Platte'], appeal: () => 0.7 },
    { id: 'stadt/bergdorf:seilbahn', kind: 'schauen', node: 'bergbahn', stay: [12, 26], hours: [7, 21], notes: ['wartet auf Besuch von unten', 'zählt die Gondeln. Sechs, wie gestern'], room: at([[59.7, -20], [60.3, -21.2]], [61.2, -16.6]), appeal: (p) => (p.home?.role === 'chalet' ? 2 : 0.2) },
    { id: 'stadt/bergdorf:bergpost', kind: 'helfen', node: 'seilbahn', room: 1, stay: [900, 900], hours: [7, 19], notes: ['holt die Päckchen fürs Bergdorf'], open: () => w.parcels.waiting > 0, appeal: never, script: acts.bergpost },
    // Burgruine
    { id: FIREPLACE, kind: 'feiern', node: 'ruine', room: ring, stay: [70, 130], hours: [16.6, 22.4], notes: ['hält Stockbrot ins Feuer', 'kennt die Geschichte schon und lacht trotzdem', 'wärmt sich die Hände'], appeal: (p) => (child(p) ? 0 : 6), script: acts.feuer },
    // Westwald
    { id: 'stadt/westwald:waldrand', kind: 'schauen', node: 'waldrand', stay: [10, 22], hours: [8, 18], notes: ['lauscht dem Wald', 'hat ein Reh gesehen. Oder einen Ast'], room: at([[-75.6, -4.8], [-75, -5.7]], [-82, -20], [[-73, -4.8]]) },
    { id: KINDERFEUER, kind: 'feiern', node: 'ruine', room: kids, stay: [90, 150], hours: [16.6, 21], notes: ['dreht das Stockbrot. Schwarz ist es schon', 'rückt ein Stück, damit noch jemand hinpasst'], appeal: never, script: acts.stockbrot },
    { id: 'stadt/westwald:krippe', kind: 'helfen', node: 'krippe', room: at([[-70.15, 31.75]], CRIB, [[-68.9, 31.2]]), bring: 'heu', stay: [40, 60], notes: ['legt Heu in die Krippe'], appeal: never, script: acts.heu },
    { id: 'stadt/westwald:zählen', kind: 'helfen', node: 'waldrand', room: at([[-73.8, -6.2]], [-80, -9], [[-73, -4.6]]), stay: [30, 40], hours: [8, 16.5], notes: ['zählt Bäume und kommt wieder auf eine andere Zahl'], appeal: never },
    { id: 'stadt/westwald:ausfahrt', kind: 'helfen', node: 'forstwagen', room: 1, stay: [900, 900], hours: [9, 17], notes: ['steigt in den Wagen'], appeal: never, script: acts.ausfahrt },
  ];
}

/* ---------------------------------------------------------- Tagespläne */

/** `visit`: Der Satz gilt erst am Ziel. `go`: Er stimmt schon unterwegs. */
const visit = (hour: number, text: string, what: OfferId | readonly OfferKind[]): PlanStep => ({ hour, text, visit: what });
const go = (hour: number, text: string, what: OfferId | readonly OfferKind[]): PlanStep => ({ hour, text, unterwegs: true, visit: what });
/** Spaziergang. Wohin er führt, legt `routine` fest. */
const out = (hour: number, text: string): PlanStep => go(hour, text, OUTING);
const home = (hour: number, text: string): PlanStep => ({ hour, text, at: HOME });
const bed = (hour: number): PlanStep => ({ hour, text: 'schläft', at: HOME, asleep: true });
const OUTING: readonly OfferKind[] = ['schauen', 'sitzen', 'spielen', 'essen', 'kaufen', 'helfen'];
/** Platz der Reisegruppe rund um die Pinzette, Winkel und Abstand von ihr */
const tour = (angle: number, r: number, face: XZ): Stand => ({ at: [TWEEZERS[0] + Math.cos(angle - 0.6) * r * 1.05, TWEEZERS[1] - Math.abs(Math.sin(angle - 0.6)) * r * 0.55 - 1.4], face });
/** Ausflugsziele, reihum auf die Spaziergänge der Bewohner verteilt */
const AREAS = ['stadt/bahnhof', 'stadt/see', 'stadt/schrebergaerten', 'stadt/altstadt', 'stadt/tischrand', 'stadt/bergdorf', 'stadt/seilbahn-piste', 'stadt/post-schule'] as const;
const STROLL: readonly OfferKind[] = ['schauen', 'sitzen'];
const FEAST: readonly OfferKind[] = ['essen', 'feiern'];
const INN = 'stadt/altstadt:gasthof', POST = 'stadt/post-schule:post', TRAIN = 'stadt/bahnhof:reise';

/** Lebensarten der Bewohner der Altstadt. Quer durch die Stadt geht man zwei Stunden, deshalb hat ein Tag nur wenige Ziele. Jede Figur verschiebt ihren Plan um ein paar Minuten. */
const TOWNSFOLK: readonly (readonly PlanStep[])[] = [
  [home(6.2, 'setzt Kaffee auf'), go(7.2, 'holt Brötchen', 'stadt/altstadt:bäckerei'), out(8.6, 'vertritt sich die Beine'), go(13.6, 'bummelt zum Markt', FEAST), go(18, 'geht zur Andacht', CHURCH), bed(20.6)],
  [home(6.8, 'sucht den zweiten Handschuh'), visit(7.6, 'fährt eine Runde mit dem Zug', TRAIN), go(14, 'bringt einen Brief zum Schalter', 'stadt/post-schule:schalter'), go(16, 'hat Hunger', FEAST), go(17.8, 'geht zum Feuer in der Ruine', FIREPLACE), bed(22.2)],
  [home(7, 'liest die Zeitung von hinten'), go(9.4, 'will hoch hinaus', 'stadt/bergdorf:aussicht'), go(12.4, 'schlendert zum Markt', FEAST), out(16, 'geht spazieren'), go(20.4, 'kehrt noch ein', INN), bed(22.6)],
  [home(6.4, 'schippt in Gedanken schon Schnee'), go(8.2, 'vermisst einen linken Handschuh', 'stadt/bahnhof:fundbüro'), out(9, 'dreht eine Runde'), go(12.6, 'bummelt zum Markt', FEAST), visit(16.6, 'fährt Zug, weil gerade einer kommt', TRAIN), bed(21)],
  [home(8, 'frühstückt bis zehn'), go(11, 'geht unter Leute', FEAST), out(13.4, 'macht den großen Spaziergang'), go(18, 'geht zum Feuer in der Ruine', FIREPLACE), bed(22.8)],
  [home(6.6, 'gießt die Eisblumen'), go(9.6, 'sieht nach Ansgar am Eisloch', 'stadt/see:besuch'), out(12.6, 'geht noch ein Stück'), go(18, 'geht zur Andacht', CHURCH), go(19.2, 'kehrt noch ein', INN), bed(22)],
  [home(7.2, 'sortiert Wunschzettel'), go(8.4, 'bringt Wunschzettel zur Post', POST), out(9.4, 'schaut, was es Neues gibt'), go(14.6, 'geht etwas essen', INN), go(16.6, 'bummelt zum Markt', FEAST), bed(21.4)],
];
const PUPIL: readonly PlanStep[] = [home(6.8, 'findet die Mütze nicht'), go(8, 'trödelt zur Schule', SCHOOL), go(13.6, 'hat endlich Schulschluss', SNOW), go(14.2, 'streunt durch die Stadt', ['essen', 'spielen', 'schauen']), home(18.4, 'erzählt alles, nur nichts von der Schule'), bed(20)];
/** Wer nach der Schule zum Eistor zieht */
const HOCKEY: readonly PlanStep[] = [...PUPIL.slice(0, 2), visit(15.2, 'leiht sich Kufen', 'stadt/see:verleih'), go(15.8, 'will endlich ein Tor schießen', 'stadt/see:tor'), ...PUPIL.slice(4)];
/** Schultag mit eigenem Nachmittag */
const pupil = (from: number, ...rest: PlanStep[]): PlanStep[] => [...PUPIL.slice(0, 3), home(from, 'isst zu Mittag, mit Nachtisch'), ...rest, bed(20)];

/** Bergleute: mal oben, mal mit der Seilbahn hinunter */
const VILLAGE: readonly (readonly PlanStep[])[] = [
  [home(6, 'melkt'), go(8.4, 'schaut in die Käserei', 'stadt/bergdorf:käserei'), home(12, 'isst Käsebrot'), go(14, 'fährt hinunter zum Markt', MARKET), go(18.5, 'schaut noch einmal hinaus', STROLL), bed(20.5)],
  [home(6.4, 'heizt ein'), go(9, 'fährt zur Bäckerei hinunter', 'stadt/altstadt:bäckerei'), visit(12, 'macht Mittag auf der Terrasse', 'stadt/bergdorf:terrasse'), home(16, 'schneidet Käse'), bed(21)],
  [home(6, 'poliert die Glocke'), visit(7.6, 'läutet den Tag ein', 'stadt/bergdorf:kapelle'), go(10, 'bringt die Bergpost ins Tal', POST), go(13.4, 'holt die Päckchen von der Talstation', 'stadt/bergdorf:bergpost'), visit(18, 'läutet den Abend ein', 'stadt/bergdorf:kapelle'), bed(20.8)],
  [home(7, 'strickt'), go(10.5, 'fährt hinunter in die Stadt', FEAST), home(16, 'strickt weiter'), visit(17.5, 'schaut den Lichtern zu', 'stadt/bergdorf:aussicht'), bed(21)],
  [home(7.4, 'wachst die Ski'), visit(9, 'wartet auf Besuch', 'stadt/bergdorf:seilbahn'), home(12, 'wartet auf die Suppe'), go(15, 'geht zur Seilbahn', ['schauen', 'feiern']), bed(21.5)],
  [home(6.8, 'zählt die Ziegen'), go(8.4, 'holt Wasser', 'stadt/bergdorf:brunnen'), go(10, 'geht an die Luft', ['schauen', 'feiern']), home(13, 'macht Butter'), go(17.8, 'fährt zur Andacht hinunter', CHURCH), bed(21)],
];
const FORESTER: readonly PlanStep[] = [
  home(6, 'kocht Kaffee im Forsthaus'), go(7.8, 'trägt Heu zur Krippe', 'stadt/westwald:krippe'), go(10.6, 'geht Bäume zählen', 'stadt/westwald:zählen'), home(12, 'isst Eintopf'),
  go(13.6, 'geht zum Wagen', 'stadt/westwald:ausfahrt'), go(17.6, 'sieht nach dem Feuer in der Ruine', FIREPLACE), bed(22),
];
const PASTOR: readonly PlanStep[] = [
  home(6.5, 'feilt an der Predigt'), visit(8.8, 'schließt die Kirche auf', 'stadt/altstadt:kirchendienst'), go(17.5, 'stellt sich an die Kirchentür', 'stadt/altstadt:kirchentür'),
  visit(18.2, 'hält die Andacht', 'stadt/altstadt:kirchendienst'), visit(19.1, 'verabschiedet alle', 'stadt/altstadt:kirchentür'), bed(20.4),
];
/** Jeder hat seine Lieblingswege: Gibt jedem Spaziergang ein Areal. */
const routine = (steps: readonly PlanStep[], i: number): PlanStep[] => steps.map((s, k) => ('visit' in s && s.visit === OUTING ? { ...s, around: AREAS[(i * 5 + k) % AREAS.length]! } : s));
/** Ausflug zur Sternwarte: vier Kinder und eine Begleitung */
const stargazer = (kid: boolean): PlanStep[] => [
  ...(kid ? PUPIL.slice(0, 2) : [home(6.8, 'packt Decken ein'), go(9, 'macht Besorgungen', ['kaufen', 'schauen'])]), home(13.6, 'isst zu Mittag, mit Nachtisch'),
  visit(15.4, kid ? 'darf zum Großen Fernrohr' : 'begleitet die Kinder zur Sternwarte', kid ? 'stadt/sternwarte:kinderrohr' : 'stadt/sternwarte:begleitung'), bed(19.3),
];
/** Schule und Andacht haben ihre feste Zeit, alles andere darf wandern. */
const shift = (steps: readonly PlanStep[], by: number): PlanStep[] =>
  steps.map((s) => ('visit' in s && (s.visit === SCHOOL || s.visit === SNOW || s.visit === CHURCH) ? s : { ...s, hour: s.hour + by }));

/** Tagesausflug in den Hafen: Ein Weg dauert vier bis sechs Stunden, mittags ist man dort. */
const HARBOUR: readonly PlanStep[] = [
  home(6.4, 'schmiert ein Brot für unterwegs'), { hour: 7.4, text: 'macht einen Ausflug zum Hafen', unterwegs: true, visit: ['essen'], around: 'harzmeer/hafen' },
  home(13.8, 'hat Seeluft in der Mütze'), bed(21.8),
];
/** So viele gehen, und zwar die mit dem kürzesten Weg. */
const GUESTS = 2;
/** Erst aufrufen, wenn alle Regionen leben. Ohne den Hafen bleibt jeder Plan, wie er ist. */
export function dayTrips(P: People, townsfolk: readonly Person[]): void {
  const at = P.visits.rooms.get('harzmeer/hafen:theke')?.nodes[0];
  if (at === undefined) return;
  const hours = (p: Person): number => P.distance(doorNode[p.home!.id]!, at) / p.pace;
  const free = townsfolk.filter((p) => !child(p) && !p.day!.steps.some((s) => 'visit' in s && s.visit === 'stadt/sternwarte:begleitung') && hours(p) < Infinity);
  for (const p of free.sort((a, b) => hours(a) - hours(b)).slice(0, GUESTS)) p.day = { ...p.day!, steps: HARBOUR };
}

/** Stelle in der Hütte am See: `u` nach rechts, `v` zur Theke hin */
const inHütte = (u: number, v: number): XZ => [HUT.x + u * Math.cos(HUT.ry) + v * Math.sin(HUT.ry), HUT.z - u * Math.sin(HUT.ry) + v * Math.cos(HUT.ry)];
/** Hinter der Theke: Leerlauf, Kakao und Verleih. Der Tritt hebt sie über die Theke, aber nicht bis unter die Klappen. */
const THEKE = { ruht: inHütte(-0.6, 0.94), kakao: inHütte(-0.85, 0.94), verleih: inHütte(0.72, 0.94), tür: inHütte(0.9, -1.95), tritt: 0.42 } as const;
const RUHIG = ['rührt im Kakao und dreht dabei eine Pirouette', 'zählt die Kufen. Es müssen gerade viele sein'] as const;
/**
 * Wirtin von „Kufen & Kakao“. Erst aufrufen, wenn alle anderen da sind: So behalten sie ihre Nummern, und mit eigenem Zufall ändert sie an deren Tag nichts.
 * Hinein geht sie durch die Hintertür, dahinter liegt das Lager.
 */
export function wirtin(P: People): void {
  const { w, visits: V } = P, id = 'stadt/see:theke', gast = (shop: OfferId): Person | undefined => V.at(shop).find((q) => q.pose !== 'geh' && Math.hypot(q.x - HUT.x, q.z - HUT.z) < 4);
  V.add({
    id, kind: 'helfen', node: 'eis', roofed: true, stay: [900, 900], hours: [8.4, 20.8], appeal: never,
    notes: RUHIG,
    room: at([THEKE.tür], inHütte(0.9, 0), [[85.3, 18.6], [85.2, 14.3]]),
    script: function* (p, a) {
      p.visible = false;
      yield* w.wait(0.6);
      [p.x, p.z] = THEKE.ruht;
      p.lift = THEKE.tritt;
      p.visible = true;
      try {
        while (!a.over(p)) {
          const kakao = gast('stadt/see:kakao'), kufen = gast('stadt/see:verleih'), wer = kakao && kufen ? (w.time % 16 < 8 ? kakao : kufen) : kakao ?? kufen, [x, z] = !wer ? THEKE.ruht : wer === kakao ? THEKE.kakao : THEKE.verleih;
          p.hold = wer && wer === kakao ? 'becher' : '';
          if (p.greet > 0) yield* P.wave(p);
          // Sie trägt auch hier Kufen und gleitet von einer Klappe zur anderen.
          else if (Math.hypot(p.x - x, p.z - z) > 0.1) yield* P.line(p, [[x, z]], 1.1);
          p.goal = wer ? Math.atan2(wer.x - p.x, wer.z - p.z) : HUT.ry;
          p.pose = wer && w.time % 7 > 3 ? 'arbeit' : 'steh';
          p.note = !wer ? P.inTurn(p, RUHIG) : wer === kakao ? 'schenkt Kakao ein. Sahne geht immer' : 'sucht Kufen, die passen. Oder fast';
          yield;
        }
        p.visible = false;
        yield* w.wait(0.6);
        [p.x, p.z] = THEKE.tür;
      } finally {
        p.lift = 0;
        p.hold = '';
        p.visible = true;
      }
    },
  });
  const nah = (h: House): number => P.distance(doorNode[h.id]!, poi.eis!), haus = townHouses.filter((h) => h.role === 'wohn').reduce((a, b) => (nah(b) < nah(a) ? b : a));
  const p = P.add('Kufenwirtin Kandis', 0.97, { home: haus, hat: 0.12, circle: { region: 'stadt', self: makeRng(8871), visit: makeRng(8872), meet: makeRng(8873) } });
  P.settle(p, [home(6.6, 'schleift ihre Kufen'), go(8.7, 'geht zur Hütte am See', id), home(20.6, 'übt Pirouetten auf dem Teppich'), bed(22.4)]);
}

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

  /** Nimmt an einem weiteren Angebot im Bahnhof teil, wenn dort etwas frei ist. `from` ist der Punkt, an dem man abzweigt und wieder herauskommt. */
  function* aside(p: Person, id: OfferId, from: XZ, till: () => boolean, pose: Person['pose'], note: string): Script {
    const seat = V.isOpen(V.rooms.get(id)!.offer) ? V.claim(p, id) : null;
    if (!seat) return;
    const s = seat.stand!, via = s.via ?? [];
    try {
      if (p.pet) p.pet.side = s.swap ? -1 : 1;
      yield* P.line(p, [from, ...via, s.at], p.pace);
      p.note = note;
      p.lift = hub(s);
      yield* P.stay(p, till, s.face, pose);
      p.lift = 0;
      yield* P.line(p, [...[...via].reverse(), from], p.pace);
    } finally {
      seat.free();
      p.lift = 0;
      if (p.pet) p.pet.side = 1;
    }
  }
  /** Kauft eine Karte, wartet drinnen oder auf dem Bahnsteig, fährt eine Runde und steigt am selben Bahnsteig wieder aus. */
  function* travel(p: Person, a: Acting): Script {
    const hall: XZ = [-12, 41.7], deck: XZ = [-12, 45.3], start = w.time, note = p.note;
    const trains = w.rail.trains.filter((t) => t.kind !== 'güter'), train = () => trains.find((t) => t.state === 'hält' && t.stop === 'bahnhof' && t.timer > 1 && t.timer < 12);
    const near = (sec: number) => trains.some((t) => t.stop !== 'bahnhof' && w.rail.eta(t) < sec);
    // Aus dem Wartesaal bis ans Ende des Bahnsteigs braucht man gut zwanzig Sekunden.
    const soon = () => a.over(p) || w.time - start > 150 || near(24);
    // Wer den Zug schon fast hört, fährt noch mit, auch wenn eigentlich etwas anderes dran wäre.
    const enough = () => w.time - start > 260 || ((w.time - start > 200 || a.over(p)) && !near(45));
    const during = (sec: number) => {
      const till = w.time + sec;
      return () => w.time > till || a.over(p);
    };
    if (rng() < 0.45) yield* aside(p, 'stadt/bahnhof:schalter', hall, during(9), 'steh', 'kauft eine Fahrkarte. Hin und zurück, zur Sicherheit');
    const inside = rng() < 0.6;
    if (inside && !soon()) yield* aside(p, rng() < 0.3 ? 'stadt/bahnhof:partie' : 'stadt/bahnhof:wartesaal', hall, soon, 'sitz', 'wartet im Warmen auf den Zug');
    p.note = note;
    const bench = !inside && rng() < 0.7 ? V.claim(p, 'stadt/bahnhof:bank') : null, seat = bench ?? V.claim(p, 'stadt/bahnhof:bahnsteig');
    if (seat) {
      const s = seat.stand!;
      try {
        yield* P.line(p, [deck, ...(s.via ?? []), s.at], p.pace);
        yield* P.stay(p, () => !!train() || enough(), s.face, bench ? 'sitz' : 'steh');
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
          arrived.set(p, w.stamp);
        }
        yield* P.line(p, [[s.at[0], 45.3]], 1.4);
      } finally {
        p.aboard = '';
        seat.free();
      }
    }
    if (rng() < 0.5) yield* aside(p, 'stadt/bahnhof:kiosk', [-0.95, 45.3], during(9), 'steh', 'kauft eine Zeitung, um sie im Gehen nicht zu lesen');
    yield* P.line(p, [deck, back(p)], 1.4);
  }

  /** Wer eben mit dem Zug kam, geht beim Schneemann vorbei. Einer leiht ihm seinen Hut und holt ihn ab, wenn am nächsten Tag wieder ein Zug da war. */
  const arrived = new Map<Person, number>(), GREET = 'stadt/tischrand:staunen' as const, UNDER: XZ = [6.4, 67.1];
  let turn = { day: -1, who: null as Person | null };
  const fresh = (p: Person): boolean => w.stamp - (arrived.get(p) ?? -Infinity) < 2.5 && w.stamp >= arrived.get(p)!;
  const fine = (): boolean => P.between(7, 20) && w.weather.kind !== 'sturm';
  const owed = (p: Person): boolean => P.hat?.p === p && P.hat.day !== w.day;
  const greets = (p: Person): boolean => fine() && (fresh(p) || (owed(p) && P.between(17.6, 19.6)));
  function* greet(p: Person): Script {
    const home: XZ = [walk[poi.schneemann!]!.x, walk[poi.schneemann!]!.z], mine = owed(p);
    try {
      yield* P.goOut(p);
      p.note = mine ? 'will den Hut vom Schneemann zurück' : 'sieht nach dem Schneemann';
      yield* P.walkTo(p, poi.schneemann!, p.pace, () => !fine());
      if (p.node !== poi.schneemann) return;
      if (mine) {
        yield* P.line(p, [UNDER], p.pace);
        yield* P.stay(p, 1.6, SNOWMAN, 'wink');
        if (P.hat?.p === p) P.hat.down = w.time;
        yield* P.stay(p, FLIGHT, SNOWMAN, 'wink');
        // Heute ist jemand anders dran.
        arrived.delete(p);
        P.hat = null;
        p.note = 'hat den Hut wieder. Er ist innen verschneit';
        yield* P.stay(p, 2.4, SNOWMAN, 'lach');
        yield* P.line(p, [home], p.pace);
        return;
      }
      const seat = V.claim(p, GREET);
      if (!seat) return;
      const s = seat.stand!, via = s.via ?? [], till = w.time + 45;
      try {
        yield* P.line(p, [...via, s.at], p.pace);
        // Solange ein anderer Hut oben ist, kommt dessen Besitzer vielleicht noch.
        yield* P.stay(p, () => w.time > till || !P.hat || !fine(), s.face, 'schau');
        if (!P.hat && turn.day !== w.day) {
          const all = [...arrived.keys()].filter(fresh).sort((a, b) => a.id - b.id);
          turn = { day: w.day, who: all[w.day % all.length] ?? p };
        }
        yield* P.stay(p, () => w.time > till || turn.who === p || !!P.hat || !fine(), s.face, 'schau');
        if (turn.day === w.day && turn.who === p && !P.hat && fine()) {
          p.note = 'findet, der Schneemann friert am Kopf';
          yield* P.line(p, [...[...via].reverse(), UNDER], p.pace);
          yield* P.stay(p, 1, SNOWMAN);
          p.pose = 'wirf';
          yield* w.wait(0.62);
          P.hat = { p, day: w.day, up: w.time, down: null };
          w.chronicle.log('schneemann', 'Der Schneemann trägt zwei Hüte. Einer davon war eben noch in der Bahn.', 5);
          yield* w.wait(FLIGHT);
          p.note = 'geht ohne Hut und ist stolz darauf';
          yield* P.stay(p, 5, SNOWMAN, 'lach');
          yield* P.line(p, [home], p.pace);
        } else {
          yield* P.stay(p, 8, s.face, 'schau');
          yield* P.line(p, [...[...via].reverse(), home], p.pace);
        }
      } finally {
        seat.free();
      }
    } finally {
      arrived.delete(p);
      // Aufgehalten, während der Hut schon flog: Er kommt trotzdem an.
      if (P.hat?.p === p && P.hat.down !== null) P.hat = null;
    }
  }
  /** Schaut den Schneemann an und jedem Zug nach, der vorbeifährt. */
  function* gaze(p: Person, a: Acting, s: Stand | null): Script {
    const o = { x: 0, y: 0, z: 0, dx: 0, dz: 1 }, passing = (): XZ | null => {
      for (const t of w.rail.trains) if (t.v > 0.8 && Math.hypot(w.rail.carPose(t, 0, o).x - p.x, o.z - p.z) < 30) return [o.x, o.z];
      return null;
    };
    while (!a.over(p)) {
      const at = passing();
      if (at) yield* P.stay(p, 0.4, at, p.id % 3 ? 'schau' : 'wink');
      else yield* P.stay(p, () => a.over(p) || !!passing(), s!.face, 'schau');
    }
  }

  const digging: (XZ | null)[] = [];
  function* build(p: Person, a: Acting): Script {
    const i = Math.max(0, cast.builders.indexOf(p)), [sx, sz] = SNOWMAN;
    let ang = i * 2.1;
    while (!a.over(p)) {
      // Wo der Haufen zum Selberbauen liegt, wird nicht gegraben.
      if (Math.cos(ang - Math.atan2(HAUFEN.z - sz, HAUFEN.x - sx)) > 0.85) ang += 1.15;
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

  /** Pause am Rand, wenn am Kakaostand Platz ist. Sein Platz auf dem Eis ist solange frei; nehmen kann ihn niemand sonst. */
  function* warm(p: Person, a: Acting, home: XZ): Script {
    const place = a.over(p) ? null : V.claim(p, 'stadt/see:kakao'), s = place?.stand;
    if (!place || !s) return;
    const ice = V.rooms.get('stadt/see:eislauf')!.seats, mine = ice.indexOf(p);
    ice[mine] = null;
    try {
      yield* P.line(p, [home, ...(s.via ?? []), s.at], 1.6);
      p.hold = 'becher';
      yield* a.stay(p, 14 + (p.id % 5) * 2, 'wärmt sich am Kakao auf. Die Füße warten draußen', 'steh', s.face);
      p.hold = '';
      yield* P.line(p, [...[...(s.via ?? [])].reverse(), home], 1.6);
    } finally {
      place.free();
      ice[mine] = p;
    }
  }
  function* skate(p: Person, a: Acting): Script {
    const i = Math.max(0, cast.skaters.indexOf(p)), m = 0.3 + i * 0.078, speed = [2.7, 2.4, 2.1, 2.5, 2.8, 0.9][i]!;
    const lines = i === 5 ? ['hält sich an einem Stuhl fest. Der Stuhl kann es besser', 'bedankt sich bei jeder Kurve beim Stuhl'] : ['zieht Kreise auf dem See', 'übt die Acht. Es wird eine Sechs', 'bremst, indem niemand im Weg steht'];
    while (!a.over(p)) {
      const till = w.time + 55 + ((i * 17) % 40);
      p.hold = i === 5 ? 'stuhl' : '';
      const from: XZ = [p.x, p.z];
      let ang = -1.34, blend = 0;
      while ((!a.over(p) && w.time < till) || blend < 1 || Math.abs(((ang + 1.34) % TAU) - TAU) > 0.06) {
        p.note = P.inTurn(p, lines);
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
      p.pose = 'steh';
      p.speed = 0;
      p.hold = '';
      yield* warm(p, a, back(p));
    }
    yield* P.line(p, [back(p)], 1.6);
  }

  /** Reihum steigt einer auf seinen Stamm und erzählt, alle hören zu, am Schluss lachen alle. */
  function* fireside(p: Person, a: Acting, s: Stand | null): Script {
    const own = p.note, sip = rng() < 0.5;
    while (!a.over(p)) {
      const all = V.at(FIREPLACE).filter((q) => q.pose === 'sitz' || q.pose === 'plauder').sort((x, y) => x.id - y.id), t = w.time % 21;
      const teller = all.length > 2 && t < 17 ? all[Math.floor(w.time / 21) % all.length] : undefined, up = teller === p && t > 1 && t < 12.6;
      const laugh = !!teller && t > 13 && t < 16.4, look = teller && teller !== p && t < 13 ? [(teller.x + FIRE[0]) / 2, (teller.z + FIRE[1]) / 2] as const : FIRE;
      p.pose = up ? 'plauder' : 'sitz';
      p.lift = up ? LOG : hub(s);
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

  /** Die Kinder am Feuer. Schaut das Große Auge herüber, winken sie, bleiben dabei aber sitzen. */
  function* campfire(p: Person, a: Acting, s: Stand | null): Script {
    while (!a.over(p)) {
      const hi = p.greet > 0, t = w.time % 21;
      p.pose = 'sitz';
      p.lift = hub(s);
      const feuer = Math.atan2(FIRE[0] - p.x, FIRE[1] - p.z), wer = p.blick, ab = wer ? Math.atan2(wer.x - p.x, wer.z - p.z) - feuer : 0;
      // Wer jemandem winkt, der neben ihm sitzt, dreht sich auf dem Stamm mit, sonst verdeckt der Kopf den Arm.
      p.goal = feuer + Math.max(-1.1, Math.min(1.1, Math.atan2(Math.sin(ab), Math.cos(ab))));
      if (hi) p.gruss = Math.max(p.gruss, 0.5);
      p.mood = hi || (t > 13 && t < 16.4) ? 'lacht' : 'froh';
      yield;
    }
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

  /** Auf den Bohlen, nicht auf dem Eis darunter */
  function* dock(p: Person, a: Acting, s: Stand | null): Script {
    const foot: XZ = [61.6, 45];
    const over = function* (pts: readonly XZ[]): Script {
      for (const _ of P.line(p, pts, 1.2)) {
        p.lift = p.x > foot[0] ? Math.max(0, DOCK_Y - floorAt(p.x, p.z)) : 0;
        yield;
      }
    };
    yield* over([foot, s!.at]);
    yield* P.stay(p, () => a.over(p), s!.face, 'schau');
    yield* over([foot, back(p)]);
    p.lift = 0;
  }

  /** Vier Kinder, jedes in seinem Viertel des Spielfelds */
  function* rink(p: Person, a: Acting, s: Stand | null): Script {
    while (!a.over(p)) {
      const x = s!.at[0] + rng.range(-0.5, 0.5), z = s!.at[1] + rng.range(-0.75, 0.75);
      for (let d = 1; (d = Math.hypot(x - p.x, z - p.z)) > 0.08; ) {
        const v = Math.min(1.9, 0.5 + d * 1.6), k = Math.min(1, (v * P.dt) / d);
        p.pose = 'eis';
        p.speed = v;
        p.goal = Math.atan2(x - p.x, z - p.z);
        p.x += (x - p.x) * k;
        p.z += (z - p.z) * k;
        yield;
      }
      const happy = rng() < 0.3;
      p.mood = happy ? 'lacht' : 'froh';
      yield* P.stay(p, rng.range(0.6, 2), s!.face, happy ? 'lach' : 'arbeit');
    }
    yield* P.line(p, [s!.at], 1.6);
  }

  /** Die Leiter hinauf, das Lineal hinunter, außen herum und noch einmal */
  function* slide(p: Person, a: Acting): Script {
    const { x, foot, top, edge, end, high, low } = SLIDE;
    const glide = function* (z0: number, z1: number, y0: number, y1: number, sec: number, ease: (t: number) => number): Script {
      for (let t = 0; t < 1; ) {
        t = Math.min(1, t + P.dt / sec);
        const k = ease(t);
        p.x = x;
        p.z = z0 + (z1 - z0) * k;
        P.float(p, y0 + (y1 - y0) * k);
        yield;
      }
    };
    yield* P.line(p, [[-37.9, -2.6], [-37.9, -6.1]], p.pace);
    do {
      yield* P.line(p, [[x, -6.1], [x, foot]], p.pace);
      p.goal = 0;
      p.pose = 'arbeit';
      yield* glide(foot, top, floorAt(x, foot), high, 2.2, (t) => t);
      p.goal = 0;
      p.pose = 'sitz';
      yield* w.wait(0.7);
      p.mood = 'lacht';
      yield* glide(top, edge, high, high, 0.5, (t) => t);
      yield* glide(edge, end, high, low, 1.6, (t) => t * t);
      p.lift = 0;
      yield* P.stay(p, 0.8, [x, 4], 'lach');
      p.mood = 'froh';
      yield* P.line(p, [[-37.9, -2.2]], 1.9);
      if (!a.over(p)) yield* P.line(p, [[-37.9, -6.1]], 1.9);
    } while (!a.over(p));
    p.mood = 'ruhig';
    if (p.z < -4) yield* P.line(p, [[-37.9, -2.6]], p.pace);
    yield* P.line(p, [back(p)], p.pace);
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

  V.add(...summit(P));
  V.add(...places(P, { reise: travel, steg: dock, tor: rink, rutsche: slide, schneemann: build, staunen: gaze, eis: skate, feuer: fireside, stockbrot: campfire, schneeball: snowballs, heu: feed, ausfahrt: drive, bergpost: haul }));

  /** Laternenumzug: geht jedem Tagesplan vor. In dieser Reihenfolge gehen sie, wer später kommt, schließt hinten auf. */
  let reihe: Person[] = [], los = Infinity, umzug = 0;
  /** So viele Kinder genügen zum Losgehen, so lange wartet das erste höchstens, und so lange nimmt der Zug noch jemanden mit. */
  const GENUG = 6, GEDULD = 8, NACHZÜGLER = 40;
  function* lantern(p: Person, i: number): Script {
    const mein = umzug, vorbei = (): boolean => umzug !== mein, wieder = (): boolean => vorbei() && w.events.procession;
    // Nach einem Zeitsprung fangen alle neu an.
    if (reihe.includes(p)) (reihe = []), (los = Infinity);
    // Wer nicht draußen unterwegs ist, hat in der Kirche seine Laterne angezündet und kommt mit den anderen heraus.
    if (p.inside) {
      yield* w.wait(0.3 + i * 0.35);
      yield* P.appear(p, poi.kirche!, [-22 + (i % 2 ? 0.3 : -0.3), -12.3], [-22, -8]);
    }
    p.hold = 'laterne';
    p.note = 'geht mit der Laterne zur Kirche';
    yield* P.walkTo(p, poi.kirche!, 2.6);
    if (!vorbei() && w.time - los < NACHZÜGLER) {
      const platz = reihe.push(p) - 1, vor = platz ? reihe[platz - 1]! : null, da = w.time, a = (i / 10) * TAU;
      if (los === Infinity) yield* P.line(p, [[-22 + Math.cos(a) * 1.9, -11.3 + Math.sin(a) * 0.6]], 1.6);
      while (w.time < los + platz * 0.95) {
        if (!platz && los === Infinity && (reihe.length >= GENUG || w.time - da > GEDULD)) los = w.time + 1;
        p.goal = Math.atan2(-22 - p.x, -11 - p.z);
        yield;
      }
      p.follow = vor;
      p.note = vor ? 'singt etwas mit „Laterne“' : 'führt den Laternenumzug an';
      const pace = (): number => (vor && Math.hypot(vor.x - p.x, vor.z - p.z) > 1.6 ? 2.4 : 1.35);
      try {
        for (const n of ['marktN', 'stand1', 'marktW', 'stand5', 'marktS', 'marktE', 'stand3', 'marktN', 'kirche']) yield* P.walkTo(p, poi[n]!, pace);
      } finally {
        p.follow = null;
      }
      if (p === reihe.at(-1)) umzug++, (w.events.procession = false), (reihe = []), (los = Infinity);
    }
    p.note = 'trägt die Laterne heim';
    // Ruft unterwegs schon der nächste Umzug, kehrt das Kind um.
    yield* P.goHome(p, wieder);
    p.hold = '';
    while (w.events.procession && !vorbei()) yield* w.wait(1);
  }

  /** Steht hinter dem Tresen, solange offen ist, und wendet sich dem Kunden zu. */
  function* clerk(p: Person, shop: OfferId, front: XZ, idle: readonly string[], busy: string): Script {
    for (;;) {
      p.visible = P.between(6, 21);
      const guest = V.at(shop).find((q) => q.pose !== 'geh' && Math.hypot(q.x - p.x, q.z - p.z) < 3);
      p.goal = guest ? Math.atan2(guest.x - p.x, guest.z - p.z) : Math.atan2(front[0] - p.x, front[1] - p.z);
      p.pose = guest && w.time % 7 > 3 ? 'arbeit' : 'steh';
      p.note = guest ? busy : P.inTurn(p, idle);
      if (p.greet > 0) yield* P.wave(p);
      yield;
    }
  }
  const ticket = P.add('Am Fahrkartenschalter', 0.58, { x: -14.02, z: 40.5, lift: 0.22, hat: 0.9 });
  ticket.script = clerk(ticket, 'stadt/bahnhof:schalter', [-14, 44], ['stempelt auf Vorrat', 'sortiert die Fahrkarten nach Heimweh und Fernweh'], 'verkauft eine Fahrkarte und wünscht Geduld');
  const news = P.add('Im Zeitungskiosk', 0.12, { x: -0.9, z: 41.85, lift: 0.3, hat: 0.4 });
  news.script = clerk(news, 'stadt/bahnhof:kiosk', [-0.9, 46], ['liest, was sonst keiner kauft', 'löst das Kreuzworträtsel, bevor es jemand kauft'], 'empfiehlt die Zeitung von gestern');

  /* Wer wie lebt */
  // Wer am nächsten an der Talstation wohnt, fährt mit zum Kinderfernrohr.
  const nearest = (kids: boolean, n: number): Person[] =>
    cast.townsfolk.filter((p) => child(p) === kids).sort((a, b) => P.distance(doorNode[a.home!.id]!, poi.seilbahn!) - P.distance(doorNode[b.home!.id]!, poi.seilbahn!)).slice(0, n);
  // Wer Zug fährt, grüßt danach den Schneemann.
  const rider = (p: Person): Call | null => (child(p) ? null : { due: () => greets(p), run: () => greet(p) });
  const gazers = new Set([...nearest(true, 4), ...nearest(false, 1)]);
  cast.townsfolk.forEach((p, i) => P.settle(p, gazers.has(p) ? stargazer(child(p)) : child(p) ? shift(i % 3 ? PUPIL : HOCKEY, rng.range(-0.2, 0.3)) : shift(routine(TOWNSFOLK[i % TOWNSFOLK.length]!, i), rng.range(-0.5, 0.5)), rider(p)));
  cast.tour.forEach((p, i) => P.settle(p, [
    home(7.5, 'liest den Reiseführer'), go(9.6, i ? 'folgt dem Schirm' : 'führt die Gruppe zum Großen Ding', i ? 'stadt/tischrand:gruppe' : 'stadt/tischrand:führung'), go(15.6, i ? 'will noch etwas erleben' : 'hat Feierabend', i === 2 || i === 3 ? 'stadt/seilbahn-piste:kanzel' : i % 2 ? ['essen', 'schauen'] : FEAST),
    ...(i % 3 === 1 ? [go(18.4, 'sucht das Lagerfeuer', FIREPLACE)] : []), bed(21.6 + i * 0.1),
  ]));
  cast.builders.forEach((p) => P.settle(p, [...PUPIL.slice(0, 2), go(15.6, 'rennt zum Schneemann', 'stadt/tischrand:schneemann'), home(17.4, 'taut auf'), bed(20)]));
  cast.lanterns.forEach((p, i) => P.settle(p, i
    ? pupil(14, ...(i === 3 || i === 9 ? [visit(15.4, 'geht mit dem Stockbrot zum Feuer in der Ruine', KINDERFEUER)] : i % 3 ? [go(15 + (i % 4) * 0.2, 'geht noch einmal hinaus', ['schauen', 'spielen', 'essen'])] : []))
    : [home(7, 'putzt die Laternen'), go(10, 'macht Besorgungen', ['kaufen', 'schauen']), home(12.6, 'näht Laternen'), go(14.2, 'gönnt sich etwas', ['essen']), home(16, 'zündet die Laternen an'), bed(22)],
  { due: () => w.events.procession, run: () => lantern(p, i), bleibt: () => w.events.procession && p.hold === 'laterne' }));
  cast.skaters.forEach((p, i) => P.settle(p, [home(7.6, 'schleift die Kufen'), go(9.9 + i * 0.2, 'geht aufs Eis', 'stadt/see:eislauf'), home(20.3 - i * 0.1, 'taut auf'), bed(22)]));
  cast.village.forEach((p, i) => P.settle(p, shift(VILLAGE[i]!, rng.range(-0.3, 0.3))));

  P.settle(P.add('Förster Tann', 0.33, { home: houseOf('hütte'), hat: 0.3 }), FORESTER);
  const near = townHouses.filter((h) => h.role === 'wohn').sort((a, b) => Math.hypot(a.x + 22, a.z + 14) - Math.hypot(b.x + 22, b.z + 14))[0]!;
  P.settle(P.add('Der Pfarrer', 0.66, { home: near, hat: 0.66 }), PASTOR);
}

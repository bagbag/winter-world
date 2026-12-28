import type { XZ } from '../../../core/path.ts';
import { damp, lerp } from '../../../core/math.ts';
import type { Hold, Person, Pose } from '../../../sim/people.ts';
import type { Acting, Offer, PlanStep, Script, Stand } from '../../../sim/visit.ts';
import type { Life, Repair } from '../../contract.ts';
import { GREETING } from '../masse.ts';
import { CRANE_JOB, SHIFTS, SWING, craneAt, craneRuns, craneTime, drop, loadAt } from './dienst.ts';
import { BERTH, BREAK_BOARD, CAB, CRANE, FUSE_BOX, HOPS, LADDER, PIVOT_Y, PLANK, PODIUM, SHED, STEP, STOOL, TABLES, TIN, WAITING, onQuay, stools } from './masse.ts';
import { plan } from './plan.ts';

/** Die Pinzette oben am Tischrand (world/town.ts). Poller hält sie für einen Kran, der Urlaub hat. */
const TWEEZERS: XZ = [-37, 70.2];
/** Weit draußen: Wer aufs Meer schaut, schaut dorthin. */
const SEA = 130;
const NODES = plan.walk!.nodes;
/** Sitzhöhe einer Figur auf ebenem Boden */
const SEAT = 0.3;
const xz = ([x, , z]: readonly [number, number, number]): XZ => [x, z];
const never = (): number => 0;
/** Die Wirtin steht hinter der Theke. Zwischen Mittag und Kaffee macht sie Pause. */
const served = (h: number): boolean => (h >= 6.8 && h < 14) || (h >= 15.6 && h < 20.8);
const WORK = { stay: [900, 900], appeal: never } as const;

/* ------------------------------------------------------------- Abläufe */

/** Kranführerin: Leiter hinauf, durch die Luke, und dann dreht sie sich mit dem Kran, solange er läuft. */
function* driveCrane(p: Person, a: Acting): Script {
  const w = a.world, P = w.people;
  const climb = function* (up: boolean): Script {
    p.pose = 'geh';
    for (let t = 0; t < 1; t += P.dt / 4) {
      const k = up ? t : 1 - t;
      p.x = lerp(LADDER.foot[0], LADDER.top[0], k);
      p.z = lerp(LADDER.foot[1], LADDER.top[1], k);
      p.lift = LADDER.height * k;
      p.goal = 0;
      p.speed = 0.6;
      yield;
    }
    p.pose = 'steh';
    p.speed = 0;
  };
  const hide = function* (): Script {
    p.visible = false;
    p.fade = 5;
    while (p.alpha > 0) yield;
  };
  // Schwenkt mit dem Kran aus der Ruhelage in die Runde, siehe build.ts.
  const rest = craneAt(0).slew;
  let run = 0, last = rest;
  const sit = (): void => {
    run = damp(run, craneRuns(w) ? 1 : 0, SWING, P.dt);
    if (craneRuns(w)) last = craneAt(craneTime(w)).slew;
    const slew = lerp(rest, last, run), c = Math.cos(slew), s = Math.sin(slew);
    p.x = CRANE[0] + CAB[0] * c + CAB[2] * s;
    p.z = CRANE[2] - CAB[0] * s + CAB[2] * c;
    p.lift = PIVOT_Y + CAB[1];
    p.goal = slew;
    p.pose = 'sitz';
    p.speed = 0;
  };
  // Nach einem Zeitsprung sitzt sie schon oben.
  if (p.alpha > 0.2) yield* climb(true);
  yield* hide();
  const own = p.note, till = w.time + 0.4;
  while (!a.over(p)) {
    sit();
    p.visible = w.time >= till;
    const t = craneTime(w);
    p.note = !craneRuns(w) ? 'wärmt den Sitz vor' : loadAt('links', t) === 'unten' || loadAt('rechts', t) === 'unten' ? 'wartet, bis unten jemand das Etikett gelesen hat' : own;
    p.mood = p.greet > 0 ? 'froh' : 'ruhig';
    yield;
  }
  p.mood = 'ruhig';
  yield* hide();
  [p.x, p.z] = LADDER.top;
  p.lift = LADDER.height;
  yield* w.wait(0.4);
  p.visible = true;
  yield* climb(false);
  p.lift = 0;
}

/** Steht am Stellplatz der Last: weist sie ein, liest das Etikett, sieht ihr nach. */
const stow = (side: 'links' | 'rechts', label: string) => function* (p: Person, a: Acting, s: Stand | null): Script {
  const w = a.world, P = w.people, own = p.note, state = (): string => (craneRuns(w) ? loadAt(side, craneTime(w)) : 'fort');
  while (!a.over(p)) {
    const now = state(), pose: Pose = now === 'unten' ? 'arbeit' : now === 'kommt' ? 'wink' : 'schau';
    p.note = now === 'unten' ? label : now === 'kommt' ? 'weist die Kiste ein' : own;
    yield* P.stay(p, () => a.over(p) || state() !== now, s!.face, pose);
  }
};

/** Station einer Runde: Wegpunkt, eigener Stand daneben */
type Station = { readonly node: string; readonly at: XZ; readonly face: XZ; readonly pose: Pose; readonly hold?: Hold; readonly note: string };
const ROUND: readonly Station[] = [
  { node: 'kante', at: [3.9, 85.5], face: [BERTH[0] - 1, BERTH[2]], pose: 'wink', note: 'weist die Nussschale ein. Sie liegt schon seit gestern' },
  { node: 'ende', at: [18.6, 81.5], face: [17.2, 80.6], pose: 'arbeit', hold: 'besen', note: 'fegt den Kai. Der Schnee war nicht angemeldet' },
  { node: 'tor', at: [9.65, 81.95], face: [9.65, 80], pose: 'schau', note: 'vergleicht die Hafenuhr mit seiner. Beide haben einen Zeiger' },
  { node: 'kante', at: [0.6, 85.4], face: [0.6, SEA], pose: 'wink', note: 'weist ein Schiff ein, das noch nicht da ist. Man muss vorbereitet sein' },
  { node: 'warte', at: [-18.8, 81.4], face: TWEEZERS, pose: 'wink', note: 'grüßt den großen Kran da oben. Der hat Urlaub' },
];
/** Hafenmeister auf seiner Runde. Endet am Wegpunkt der letzten Station. */
function* rounds(p: Person, a: Acting): Script {
  const w = a.world, P = w.people, own = p.note;
  for (let i = p.circle.visit.int(ROUND.length); !a.over(p); i++) {
    const s = ROUND[i % ROUND.length]!;
    p.note = own;
    yield* a.walk(p, `harzmeer/hafen:${s.node}`);
    if (a.over(p)) return;
    yield* P.line(p, [s.at], p.pace);
    p.note = s.note;
    p.hold = s.hold ?? '';
    const till = w.time + p.circle.visit.range(18, 30);
    yield* P.stay(p, () => w.time >= till || a.over(p), s.face, s.pose);
    p.hold = '';
    yield* P.line(p, [NODES[s.node]!], p.pace);
  }
}

/** Wirtin: Durch die Hintertür kommt sie hinein, dann steht sie auf dem Podest hinter der Theke. Hinaus geht es durch dieselbe Tür. */
function* counter(p: Person, a: Acting): Script {
  const w = a.world, P = w.people, at = (x: number): XZ => [TIN[0] + x, TIN[2] + PODIUM.z], own = p.note;
  // Pfanne, Kessel, Brötchen
  const jobs = [[-0.75, 'wendet etwas in der Pfanne, das kein Fisch ist'], [-1.4, 'hört dem Kessel zu'], [1.3, 'legt Brötchen nach, der Größe nach']] as const;
  yield* w.wait(0.5);
  yield* P.appear(p, p.node, at(-0.2), [TIN[0], SEA]);
  while (!a.over(p)) {
    const guests = w.people.visits.at('harzmeer/hafen:theke').length, till = w.time + p.circle.visit.range(7, 14);
    if (guests > 0 && p.circle.visit() < 0.6) {
      yield* P.line(p, [at(-0.2)], 0.9);
      p.note = own;
      yield* P.stay(p, () => w.time >= till || a.over(p), [TIN[0], SEA], 'plauder');
    } else {
      const [x, note] = p.circle.visit.pick(jobs);
      yield* P.line(p, [at(x)], 0.9);
      p.note = note;
      yield* P.stay(p, () => w.time >= till || a.over(p), [TIN[0] + x, SEA], 'arbeit');
    }
  }
  p.visible = false;
  p.fade = 4;
  while (p.alpha > 0) yield;
}

/** Hüpft die Kästchen hinauf und wieder zurück. */
function* hop(p: Person, a: Acting, s: Stand | null): Script {
  const w = a.world, P = w.people, own = p.note;
  const jump = function* (to: XZ, high: number): Script {
    const from: XZ = [p.x, p.z];
    p.goal = Math.atan2(to[0] - from[0], to[1] - from[1]);
    for (let t = 0; t < 1; t += P.dt / 0.36) {
      p.x = lerp(from[0], to[0], t);
      p.z = lerp(from[1], to[1], t);
      p.lift = high * 4 * t * (1 - t);
      yield;
    }
    [p.x, p.z] = to;
    p.lift = 0;
    yield* w.wait(0.16);
  };
  while (!a.over(p)) {
    p.note = own;
    p.mood = 'froh';
    p.pose = 'steh';
    p.speed = 0;
    for (const to of [...HOPS, ...[...HOPS].reverse().slice(1), s!.at]) yield* jump(to, 0.2);
    p.mood = 'ruhig';
    const till = w.time + p.circle.visit.range(2.5, 7);
    p.note = p.circle.visit() < 0.5 ? 'erklärt der Möwe die Regeln' : 'war auf keinem Strich. Es hat ja keiner geguckt';
    yield* P.stay(p, () => w.time >= till || a.over(p), HOPS[2], 'steh');
  }
}

/** Swantje in der Nussschale: putzt die Laterne, sitzt auf der Bank, und wenn Nebel kommt, singt sie. */
function* aboard(p: Person, a: Acting, s: Stand | null): Script {
  const w = a.world, P = w.people, bench: XZ = [BERTH[0] + 1.05, BERTH[2] + 0.4], foggy = (): boolean => w.weather.kind === 'nebel';
  while (!a.over(p)) {
    const fog = foggy(), sit = !fog && p.circle.visit() < 0.45, till = w.time + p.circle.visit.range(14, 26);
    const end = (): boolean => w.time >= till || foggy() !== fog || a.over(p);
    if (fog) {
      p.note = 'singt gegen den Nebel an. Der Nebel bleibt, aber er hört zu';
      yield* P.stay(p, end, [s!.at[0], SEA], 'singt');
    } else if (sit) {
      yield* P.line(p, [bench], 0.9);
      p.lift = 0.13;
      p.note = p.circle.visit() < 0.5 ? 'macht Pause vom Ablegen' : 'horcht am Harz, ob es schon flüssig ist';
      yield* P.stay(p, end, [BERTH[0] + 30, BERTH[2]], 'sitz');
      p.lift = 0;
      yield* P.line(p, [s!.at], 0.9);
    } else {
      p.note = p.circle.visit() < 0.5 ? 'putzt die Bootslaterne. Quast soll sie sehen' : 'macht das Boot klar. Es ist seit Tagen sehr klar';
      yield* P.stay(p, end, s!.face, 'arbeit');
    }
  }
}

/* ------------------------------------------------------------- Angebote */

const seats = (t: typeof TABLES.left | typeof TABLES.right, ...via: readonly (readonly [stool: number, ...way: XZ[]])[]): Stand[] =>
  via.map(([i, ...way]) => ({ at: stools(t)[i]!, face: xz(t.at), via: way, lift: STOOL.seat - SEAT }));
/** Vorbei an den Vordachstützen zwischen Theke und rechtem Tisch */
const EAST: readonly XZ[] = [[28.9, 89.6]];
const BENCH_WAY: readonly XZ[] = [[-14.7, 81.2], [-14.7, 82.85]];
const NET = onQuay(15.2, -7.6);

const offers: readonly Offer[] = [
  // Kai
  { ...WORK, id: 'harzmeer/hafen:aufsicht', kind: 'helfen', node: 'stube', room: 1, notes: ['macht die Runde und hat dabei recht'], script: rounds },
  { ...WORK, id: CRANE_JOB, kind: 'helfen', node: 'leiter', room: [{ at: LADDER.foot, face: LADDER.top }], notes: ['dreht den Kran. Sie sagt, der Kai drehe sich'], script: driveCrane },
  { ...WORK, id: 'harzmeer/hafen:stapel-links', kind: 'helfen', node: 'kai', room: [{ at: [-11.75, 82], face: [CRANE[0] + drop('links')[0], CRANE[2] + drop('links')[1]], via: [[-11.8, 81.3]] }], notes: ['sieht der Kiste nach und winkt nicht. Sie kommt ja wieder'], script: stow('links', 'liest das Etikett: „bitte nach rechts“') },
  { ...WORK, id: 'harzmeer/hafen:stapel-rechts', kind: 'helfen', node: 'kante', room: [{ at: [-0.95, 82.57], face: [CRANE[0] + drop('rechts')[0], CRANE[2] + drop('rechts')[1]], via: [[-0.3, 84.6], [-0.7, 83.6]] }], notes: ['schaut in die Luft. Von dort kommt die Arbeit'], script: stow('rechts', 'liest das Etikett: „zurück nach links“') },
  { ...WORK, id: 'harzmeer/hafen:pause', kind: 'essen', node: 'leiter', room: [-0.85, 0, 0.85].map((x): Stand => ({ at: [BREAK_BOARD[0] + x, BREAK_BOARD[2]], face: [BREAK_BOARD[0] + x, SEA], via: [[BREAK_BOARD[0] + x, BREAK_BOARD[2] + 0.75]], lift: 0.5 - SEAT })), pose: 'sitz', hold: 'bratwurst', notes: ['macht Pause vom Warten auf die Kiste', 'tauscht Brote. Es sind die gleichen', 'schweigt wie nach Feierabend, nur schon mittags'] },
  { ...WORK, id: 'harzmeer/hafen:wartebank', kind: 'sitzen', node: 'warte', room: [-0.5, 0.35].map((x): Stand => ({ at: [WAITING[0] + x, WAITING[2] + 0.03], face: [WAITING[0] + x, SEA], via: [...BENCH_WAY, [WAITING[0] + x, WAITING[2] + 0.7]], lift: 0.5 - SEAT })), pose: 'sitz', bring: 'koffer', take: 'koffer', notes: ['wartet auf die Fähre. Sie geht gleich, seit Dienstag', 'sitzt auf dem Fahrplan', 'hört die Fähre schon. Es war der Kran'] },
  { ...WORK, id: 'harzmeer/hafen:nussschale', kind: 'helfen', node: 'planke', room: [{ at: [PLANK.x, BERTH[2]], face: [BERTH[0] + 9, BERTH[2]], via: [[PLANK.x, PLANK.z0], [PLANK.x, PLANK.z1]] }], notes: ['macht das Boot klar'], script: aboard },
  { ...WORK, id: 'harzmeer/hafen:netz', kind: 'helfen', node: 'ende', room: [{ at: [NET[0] - 0.1, NET[2] + 1.05], face: xz(NET), via: [[17, 81.4], [16.4, 79.9]] }], pose: 'arbeit', notes: ['flickt das Netz. Ein Netz besteht zum größten Teil aus Löchern'] },
  { id: 'harzmeer/hafen:hüpfen', kind: 'spielen', node: 'warte', room: [{ at: [HOPS[0]![0], HOPS[0]![1] + 0.75], face: HOPS[4]!, via: [[-14.6, 81.3], [-14.4, 83]] }], stay: [900, 900], appeal: (p) => (p.kind === 'kind' ? 1 : 0), notes: ['hüpft bis fünf und zurück'], script: hop },
  { id: 'harzmeer/hafen:podest', kind: 'schauen', node: 'podest', room: [{ at: [NODES.podest![0] - 0.25, NODES.podest![1] + 0.28], face: [NODES.podest![0], SEA] }], stay: [40, 70], notes: ['zählt Möwen. Bei acht fliegt immer eine weg', 'bewacht den Becher, den hier jemand vergessen hat'] },
  { ...WORK, id: 'harzmeer/hafen:turmgruß', kind: 'schauen', node: 'theke', room: [{ at: [32.5, 88.85], face: GREETING.tower, via: [...EAST, [30.3, 88.75]] }], pose: 'wink', hold: 'laterne', notes: ['winkt Quast mit der Laterne gute Nacht. Er fängt gerade erst an'] },
  // Imbiss
  { ...WORK, id: 'harzmeer/hafen:ausschank', kind: 'helfen', node: 'tür:luftblase', inside: 'luftblase', room: 1, notes: ['erzählt, was alles nicht im Fischbrötchen ist'], script: counter },
  { id: 'harzmeer/hafen:theke', kind: 'essen', node: 'theke', room: [-1.25, 0.75, 1.5].map((x): Stand => ({ at: [TIN[0] + x, TIN[2] + STEP.z], face: [TIN[0] + x * 0.6, TIN[2]] })), stay: [22, 45], open: (w) => served(w.hour), pose: 'steh', hold: 'bratwurst', notes: ['isst ein Fischbrötchen ohne Fisch. Man schmeckt es kaum', 'nimmt das Tagesgericht. Es ist von heute'] },
  { id: 'harzmeer/hafen:tisch', kind: 'essen', node: 'theke', room: seats(TABLES.left, [0, [25, 90.4]], [1, [24.7, 90], [23.85, 89.5], [23.3, 88.6]], [2, [24.9, 90.3], [24.7, 91.9], [23.1, 92.15]]), stay: [30, 60], hours: [7, 20.7], pose: 'sitz', hold: 'becher', notes: ['schaut auf nichts Bestimmtes', 'rührt um, bis es schmeckt'] },
  { ...WORK, id: 'harzmeer/hafen:stammtisch', kind: 'essen', node: 'theke', room: seats(TABLES.right, [1, ...EAST], [0, ...EAST, [30.2, 88.75], [32.1, 89]]), pose: 'sitz', hold: 'becher', notes: ['sitzt am Tisch für Poller', 'bespricht den Schiffsverkehr. Es gab keinen'] },
];

/* ---------------------------------------------------------- Tagespläne */

const visit = (hour: number, text: string, what: Offer['id'] | readonly Offer['kind'][]): PlanStep => ({ hour, text, visit: what });
const home = (hour: number, text: string): PlanStep => ({ hour, text, at: 'heim' });
const bed = (hour: number): PlanStep => ({ hour, text: 'schläft', at: 'heim', asleep: true });
/** Eine Kiste, ein Kran, drei Leute. Alle drei richten sich nach den Schichten des Krans. */
const shifts = (at: Offer['id'], morning: string, lunch: string, evening: readonly PlanStep[]): PlanStep[] =>
  [home(6, morning), visit(SHIFTS[0][0] - 0.25, 'geht zur Kiste', at), visit(SHIFTS[0][1] + 0.35, lunch, 'harzmeer/hafen:pause'), visit(SHIFTS[1][0] - 0.2, 'geht wieder zur Kiste', at), ...evening];

export const life: Life = {
  offers,
  people: [
    { name: 'Hafenmeister Poller', home: 'schreibstube', coat: 0.6, hat: 0.62, day: [
      home(5.4, 'schreibt das Wetter ins Hafenbuch, bevor es da ist'), visit(6.1, 'tritt den Dienst an', 'harzmeer/hafen:aufsicht'), visit(12, 'geht an seinen Tisch', 'harzmeer/hafen:stammtisch'),
      visit(15.3, 'setzt die Runde fort', 'harzmeer/hafen:aufsicht'), home(19.8, 'trägt null Schiffe ein und unterstreicht sie'), bed(22),
    ] },
    { name: 'Fährfrau Swantje', home: 'nuss', coat: 0.48, hat: 0.14, day: [
      home(5.5, 'kocht Kaffee für alle, die noch auf die Fähre warten'), visit(6.7, 'geht zum Boot', 'harzmeer/hafen:nussschale'), visit(12.7, 'isst mit Poller zu Mittag', 'harzmeer/hafen:stammtisch'),
      visit(14.8, 'sieht nach dem Netz', 'harzmeer/hafen:netz'), visit(16.4, 'geht noch einmal zum Boot', 'harzmeer/hafen:nussschale'), visit(19.2, 'kehrt ein', 'harzmeer/hafen:theke'),
      visit(GREETING.from, 'will Quast noch gute Nacht sagen', 'harzmeer/hafen:turmgruß'), bed(GREETING.to + 0.1),
    ] },
    { name: 'Lütte Fiete', home: 'nuss', kind: 'kind', coat: 0.13, hat: 0.02, day: [
      home(7, 'isst Brot und fragt nach der Fähre'), visit(9, 'steigt auf die Treppe', 'harzmeer/hafen:podest'), visit(10, 'geht hüpfen', 'harzmeer/hafen:hüpfen'), home(12.2, 'isst zu Mittag, im Stehen'),
      visit(14, 'geht hüpfen, diesmal rückwärts gedacht', 'harzmeer/hafen:hüpfen'), visit(16.4, 'steigt auf die Treppe', 'harzmeer/hafen:podest'), visit(17.8, 'holt sich etwas Warmes', 'harzmeer/hafen:tisch'), bed(19.6),
    ] },
    { name: 'Wirtin Sprotte', home: 'luftblase', coat: 0.03, hat: 0.99, day: [
      home(5.6, 'setzt die Suppe auf'), visit(6.5, 'macht die Dose auf', 'harzmeer/hafen:ausschank'), visit(14.2, 'macht Pause bei sich selbst und findet die Bedienung langsam', 'harzmeer/hafen:tisch'),
      visit(15.4, 'macht die Dose wieder auf', 'harzmeer/hafen:ausschank'), home(20.9, 'zählt die Luftblasen. Alle da'), bed(21.8),
    ] },
    { name: 'Kranführerin Kranich', home: 'schuppen', coat: 0.1, hat: 0.1, day: shifts('harzmeer/hafen:kran', 'dehnt den Hals', 'steigt herunter zu den anderen', [visit(19.9, 'geht noch etwas trinken', 'harzmeer/hafen:tisch'), bed(20.8)]) },
    { name: 'Stauer Hinnerk', home: 'schuppen', coat: 0.33, hat: 0.55, day: shifts('harzmeer/hafen:stapel-links', 'sucht den linken Handschuh', 'packt sein Brot aus', [home(SHIFTS[1][1], 'spielt Karten und verliert freiwillig'), bed(21.4)]) },
    { name: 'Stauer Jannes', home: 'schuppen', coat: 0.8, hat: 0.55, day: shifts('harzmeer/hafen:stapel-rechts', 'sucht den rechten Handschuh', 'packt sein Brot aus', [home(SHIFTS[1][1], 'spielt Karten und gewinnt'), bed(21.4)]) },
    // Ebbe und Flut: Sie wohnen im selben Haus und sitzen auf derselben Bank, aber nie zugleich.
    { name: 'Herr Ebbe', home: 'nuss', coat: 0.68, hat: 0.7, day: [
      home(6.4, 'packt den Koffer'), visit(7.6, 'geht zur Fähre', 'harzmeer/hafen:wartebank'), home(12.4, 'isst im Mantel, für alle Fälle'), visit(20.1, 'geht auf ein Fischbrötchen', 'harzmeer/hafen:tisch'), bed(20.7),
    ] },
    { name: 'Frau Flut', home: 'nuss', coat: 0.92, hat: 0.92, day: [
      home(6.8, 'packt den Koffer'), visit(9.6, 'geht frühstücken, solange noch keine Fähre da ist', 'harzmeer/hafen:tisch'), home(11.4, 'packt den Koffer noch einmal, aber besser'), visit(14.1, 'geht zur Fähre', 'harzmeer/hafen:wartebank'), home(18, 'fragt, wo eigentlich Herr Ebbe bleibt'), bed(20.6),
    ] },
  ],
};

export const repair: Repair = {
  who: 'Hafenmeister Poller', node: 'tor', stand: { at: [FUSE_BOX[0], SHED[2] + 3.35], face: [FUSE_BOX[0], FUSE_BOX[2]] },
  note: 'steckt den Stecker wieder ein', done: 'Im Hafen war es kurz dunkel. Poller steckte den Stecker wieder ein und trug es als Ankunft ins Hafenbuch ein.',
};

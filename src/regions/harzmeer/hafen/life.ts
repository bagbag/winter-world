import type { XZ } from '../../../core/path.ts';
import { damp, lerp } from '../../../core/math.ts';
import type { Hold, Person, Pose } from '../../../sim/people.ts';
import type { Acting, Offer, PlanStep, Script, Stand } from '../../../sim/visit.ts';
import type { Life, Repair } from '../../contract.ts';
import { GREETING } from '../masse.ts';
import { DOSENBODEN } from '../arbeitsboote.ts';
import { ANGLERIN, EISSCHIEBER, KAHN } from '../flotte.ts';
import { BANK, bootsdienst, faehrdienst, fahrgast } from '../mitfahren.ts';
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
export const ROUND: readonly Station[] = [
  { node: 'kante', at: [3.9, 85.5], face: [BERTH[0] - 1, BERTH[2]], pose: 'wink', note: 'weist die Nussschale ein, ob sie da ist oder nicht' },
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

/* ------------------------------------------------------------- Angebote */

const seats = (t: typeof TABLES.left | typeof TABLES.right, ...via: readonly (readonly [stool: number, ...way: XZ[]])[]): Stand[] =>
  via.map(([i, ...way]) => ({ at: stools(t)[i]!, face: xz(t.at), via: way, lift: STOOL.seat - SEAT }));
/** Vorbei an den Vordachstützen zwischen Theke und rechtem Tisch */
const EAST: readonly XZ[] = [[28.9, 89.6]];
const BENCH_WAY: readonly XZ[] = [[-14.7, 81.2], [-14.7, 82.85]];
/** Am Kai vor dem Boot, neben der Planke */
const WARTET = (x: number): Stand => ({ at: [PLANK.x + x, 85.3], face: [PLANK.x + x, BERTH[2]] });
const NET = onQuay(15.2, -7.6);

const offers: readonly Offer[] = [
  // Kai
  { ...WORK, id: 'harzmeer/hafen:aufsicht', kind: 'helfen', node: 'stube', room: 1, notes: ['macht die Runde und hat dabei recht'], script: rounds },
  { ...WORK, id: CRANE_JOB, kind: 'helfen', node: 'leiter', room: [{ at: LADDER.foot, face: LADDER.top }], notes: ['dreht den Kran. Sie sagt, der Kai drehe sich'], script: driveCrane },
  { ...WORK, id: 'harzmeer/hafen:stapel-links', kind: 'helfen', node: 'kai', room: [{ at: [-11.75, 82], face: [CRANE[0] + drop('links')[0], CRANE[2] + drop('links')[1]], via: [[-11.8, 81.3]] }], notes: ['sieht der Kiste nach und winkt nicht. Sie kommt ja wieder'], script: stow('links', 'liest das Etikett: „bitte nach rechts“') },
  { ...WORK, id: 'harzmeer/hafen:stapel-rechts', kind: 'helfen', node: 'kante', room: [{ at: [-0.95, 82.57], face: [CRANE[0] + drop('rechts')[0], CRANE[2] + drop('rechts')[1]], via: [[-0.3, 84.6], [-0.7, 83.6]] }], notes: ['schaut in die Luft. Von dort kommt die Arbeit'], script: stow('rechts', 'liest das Etikett: „zurück nach links“') },
  { ...WORK, id: 'harzmeer/hafen:pause', kind: 'essen', node: 'leiter', room: [-0.85, 0, 0.85].map((x): Stand => ({ at: [BREAK_BOARD[0] + x, BREAK_BOARD[2]], face: [BREAK_BOARD[0] + x, SEA], via: [[BREAK_BOARD[0] + x, BREAK_BOARD[2] + 0.75]], lift: 0.5 - SEAT })), pose: 'sitz', hold: 'bratwurst', notes: ['macht Pause vom Warten auf die Kiste', 'tauscht Brote. Es sind die gleichen', 'schweigt wie nach Feierabend, nur schon mittags'] },
  { ...WORK, id: 'harzmeer/hafen:wartebank', kind: 'sitzen', node: 'warte', room: [-0.5, 0.35].map((x): Stand => ({ at: [WAITING[0] + x, WAITING[2] + 0.03], face: [WAITING[0] + x, SEA], via: [...BENCH_WAY, [WAITING[0] + x, WAITING[2] + 0.7]], lift: 0.5 - SEAT })), pose: 'sitz', bring: 'koffer', take: 'koffer', notes: ['wartet auf die Fähre. Die nächste ist immer die schönste', 'sitzt auf dem Fahrplan', 'hört die Fähre schon. Diesmal ist es nicht der Kran'] },
  { ...WORK, id: 'harzmeer/hafen:nussschale', kind: 'helfen', node: 'planke', roofed: true, room: [{ at: [PLANK.x, 85.45], face: [PLANK.x, BERTH[2]] }], notes: ['macht das Boot klar'], script: faehrdienst },
  { ...WORK, id: 'harzmeer/hafen:morgenfahrt', kind: 'schauen', node: 'planke', roofed: true, room: [WARTET(-1.3)], notes: ['steht als Erster an'], script: fahrgast(BANK.rechts, [
    { umlauf: 0, von: 'hafen', nach: 'vorlaeufig', note: 'fährt wirklich. Der Koffer glaubt es noch nicht' }, { umlauf: 0, von: 'vorlaeufig', nach: 'hafen', note: 'fährt heim und hat Vorläufig gesehen. Es war noch nicht fertig' },
  ], ['steht als Erster an. Hinter ihm steht der Koffer', 'sieht sich Vorläufig an, vorläufig'], -1.3) },
  { ...WORK, id: 'harzmeer/hafen:abendfahrt', kind: 'schauen', node: 'planke', roofed: true, room: [WARTET(-1.3)], notes: ['geht an Bord'], script: fahrgast(BANK.rechts, [
    { umlauf: 1, von: 'hafen', nach: 'vorlaeufig', note: 'fährt hinaus und zählt Schollen' }, { umlauf: 1, von: 'vorlaeufig', nach: 'hafen', note: 'fährt in den Abend. Drüben gehen die Lichter an' },
  ], ['steht am Boot und lässt niemanden vor', 'vertritt sich die Beine auf dem Lineal'], -1.3) },
  { ...WORK, id: 'harzmeer/hafen:schiffsjunge', kind: 'spielen', node: 'planke', roofed: true, room: [WARTET(1.5)], notes: ['darf mit'], script: fahrgast(BANK.vorn, [
    { umlauf: 1, von: 'hafen', nach: 'vorlaeufig', note: 'ist das Nebelhorn. Tuut' }, { umlauf: 1, von: 'vorlaeufig', nach: 'hafen', note: 'hat einen Wal gesehen. Oder eine Welle. Aber eine große' },
  ], ['hüpft vor dem Boot, damit niemand ihn vergisst', 'erklärt dem Steg die Regeln'], 1.5) },
  { ...WORK, id: 'harzmeer/hafen:netz', kind: 'helfen', node: 'ende', room: [{ at: [NET[0] - 0.1, NET[2] + 1.05], face: xz(NET), via: [[17, 81.4], [16.4, 79.9]] }], pose: 'arbeit', notes: ['flickt das Netz. Ein Netz besteht zum größten Teil aus Löchern'] },
  { id: 'harzmeer/hafen:hüpfen', kind: 'spielen', node: 'warte', room: [{ at: [HOPS[0]![0], HOPS[0]![1] + 0.75], face: HOPS[4]!, via: [[-14.6, 81.3], [-14.4, 83]] }], stay: [900, 900], appeal: (p) => (p.kind === 'kind' ? 1 : 0), notes: ['hüpft bis fünf und zurück'], script: hop },
  { id: 'harzmeer/hafen:podest', kind: 'schauen', node: 'podest', room: [{ at: [NODES.podest![0] - 0.25, NODES.podest![1] + 0.28], face: [NODES.podest![0], SEA] }], stay: [40, 70], notes: ['zählt Möwen. Bei acht fliegt immer eine weg', 'bewacht den Becher, den hier jemand vergessen hat'] },
  { ...WORK, id: 'harzmeer/hafen:turmgruß', kind: 'schauen', node: 'planke', room: [{ at: [PLANK.x + 2.6, 85.3], face: GREETING.tower }], pose: 'wink', hold: 'laterne', notes: ['winkt Quast mit der Laterne gute Nacht. Er fängt gerade erst an'] },
  // Boote mit Nummer: Kahn am Kai, die beiden Dosen am Floß
  { ...WORK, id: 'harzmeer/hafen:mehlkahn', kind: 'helfen', node: 'warte', roofed: true, room: [{ at: [-14.7, 85.2], face: [-14.7, SEA], via: [[-14.6, 81.3], [-14.6, 83]] }], notes: ['fährt den Mehlkahn'], script: bootsdienst(KAHN, { at: [-0.75, 0.62, -3.25], ry: 0 }, [[-1.7, 1.0, -2.75], [-0.75, 0.62, -2.9], [-0.75, 0.62, -3.25]], {
    wartet: 'klopft den Kahn aus. Es ist noch Mehl von gestern drin',
    faehrt: { mehlsteg: { pose: 'arbeit', sagt: ['fährt leer zu den Mühlen und pfeift, damit es nicht so leer klingt', 'lässt jede Welle vor'] }, hafen: { pose: 'arbeit', sagt: ['bringt das Mehl heim und niest nicht', 'zählt die Säcke. Alle noch da, einer schläft'] } },
    liegt: { mehlsteg: { pose: 'wink', sagt: ['nimmt die Säcke an und begrüßt jeden'] } },
    danach: ['klopft sich ab. Die Wolke bleibt noch etwas', 'schaut zu, wie das Mehl weniger wird', 'ist fertig und ganz weiß'],
  }) },
  { ...WORK, id: 'harzmeer/hafen:angelboot', kind: 'helfen', node: 'theke', roofed: true, room: [{ at: [24.9, 92.6], face: [24.9, SEA], via: [[26.3, 91.4], [25.6, 92.4]] }], notes: ['fährt zum Angeln'], script: bootsdienst(ANGLERIN, { at: [0.05, 0.36, -0.35], ry: 0 }, [[-0.8, 0.62, 0.35], [-0.1, DOSENBODEN, 0.3], [0.05, 0.36, -0.35]], {
    wartet: 'flüstert, damit die Fische nichts ahnen',
    faehrt: { westen: { pose: 'sitz', sagt: ['fährt dorthin, wo keiner ist'] }, 'floß': { pose: 'sitz', sagt: ['fährt heim. Der Fang passt in einen Eimer', 'hat einen Knopf geangelt. Zwei Löcher, gute Ware'] } },
    liegt: { westen: { pose: 'sitz', sagt: ['wartet, dass etwas anbeißt. Es darf sich Zeit lassen', 'hat einen Stiefel. Sie wirft ihn zurück, der andere sucht ihn sicher', 'hält die Rute und den Mund', 'nickt einem Fisch zu. Er nickt zurück'] } },
    danach: ['zeigt mit den Händen, wie groß der Knopf war', 'spült den Eimer aus', 'sagt, morgen beißen sie. Das sagt sie immer'],
  }) },
  { ...WORK, id: 'harzmeer/hafen:eisboot', kind: 'helfen', node: 'theke', roofed: true, room: [{ at: [30.4, 92.6], face: [30.4, SEA], via: [[27.6, 91], [28.4, 92.5]] }], notes: ['fährt zu den Schollen'], script: bootsdienst(EISSCHIEBER, { at: [0, DOSENBODEN, 0.35], ry: 0 }, [[-0.8, 0.62, 0.3], [0, DOSENBODEN, 0.35]], {
    wartet: 'wischt das Lineal ab. Eis mag es sauber',
    faehrt: { kante: { pose: 'arbeit', sagt: ['fährt zur Kante, Ordnung machen'] }, ecke: { pose: 'arbeit', sagt: ['schiebt eine Scholle dahin, wo sie schon war'] }, 'floß': { pose: 'arbeit', sagt: ['fährt heim. Das Eis liegt jetzt gerade', 'schaut sich um, ob es liegen bleibt'] } },
    liegt: { kante: { pose: 'arbeit', sagt: ['misst eine Scholle und schreibt es ihr auf'] }, ecke: { pose: 'schau', sagt: ['lässt eine Scholle vorbei. Sie hatte es eilig'] } },
    danach: ['wärmt die Hände am Becher von jemand anderem', 'erklärt, warum Eis immer nachkommt', 'poliert die Vier'],
  }) },
  // Imbiss
  { ...WORK, id: 'harzmeer/hafen:ausschank', kind: 'helfen', node: 'tür:luftblase', inside: 'luftblase', room: 1, notes: ['erzählt, was alles nicht im Fischbrötchen ist'], script: counter },
  { id: 'harzmeer/hafen:theke', kind: 'essen', node: 'theke', room: [-1.25, 0.75, 1.5].map((x): Stand => ({ at: [TIN[0] + x, TIN[2] + STEP.z], face: [TIN[0] + x * 0.6, TIN[2]] })), stay: [22, 45], open: (w) => served(w.hour), pose: 'steh', hold: 'bratwurst', notes: ['isst ein Fischbrötchen ohne Fisch. Man schmeckt es kaum', 'nimmt das Tagesgericht. Es ist von heute'] },
  { id: 'harzmeer/hafen:tisch', kind: 'essen', node: 'theke', room: seats(TABLES.left, [0, [25, 90.4]], [1, [24.7, 90], [23.85, 89.5], [23.3, 88.6]], [2, [24.9, 90.3], [24.7, 91.9], [23.1, 92.15]]), stay: [30, 60], hours: [7, 20.7], pose: 'sitz', hold: 'becher', notes: ['schaut auf nichts Bestimmtes', 'rührt um, bis es schmeckt'] },
  { ...WORK, id: 'harzmeer/hafen:stammtisch', kind: 'essen', node: 'theke', room: seats(TABLES.right, [1, ...EAST], [0, ...EAST, [30.2, 88.75], [32.1, 89]]), pose: 'sitz', hold: 'becher', notes: ['sitzt am Tisch für Poller', 'bespricht den Schiffsverkehr. Es gab einen'] },
];

/* ---------------------------------------------------------- Tagespläne */

const visit = (hour: number, text: string, what: Offer['id'] | readonly Offer['kind'][]): PlanStep => ({ hour, text, visit: what });
const home = (hour: number, text: string): PlanStep => ({ hour, text, at: 'heim' });
const bed = (hour: number): PlanStep => ({ hour, text: 'schläft', at: 'heim', asleep: true });
/** Eine Kiste, ein Kran, drei Leute. Alle drei richten sich nach den Schichten des Krans. */
const shifts = (at: Offer['id'], morning: string, lunch: string, evening: readonly PlanStep[]): PlanStep[] =>
  [home(6, morning), visit(SHIFTS[0][0] - 0.25, 'geht zur Kiste', at), visit(SHIFTS[0][1] + 0.05, lunch, 'harzmeer/hafen:pause'), visit(SHIFTS[1][0] - 0.2, 'geht wieder zur Kiste', at), ...evening];

export const life: Life = {
  offers,
  people: [
    { name: 'Hafenmeister Poller', home: 'schreibstube', coat: 0.6, hat: 0.62, day: [
      home(5.4, 'schreibt das Wetter ins Hafenbuch, bevor es da ist'), visit(6.1, 'tritt den Dienst an', 'harzmeer/hafen:aufsicht'), visit(12, 'geht an seinen Tisch', 'harzmeer/hafen:stammtisch'),
      visit(15.3, 'setzt die Runde fort', 'harzmeer/hafen:aufsicht'), home(19.8, 'trägt ein Schiff ein, zweimal, und unterstreicht es'), bed(22),
    ] },
    { name: 'Fährfrau Swantje', home: 'nuss', coat: 0.48, hat: 0.14, day: [
      home(4.7, 'kocht Kaffee für alle, die mit der Fähre fahren'), visit(5.3, 'geht zum Boot', 'harzmeer/hafen:nussschale'), visit(12.5, 'isst mit Poller zu Mittag', 'harzmeer/hafen:stammtisch'),
      visit(14.7, 'geht wieder zum Boot', 'harzmeer/hafen:nussschale'), visit(GREETING.from, 'will Quast noch gute Nacht sagen', 'harzmeer/hafen:turmgruß'), bed(GREETING.to + 0.1),
    ] },
    { name: 'Lütte Fiete', home: 'nuss', kind: 'kind', coat: 0.13, hat: 0.02, day: [
      home(7, 'isst Brot und fragt nach der Fähre'), visit(9, 'steigt auf die Treppe', 'harzmeer/hafen:podest'), visit(10, 'geht hüpfen', 'harzmeer/hafen:hüpfen'), home(12.2, 'isst zu Mittag, im Stehen'),
      visit(12.8, 'hilft Swantje mit dem Netz', 'harzmeer/hafen:netz'), visit(14.1, 'rennt zur Fähre', 'harzmeer/hafen:schiffsjunge'), bed(21.1),
    ] },
    { name: 'Wirtin Sprotte', home: 'luftblase', coat: 0.03, hat: 0.99, day: [
      home(5.6, 'setzt die Suppe auf'), visit(6.5, 'macht die Dose auf', 'harzmeer/hafen:ausschank'), visit(14.2, 'macht Pause bei sich selbst und findet die Bedienung langsam', 'harzmeer/hafen:tisch'),
      visit(15.4, 'macht die Dose wieder auf', 'harzmeer/hafen:ausschank'), home(20.9, 'zählt die Luftblasen. Alle da'), bed(21.8),
    ] },
    { name: 'Kranführerin Kranich', home: 'schuppen', coat: 0.1, hat: 0.1, day: shifts('harzmeer/hafen:kran', 'dehnt den Hals', 'steigt herunter zu den anderen', [visit(19.9, 'geht noch etwas trinken', 'harzmeer/hafen:tisch'), bed(20.8)]) },
    { name: 'Stauer Hinnerk', home: 'schuppen', coat: 0.33, hat: 0.55, day: shifts('harzmeer/hafen:stapel-links', 'sucht den linken Handschuh', 'packt sein Brot aus', [home(SHIFTS[1][1], 'spielt Karten und verliert freiwillig'), bed(21.4)]) },
    { name: 'Stauer Jannes', home: 'schuppen', coat: 0.8, hat: 0.55, day: shifts('harzmeer/hafen:stapel-rechts', 'sucht den rechten Handschuh', 'packt sein Brot aus', [home(SHIFTS[1][1], 'spielt Karten und gewinnt'), bed(21.4)]) },
    { name: 'Kahnfahrer Staub', home: 'schuppen', coat: 0.12, hat: 0.95, day: [
      home(7.2, 'schüttelt die Jacke aus'), visit(8.7, 'geht zum Kahn', 'harzmeer/hafen:mehlkahn'), visit(18.4, 'isst etwas ohne Mehl', 'harzmeer/hafen:tisch'), bed(20.6),
    ] },
    { name: 'Fischerin Grete', home: 'schuppen', coat: 0.4, hat: 0.3, day: [
      home(3.6, 'sucht im Dunkeln den Eimer'), visit(4.3, 'geht zum Boot', 'harzmeer/hafen:angelboot'), home(14, 'sortiert Knöpfe nach Geschmack'), visit(17.2, 'geht auf ein Fischbrötchen', 'harzmeer/hafen:tisch'), bed(18.6),
    ] },
    { name: 'Eisschieber Knut', home: 'schuppen', coat: 0.02, hat: 0.13, day: [
      home(7.4, 'isst Eis zum Frühstück'), visit(8.5, 'geht zum Boot', 'harzmeer/hafen:eisboot'), home(17, 'hört, ob das Eis ruhig ist'), bed(21.2),
    ] },
    // Ebbe und Flut: Sie wohnen im selben Haus und sitzen auf derselben Bank, aber nie zugleich.
    { name: 'Herr Ebbe', home: 'nuss', coat: 0.68, hat: 0.7, day: [
      home(4.9, 'packt den Koffer'), visit(5.4, 'geht zur Fähre', 'harzmeer/hafen:morgenfahrt'), home(12.6, 'isst im Mantel, für alle Fälle'), visit(14.9, 'geht zur Fähre', 'harzmeer/hafen:wartebank'), visit(18.2, 'geht auf ein Fischbrötchen', 'harzmeer/hafen:tisch'), bed(19.8),
    ] },
    { name: 'Frau Flut', home: 'nuss', coat: 0.92, hat: 0.92, day: [
      home(6.8, 'packt den Koffer'), visit(8, 'geht zur Fähre', 'harzmeer/hafen:wartebank'), home(12, 'packt den Koffer noch einmal, aber besser'), visit(14, 'geht zur Fähre', 'harzmeer/hafen:abendfahrt'), home(21.2, 'fragt, wo eigentlich Herr Ebbe bleibt'), bed(21.7),
    ] },
  ],
};

export const repair: Repair = {
  who: 'Hafenmeister Poller', node: 'tor', stand: { at: [FUSE_BOX[0], SHED[2] + 3.35], face: [FUSE_BOX[0], FUSE_BOX[2]] },
  note: 'steckt den Stecker wieder ein', done: 'Im Hafen war es kurz dunkel. Poller steckte den Stecker wieder ein und trug es als Ankunft ins Hafenbuch ein.',
};

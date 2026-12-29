import type { XZ } from '../../../core/path.ts';
import type { Person } from '../../../sim/people.ts';
import { hub, type Acting, type Script, type Stand } from '../../../sim/visit.ts';
import type { World } from '../../../sim/world.ts';
import type { Life } from '../../contract.ts';
import { FOOTBRIDGE, GREETING, WINCH } from '../masse.ts';
import { DOWN, TRIP, UP, sandwinde } from '../zustand.ts';
import { burning, hoisting } from './dienst.ts';
import { HATCH, HOIST_POST, SCOPE, STOOL, TOWER } from './masse.ts';

const [X, , Z] = TOWER;
const table = ([x, z]: XZ): XZ => [X + x, Z + z];
/** Rundweg zwischen Löffelstiel und Geländer; ein Winkel 0 zeigt nach +z. */
const WALK = 2.12;
const round = (a: number): XZ => [Math.sin(a) * WALK, Math.cos(a) * WALK];
/** Neben der Luke führt der Rundweg los. Er läuft nie über sie hinweg: Alle Winkel zählen von dort nach vorn herum. */
const START = -1.65, BESIDE_HATCH: readonly XZ[] = [[-2.5, -1.1], [-2.42, -0.4]];

/** Platz auf der Galerie: Winkel auf dem Rundweg, Stand, Blick */
type Spot = { readonly a: number; readonly at: XZ; readonly face: XZ; readonly sitz?: number };
const spot = (a: number, at: XZ, face: XZ, sitz?: number): Spot => ({ a, at: table(at), face: table(face), ...(sitz !== undefined && { sitz }) });
const behind = 0.64, dir: XZ = [Math.sin(SCOPE.ry), Math.cos(SCOPE.ry)];
const SPOTS = {
  hocker: spot(-0.54, [STOOL[0] * 1.05, STOOL[1] * 1.05], [STOOL[0] * 3, STOOL[1] * 3], 0.505),
  kerze: spot(0.02, [0.04, 2.1], [0, 0]),
  fernrohr: spot(0.57, [SCOPE.at[0] - dir[0] * behind, SCOPE.at[1] - dir[1] * behind], [SCOPE.at[0] + dir[0] * 9, SCOPE.at[1] + dir[1] * 9]),
  winde: spot(1.72, [2.3, -0.35], HOIST_POST),
  reling: { ...spot(3.53, [-1.0, -2.52], [0, 0]), face: GREETING.harbour },
} as const satisfies Record<string, Spot>;

type Job = { readonly key: string; readonly at: keyof typeof SPOTS; readonly pose: Person['pose']; readonly hold?: Person['hold']; readonly note: string };
/** Was die Uhr oder das Wetter verlangt. Sonst sucht er sich selbst etwas (IDLE). */
function duty(w: World): Job | null {
  const h = w.hour;
  if (hoisting(h)) return { key: 'korb', at: 'winde', pose: 'arbeit', note: h > 12 ? 'kurbelt sein Abendbrot herauf' : 'lässt den leeren Korb hinunter' };
  if (w.weather.kind === 'nebel') return { key: 'nebel', at: 'reling', pose: 'steh', hold: 'laterne', note: 'steht im Nebel und ist nützlich' };
  if (h >= 16 && h < 16.3) return burning(w) ? { key: 'zünden', at: 'kerze', pose: 'arbeit', note: 'zündet an. Das Streichholz ist länger als er' } : { key: 'putzen', at: 'kerze', pose: 'arbeit', note: 'putzt den Löffel. Weiter als bis zum Stiel kommt er nicht' };
  if (h >= 17.85 && h < 18.6) return { key: 'essen', at: 'hocker', pose: 'speist', note: 'isst Suppe von gestern. Hier kommt alles einen Tag später an' };
  if (h >= GREETING.from && h < GREETING.to) return { key: 'gruß', at: 'reling', pose: 'wink', hold: 'laterne', note: 'winkt zum Hafen. Drüben winkt eine Laterne zurück' };
  return null;
}
/** Solange der Turm dunkel ist, wird geputzt. Man weiß ja nie. */
const DARK: readonly Job[] = [
  { key: 'frei', at: 'kerze', pose: 'arbeit', note: 'putzt die Kerze. Sie war schon sauber' },
  { key: 'frei', at: 'kerze', pose: 'schau', note: 'sucht das lange Streichholz. Neulich war es noch da' },
];
const IDLE: readonly Job[] = [
  { key: 'frei', at: 'fernrohr', pose: 'schau', note: 'sucht ein Schiff zum Grüßen. Es gibt zwei' },
  { key: 'frei', at: 'fernrohr', pose: 'wink', note: 'grüßt ein Schiff. Es war eine Möwe. Er grüßt weiter' },
  { key: 'frei', at: 'hocker', pose: 'sitz', hold: 'brief', note: 'liest die Zeitung von gestern' },
  { key: 'frei', at: 'hocker', pose: 'sitz', hold: 'brief', note: 'schreibt einen Leserbrief: „Doch.“' },
  { key: 'frei', at: 'hocker', pose: 'sitz', hold: 'becher', note: 'trinkt Tee und widerspricht dem Wetterbericht' },
  { key: 'frei', at: 'reling', pose: 'steh', note: 'zählt die Lichter der Stadt. Eines fehlt immer' },
];

/** Wache auf der Galerie. Die Tür führt ins Treppenhaus, oben kommt er aus der Luke. Bei Sturm sitzt er im Treppenhaus. */
function* watch(p: Person, a: Acting): Script {
  const w = a.world, P = w.people, tower = p.within, hatch = table(HATCH);
  let here: Spot | null = null, angle = START;
  const vanish = function* (): Script {
    p.visible = false;
    p.fade = 4;
    while (p.alpha > 0) yield;
    // Unten hinter der Tür, bevor er wieder zu sehen ist
    [p.x, p.z] = table([0, 3.6]);
    p.within = tower;
    p.lift = 0;
    p.hold = '';
  };
  const climb = function* (from: number, to: number): Script {
    p.pose = 'steh';
    p.speed = 0;
    for (let t = 0; t < 1; t = Math.min(1, t + P.dt / 1.6)) {
      p.lift = from + (to - from) * t;
      yield;
    }
    p.lift = to;
  };
  const up = function* (): Script {
    p.note = 'steigt die Wendeltreppe hinauf und zählt die Stufen nach';
    yield* w.wait(5);
    p.within = '';
    yield* P.appear(p, p.node, hatch, table([-3, HATCH[1]]), -1.15);
    yield* climb(-1.15, 0);
    yield* P.line(p, BESIDE_HATCH.map(table), 1.1);
    angle = START;
  };
  const to = function* (s: Spot): Script {
    if (s === here) return;
    p.lift = 0;
    p.hold = '';
    const way: XZ[] = [table(round(angle))], n = Math.ceil(Math.abs(s.a - angle) / 0.35);
    for (let i = 1; i <= n; i++) way.push(table(round(angle + ((s.a - angle) * i) / n)));
    yield* P.line(p, [...way, s.at], 1.1);
    angle = s.a;
    here = s;
  };
  const down = function* (): Script {
    p.note = 'steigt hinunter';
    p.lift = 0;
    p.hold = '';
    const way: XZ[] = [], n = Math.ceil((angle - START) / 0.35);
    for (let i = 0; i <= n; i++) way.push(table(round(angle + ((START - angle) * i) / Math.max(1, n))));
    yield* P.line(p, [...way, ...[...BESIDE_HATCH].reverse().map(table), hatch], 1.1);
    here = null;
    yield* climb(0, -1.15);
    yield* vanish();
  };
  const pick = (): Job => duty(w) ?? p.circle.visit.pick(burning(w) ? IDLE : [...DARK, ...IDLE]);

  let job = pick(), outside = false;
  // Nach einem Zeitsprung ist er schon oben. Sonst ist er eben erst durch die Tür und noch nicht ganz verschwunden.
  if (p.alpha === 0 && w.weather.kind !== 'sturm') {
    here = SPOTS[job.at];
    angle = here.a;
    p.within = '';
    yield* P.appear(p, p.node, here.at, here.face, hub(here));
    outside = true;
  }
  while (!a.over(p)) {
    if (w.weather.kind === 'sturm') {
      if (outside) yield* down();
      outside = false;
      p.note = 'sitzt den Sturm im Treppenhaus aus. Die Kerze ist mutiger';
      yield* w.wait(1);
      continue;
    }
    if (!outside) yield* up();
    outside = true;
    job = pick();
    const s: Spot = SPOTS[job.at], till = w.time + p.circle.visit.range(16, 30), { key } = job;
    p.note = job.note;
    yield* to(s);
    p.note = job.note;
    p.hold = job.hold ?? '';
    p.lift = hub(s);
    const changed = (): boolean => (duty(w)?.key ?? 'frei') !== key || (key === 'frei' && w.time >= till);
    yield* P.stay(p, () => a.over(p) || w.weather.kind === 'sturm' || changed(), s.face, job.pose);
  }
  if (outside) yield* down();
  p.note = 'steigt die Wendeltreppe hinunter';
  yield* w.wait(5);
}

/* ---------------------------------------------------------- Sandbank */
const sand = (x: number, z: number): XZ => [WINCH[0] + x, WINCH[2] + z];
const between = (t: number, [a, b]: readonly [number, number]): boolean => t >= a && t < b;
/** Eine Fahrt des Fingerhuts nach der anderen. Er fährt nur, solange sie kurbelt; nur Füllen und Auskippen macht er allein. */
function* crank(p: Person, a: Acting, s: Stand | null): Script {
  const P = a.world.people, w = sandwinde(a.world), part = (): number => (between(w.t, UP) ? 1 : between(w.t, DOWN) ? 3 : w.t > 0.4 && w.t < 0.7 ? 2 : 0);
  while (!a.over(p)) {
    const now = part(), pose: Person['pose'] = now % 2 ? 'arbeit' : 'schau';
    p.note = ['wartet, bis unten Sand im Fingerhut ist', 'kurbelt den Fingerhut herauf. Er ist schwerer, als er aussieht', 'sieht zu, wie es rieselt. Dafür macht sie das alles', 'lässt den Fingerhut wieder hinunter. Er kennt den Weg'][now]!;
    for (const go = P.stay(p, () => a.over(p) || part() !== now, s!.face, pose); !go.next().done; ) {
      if (p.pose === pose) w.t = (w.t + P.dt / TRIP) % 1;
      yield;
    }
  }
}
const PIER: XZ = [FOOTBRIDGE.at[0] + FOOTBRIDGE.length / 2, FOOTBRIDGE.at[2]];

export const life: Life = {
  people: [
    {
      // Untermieterin: Tagsüber hebt sie Sand, während oben niemand wacht.
      name: 'Sandheberin Prise', home: 'turm', coat: 0.52, hat: 0.95,
      day: [
        { hour: 5.8, text: 'schüttelt den Sand aus den Schuhen. Es ist der von gestern', at: 'heim' },
        { hour: 7, text: 'geht der Fähre entgegen', visit: 'harzmeer/leuchtturm:anleger' },
        { hour: 8.5, text: 'geht über den Steg zur Winde', visit: 'harzmeer/leuchtturm:winde' },
        { hour: 12.2, text: 'macht Mittag. Es knirscht', visit: 'harzmeer/leuchtturm:haufen' },
        { hour: 13.4, text: 'geht wieder an die Kurbel', visit: 'harzmeer/leuchtturm:winde' },
        { hour: 17.6, text: 'geht heim und schaut unterwegs nach dem Zug', visit: 'harzmeer/leuchtturm:steg' },
        { hour: 19.4, text: 'lässt Sand durch eine Eieruhr laufen und stoppt die Zeit', at: 'heim' },
        { hour: 21.6, text: 'schläft. Oben geht jemand auf und ab', at: 'heim', asleep: true },
      ],
    },
    {
      name: 'Leuchtturmwärter Quast', home: 'wärterhaus', coat: 0.13, hat: 0.6,
      day: [
        { hour: 7.1, text: 'schläft. Tagsüber bitte leise', at: 'heim', asleep: true },
        { hour: 14.6, text: 'steht auf und wünscht guten Morgen', at: 'heim' },
        { hour: 15.3, text: 'geht zum Korb', visit: 'harzmeer/leuchtturm:korb' },
        { hour: 15.75, text: 'geht zur Wache', visit: 'harzmeer/leuchtturm:wache' },
      ],
    },
  ],
  offers: [
    { id: 'harzmeer/leuchtturm:winde', kind: 'helfen', node: 'kurbel', room: [{ at: sand(3.8, 2.3), face: sand(3.7, 0) }], stay: [900, 900], appeal: () => 0, notes: ['kurbelt'], script: crank },
    { id: 'harzmeer/leuchtturm:haufen', kind: 'helfen', node: 'haufen', room: [{ at: sand(-7.3, 1.5), face: sand(-5.3, 0) }], stay: [900, 900], appeal: () => 0, notes: ['zählt Sandkörner und isst ihr Brot. Bei tausend verrutscht der Haufen'] },
    { id: 'harzmeer/leuchtturm:steg', kind: 'schauen', node: 'sandbank', room: [{ at: [PIER[0], PIER[1] - 0.4], face: [PIER[0], 150], via: [[FOOTBRIDGE.at[0] + 0.5, PIER[1]]] }], stay: [900, 900], appeal: () => 0, notes: ['wartet auf den Zug. Er hält hier nicht, aber er sieht gut aus'] },
    { id: 'harzmeer/leuchtturm:anleger', kind: 'helfen', node: 'anleger', room: [{ at: [125.6, 179.2], face: [126, 170] }], stay: [900, 900], appeal: () => 0, pose: 'wink', take: 'eimer', notes: ['holt den Suppentopf für Quast. Unterwegs riecht sie nur daran'] },
    { id: 'harzmeer/leuchtturm:korb', kind: 'helfen', node: 'korb', room: [{ at: table([5.5, 0.25]), face: table([4.55, 0]) }], pose: 'arbeit', stay: [900, 900], roofed: true, appeal: () => 0, notes: ['legt sein Abendbrot in den Korb und verabschiedet sich davon'] },
    { id: 'harzmeer/leuchtturm:wache', kind: 'helfen', node: 'tür:turm', inside: 'turm', room: 1, stay: [900, 900], appeal: () => 0, notes: ['geht auf Wache'], script: watch },
  ],
};

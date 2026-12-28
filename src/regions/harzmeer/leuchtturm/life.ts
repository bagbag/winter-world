import type { XZ } from '../../../core/path.ts';
import type { Person } from '../../../sim/people.ts';
import type { Acting, Script } from '../../../sim/visit.ts';
import type { World } from '../../../sim/world.ts';
import type { Life } from '../../contract.ts';
import { GREETING } from '../masse.ts';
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
type Spot = { readonly a: number; readonly at: XZ; readonly face: XZ; readonly lift?: number };
const spot = (a: number, at: XZ, face: XZ, lift?: number): Spot => ({ a, at: table(at), face: table(face), ...(lift !== undefined && { lift }) });
const behind = 0.64, dir: XZ = [Math.sin(SCOPE.ry), Math.cos(SCOPE.ry)];
const SPOTS = {
  hocker: spot(-0.54, STOOL, [STOOL[0] * 3, STOOL[1] * 3], 0.18),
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
  if (!burning(w)) return { key: 'putzen', at: 'kerze', pose: 'arbeit', note: 'putzt den Löffel. Weiter als bis zum Stiel kommt er nicht' };
  if (h >= 16 && h < 16.3) return { key: 'zünden', at: 'kerze', pose: 'arbeit', note: 'zündet an. Das Streichholz ist länger als er' };
  if (h >= 17.85 && h < 18.6) return { key: 'essen', at: 'hocker', pose: 'sitz', hold: 'becher', note: 'isst Suppe von gestern. Hier kommt alles einen Tag später an' };
  if (h >= GREETING.from && h < GREETING.to) return { key: 'gruß', at: 'reling', pose: 'wink', note: 'winkt zum Hafen. Drüben winkt eine Laterne zurück' };
  return null;
}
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
  const pick = (): Job => duty(w) ?? p.circle.visit.pick(IDLE);

  let job = pick(), outside = false;
  // Nach einem Zeitsprung ist er schon oben. Sonst ist er eben erst durch die Tür und noch nicht ganz verschwunden.
  if (p.alpha === 0 && w.weather.kind !== 'sturm') {
    here = SPOTS[job.at];
    angle = here.a;
    p.within = '';
    yield* P.appear(p, p.node, here.at, here.face, here.lift ?? 0);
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
    p.lift = s.lift ?? 0;
    const changed = (): boolean => (duty(w)?.key ?? 'frei') !== key || (key === 'frei' && w.time >= till);
    yield* P.stay(p, () => a.over(p) || w.weather.kind === 'sturm' || changed(), s.face, job.pose);
  }
  if (outside) yield* down();
  p.note = 'steigt die Wendeltreppe hinunter';
  yield* w.wait(5);
}

export const life: Life = {
  people: [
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
    { id: 'harzmeer/leuchtturm:korb', kind: 'helfen', node: 'korb', room: [{ at: table([5.5, 0.25]), face: table([4.55, 0]) }], pose: 'arbeit', stay: [900, 900], roofed: true, appeal: () => 0, notes: ['legt sein Abendbrot in den Korb und verabschiedet sich davon'] },
    { id: 'harzmeer/leuchtturm:wache', kind: 'helfen', node: 'tür:turm', inside: 'turm', room: 1, stay: [900, 900], appeal: () => 0, notes: ['geht auf Wache'], script: watch },
  ],
};

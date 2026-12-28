import { smooth } from '../../../core/math.ts';
import { perWorld } from '../../../core/per-world.ts';
import type { XZ } from '../../../core/path.ts';
import { griff } from '../../../sim/griffe.ts';
import type { Person } from '../../../sim/people.ts';
import type { Acting, Script, Stand } from '../../../sim/visit.ts';
import type { World } from '../../../sim/world.ts';
import type { Life } from '../../contract.ts';
import { ARBEIT, geht, stürmt, tut } from '../ablauf.ts';
import { kleines, plan as region } from '../plan.ts';
import { WACHE } from './plan.ts';

/** Beginn und Ende des letzten Läutens in Weltsekunden. Solange jemand am Seil zieht, ist `bis` unendlich. */
export const glocke = perWorld('streichholzwald/feuerwache', (): { von: number; bis: number } => ({ von: -99, bis: -99 }));
/** Ausschlag der Glocke in rad. Sie kommt langsam in Schwung und pendelt danach aus. Bild und Ton lesen dieselbe Zahl. */
export const glockenschwung = (w: World): number => {
  const { von, bis } = glocke(w);
  // Von fremder Hand schlägt sie sofort aus, sonst passte die Antwort nicht zum Tipp.
  const { seit, schwung } = griff(w, 'ding:feuerglocke'), hand = schwung ? Math.sin(seit * 5.2) * 0.62 * Math.min(1, schwung * 3) : 0;
  return hand + Math.sin(w.time * 5.2) * 0.5 * (1 - schwung) * smooth(0, 0.8, w.time - von) * (1 - smooth(0, 2.5, w.time - bis));
};
export const NAME = 'Brandwart Löschke';
/** Der Eimer hängt genau dann am Haken, wenn ihn niemand trägt. */
export const eimerFort = (w: World): boolean => w.people.list.some((p) => p.name === NAME && p.hold === 'eimer');

const [X, , Z] = WACHE;
const am = (x: number, z: number): XZ => [X + x, Z + z];
const SEIL = am(4.35, 0);
export const GLOCKE: Stand = { at: am(4.09, 0.3), face: SEIL, via: [am(3.9, -0.6)] };
/** Vor dem Haken, hinter der roten Kordel. Hin um den Pfosten der Hakenwand */
export const HAKEN: Stand = { at: am(6.5, 2.36), face: am(6.55, 1.4), via: [am(3.85, 2), am(5.55, 2.36)] };
const ECKE = am(3.8, 3.7), SCHNEE: Stand = { at: am(-1.6, 5), face: am(-1.6, 3.6) };
const KASTEN: Stand = { at: am(-7.4, 4), face: am(-7.9, 3.2) };
const wache = region.plots.find((p) => p.id === 'streichholzwald/feuerwache')!.gates['wache']!, hangfuß = region.walk!.nodes['hangfuß']!;
const stamm = kleines.find((k) => k.art === 'abgebrannt')!;
/** Zügiger Dienstschritt: Läuten und Runde passen in eine Stunde. */
const TEMPO = 1.7;
const holen: readonly XZ[] = [...HAKEN.via!, HAKEN.at], zurück: readonly XZ[] = [HAKEN.via![1]!, HAKEN.via![0]!];

function* dienst(p: Person, a: Acting, s: Stand | null): Script {
  const w = a.world;
  let brief = false, geläutet = -1;
  try {
    while (!a.over(p)) {
      // Geläutet wird zur vollen Stunde. Wer dann nicht am Seil steht, holt nichts nach.
      const h = Math.floor(w.hour);
      if (h === geläutet || w.hour - h > 0.25) {
        yield* tut(p, a, 0.5, 'steht am Seil und wartet auf die volle Stunde', 'schau', SEIL);
        continue;
      }
      geläutet = h;
      glocke(w).von = w.time;
      glocke(w).bis = Infinity;
      yield* a.stay(p, 4, 'läutet die volle Stunde', 'arbeit', SEIL);
      glocke(w).bis = w.time;
      if (a.over(p)) break;
      yield* geht(p, a, 'holt den Eimer', holen, TEMPO);
      yield* a.stay(p, 0.8, 'nimmt den Eimer vom Haken', 'arbeit', HAKEN.face);
      p.hold = 'eimer';
      if (h === 10 || h === 16) yield* großeRunde(p, a);
      else {
        yield* geht(p, a, 'dreht die Runde mit dem Eimer', [...zurück, ECKE, SCHNEE.at], TEMPO);
        yield* tut(p, a, 1.5, 'zählt die Schneebälle nach. Keiner geschmolzen', 'schau', SCHNEE.face);
        yield* geht(p, a, 'bringt den Eimer zurück', [ECKE, ...holen], TEMPO);
      }
      yield* a.stay(p, 0.8, 'hängt den Eimer an seinen Haken', 'arbeit', HAKEN.face);
      p.hold = '';
      if (h === 10 && w.day % 7 === 3 && !brief) {
        brief = true;
        p.hold = 'brief';
        yield* geht(p, a, 'bringt den Brief an Rußmann zum Kasten', [...zurück, ECKE, SCHNEE.at, KASTEN.at], TEMPO);
        yield* a.stay(p, 2.5, 'wirft den Brief ein. Höflich, aber deutlich', 'arbeit', KASTEN.face);
        p.hold = '';
        w.chronicle.log('löschke', 'Brandwart Löschke schrieb wieder an den Glutwinkel. Der Brief ist höflich und enthält Löschwasser.', 3);
        yield* geht(p, a, 'geht ans Seil zurück', [SCHNEE.at, ECKE, HAKEN.via![0]!], TEMPO);
      } else yield* geht(p, a, 'geht ans Seil zurück', zurück, TEMPO);
      yield* a.line(p, s!.at, TEMPO);
      if (h !== 10) brief = false;
    }
  } finally {
    p.hold = '';
    glocke(w).bis = Math.min(glocke(w).bis, w.time);
  }
}
/** Mit dem Eimer den Hang hinab zum abgebrannten Stamm und zurück. Beginnt und endet am Haken. */
function* großeRunde(p: Person, a: Acting): Script {
  yield* geht(p, a, 'geht die große Runde', [...zurück, GLOCKE.via![0]!, wache], TEMPO);
  yield* a.walk(p, 'streichholzwald:hangfuß');
  yield* a.line(p, [-250, -5.5]);
  yield* tut(p, a, 8, 'bedauert den abgebrannten Stamm', 'schau', [stamm.x, stamm.z]);
  if (!stürmt(a.world)) yield* tut(p, a, 4, 'verspricht ihm, dass es nie wieder vorkommt', 'steh', [stamm.x, stamm.z]);
  yield* geht(p, a, 'steigt wieder hinauf zur Wache', [hangfuß]);
  yield* a.walk(p, 'streichholzwald:wache');
  yield* geht(p, a, 'bringt den Eimer zurück', [GLOCKE.via![0]!, ...holen], TEMPO);
}

export const life: Life = {
  people: [
    { name: NAME, home: 'wachhaus', coat: 0.99, day: [
      { hour: 5.7, text: 'tritt den Dienst an', unterwegs: true, visit: 'streichholzwald/feuerwache:dienst' },
      { hour: 22.3, text: 'schläft bei eingeschaltetem Licht. Kerzen kommen nicht ins Haus', at: 'heim', asleep: true },
    ] },
  ],
  offers: [
    { id: 'streichholzwald/feuerwache:dienst', kind: 'helfen', node: 'wache', room: [GLOCKE], ...ARBEIT, notes: ['tritt ans Seil'], script: dienst },
    { id: 'streichholzwald/feuerwache:eimer', kind: 'schauen', node: 'eimer', room: [[-264, -9.4], [-264.9, -9.4]].map(([x, z]): Stand => ({ at: [x!, z!], face: am(6.55, 1.4) })), stay: [8, 16], hours: [7, 21], notes: ['zählt acht Haken und einen Eimer', 'fragt sich, wo die anderen sieben sind'] },
  ],
};

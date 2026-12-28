import type { XZ } from '../../../core/path.ts';
import type { Life } from '../../contract.ts';
import { von } from '../ort.ts';
import { ausflug } from './ausreisser.ts';
import { MITTE } from './masse.ts';
import { zählen, zählung } from './zaehlen.ts';

const weide = von(MITTE[0], MITTE[1], 0), rahmen = von(MITTE[0] + 8.9, MITTE[1] + 16.6, 0.1), pantoffel = von(MITTE[0] - 2.6, MITTE[1] + 15.8, 1);
type Halt = { readonly at: XZ; readonly face?: XZ; readonly note?: string; readonly arbeit?: true };
/** Runde durch die Herde: Jeder Punkt hält Abstand zu den Plätzen in masse.ts. Wer angesehen wird, steht dabei. */
const RUNDE: readonly Halt[] = ([
  [[3, 10], [6.9, 10.2], 'sagt Krümel, dass das Gatter auch für ihn gilt'],
  [[1.6, 7], [-0.8, 6.8], 'überredet Kloß, auf der Wiese zu bleiben'],
  [[-0.4, 4.9], [1.6, 3.4], 'sieht Himbeere beim Hüpfen zu'],
  [[-4.2, 4.7], [-2.4, 2.9], 'hat Flocke gefunden. Heute liegt sie nicht im Schnee, sie steht darauf'],
  [[-10.2, 3.1], [-12.9, 4.4], 'lässt Kohle und Möhre kuscheln und schaut nicht hin'],
  [[-9.3, 0], [-11.6, -1], 'wartet, bis Ringel wieder vorbeikommt'],
  [[-5.2, 0.7]],
  [[-1.6, -0.9]],
  [[-0.9, -2.6], [0.4, -3.2], 'zupft Pflaume die Schleife gerade', true],
  [[3.2, -0.2], [5.6, -2.3], 'fragt Halbundhalb nach einer Entscheidung'],
  [[7.4, -0.5]],
  [[8.2, -2.7], [7.4, -3.75], 'bürstet Pfütze. Pfütze trinkt weiter', true],
  [[9.4, 4.2], [11.5, 6.6], 'geht leiser, weil Streusel schläft'],
  [[6.6, 6.2], [4.6, 8.4], 'fragt Rosine nach dem Weg. Sie kennt ihn auch nicht'],
  [[3.2, 6.6]],
] as const).map(([at, face, note, arbeit]) => ({ at: weide(at[0], at[1]), ...(face && { face: weide(face[0], face[1]) }), ...(note && { note }), ...(arbeit && { arbeit }) }));
export { RUNDE };

const seat: XZ = rahmen(0.2, 0.62);

/** Zwirn und seine vierzehn Bommeln */
export const life: Life = {
  people: [{
    name: 'Schäfer Zwirn', home: 'schäferwagen', coat: 0.1,
    day: [
      { hour: 6, text: 'klappt den Wagen auf und sucht den zweiten Handschuh', at: 'heim' },
      { hour: 7.2, text: 'geht zur Herde', unterwegs: true, visit: 'wollweiden/schafweide:hüten' },
      { hour: 11, text: 'hat eine lose Stecknadel gehört', unterwegs: true, visit: 'wollweiden/schafweide:flicken' },
      { hour: 11.65, text: 'geht Fussel kraulen', unterwegs: true, visit: 'wollweiden/schafweide:fussel' },
      { hour: 12.6, text: 'will heute bis vierzehn kommen', unterwegs: true, visit: 'wollweiden/schafweide:zählen' },
      { hour: 14.6, text: 'geht wieder zur Herde', unterwegs: true, visit: 'wollweiden/schafweide:hüten' },
      { hour: 18.6, text: 'bringt seine Zahl in die Spinnerei', unterwegs: true, visit: 'wollweiden/spinnerei:zwirns-platz' },
      { hour: 21.4, text: 'schläft. Gezählt hat er vorhin schon', at: 'heim', asleep: true },
    ],
  }],
  offers: [
    {
      id: 'wollweiden/schafweide:hüten', kind: 'helfen', node: 'tor', room: [{ at: RUNDE[0]!.at, face: RUNDE[0]!.face!, via: [weide(4, 12.6), weide(3.7, 11.2)] }],
      stay: [900, 900], appeal: () => 0, notes: ['steht zwischen seinen Schafen'],
      *script(p, a) {
        let i = 0;
        while (!a.over(p)) {
          const { face, note, arbeit } = RUNDE[i]!;
          if (face && note) yield* a.stay(p, p.circle.visit.range(7, 12), i === 0 && ausflug(a.world) ? 'erklärt Krümel das Gatter. Krümel ist schon durch' : note, arbeit ? 'arbeit' : 'schau', face);
          if (a.over(p)) break;
          i = (i + 1) % RUNDE.length;
          yield* a.line(p, RUNDE[i]!.at, 0.9);
        }
        // Auf dem kürzeren Weg zurück ans Gatter; zwischen letztem und zweitem Halt liegt ein freies Stück.
        const step = i > RUNDE.length / 2 ? 1 : -1;
        while (i) yield* a.line(p, RUNDE[(i = (i + step) % RUNDE.length)]!.at);
      },
    },
    {
      id: 'wollweiden/schafweide:flicken', kind: 'helfen', node: 'zaun', room: [{ at: weide(-8.2, 12.75), face: weide(-8.2, 11.4), via: [weide(-5.6, 13)] }],
      stay: [900, 900], appeal: () => 0, pose: 'arbeit', notes: ['steckt den Zaun wieder fest', 'zieht einen Faden nach. Er ist länger als gedacht'],
    },
    {
      id: 'wollweiden/schafweide:fussel', kind: 'helfen', node: 'zaun', room: [{ at: pantoffel(-0.6, 2.7), face: pantoffel(0.05, 2.65), via: [pantoffel(2.4, 3.3), pantoffel(0, 3.7)] }],
      stay: [900, 900], appeal: () => 0, pose: 'krault', notes: ['krault Fussel hinter dem Ohr', 'sagt Fussel, dass er der beste Hund am ganzen Tisch ist'],
    },
    {
      id: 'wollweiden/schafweide:zählen', kind: 'helfen', node: 'zählen', room: [{ at: seat, face: rahmen(0.2, 0), via: [rahmen(0.2, 1.3)], lift: 0.26 }],
      stay: [900, 900], appeal: () => 0, notes: ['zählt Schafe'],
      *script(p, a) {
        const z = zählung(a.world);
        try {
          while (!a.over(p)) {
            yield* zählen(p, a, 'ist bei neun eingenickt', (n) => (z.perlen = n));
            z.perlen = 0;
            p.mood = 'staunt';
            if (!a.over(p)) yield* a.stay(p, 4, 'wacht auf und fängt von vorn an', 'sitz');
          }
        } finally {
          z.perlen = 0;
        }
      },
    },
    {
      id: 'wollweiden/schafweide:zaun', kind: 'schauen', node: 'zaun', room: [0, 1.2, -1.1].map((d) => ({ at: weide(-0.8 - d, 12.9), face: weide(-1.4 - d, 6) })),
      stay: [25, 60], hours: [7, 19], notes: ['lehnt am Zaun und kommt bis zwölf', 'sucht das Schaf, das bei Schnee nicht zu finden ist', 'wartet, dass Himbeere hüpft'],
    },
    {
      id: 'wollweiden/schafweide:mützen', kind: 'schauen', node: 'mützen', room: [{ at: weide(13.4, 17.1), face: weide(13.3, 15.4) }, { at: weide(16, 16.9), face: weide(16, 15.3) }],
      stay: [15, 40], hours: [8, 18], notes: ['findet vierzehn Bommeln und keinen, der passt', 'fragt sich, wer das alles aufhat'],
    },
  ],
};

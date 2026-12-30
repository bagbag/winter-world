import { mausImNest } from '../../sim/maus.ts';
import type { World } from '../../sim/world.ts';
import { munter } from './kante/zustand.ts';
import { between, dabei, dolly, fahrt, folge, nurMit, type Shot } from '../shots.ts';

const MESSEN = 'harzmeer/kante:messen';
/** Überall dieselbe Bretterwand unter dem Rand der Stadt */
const KANTE = { kulisse: 'kante' } as const;

/** Manchmal holt sie Krümel oder flitzt vor der Katze davon. */
const daheim = (w: World): boolean => mausImNest(w) === 1;

export const shots: readonly Shot[] = [
  // Vom Wasser her: die ganze Kante, darüber die Stadt.
  dolly('meer-kante-fern', 18, [30, 7, 134], [48, 4, 126], [44, -2, 76], [58, -2, 76], () => 1, { auftakt: true, about: 'region:harzmeer', ap: 0.3 }),
  // Bei Tag schläft sie. Dann weckt sie niemand.
  dolly('meer-maus', 11, [61, -2.7, 90], [57, -3, 87.5], [59, -3.5, 75], [58, -3.6, 75], { want: (w) => (!munter(w.hour) && daheim(w) ? 0.7 : 0), alive: daheim }, { ...KANTE, free: true, about: 'ort:nest' }),
  // Bei Nacht ist sie wach und schaut zurück.
  dolly('meer-maus-wach', 16, [52, -3.2, 88], [54.5, -3.4, 84.5], [58, -3.4, 75], [57.8, -3.5, 75], { want: (w) => (between(w, 22.5, 3.6) && daheim(w) ? 2.4 : 0), alive: daheim }, { ...KANTE, free: true, erste: 3, about: 'ort:nest', zeigt: ['ding:kantenmaus', 2] }),
  // Weiter links läge ein Schiff zwischen ihr und der Kamera. Dorthin geht sie beim Messen, darum lohnt der Flug nur, solange sie noch weit rechts ist.
  folge('meer-messen', 17, MESSEN, [6, 2.4, 11], [3, 1.7, 8], 2.4, { ...nurMit(MESSEN, 2.4, (w) => dabei(w, MESSEN).some((p) => p.x > 45), (w) => dabei(w, MESSEN).some((p) => p.x > 78)), ...KANTE, free: true, about: 'person:frau-elle' }),
  // Aufgedreht läuft der Stadtsee ein wenig aus und treibt ein Rad.
  dolly('meer-rad', 17, [84, -0.4, 93], [80, -1, 89.5], [78.4, -3, 77], [78.2, -3, 77], () => 1, { ...KANTE, free: true, about: null, zeigt: ['ding:kantenhahn'] }),
  dolly('meer-ersatzmond', 11, [-47.5, -2.6, 89], [-51, -3.2, 86.5], [-52, -3.6, 75.5], [-54.5, -3.8, 75], (w) => (between(w, 16.6, 6.4) ? 0.5 : 0), { ...KANTE, free: true, about: 'ort:ersatzlager' }),
  // Hochkant steht sie höher, sonst wäre das halbe Bild leere Zimmerdecke.
  dolly('meer-leuchtturm', 18, [106, 1.5, 230], [112, 0, 226], [124, 6, 196], [124, 7, 196], () => 1.3, { about: 'ort:leuchtturm', zeigt: ['ding:turmspitze'], hochkant: fahrt([106, 15, 237], [111, 13, 232], [124, 7, 196], [124, 7, 196]) }),
  dolly('meer-hafen', 18, [7, 1.4, 106], [2, 1.4, 98], [-2, -0.4, 84], [-3.4, 0, 84], (w) => (between(w, 7, 16.5) ? 1 : 0), { about: 'ort:hafen', zeigt: ['ding:kranwuerfel'] }),
  // Fünf Knöpfe auf einem Eis am Stiel, und einer traut sich nicht.
  dolly('meer-pinguine', 17, [-55.8, -1.5, 214.5], [-57.2, -2, 212.4], [-62.7, -3.4, 204.5], [-62.7, -3.4, 204.5], () => 1.3, { hochkant: fahrt([-52.8, -0.8, 219], [-54.6, -1.3, 216.3], [-62.5, -3.6, 204.5], [-62.5, -3.6, 204.5]), about: 'ort:eis-am-stiel', erste: 3, zeigt: ['ding:pinguine'] }),
];

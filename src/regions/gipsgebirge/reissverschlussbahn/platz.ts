import type { Source } from '../../../view/cabin/types.ts';
import { stand } from './fahrplan.ts';
import { ABTEIL, AUSWEICHE, PUNKTE, SITZE } from './masse.ts';
import { gleis } from './gleis.ts';
import { haelt, imWagen, schieber, type Platz } from './mitfahren.ts';

const bahn = gleis(PUNKTE, AUSWEICHE);
/** Letztes Abteil, an der offenen Seite und halb zu ihr gedreht: Da fährt nichts hinterher und keine Lehne steht vor dem Tal. Im mittleren Abteil fahren die Leute mit. */
const bank = SITZE.find((s) => s.at[0] < 0 && s.ry !== 0)!, platz: Platz = { abteil: 2, at: bank.at, ry: bank.ry };
/** Augen über der Sitzfläche, wie im Zug, und die Drehung zum Einstieg hin. Zum Kopfsteuern gehört hier auch der Himmel. */
const AUGE = 0.7, HINAUS = 0.72, LOOK = { side: 2.4, up: 0.6, down: 0.6 } as const;
/** Ausgestiegen steht man am Fuß der Bahnsteigtreppe und sieht zur Station zurück. */
const TREPPE = {
  tal: { x: 45.6, y: 8.9, z: -156.4, yaw: 1.05, pitch: 0.1, dist: 7 },
  berg: { x: 7.4, y: 39.7, z: -190.2, yaw: 0.95, pitch: 0.1, dist: 7 },
} as const;
/** Ab diesem Anteil vor dem Ende der Fahrt kommt die Ansage. */
const NAH = 0.14;

/** Mitfahren in Hakens Wagen. Er fährt nach seinem Tagesplan; wer sitzen bleibt, fährt wieder mit zurück. */
export const talblick = (): Source => (w, out) => {
  const p = imWagen(w.hour, platz), f = stand(w.hour), ort = haelt(w.hour), at = schieber(w.hour).at, o = bahn.ort(at + ABTEIL[2], f.seite);
  Object.assign(out, { x: p.x, y: p.y + AUGE, z: p.z, heading: p.ry + HINAUS, pitch: -o.steigung * 0.55, seated: true, way: at, look: LOOK });
  out.stop = { name: (ort ? ort === 'tal' : f.seite === 1) ? 'Talstation' : 'Bergstation', here: ort !== null, near: ort === null && (f.seite === 1 ? f.weg : 1 - f.weg) < NAH };
  if (ort) out.after = TREPPE[ort];
  else delete out.after;
  return out;
};

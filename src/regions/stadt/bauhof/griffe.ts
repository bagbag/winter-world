import { perWorld } from '../../../core/per-world.ts';
import type { World } from '../../../sim/world.ts';
import type { Griffe } from '../../contract.ts';

/** So lange hüpft ein Salzklumpen, vom Tipp bis er zerfällt, in Sekunden. */
export const KLUMPENLAUF = 4.4;
/** Wann jeder der beiden Klumpen zuletzt loskam */
export const klumpen = perWorld('stadt/bauhof/klumpen', () => [-Infinity, -Infinity]);
/** Jeder dritte Tipp schickt einen los, der gerade ruht. Hüpfen noch beide, kommt keiner dazu. */
function löst(w: World, mal: number): void {
  const k = klumpen(w), frei = k.findIndex((ab) => w.time - ab >= KLUMPENLAUF);
  if (mal % 3 === 0 && frei >= 0) k[frei] = w.time;
}

export const griffe: Griffe = {
  'ding:salzturm': {
    sekunden: 6, weit: 16, stets: löst,
    sagt: (_, { mal }) => (mal % 3 === 0 ? 'Rumpel, rumpel, plopp! Ein Riesenklumpen.' : mal % 3 === 2 ? 'Noch mehr Salz! Der Zeiger saust nach unten.' : 'Rutsch! Rosa Salz für glatte Straßen.'),
  },
  'ding:paketbeine': {
    sekunden: 6, weit: 16,
    sagt: (_, { mal }) => (mal % 3 === 0 ? 'Da kommt ja die ganze Paketfamilie!' : mal % 3 === 2 ? 'Das Paket hat Beine! Und wie es rennt.' : 'Psst! Da guckt ein Paket um die Ecke.'),
  },
};

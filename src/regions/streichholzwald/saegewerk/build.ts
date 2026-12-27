import { clamp, damp, smooth } from '../../../core/math.ts';
import type { Level, Scene } from '../../contract.ts';
import { dusk, place } from '../../place.ts';
import { between } from '../../shots.ts';
import { holzstapel, schlitten, stammlager, warnschild } from '../kleinteile.ts';
import { LAGER, WERK } from './plan.ts';
import { saegewerk } from './saegewerk.ts';
import { schublade } from './schublade.ts';

/** Sekunden je Stamm */
const TAKT = 13;
const SCHICHT = [6, 16] as const;
const offen: Level = (w) => (between(w, 5.8, 16.6) ? dusk(w) : 0);

/** Sägewerk Span mit dem Holzlager Schublade */
export const scene: Scene = {
  build: (site) => {
    const werk = place(site, saegewerk, WERK, 0, offen), lager = place(site, schublade, LAGER);
    const y = WERK[1];
    site.near(-243, 12, (g) => {
      g.at(-246, y, 12.6, 0, () => stammlager(g));
      g.at(-238.4, y, 12.9, 0, () => holzstapel(g));
      g.at(-241.1, y, 12.4, 0, () => schlitten(g));
      g.at(-250, y, 9.6, 0.2, () => warnschild(g, 'funke'));
    });
    let run = 0.3, tempo = 0;
    return {
      update: (w, dt) => {
        // Ohne Strom steht das Gatter mitten im Stamm.
        tempo = damp(tempo, between(w, ...SCHICHT) ? w.power.level[site.q]! : 0, 1.4, dt);
        run += (tempo * dt) / TAKT;
        werk.pose({ run });
        // Bis der Warenlauf K1 rechnet: Die Schicht füllt die Lade, am Abend geht die Ladung hinaus.
        const h = w.hour, fill = 0.35 + 0.5 * (smooth(SCHICHT[0], SCHICHT[1], h) - smooth(17, 20, h));
        const open = smooth(6.4, 7, h) - smooth(20, 20.6, h);
        lager.pose({ open: clamp(open), fill });
      },
    };
  },
};

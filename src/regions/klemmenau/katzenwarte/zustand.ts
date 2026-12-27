import { lerp, smooth } from '../../../core/math.ts';
import type { World } from '../../../sim/world.ts';
import type { AusguckState } from './ausguck.ts';
import type { KranState } from './fischkran.ts';
import type { GabenState } from './gaben.ts';
import { BESUCH } from './haltungen.ts';
import type { SchutzraumState } from './schutzraum.ts';
import type { TafelState } from './tafel.ts';

export type Stand = { readonly ausguck: AusguckState; readonly tafel: TafelState; readonly kran: KranState; readonly schutzraum: SchutzraumState; readonly gaben: GabenState };

/**
 * Was an der Katzenwarte gerade geschieht, allein aus der Welt. Die Simulation kennt bisher nur die Abwehr, deshalb bleibt der Fisch am Kran.
 * Ablauf: Glocke, bis sie da ist; die Türen schließen kurz vor dem Tippen und gehen auf, sobald sie sich umdreht.
 */
export function standVon(w: World): Stand {
  const t = w.events.t.katze!, s = w.time, { da, fort, schreck, dauer } = BESUCH.abwehr, wind = w.weather.wind;
  const besuch = t < 0 ? 0 : smooth(0, 2, t) * (1 - smooth(fort, dauer, t));
  const ruft = t < 0 ? 0 : smooth(0, 0.6, t) * (1 - smooth(da + 3, da + 6, t));
  return {
    ausguck: {
      // Schauseite ist die Katzenseite. Ohne Besuch sucht er langsam die Tischkante ab.
      blick: [lerp(0.6 * Math.sin(s * 0.11), 0, besuch), lerp(-0.05, -0.12, besuch)],
      läuten: ruft * Math.sin(s * 7), fahne: 1, winken: lerp(Math.sin(s * 1.7) * wind * 0.3, Math.sin(s * 3.2), besuch),
    },
    tafel: { stufe: lerp(1, 4, besuch), blinkt: besuch > 0.1 && s % 1 < 0.5 },
    kran: { fahrt: 0, los: 0, fische: 3 },
    schutzraum: { tür: t < 0 ? 1 : 1 - smooth(schreck - 3, schreck - 1.5, t) * (1 - smooth(fort, fort + 2, t)), ausguck: lerp(Math.sin(s * 0.17) * 1.4, -0.4, besuch) },
    gaben: { maus: Math.sin(s * 1.3) * Math.min(1, 0.1 + wind) },
  };
}

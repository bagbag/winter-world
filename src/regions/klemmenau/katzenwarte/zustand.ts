import { lerp, smooth } from '../../../core/math.ts';
import type { OfferId } from '../../../sim/visit.ts';
import type { World } from '../../../sim/world.ts';
import { katze, nahe } from '../dienst.ts';
import { punkt } from '../lage.ts';
import type { AusguckState } from './ausguck.ts';
import type { KranState } from './fischkran.ts';
import type { GabenState } from './gaben.ts';
import { BESUCH } from './haltungen.ts';
import { AN_DER_FAHNE, AN_DER_GLOCKE, AUSGUCK, FISCHKRAN, KORB, KURBEL, SCHUTZRAUM, amRohr, schwenk } from './lage.ts';
import type { SchutzraumState } from './schutzraum.ts';
import type { TafelState } from './tafel.ts';

export type Stand = { readonly ausguck: AusguckState; readonly tafel: TafelState; readonly kran: KranState; readonly schutzraum: SchutzraumState; readonly gaben: GabenState };

/**
 * Was an der Katzenwarte gerade geschieht, allein aus der Welt. Die Simulation kennt bisher nur die Abwehr, deshalb bleibt der Fisch am Kran.
 * Fernrohr, Glocke, Fahne und Winde bewegen sich nur, wenn jemand sie anfasst. Tafel und Türen arbeiten von selbst.
 * Ablauf: Glocke, bis sie da ist; die Türen schließen kurz vor dem Tippen und gehen auf, sobald sie sich umdreht.
 */
const TURM: OfferId = 'klemmenau/katzenwarte:ausguck', WINDE: OfferId = 'klemmenau/katzenwarte:winde';
const [TX, TZ] = punkt(SCHUTZRAUM, 0, 3.2);
/** Wer hinein- oder hinauswill, dem hält sie auf. */
const vorDerTür = (w: World): number => w.people.list.reduce((k, p) => (p.visible && p.circle.region === 'klemmenau' ? Math.max(k, 1 - smooth(1.6, 2.6, Math.hypot(p.x - TX, p.z - TZ))) : k), 0);
export function standVon(w: World): Stand {
  const t = katze(w), s = w.time, { da, fort, schreck, dauer } = BESUCH.abwehr, wind = w.weather.wind;
  const besuch = t < 0 ? 0 : smooth(0, 2, t) * (1 - smooth(fort, dauer, t));
  const oben = (at: readonly [number, number]) => nahe(w, TURM, AUSGUCK, at, undefined, KORB), ry = schwenk(s);
  const ruft = t < 0 ? 0 : smooth(0, 0.6, t) * (1 - smooth(da + 3, da + 6, t));
  return {
    ausguck: {
      // Schauseite ist die Katzenseite. Wer am Fernrohr steht, sucht langsam die Tischkante ab.
      blick: [ry * oben(amRohr(ry)), -0.05],
      läuten: ruft * Math.sin(s * 7) * oben(AN_DER_GLOCKE), fahne: 1, winken: lerp(Math.sin(s * 1.7) * wind * 0.3, Math.sin(s * 3.2), besuch * oben(AN_DER_FAHNE)),
    },
    tafel: { stufe: lerp(1, 4, besuch), blinkt: besuch > 0.1 && s % 1 < 0.5 },
    // Probehub: eine Handbreit hinauf und wieder hinunter
    kran: { fahrt: 0.07 * (1 - Math.cos(s * 0.5)) * nahe(w, WINDE, FISCHKRAN, KURBEL), los: 0, fische: 3 },
    schutzraum: { tür: t < 0 ? 1 : Math.max(vorDerTür(w), 1 - smooth(schreck - 3, schreck - 1.5, t) * (1 - smooth(fort, fort + 2, t))), ausguck: lerp(Math.sin(s * 0.17) * 1.4, -0.4, besuch) },
    gaben: { maus: Math.sin(s * 1.3) * Math.min(1, 0.1 + wind) },
  };
}

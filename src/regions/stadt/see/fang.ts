import { smooth } from '../../../core/math.ts';
import type { Tipp } from '../../../sim/griffe.ts';

/*
 * Was an Ansgars Schnur hängt: ein Stiefel, der zweite dazu, dann ein Fisch. Der Fisch darf wieder schwimmen,
 * und die Stiefel hüpfen ihm nach. Alles folgt allein aus den Tipps und der Weltzeit, Bild und Ton rechnen also dasselbe.
 */
export type Fang = 'links' | 'rechts' | 'fisch';
/** Was auf den wievielten Tipp folgt */
export const fang = (nr: number): Fang => (['links', 'rechts', 'fisch'] as const)[(nr - 1) % 3]!;
/** Sekunden ab dem Tipp: Der Fang kommt aus dem Wasser, der Stiefel wird losgelassen und steht, der Fisch taucht ein. */
export const HERAUS = 0.55, LOS = 2.05, STEHT = 2.35, ZURÜCK = 3;
/** Die Stiefel brechen kurz nach dem Fisch auf, der rechte ein wenig später. */
export const NACH = 3.3, VERSETZT = 0.22;
/** Vier Hüpfer bis ins Eisloch */
export const HÜPFER = 4, JE = 0.38, HEIM = HÜPFER * JE;
/** So lange zählt die Angel mit. Kommt kein Fisch, gehen die Stiefel von selbst, bevor sie es vergisst. */
export const MERKT = 16, WARTET = MERKT - HEIM - VERSETZT - 0.9;

/** Wann der Stiefel aus Tipp `i` heimgeht */
export function heim(tipps: readonly Tipp[], i: number): number {
  const spät = fang(tipps[i]!.nr) === 'rechts' ? VERSETZT : 0;
  for (let k = i; ; k++) {
    const hier = tipps[k]!, danach = tipps[k + 1];
    if (fang(hier.nr) === 'fisch') return hier.zeit + NACH + spät;
    if (!danach || danach.zeit - hier.zeit > WARTET) return hier.zeit + WARTET + spät;
  }
}
/** Wann es im Eisloch spritzt, der Reihe nach */
export const platscht = (tipps: readonly Tipp[]): number[] =>
  tipps.flatMap(({ zeit, nr }, i) => [zeit + HERAUS, fang(nr) === 'fisch' ? zeit + ZURÜCK : heim(tipps, i) + HEIM]).sort((a, b) => a - b);

/** Stellung der Rute: Drehung und Neigung in rad, Biegung der Spitze, Länge der Schnur */
export type Rute = { readonly dreh: number; readonly heb: number; readonly bieg: number; readonly lang: number };
export const RUHT: Rute = { dreh: 0, heb: 0, bieg: 0, lang: 1.32 };
const KURZ = 0.36;
/** `s` Sekunden nach dem Tipp */
function zieht(s: number, was: Fang, ruhig: boolean): Rute {
  const ruck = smooth(0, 0.12, s) * (1 - smooth(0.6, 1.1, s)), zittert = ruhig ? 0 : 0.12 * Math.sin(s * 34);
  const rauf = smooth(HERAUS, 1.05, s), schwer = rauf * (1 - smooth(LOS, LOS + 0.15, s)), wippt = ruhig ? 0 : 0.05 * Math.sin(s * 9);
  if (was === 'fisch') {
    const rein = smooth(2.5, ZURÜCK, s);
    return { dreh: 0, heb: 0.45 * rauf * (1 - rein) - 0.16 * ruck, bieg: ruck * (0.6 + zittert) + schwer * (1 - rein) * (0.18 + wippt), lang: RUHT.lang + (KURZ - RUHT.lang) * rauf * (1 - rein) + 0.25 * ruck * (1 - rauf) };
  }
  const hin = smooth(1.3, 1.95, s), her = smooth(2.35, 2.95, s);
  return {
    dreh: 1.52 * (hin - her), heb: 0.45 * rauf * (1 - hin) - 0.16 * ruck, bieg: ruck * (0.6 + zittert) + schwer * (0.18 + wippt),
    lang: RUHT.lang + (KURZ - RUHT.lang) * rauf * (1 - smooth(2.9, 3.3, s)) + 0.25 * ruck * (1 - rauf),
  };
}
/** Jeder Tipp übernimmt die Rute weich da, wo sie gerade ist. */
export function rute(tipps: readonly Tipp[], t: number, ruhig: boolean): Rute {
  let r = RUHT;
  for (const { zeit, nr } of tipps) {
    if (zeit > t) break;
    const n = zieht(t - zeit, fang(nr), ruhig), k = smooth(0, 0.3, t - zeit);
    r = { dreh: r.dreh + (n.dreh - r.dreh) * k, heb: r.heb + (n.heb - r.heb) * k, bieg: r.bieg + (n.bieg - r.bieg) * k, lang: r.lang + (n.lang - r.lang) * k };
  }
  return r;
}

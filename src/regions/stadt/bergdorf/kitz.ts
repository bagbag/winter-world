import { clamp, smooth } from '../../../core/math.ts';
import type { Tipp } from '../../../sim/griffe.ts';
import type { V3 } from '../../model.ts';

/*
 * Wie die Ziegen aufs Dach kommen: Wer sie antippt, sieht es beim Kitz. Erst macht es Luftsprünge, dann springt es auf den
 * Sonnenschirm der Terrasse und von dort aufs Dach der Alm. Alles folgt allein aus den Tipps und der Weltzeit.
 */
export type Orte = { readonly boden: V3; readonly kante: V3; readonly schirm: V3; readonly first: V3; readonly dach: V3 };
type Ort = keyof Orte;
type Sprung = { readonly nach: Ort; readonly hoch: number; readonly dauer: number; /** ganze Drehungen */ readonly dreht?: number };
const s = (nach: Ort, hoch: number, dauer: number, dreht = 0): Sprung => ({ nach, hoch, dauer, dreht });

const RUNTER: readonly Sprung[] = [s('kante', 0.7, 0.6), s('boden', 0.5, 0.45)];
const WEGE = {
  luft: [s('boden', 1, 0.6, 1), s('boden', 1.35, 0.7, -1)],
  schirm: [s('kante', 0.6, 0.45), s('schirm', 1.3, 0.75)],
  dach: [s('schirm', 0.8, 0.5), s('schirm', 1.3, 0.65, 1), s('first', 1.5, 0.8), s('dach', 0.6, 0.5)],
  zurück: [s('first', 0.6, 0.5), s('schirm', 1.2, 0.8), ...RUNTER],
} as const satisfies Record<string, readonly Sprung[]>;
export type Weg = keyof typeof WEGE;
/** Was auf den wievielten Tipp folgt */
export const weg = (nr: number): Weg => (['luft', 'schirm', 'dach', 'zurück'] as const)[(nr - 1) % 4]!;
const ENDE: Record<Weg, Ort> = { luft: 'boden', schirm: 'schirm', dach: 'dach', zurück: 'boden' };
const HEIM: Partial<Record<Ort, readonly Sprung[]>> = { schirm: RUNTER, dach: WEGE.zurück };

/** Nachts liegen alle im Stall. */
export const nacht = (hour: number): boolean => hour < 7 || hour > 19;
/** So lange duckt es sich vor dem ersten Sprung. */
export const DUCKT = 0.2;
/** Wann es auf dem Weg jeweils aufkommt, Sekunden ab dem Tipp */
export const landet = (w: Weg): readonly { readonly ort: Ort; readonly t: number }[] => {
  let t = DUCKT;
  return WEGE[w].map((q) => ({ ort: q.nach, t: (t += q.dauer) }));
};
/** So lange zählen die Ziegen mit. Rechtzeitig vorher springt das Kitz von selbst nach Hause. */
export const MERKT = 16, BLEIBT = 12;
/** Im Abstand von so vielen Sekunden meckert eine nach der anderen, das Kitz zuerst. */
export const REIHUM = 0.38;

export type Kitz = {
  readonly at: V3; /** Blickrichtung, solange es springt */ readonly ry: number | null;
  /** 0…1 im Sprung, sonst -1 */ readonly flug: number;
  /** Sekunden seit der letzten Landung und wo */ readonly steht: number; readonly ort: Ort;
};
/** Stand zur Zeit `t`. `los` ist die Stelle, an der es beim ersten Tipp gerade war. */
export function kitz(tipps: readonly Tipp[], t: number, orte: Orte, los: V3, ruhig: boolean): Kitz {
  let at = los, ort: Ort = 'boden', steht = Infinity, ry: number | null = null, schwebt = false;
  /** Springt ab `ab` den Weg entlang, höchstens bis `bis`. Liefert den Stand, wenn er dort noch in der Luft ist. */
  const geht = (sprünge: readonly Sprung[], ab: number, bis: number): Kitz | null => {
    let zeit = ab;
    for (const q of sprünge) {
      const ziel = orte[q.nach], von = at;
      if (bis <= zeit) return null;
      const dx = ziel[0] - von[0], dz = ziel[2] - von[2], weit = Math.hypot(dx, dz), blick: number | null = weit > 0.3 ? Math.atan2(dx, dz) : ry, u = (bis - zeit) / q.dauer;
      if (u < 1) {
        const da: V3 = [von[0] + dx * u, von[1] + (ziel[1] - von[1]) * u + 4 * q.hoch * (ruhig && !weit ? 0.4 : 1) * u * (1 - u), von[2] + dz * u];
        at = da; ort = q.nach; ry = blick;
        return { at, ry: (blick ?? 0) + (ruhig ? 0 : (q.dreht ?? 0) * Math.PI * 2 * smooth(0, 1, u)), flug: u, steht: -1, ort };
      }
      at = ziel; ort = q.nach; ry = blick; zeit += q.dauer; steht = bis - zeit;
    }
    return null;
  };
  for (let i = 0; i < tipps.length; i++) {
    const { zeit, nr } = tipps[i]!, bis = Math.min(t, tipps[i + 1]?.zeit ?? t);
    if (zeit > t) break;
    // Mitten im Sprung springt es ohne Anlauf weiter.
    const w = weg(nr), luft = geht(WEGE[w], zeit + (schwebt ? 0 : DUCKT), bis), heim = HEIM[ENDE[w]];
    if (luft && bis === t) return luft;
    const zuhaus = !luft && heim && bis > zeit + BLEIBT ? geht(heim, zeit + BLEIBT, bis) : null;
    if (zuhaus && bis === t) return zuhaus;
    schwebt = !!(luft ?? zuhaus) || (schwebt && bis === zeit);
    if (schwebt) steht = 0;
    else if (bis < t && steht < Infinity) steht += t - bis;
  }
  return { at, ry, flug: -1, steht, ort };
}
/** Zwei Sprünge auf der Stelle beim Meckern, 0…1 */
export const springt = (tipps: readonly Tipp[], t: number, platz: number): number =>
  tipps.reduce((m, q) => { const u = (t - q.zeit - platz * REIHUM) / 0.5; return u > 0 && u < 2 ? Math.max(m, 4 * (u % 1) * (1 - (u % 1)) * (u < 1 ? 1 : 0.6)) : m; }, 0);
/** Abstand in der Reihe. Nachts, beim dritten Mal, reden alle durcheinander. */
export const abstand = (nr: number, nachts: boolean): number => (nachts && nr % 3 === 0 ? 0.08 : REIHUM);
/** Wie laut eine Ziege gerade meckert, 0…1. `platz` ist ihr Platz in der Reihe. */
export const ruft = (tipps: readonly Tipp[], t: number, platz: number, nachts: boolean): number =>
  tipps.reduce((m, q) => { const u = (t - q.zeit - platz * abstand(q.nr, nachts)) / 0.8; return u > 0 && u < 1 ? Math.max(m, clamp(Math.sin(u * Math.PI) * 1.4)) : m; }, 0);

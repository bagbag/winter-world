import type { ThingId } from '../../../contract.ts';
import { smooth } from '../../../core/math.ts';
import { perWorld } from '../../../core/per-world.ts';
import { griff } from '../../../sim/griffe.ts';
import type { World } from '../../../sim/world.ts';

/*
 * Vier Kronkorken am Verteiler, vier Kamine, vier Töne: C, D, E und G. Damit lässt sich „Jingle Bells“ spielen,
 * und wer alle vier weckt, bekommt es vorgespielt. Ohne three, denn Bild und Ton lesen beide hier.
 */
export type Rad = 'gelb' | 'blau' | 'rot' | 'petrol';
/** In der Reihenfolge der Töne. `teil` ist die Nummer des Rads am Verteiler. */
export const RÄDER: readonly { readonly rad: Rad; readonly teil: number; readonly midi: number }[] = [
  { rad: 'gelb', teil: 3, midi: 72 }, { rad: 'blau', teil: 1, midi: 74 }, { rad: 'rot', teil: 0, midi: 76 }, { rad: 'petrol', teil: 2, midi: 79 },
];
export const ding = (r: Rad): ThingId => `ding:kronkorken-${r}`;
export const SEKUNDEN = 12;
/** Erst duckt er sich, dann bläst er. */
export const HOLT = 0.1;
/** Schluckauf beim dritten Mal: So folgen die kleinen Ringe aufeinander. */
export const HICKS = [0, 0.34, 0.68] as const;

const SCHLAG = 0.3, VOR = 1.3;
/** Ton (Nummer in RÄDER) und Schlag */
const LIED: readonly (readonly [ton: number, schlag: number])[] = [[2, 0], [2, 1], [2, 2], [2, 4], [2, 5], [2, 6], [2, 8], [3, 9], [0, 10], [1, 11.5], [2, 12]];
const DAUER = VOR + 16 * SCHLAG;
/** Sekunden nach dem vierten Rad, in denen der Kamin mit dieser Nummer bläst */
export const einsatz = (i: number): readonly number[] => LIED.filter(([ton]) => ton === i).map(([, s]) => VOR + s * SCHLAG);

const buch = perWorld('glutwinkel/kronkorken', () => ({ zeit: -Infinity }));
/** Läuft beim Wecken eines Rads: Sind nun alle vier wach, spielen sie. Ein Lied, das schon läuft, fängt nicht noch einmal an. */
export function weckt(w: World): void {
  if (lied(w) === null && RÄDER.every(({ rad }) => griff(w, ding(rad)).mal > 0)) buch(w).zeit = w.time;
}
/** Sekunden seit dem vierten Rad, solange das Lied dauert, sonst null */
export function lied(w: World): number | null {
  const t = w.time - buch(w).zeit;
  return t >= 0 && t < DAUER + 2 ? t : null;
}
export const wach = (w: World): number => RÄDER.filter(({ rad }) => griff(w, ding(rad)).mal > 0).length;

export type Stoß = { /** Sekunden, seit er dafür Luft holt */ readonly t: number; readonly kraft: number };
export type Kamin = {
  /** Die jüngsten Stöße, der letzte zuletzt */ readonly stöße: readonly Stoß[];
  /** Zusätzliche Drehung des Kronkorkens in rad, am Ende stets volle Runden */ readonly dreh: number;
  /** 0…1: So weit sind die Augen offen. Sie bleiben es, solange sein Rad zählt: So sieht man, wer noch schläft. */ readonly wach: number;
  /** Wiegen im Takt, -1…1 */ readonly wiegt: number;
};
/** Was der Kamin mit dieser Nummer gerade tut */
export function kamin(w: World, i: number): Kamin {
  const { tipps } = griff(w, ding(RÄDER[i]!.rad)), l = lied(w), stöße: Stoß[] = [];
  for (const q of tipps) for (const h of q.nr % 3 ? [0] : HICKS) stöße.push({ t: w.time - q.zeit - h, kraft: q.nr % 3 === 0 ? 0.62 : q.nr % 3 === 2 ? 1.35 : 1 });
  if (l !== null) for (const e of einsatz(i)) stöße.push({ t: l - e + HOLT, kraft: 0.9 });
  const da = stöße.filter((s) => s.t >= 0 && s.t < 3).sort((a, b) => b.t - a.t);
  // Bei jedem Tipp genau eine Runde, sonst spränge der Stern auf dem Korken am Ende zurück.
  const dreh = tipps.reduce((s, q) => s + Math.PI * 2 * smooth(0, 1.3, w.time - q.zeit), 0);
  const letzter = tipps.at(-1), offen = letzter ? smooth(0, 0.18, w.time - tipps[0]!.zeit) * (1 - smooth(SEKUNDEN - 0.3, SEKUNDEN, w.time - letzter.zeit)) : 0;
  const spielt = l === null ? 0 : smooth(0.3, 0.8, l) * (1 - smooth(DAUER, DAUER + 1.2, l));
  return { stöße: da, dreh, wach: Math.max(offen, spielt), wiegt: l === null ? 0 : spielt * Math.sin(((l - VOR) / SCHLAG / 2) * Math.PI) };
}

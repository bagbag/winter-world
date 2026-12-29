import { TAU, clamp, lerp, smooth } from '../../../core/math.ts';
import { bühne, type Auftritt } from '../auftritte.ts';

/*
 * Die Gartenzwerge bewegen sich nur, wenn niemand hinschaut. Jeder Tipp ertappt sie: ein Gewusel, dann steht alles still, nur anders als zuvor.
 * Erst drehen sich alle zu dem um, der tippt. Dann stehen sie als Pyramide. Zuletzt als Polonaise, aber der Letzte hat das Halt überhört und tippelt
 * dem Vordermann in den Rücken: Alle fallen um wie Dominosteine. Ohne three. Orte gelten im Garten (Mitte 26 | 70,6).
 */
export const GARTEN = [26, 70.6] as const;
/** Mitte der Versammlung, der Rednerpilz */
export const RED = [0.55, 0.1] as const;
/** Sitze in drei Halbkreisen */
export type Sitz = readonly [x: number, z: number, ry: number];
export const SITZE: readonly Sitz[] = [[1.5, 5, 0.75], [2.25, 7, 0.95], [2.95, 6, 0.8]].flatMap(([r, n, w], k) => Array.from({ length: n! }, (_, i) => {
  const a = (i / (n! - 1) - 0.5) * 2 * w! + (k === 2 ? 0.05 : 0);
  return [RED[0] + Math.sin(a) * r! * 0.98 - 0.05, RED[1] + Math.cos(a) * r!, a + Math.PI] as const;
}));
/** Der Platz des Siebten bleibt leer. Nummer 16 schläft. */
export const LEER = 8, SCHLÄFER = 16;
/** Oberkante des Hockers */
export const hocker = (i: number): number => 0.1 + Math.floor(i / 5) * 0.03;
/** Wer eine Stimmkarte hat */
export const stimmt = (i: number): boolean => i % 3 !== 1 && i !== SCHLÄFER;

/** Ab hier darf der nächste Tipp sie wieder aufscheuchen; so lange halten sie sonst still. */
const FREI = [1.2, 1.4, 5.4] as const, STILL = [6, 6.5, 5.4] as const, HEIM = 0.8;
export const ZWERGE = bühne('ding:gartenzwerge', ({ stufe }) => FREI[stufe]);
export const SEKUNDEN = 13;
/** So lange wuseln sie. Danach tippelt der Letzte weiter, stößt an, und Zwerg für Zwerg fällt. */
export const GEWUSEL = 0.75, TIPPELT = 1.15, STÖSST = 2, JE = 0.075;
/** Zwischen dem ersten und dem zweiten Halbkreis ist ein Ring frei. */
const RING = 1.87;

export type Stand = { readonly x: number; readonly y: number; readonly z: number; readonly ry: number; /** nach vorn gekippt */ readonly rx: number; readonly rz: number; /** hebt die Karte */ readonly karte: boolean };
type Pol = Omit<Stand, 'x' | 'z'> & { /** Winkel und Abstand um den Redner, 0 nach vorn */ readonly a: number; readonly r: number };
const polar = (x: number, z: number): { a: number; r: number } => ({ a: Math.atan2(x - RED[0], z - RED[1]), r: Math.hypot(x - RED[0], z - RED[1]) });
const dreh = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
/** Alle siebzehn, von links nach rechts. So kreuzt im Gewusel kaum jemand den anderen. */
export const REIHE: readonly number[] = SITZE.map((_, i) => i).filter((i) => i !== LEER).sort((p, q) => polar(SITZE[p]![0], SITZE[p]![1]).a - polar(SITZE[q]![0], SITZE[q]![1]).a || p - q);
/** Pyramide aus fünf Reihen. Die beiden Äußersten bleiben sitzen und werten. */
const PYRAMIDE: ReadonlyMap<number, { readonly a: number; readonly y: number }> = (() => {
  const platz = [5, 4, 3, 2, 1].flatMap((n, reihe) => Array.from({ length: n }, (_, i) => ({ a: (i - (n - 1) / 2) * 0.25, y: reihe * 0.425 }))).sort((p, q) => p.a - q.a || p.y - q.y);
  return new Map(platz.map((p, k) => [REIHE[k + 1]!, p]));
})();
const sitzt = (i: number, abstimmung: boolean): Pol => { const [x, z, ry] = SITZE[i]!; return { ...polar(x, z), y: hocker(i), ry, rx: 0, rz: 0, karte: abstimmung && stimmt(i) }; };

/** Kippwinkel nach dem Stoß, `t` Sekunden danach: fällt schneller und schneller, federt einmal nach. */
const fällt = (t: number, bis: number): number => (t <= 0 ? 0 : t < 0.3 ? bis * (t / 0.3) ** 2 : bis - 0.16 * Math.exp(-(t - 0.3) * 7) * Math.abs(Math.sin((t - 0.3) * 13)));
function bild(i: number, { stufe, von }: Auftritt, t: number, ruhig: boolean): Pol {
  const platz = sitzt(i, false), [x, z] = SITZE[i]!;
  const [vx, vz] = von ? [von[0] - GARTEN[0], von[1] - GARTEN[1]] : [RED[0], 14];
  if (stufe === 0) {
    // Der Schläfer merkt es als Letzter und dreht sich erst um, wenn alle schon stehen.
    const zu = Math.atan2(vx - x, vz - z), spät = i === SCHLÄFER ? smooth(1.9, 2.15, t) : 1;
    return { ...platz, y: platz.y + (i === SCHLÄFER && !ruhig ? 0.14 * Math.sin(clamp((t - 1.9) / 0.25) * Math.PI) : 0), ry: platz.ry + dreh(zu - platz.ry) * spät, karte: stimmt(i) };
  }
  if (stufe === 1) {
    const p = PYRAMIDE.get(i);
    if (!p) return { ...platz, ry: platz.ry + dreh(Math.atan2(vx - x, vz - z) - platz.ry), karte: stimmt(i) };
    // Ganz oben wackelt es, sonst nirgends.
    return { a: p.a, r: RING, y: p.y, ry: p.a, rx: 0, rz: p.y > 1.6 ? (ruhig ? 0.05 : 0.16) * Math.sin((t - GEWUSEL) * 6) * smooth(GEWUSEL, 1.2, t) * (0.35 + 0.65 * Math.exp(-(t - 1) * 0.5)) : 0, karte: false };
  }
  // Schlange im Halbrund hinter dem Pilz herum, alle schauen nach links. Platz 0 ist der Letzte.
  const k = REIHE.length - 1 - REIHE.indexOf(i), geht = k ? 1 : smooth(TIPPELT, STÖSST, t), a = 2.72 - k * 0.255 + (k ? 0 : 0.26 * (1 - geht)), stoß = t - STÖSST - k * JE;
  const kippt = fällt(stoß, ruhig ? 0.3 : k === REIHE.length - 1 ? 1.42 : 0.92);
  return { a, r: RING, y: 0.12 * Math.sin(kippt) + (k || ruhig ? 0 : 0.035 * Math.abs(Math.sin((t - TIPPELT) * 14)) * (t > TIPPELT && t < STÖSST ? 1 : 0)), ry: Math.atan2(-Math.cos(a), Math.sin(a)), rx: kippt, rz: 0, karte: false };
}
const misch = (p: Pol, q: Pol, k: number): Pol => ({
  a: lerp(p.a, q.a, k), r: lerp(p.r, q.r, k), y: lerp(p.y, q.y, k), ry: p.ry + dreh(q.ry - p.ry) * k, rx: lerp(p.rx, q.rx, k), rz: lerp(p.rz, q.rz, k), karte: (k < 0.5 ? p : q).karte,
});
/** Hüpfen und eine Drehung im Gewusel, u von 0 bis 1 */
const wusel = (p: Pol, i: number, u: number, ruhig: boolean): Pol => (u <= 0 || u >= 1 || ruhig ? p : { ...p, y: p.y + 0.2 * Math.abs(Math.sin(u * Math.PI * 2)) + 0.12 * Math.sin(u * Math.PI), ry: p.ry + (i % 2 ? 1 : -1) * TAU * smooth(0, 1, u) });
/** `n`: so viele der Auftritte haben schon begonnen */
function lage(i: number, folge: readonly Auftritt[], n: number, jetzt: number, abstimmung: boolean, ruhig: boolean): Pol {
  const heim = sitzt(i, abstimmung), akt = folge[n - 1];
  if (!akt) return heim;
  const t = jetzt - akt.ab, spät = (i % 5) * 0.03, hin = clamp((t - spät) / (GEWUSEL - 0.13)), her = clamp((t - STILL[akt.stufe] - spät) / (HEIM - 0.13));
  if (her >= 1) return heim;
  const da = bild(i, akt, t, ruhig), an = hin < 1 ? wusel(misch(lage(i, folge, n - 1, akt.ab, abstimmung, ruhig), da, smooth(0, 1, hin)), i, hin, ruhig) : da;
  return her > 0 ? wusel(misch(an, heim, smooth(0, 1, her)), i, her, ruhig) : an;
}
/** Wo Zwerg `i` steht. `abstimmung`: Heute heben sie die Karten auch in Ruhe. */
export function stand(i: number, folge: readonly Auftritt[], jetzt: number, abstimmung: boolean, ruhig = false): Stand {
  const { a, r, ...rest } = lage(i, folge, folge.filter((f) => f.ab <= jetzt).length, jetzt, abstimmung, ruhig);
  return { ...rest, x: RED[0] + Math.sin(a) * r, z: RED[1] + Math.cos(a) * r };
}
/** Schneewolken: Sekunden seit Beginn eines Auftritts, Ort im Garten, wie viele */
export const staub = ({ stufe }: Auftritt): readonly (readonly [t: number, x: number, z: number, n: number])[] => {
  const wolke = [-1.2, -0.4, 0.4, 1.2].flatMap((a) => [[0.12, RED[0] + Math.sin(a) * RING, RED[1] + Math.cos(a) * RING, 4], [0.45, RED[0] + Math.sin(a + 0.3) * RING, RED[1] + Math.cos(a + 0.3) * RING, 3]] as const);
  const vorn = 2.72 - 16 * 0.255;
  return stufe === 2 ? [...wolke, [STÖSST + 16 * JE + 0.3, RED[0] + Math.sin(vorn) * RING - 0.15, RED[1] + Math.cos(vorn) * RING - 0.45, 6]] : wolke;
};

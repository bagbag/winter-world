import { TAU, clamp, lerp, smooth } from '../../core/math.ts';
import { kurve, mische, regung, welle, type Blatt, type Figurbild, type P, type Stift } from './stift.ts';

/* Dem Schaf fällt ein Sternchen auf die Nase. Es holt tief Luft und niest: Da fliegt die ganze Wolle davon, steht kurz als Sternenstaub in der Luft und kommt mit einem Plopp zurück. */
const M: P = [-0.2, 0.06], LOCKEN = 9;
/** Wolle: neun Locken rundum. Geschoren ist darunter nur ein schmaler Bauch. */
const locken = (rx: number, ry: number, tief: number): P[] => Array.from({ length: LOCKEN * 3 }, (_, i) => {
  const a = ((i + 0.5) / (LOCKEN * 3)) * TAU, r = i % 3 ? 1 + tief * 0.45 : 1 - tief;
  return [M[0] + Math.sin(a) * rx * r, M[1] + Math.cos(a) * ry * r];
});
const WOLLE = locken(0.62, 0.48, 0.13), NACKT = locken(0.42, 0.2, 0).map(([x, y]): P => [x, y - 0.06]);
const TAL = new Set(Array.from({ length: LOCKEN }, (_, i) => i * 3));
const KOPF: readonly P[] = [[0.38, 0.46], [0.55, 0.53], [0.7, 0.45], [0.82, 0.24], [0.9, 0.1], [0.82, -0.02], [0.64, 0.02], [0.45, 0.14], [0.34, 0.3]];
const OHR: readonly P[] = [[0.42, 0.42], [0.28, 0.4], [0.17, 0.26], [0.2, 0.2], [0.34, 0.27]];
const SCHOPF: readonly P[] = [[0.36, 0.45], [0.33, 0.58], [0.45, 0.6], [0.5, 0.69], [0.6, 0.61], [0.68, 0.55], [0.62, 0.48]];
const HALS: P = [0.36, 0.2];
const bein = (x: number): P[] => [[x - 0.07, -0.3], [x - 0.065, -0.76], [x, -0.79], [x + 0.065, -0.76], [x + 0.07, -0.3]];
const BEINE = [-0.5, 0.06] as const;
/** Sterne: rechts unten, links und oben in der Wolle, Nase, zwei Hufe */
const TIPP = [11, 20, 25] as const, NASE = 4;
/** Luft holen, noch einmal, Niesen, Plopp */
const AKT = { kommt: 1.7, sitzt: 2.7, luft: [3, 3.7], tief: [3.9, 4.9], niest: 5, plopp: 7.1, ende: 9 } as const;
const netze = { wolle: { eck: null as readonly number[][] | null }, kopf: { eck: null as readonly number[][] | null } };

const niest = (zeit: number): number => regung(zeit, 21.1, 2, 16), blinzelt = (zeit: number): number => regung(zeit, 8.7, 0.36, 6);
const HUFE = BEINE.map((x): P => [x, -0.79]);
const RUHE: readonly P[] = [...TIPP.map((i) => WOLLE[i]!), KOPF[NASE]!, ...HUFE];

type Lage = { /** 0 … 1: Die Wolle ist fort */ readonly nackt: number; /** Aufgeplustert */ readonly luft: number; /** Kopf: > 0 zurück in den Nacken */ readonly nick: number; readonly lid: number; readonly staunt: number; readonly mund: number };
function lage(b: Blatt): Lage {
  const { lebt: t, zeit, calm } = b;
  if (t < 0) return { nackt: 0, luft: 0, nick: 0, lid: 0, staunt: 0, mund: 0 };
  if (t === Infinity) {
    const n = calm ? -1 : niest(zeit), z = blinzelt(zeit);
    return { nackt: 0, luft: n < 0 ? 0 : 0.4 * welle(n, 0, 0.6, 0.62, 0.72), nick: n < 0 ? 0 : 0.35 * welle(n, 0, 0.6, 0.6, 0.7) - 0.4 * welle(n, 0.62, 0.72, 0.9, 1.6), lid: Math.max(n < 0 ? 0 : welle(n, 0.2, 0.5, 1, 1.4), z < 0 ? 0 : Math.sin((z / 0.36) * Math.PI)), staunt: 0, mund: 0 };
  }
  const { luft, tief, niest: N, plopp } = AKT, z = regung(zeit, 4.1, 0.24, 0), k = calm ? 0.4 : 1;
  return {
    nackt: calm ? welle(t, N, N + 0.8, plopp, plopp + 0.8) : welle(t, N, N + 0.12, plopp, plopp + 0.14),
    // Zurück ist die Wolle erst zu dick und federt aus.
    luft: 0.35 * welle(t, luft[0], luft[1], luft[1], tief[0]) + welle(t, tief[0], tief[1], N, N + 0.1) + (t > plopp && !calm ? Math.exp(-(t - plopp) * 3.4) * Math.cos((t - plopp) * 13) * 0.8 : 0),
    nick: k * (0.2 * welle(t, luft[0], luft[1], luft[1], tief[0]) + 0.62 * welle(t, tief[0], tief[1], N, N + 0.07) - 0.75 * welle(t, N, N + 0.08, N + 0.35, N + 0.9)) - 0.3 * welle(t, 6, 6.35, 6.9, plopp),
    lid: Math.max(welle(t, tief[0], tief[1] - 0.4, N + 0.35, N + 0.6), welle(t, luft[0], luft[1], luft[1], tief[0]) * 0.7, z < 0 ? 0 : Math.sin((z / 0.24) * Math.PI), smooth(8, 8.4, t) * (1 - smooth(AKT.ende, AKT.ende + 0.5, t))),
    staunt: welle(t, N + 0.6, N + 0.8, plopp, plopp + 0.3), mund: welle(t, 7.7, 7.8, 8.2, 8.4) + welle(t, tief[0], tief[1], N + 0.3, N + 0.5),
  };
}
function male(s: Stift, b: Blatt): readonly P[] {
  const { lebt: t, zeit, calm, wach } = b, l = lage(b), oben = t === Infinity, g = 1 + l.luft * 0.16;
  const wolle = mische(WOLLE, NACKT, l.nackt).map(([x, y]): P => [M[0] + (x - M[0]) * g, M[1] + (y - M[1]) * g]), fein = kurve(wolle, true, TAL);
  const c = Math.cos(l.nick), q = Math.sin(l.nick), dreht = ([x, y]: P): P => [HALS[0] + (x - HALS[0]) * c - (y - HALS[1]) * q, HALS[1] + (x - HALS[0]) * q + (y - HALS[1]) * c];
  const kopf = KOPF.map(dreht), kopfFein = kurve(kopf, true), mitte = dreht([0.62, 0.24]);
  /** Was hinter dem Kopf liegt, sieht man nicht. */
  const verdeckt = ([x, y]: P): boolean => { const dx = x - mitte[0], dy = y - mitte[1], u = dx * c + dy * q, v = dy * c - dx * q; return ((u + v * 0.5) / 0.3) ** 2 + (v / 0.25) ** 2 < 1; };
  s.fläche(fein, wach, l.nackt ? undefined : netze.wolle);
  s.fläche(kopfFein, wach * 0.8, netze.kopf);
  s.wächst(fein, true, TIPP.map((p, i) => [p, i]), b, { weg: verdeckt });
  s.wächst(kopfFein, true, [[NASE, 3]], b);
  // Die Beine reichen bis an den Bauch, auch wenn er schmal ist.
  BEINE.forEach((x, i) => s.wächst(kurve(bein(x).map(([u, v]): P => [u + l.nackt * (v > -0.5 ? -0.3 * (x + 0.2) : 0), v > -0.5 ? v + l.nackt * 0.16 : v]), false, new Set([1, 3])), false, [[2, 4 + i]], b, { breit: s.dick * 0.9 }));
  if (l.nackt) for (const [u, v] of [[[0.06, 0.13], [0.42, 0.33]], [[0.17, 0.05], [0.5, 0.1]]] as const) s.strich(u, dreht(v), s.dick, l.nackt * 0.95, l.nackt * 0.95);
  if (wach) {
    s.zug(kurve(OHR.map(([x, y]): P => dreht([x + l.staunt * 0.02, y + l.staunt * 0.16 * (0.42 - x) * 4])), true), s.dick * 0.8, () => wach * 0.9, true);
    s.zug(kurve(SCHOPF.map(dreht), false, new Set([2, 4])), s.dick * 0.8, () => wach * 0.9 * (1 - l.nackt));
    for (const [x, y, r] of [[0.56, 0.31, 0.1], [0.72, 0.28, 0.09]] as const) s.auge(dreht([x, y]), r * (1 + l.staunt * 0.45), l.lid, wach, [1.2, 2, 2.6]);
    const [mx, my] = dreht([0.76, 0.1]), kaut = oben || calm || t > 2.6 ? 0 : Math.sin(zeit * 9) * 0.012;
    if (l.mund > 0.1) s.zug(kurve([[mx - 0.05, my], [mx, my + 0.03], [mx + 0.05, my], [mx, my - 0.09 * l.mund]], true), 0.018, () => wach * 0.9, true);
    else s.bogen([mx + kaut, my], 0.06, l.staunt ? 0.012 : -0.04, wach * 0.9, 0.018);
  }
  const nase = dreht(KOPF[NASE]!), n = oben ? niest(zeit) - 0.65 : t - AKT.niest;
  if (oben) { if (!calm) s.schwung(nase, [1, -0.15], 0.6, 1, 10, n / 1.3, 1, 0.05); }
  else if (t > 0) staub(s, t, n, nase, calm);
  return [...TIPP.map((i) => wolle[i]!), nase, ...HUFE];
}
/** Das Sternchen, das kitzelt, der große Nieser und die Wolle, die als Staub in der Luft steht */
function staub(s: Stift, t: number, n: number, nase: P, calm: boolean): void {
  const k = clamp((t - AKT.kommt) / (AKT.sitzt - AKT.kommt));
  if (t > AKT.kommt && n < 0) s.stern([nase[0] + 0.02 + (1 - k) * (0.12 + 0.16 * Math.sin(k * 9)), nase[1] + 0.07 + (1 - k) * 0.85], 0.1, smooth(0, 0.2, k));
  s.schwung(nase, [1, 0.05], 1.5, 1.5, 26, n / (calm ? 2.6 : 1.7), 1.3, 0.25);
  const f = t - AKT.niest, zurück = smooth(AKT.plopp - 0.7, AKT.plopp, t);
  if (f <= 0 || t > AKT.plopp + 0.1) return;
  for (let i = 0; i < 34; i++) {
    const u = (i * 0.618) % 1, a = (i / 34) * TAU, r = lerp(0.62, 1.02 + 0.3 * u, (1 - Math.exp(-f * 2.4)) * (1 - zurück)), hängt = Math.sin(t * 1.3 + i) * 0.02;
    s.stern([M[0] + Math.sin(a) * r, M[1] + Math.cos(a) * r * 0.8 + hängt], 0.05 + 0.045 * u, 0.75 * smooth(0, 0.12, f));
  }
}
export const schaf: Figurbild = { sterne: RUHE, male, regt: (zeit, calm) => blinzelt(zeit) >= 0 || (!calm && niest(zeit) >= 0) };

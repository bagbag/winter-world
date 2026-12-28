import type { XZ } from '../../core/path.ts';
import { linie, teil, type Platz } from './linie.ts';

/** Die Fähre: ein Umlauf über Leuchtturminsel und Vorläufig, zurück durch den weiten Westen. */
export type Halt = 'hafen' | 'insel' | 'vorlaeufig';
/** Liegeplätze: Mitte des Boots, Bug immer nach +x */
export const LIEGT: Readonly<Record<Halt, XZ>> = { hafen: [8, 88.35], insel: [126, 176], vorlaeufig: [178.7, 164.95] };
const { hafen, insel, vorlaeufig } = LIEGT;
/** Abfahrten im Hafen */
export const ABFAHRTEN = [6.2, 15] as const;
/** Für den Film: mit dem Taschentuch als Segel vor die Brücke und abends zurück vor das Mausnest, Bug zum Nest. */
const FILM = (() => {
  const strecke = (...p: XZ[]) => linie<Halt>({ daheim: 'hafen', platz: p[0]!, abfahrten: [0], tempo: 2.6, schub: 0.5, liegezeit: 0, strecken: [{ nach: 'hafen', teile: [teil(false, ...p)] }] });
  return { hin: strecke([58, 92], [61, 101], [67, 118], [75, 140]), 'zurück': strecke([75, 140], [66, 124], [60, 108], [58, 92]) };
})();
export type Filmfahrt = keyof typeof FILM;
const filme = new WeakMap<object, { readonly was: Filmfahrt; readonly ab: number }>();
/**
 * Schickt die Nussschale dieser Welt ab `w.time` auf eine Filmstrecke. Am Ende bleibt sie dort liegen, bis die nächste beginnt oder `null` sie dem Fahrplan zurückgibt.
 * Swantje steht dabei auf einer Kiste, damit man sie von vorn sieht. Nur wer rechts sitzt, fährt mit, die anderen warten am Kai.
 * Sie steht am Ruder, solange sie dem Fahrplan nach unterwegs ist (15 bis 21 Uhr).
 */
export function filmfahrt(w: { readonly time: number }, was: Filmfahrt | null): void {
  if (was) filme.set(w, { was, ab: w.time });
  else filme.delete(w);
}
/** Fährt die Nussschale dieser Welt gerade für den Film? */
export const imFilm = (w: object): boolean => filme.has(w);
/** Dauer in Sekunden */
export const filmDauer = (was: Filmfahrt): number => (FILM[was].umlauf * 660) / 24;
export const FAEHRE = linie<Halt>({
  umweg: (w) => {
    const f = filme.get(w);
    return f ? { ...FILM[f.was].stand(Math.min(((w.time - f.ab) * 24) / 660, FILM[f.was].umlauf - 1e-6)), halt: null } : null;
  },
  daheim: 'hafen', platz: hafen, abfahrten: ABFAHRTEN, tempo: 5, schub: 0.7, liegezeit: 13,
  strecken: [
    // Um das Imbissfloß herum, zwischen zwei Brückenbeinen hindurch
    { nach: 'insel', teile: [teil(false, hafen, [11.5, 88.5], [15, 91], [18, 96.5], [24, 108], [34, 130], [39.5, 145], [41.5, 157], [50, 170], [68, 175.5], [95, 176], [116, 176], insel)] },
    { nach: 'vorlaeufig', teile: [teil(false, insel, [136, 176], [150, 173], [161, 167.5], [169, 165.2], [174, 164.95], [176.5, 164.95], vorlaeufig)] },
    // Am Steg ist kein Platz zum Wenden: rückwärts hinaus, dann im Bogen unter die Brücke. Am Kai außen am Mehlkahn vorbei.
    { nach: 'hafen', teile: [
      teil(true, vorlaeufig, [176.5, 164.95], [174, 164.95], [169, 164.2], [165, 162.2], [163.6, 160.8], [162.2, 159.4]),
      teil(false, [162.2, 159.4], [163.6, 160.8], [165, 162.4], [166.6, 167], [163.5, 172.5], [156.5, 174.5], [148.5, 170.5], [142.5, 161], [139.5, 149], [134, 136], [120, 122], [92, 108], [58, 102], [22, 101.8], [-2, 102.5], [-24, 104], [-38, 103.5], [-46, 98.5], [-44, 92.8], [-35, 91.6], [-22, 94], [-10, 94.6], [-3, 93], [2, 90.2], [5, 88.7], hafen),
    ] },
  ],
});
export const { stand, fahrt, imBoot, umlauf: UMLAUF } = FAEHRE;
const böen = new WeakMap<object, number>();
/** Eine Böe trifft ab `w.time` die Nussschale: Sie schaukelt gut fünf Sekunden wild und schwingt dann aus. */
export function böe(w: { readonly time: number }): void { böen.set(w, w.time); }
/** Wie weit der Rumpf durch die Böe gerade kippt, um die Achse Heck–Bug. `ruhig`: nur ein Drittel */
export function kippt(w: { readonly time: number }, ruhig = false): number {
  const t = w.time - (böen.get(w) ?? Infinity);
  if (!(t > 0 && t < 11)) return 0;
  return (ruhig ? 1 / 3 : 1) * 0.2 * (t < 5 ? 1 - 0.06 * t : 0.7 * Math.exp((5 - t) / 1.1)) * Math.sin((t * 2 * Math.PI) / 1.25);
}
/** Wie `imBoot`, kippt aber in der Böe mit: für alles, was am Rumpf hängt. Eine Kamera an Bord nimmt besser `imBoot`. */
export function imRumpf(w: Parameters<typeof imBoot>[0], { at: [u, y, v], ry }: Platz, ruhig = false): ReturnType<typeof imBoot> {
  const k = kippt(w, ruhig), c = Math.cos(k), s = Math.sin(k);
  return imBoot(w, { at: [u * c - y * s, u * s + y * c, v], ry });
}
/** Nächster Halt der Uhr nach, solange sie dort noch liegt, sonst null */
export const liegt = (hour: number): Halt | null => stand(hour).halt;
export { wippt, type Platz } from './linie.ts';

import { clamp } from '../../core/math.ts';
import { FAEHRE } from './fahrplan.ts';
import { linie, teil, type Linie } from './linie.ts';

/** Nummer 2: der Mehlkahn. Vormittags leer zu den Mühlen, nachmittags voll zurück. */
export const KAHN = linie<'hafen' | 'mehlsteg'>({
  daheim: 'hafen', platz: [-12, 88.35], abfahrten: [9.6], tempo: 3.4, schub: 0.45, liegezeit: 40,
  strecken: [
    // Vor ihm liegt die Fähre: rückwärts hinaus, dann im Bogen nach Westen. Am Mehlsteg legt er rückwärts an.
    { nach: 'mehlsteg', teile: [
      teil(true, [-12, 88.35], [-19, 88.35], [-26, 87.6], [-32, 86]),
      teil(false, [-32, 86], [-26, 90], [-24.5, 97], [-29, 104], [-40, 108], [-66, 107], [-87, 111], [-99, 121], [-100.5, 131], [-95, 138.5], [-86, 142.6], [-76, 144.15]),
      teil(true, [-76, 144.15], [-86, 144.15], [-104, 144.2], [-117.6, 144.2]),
    ] },
    { nach: 'hafen', teile: [teil(false, [-117.6, 144.2], [-105, 144.15], [-92, 142.5], [-74, 134], [-54, 117], [-38, 102], [-29, 93], [-22, 89.2], [-17, 88.4], [-12, 88.35])] },
  ],
});
/** Säcke im Mehlkahn, 0…1 */
export function mehlLadung(hour: number): number {
  const voll = KAHN.fahrt(0, 'mehlsteg').an, da = KAHN.fahrt(0, 'hafen').an;
  return hour < da ? clamp((hour - voll - 0.1) / 1.1) : 1 - clamp((hour - da - 0.6) / 3.4);
}
/** Nummer 3: Fischerin Grete im weiten Westen */
export const ANGLERIN = linie<'floß' | 'westen'>({
  daheim: 'floß', platz: [23.6, 94.15], abfahrten: [5], tempo: 2.8, schub: 0.5, liegezeit: 118,
  strecken: [
    { nach: 'westen', teile: [teil(false, [23.6, 94.15], [25.6, 94.7], [27.8, 97], [29.5, 100.5], [26.5, 105], [12, 106.5], [-6, 106.5], [-22, 109], [-44, 119], [-62, 128])] },
    { nach: 'floß', teile: [teil(false, [-62, 128], [-69, 134], [-64, 140.5], [-50, 138], [-30, 124], [-12, 109], [4, 105.5], [14, 101.5], [18.5, 96.5], [21, 94.4], [23.6, 94.15])] },
  ],
});
/** Nummer 4: Eisschieber Knut an der Schollenkante */
export const EISSCHIEBER = linie<'floß' | 'kante' | 'ecke'>({
  daheim: 'floß', platz: [32, 94.15], abfahrten: [9.2], tempo: 2.8, schub: 0.5, liegezeit: 26,
  strecken: [
    { nach: 'kante', teile: [teil(false, [32, 94.15], [36, 94.8], [40.5, 99], [41.5, 112], [40.5, 130], [40, 150], [34, 166], [22, 180], [12, 192], [6, 202])] },
    { nach: 'ecke', teile: [teil(false, [6, 202], [1, 205.5], [-8, 205], [-24, 203])] },
    { nach: 'floß', teile: [teil(false, [-24, 203], [-34, 197], [-35, 184], [-22, 168], [-3, 157], [0, 150], [3, 141], [16, 131], [20, 117], [18, 104], [22, 98.8], [27, 97], [30, 94.7], [32, 94.15])] },
  ],
});
/** Alles, was auf dem Meer fährt, mit halber Breite. Die Reihenfolge ist die der Nummern an Bord. */
export const FLOTTE: readonly { readonly linie: Omit<Linie<string>, 'fahrt'>; readonly halb: number; readonly lang: number }[] = [
  { linie: FAEHRE, halb: 1.5, lang: 5.8 }, { linie: KAHN, halb: 2, lang: 10.6 }, { linie: ANGLERIN, halb: 0.95, lang: 3.4 }, { linie: EISSCHIEBER, halb: 0.95, lang: 4 },
] as const;

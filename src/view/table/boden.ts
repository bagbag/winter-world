/** Was die Ansicht aus dem Gelände des ganzen Tisches ausrechnet: eineinhalb Millionen Punkte, bei jedem Besuch dieselben. Läuft auch im Helfer (boden-helfer.ts), deshalb kommt von three nur das Nötigste. */
import { toHalfFloat } from 'three/src/extras/DataUtils.js';
import { SRGBToLinear } from 'three/src/math/ColorManagement.js';
import { groundAt } from '../../world/table/index.ts';
import { GX, GZ, HALF_X, HALF_Z, allHeights, built, heightAt, übernimmHöhen } from '../../world/terrain.ts';
import { GRID } from '../../world/town.ts';

/** Maschenweite des Farbrasters */
const STEP = 0.5;
export const FARBEN = { w: (HALF_X * 2) / STEP, h: (HALF_Z * 2) / STEP } as const;

const RECHNE = {
  /** Höhen mit halber Genauigkeit */
  halb(): Uint16Array<ArrayBuffer> {
    const heights = allHeights(), out = new Uint16Array(heights.length);
    for (let i = 0; i < out.length; i++) out[i] = toHalfFloat(heights[i]!);
    return out;
  },
  /** Normalen, x und z, mit halber Genauigkeit */
  normalen(): Uint16Array<ArrayBuffer> {
    const heights = allHeights(), n = new Uint16Array(GX * GZ * 2);
    for (let b = 0; b < GZ; b++)
      for (let a = 0; a < GX; a++) {
        const i = b * GX + a;
        const dx = heights[i - (a > 0 ? 1 : 0)]! - heights[i + (a < GX - 1 ? 1 : 0)]!, dz = heights[i - (b > 0 ? GX : 0)]! - heights[i + (b < GZ - 1 ? GX : 0)]!, l = Math.hypot(dx, 2 * GRID, dz);
        n[i * 2] = toHalfFloat(dx / l);
        n[i * 2 + 1] = toHalfFloat(dz / l);
      }
    return n;
  },
  /** Bodenarten als Farbe mal Deckung, dazu die Deckung (0 = Schnee und Fels wie überall) */
  farben(): Uint8Array<ArrayBuffer> {
    const { w, h } = FARBEN, data = new Uint8Array(w * h * 4);
    for (let j = 0, k = 0; j < h; j++)
      for (let i = 0; i < w; i++, k += 4) {
        const x = ((i + 0.5) / w) * HALF_X * 2 - HALF_X, z = ((j + 0.5) / h) * HALF_Z * 2 - HALF_Z, g = groundAt(x, z, heightAt(x, z), built);
        if (g.cover <= 0) continue;
        data[k] = SRGBToLinear(g.r) * g.cover * 255;
        data[k + 1] = SRGBToLinear(g.g) * g.cover * 255;
        data[k + 2] = SRGBToLinear(g.b) * g.cover * 255;
        data[k + 3] = g.cover * 255;
      }
    return data;
  },
};
type Werte = { [K in keyof typeof RECHNE]: ReturnType<(typeof RECHNE)[K]> };
export type Boden = Werte & { readonly höhen: Float32Array<ArrayBuffer> };
export const rechneBoden = (): Boden => ({ höhen: allHeights(), halb: RECHNE.halb(), normalen: RECHNE.normalen(), farben: RECHNE.farben() });

const fertig: Partial<Werte> = {};
/** Nimmt an, was der Helfer gerechnet hat. */
export function liefere({ höhen, ...werte }: Boden): void {
  übernimmHöhen(höhen);
  Object.assign(fertig, werte);
}
/** Gibt ein Ergebnis heraus und vergisst es, denn die Grafikkarte behält ihre eigene Kopie. Was niemand geliefert hat, entsteht hier. */
export function nimm<K extends keyof Werte>(was: K): Werte[K] {
  const da = fertig[was] as Werte[K] | undefined;
  delete fertig[was];
  return da ?? (RECHNE[was]() as Werte[K]);
}

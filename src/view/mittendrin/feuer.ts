import { heightAt } from '../../world/layout.ts';
import { FEUERPLATZ } from '../../sim/town.ts';
import type { Source } from '../cabin/types.ts';
import { schau, type Bühne } from './quelle.ts';

/** Etwas hinter den beiden Kindern, so sieht man links und rechts eines und das Feuer dazwischen. Dahinter steht die Mauer. */
const HINTEN = 2.05, AUGE = 0.98;

export function amFeuer(b: Bühne): Source {
  return (_w, out) => {
    const { mitte: [fx, fz], frei } = FEUERPLATZ, x = fx + Math.cos(frei) * HINTEN, z = fz + Math.sin(frei) * HINTEN, y = heightAt(fx, fz) + AUGE;
    schau(out, x, y, z, fx, y - 0.32, fz);
    // Hochkant passen nicht alle ins Bild: Dann rückt der Blick zu den Großen, neben dem Feuer.
    if (b.hoch()) out.heading -= 0.2;
    out.look = { side: 1.4, up: 0.8, down: 0.3 };
    out.veil = 0;
    out.after = { x: fx, y: 1.5, z: fz, yaw: 0.3, pitch: 0.42, dist: 20 };
    return out;
  };
}

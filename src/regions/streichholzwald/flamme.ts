import * as THREE from 'three';
import type { Geo } from '../../view/geo.ts';
import { C, lathe, pen } from './kit.ts';
import { STAMM } from './trees.ts';

/** Was eine Flamme vom Streichholz übrig lässt. Die Flamme selbst zeichnet `view/loeschen/flammen.ts`. Hier sitzt die Mitte des Kopfs. */
export const OBEN = STAMM.height - 0.6;
const NIE = { snow: 0 } as const;

/** Das ganze Holz, fein genug unterteilt, dass `view/loeschen/brandholz.ts` es kürzen, krümmen und von oben her schwärzen kann */
export function brandholz(g: Geo): void {
  g.add(new THREE.BoxGeometry(STAMM.width, OBEN, STAMM.width, 1, 12, 1).translate(0, OBEN / 2 - 0.35, 0).toNonIndexed(), 0, 0, 0, 1, 1, 1, C.span, { snow: 0.05 });
  g.add(lathe([[0.23, -0.62], [0.35, -0.42], [0.43, -0.08], [0.41, 0.22], [0.27, 0.48], [0, 0.6]], 9), 0, OBEN, 0, 1, 1, 1, C.kopf, NIE);
}
/** Schildchen neben dem Stummel, ohne Worte: ein nagelneues Streichholz mit Glanz */
export function schild(g: Geo): void {
  g.box(0.09, 0.8, 0.07, 0, -0.1, 0, C.brettDunkel, NIE);
  g.box(0.78, 0.86, 0.06, 0, 0.55, 0.03, C.brett, { snow: 0.5 });
  g.at(0, 0.98, 0.065, 0, () => {
    const p = pen(g, { snow: 0, step: 0.006 });
    p.poly([[-0.33, -0.37], [0.33, -0.37], [0.33, 0.37], [-0.33, 0.37]], C.papier, 1);
    p.poly([[-0.055, -0.3], [0.055, -0.3], [0.055, 0.08], [-0.055, 0.08]], C.spanDunkel, 2);
    p.disc(0.115, 0, 0.13, C.kopf, 3, 14);
    for (const a of [-1.1, -0.55, 0, 0.55, 1.1]) p.bar([Math.sin(a) * 0.17, 0.13 + Math.cos(a) * 0.17], [Math.sin(a) * 0.24, 0.13 + Math.cos(a) * 0.24], 0.032, 0xe8a62c, 2);
  });
}

import type { World } from '../../../sim/world.ts';
import type { Solid } from '../../../view/camera/sight.ts';
import { BANK, JOINT, STEIG, ZIRKEL, kreis, leg, winkel } from './lage.ts';

/** Schräge Schenkel gibt es als Körper nicht. Vier Stufen je Schenkel kommen nah genug heran. */
const STUFEN = 4;
/** Der Zirkel, wie er gerade steht, und das Dach am Bahnsteig, unter dem man hindurchsieht */
export function landkoerper(w: World): Solid[] {
  const a = winkel(kreis(w.hour)), out: Solid[] = [{ kind: 'quader', x: BANK.x, z: (STEIG.z0 + STEIG.z1) / 2 + 0.3, ry: 0, w: 6, d: 2.5, y0: 2.9, y1: 3.6 }];
  const teil = (x: number, breit: number, y0: number, y1: number): void => void out.push({ kind: 'quader', x: ZIRKEL.x + Math.cos(a) * x, z: ZIRKEL.z - Math.sin(a) * x, ry: a, w: breit, d: 1.4, y0, y1 });
  for (const right of [false, true]) for (let i = 0; i < STUFEN; i++) {
    const [x0, y1] = leg(i / STUFEN, right), [x1, y0] = leg((i + 1) / STUFEN, right);
    teil((x0 + x1) / 2, Math.abs(x1 - x0) + 1, y0, y1);
  }
  // Halter mit Mine und Radiergummi, Gelenk mit Griff
  teil(ZIRKEL.r, 1.6, 0, 7);
  teil(JOINT.x, 2.7, JOINT.y - 1.3, ZIRKEL.top);
  return out;
}

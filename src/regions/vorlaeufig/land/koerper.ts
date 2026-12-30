import type { World } from '../../../sim/world.ts';
import type { Solid } from '../../../view/camera/sight.ts';
import { BANK1, BANKORT, bankJetzt } from './bank.ts';
import { zirkelstand } from './anschub.ts';
import { bild, stiftAt } from './bild.ts';
import { BANK, JOINT, RAD, STEIG, ZIRKEL, leg, winkel } from './lage.ts';

/** Schräge Schenkel gibt es als Körper nicht. Vier Stufen je Schenkel kommen nah genug heran. */
const STUFEN = 4;
/** Der Zirkel und der Zeichenstift, wie sie gerade stehen, das Klebebandrad, die große Bank und das Dach am Bahnsteig, unter dem man hindurchsieht */
export function landkoerper(w: World): Solid[] {
  const a = winkel(zirkelstand(w).teil), out: Solid[] = [{ kind: 'quader', x: BANK.x, z: (STEIG.z0 + STEIG.z1) / 2 + 0.3, ry: 0, w: 6, d: 2.5, y0: 2.9, y1: 3.6 }];
  const teil = (x: number, breit: number, y0: number, y1: number): void => void out.push({ kind: 'quader', x: ZIRKEL.x + Math.cos(a) * x, z: ZIRKEL.z - Math.sin(a) * x, ry: a, w: breit, d: 1.4, y0, y1 });
  for (const right of [false, true]) for (let i = 0; i < STUFEN; i++) {
    const [x0, y1] = leg(i / STUFEN, right), [x1, y0] = leg((i + 1) / STUFEN, right);
    teil((x0 + x1) / 2, Math.abs(x1 - x0) + 1, y0, y1);
  }
  // Halter mit Mine und Radiergummi, Gelenk mit Griff
  teil(ZIRKEL.r, 1.6, 0, 7);
  teil(JOINT.x, 2.7, JOINT.y - 1.3, ZIRKEL.top);
  // Klebebandrad und Zeichenstift samt Wagen
  out.push({ kind: 'quader', x: RAD.x, z: RAD.z, ry: 0, w: 16.4, d: 4.6, y0: 2, y1: RAD.y + 8.3 });
  const { x, z } = stiftAt(bild(w));
  for (let i = 0; i < 3; i++) out.push({ kind: 'quader', x: x - 1 - i * 2, z, ry: 0, w: 3.4, d: 3.4, y0: i * 4.6, y1: i * 4.6 + 4.7 });
  out.push({ kind: 'quader', x: x - 5.4, z, ry: 0, w: 8, d: 5, y0: 0, y1: 2 });
  const { mass, hoch, z: tief } = bankJetzt(w);
  if (mass > 1 && hoch > 0.3) out.push({ kind: 'quader', x: BANKORT.x, z: BANKORT.z + tief, ry: 0, w: BANK1.w * mass, d: BANK1.d * mass, y0: 0, y1: BANK1.h * mass });
  return out;
}

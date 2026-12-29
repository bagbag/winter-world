import { smooth } from '../../../core/math.ts';
import { griff } from '../../../sim/griffe.ts';
import type { World } from '../../../sim/world.ts';
import { t as zeige } from '../../../sprache/index.ts';
import type { Scene } from '../../contract.ts';
import { punkt } from '../ort.ts';
import { setzen } from '../setzen.ts';
import { herde } from './herde.ts';
import { BUCHSTABEN } from './locken.ts';
import { WEIDE } from './masse.ts';
import { weide } from './stall.ts';

/** Hier steht das A und sieht aufs Gleis. */
const [X, Z] = punkt(WEIDE, -9, 14), lok = { x: 0, y: 0, z: 0, dx: 1, dz: 0, dy: 0 };
function zug({ ring: { line } }: World): { ry: number; nah: number } {
  let weit = Infinity, ry = 0;
  for (const v of line.vehicles) {
    line.carPose(v, 0, lok);
    const d = Math.hypot(lok.x - X, lok.z - Z);
    if (d < weit) [weit, ry] = [d, Math.atan2(lok.x - X, lok.z - Z)];
  }
  return { ry, nah: smooth(55, 35, weit) };
}
export const scene: Scene = {
  build: (site) => {
    const bau = setzen(site, weide, WEIDE);
    // Das Wort ist in jeder Sprache ein anderes, es muss sich nur aus der Herde legen lassen.
    return { update: (w, _, eye) => bau.pose({ zeit: w.time, ...herde(w), wort: zeige('OMA'), zug: zug(w), tipps: griff(w, BUCHSTABEN).tipps, ruhig: eye.calm }) };
  },
};

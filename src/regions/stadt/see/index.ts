import { smooth } from '../../../core/math.ts';
import { griff } from '../../../sim/griffe.ts';
import type { World } from '../../../sim/world.ts';
import { LAKE, heightAt } from '../../../world/layout.ts';
import type { Draw, InteriorPlan } from '../../contract.ts';
import type { Model, V3 } from '../../model.ts';
import { ANGLER_Y, TENT, anglerSpot, tentGear, tentRoom, tentShell, type AnglerState } from './angler.ts';
import { dock, frozenBoat } from './dock.ts';
import { hockey } from './hockey.ts';
import { hut, hutGear, hutRoom, hutShell, laceBench, learners, type HutState } from './hut.ts';
import { pavilion, type PavilionState } from './pavilion.ts';
import { BENCH, HUT, PAVILION, RINK, STOOL } from './masse.ts';
import { lightChain, reeds, snowBanks, thinIce } from './shore.ts';

export { createIce, type Ice, type IceState } from './ice.ts';
export { HOLE, RINK, STOOL } from './masse.ts';

/** Alles, was die Bauten vom Leben am See wissen müssen */
export type LakeState = HutState & PavilionState & AnglerState & { /** 0 frisch gefegt … 1 zerkratzt, geht ans Eis */ readonly wear: number };
export type Placed = { readonly model: Model<LakeState>; readonly x: number; readonly y: number; readonly z: number; readonly ry: number };

const land = (model: Model<LakeState>, x: number, z: number, ry: number): Placed => ({ model, x, y: heightAt(x, z), z, ry });
const onIce = (model: Model<LakeState>, x: number, z: number, ry: number): Placed => ({ model, x, y: LAKE.y, z, ry });

/** Lagevorschlag in Tischkoordinaten. Alles steht außerhalb der Läuferbahnen und der Wege. */
export const models: readonly Placed[] = [
  land(hut, HUT.x, HUT.z, HUT.ry),
  land(laceBench, BENCH.x, BENCH.z, BENCH.ry),
  onIce(learners, 89.1, 22.6, 0.12),
  land(pavilion, PAVILION.x, PAVILION.z, PAVILION.ry),
  { model: anglerSpot, x: STOOL.x, y: ANGLER_Y, z: STOOL.z, ry: 0 },
  onIce(dock, 61.5, 45.1, 2.23),
  onIce(frozenBoat, 66.9, 44.3, 2.02),
  onIce(hockey, RINK.x, RINK.z, 0),
  onIce(thinIce, 76.2, 21.5, 0),
  { model: snowBanks, x: LAKE.x, y: 0, z: LAKE.z, ry: 0 },
  { model: lightChain, x: LAKE.x, y: 0, z: LAKE.z, ry: 0 },
  { model: reeds, x: LAKE.x, y: 0, z: LAKE.z, ry: 0 },
];

/** Zustand allein aus der Welt, bis das Areal eigenes Leben hat. Um 20 Uhr wird gefegt, danach ist das Eis bis zum Morgen glatt. */
export function stateOf(w: World, ruhig = false): LakeState {
  const h = w.hour, open = smooth(9.2, 9.5, h) * (1 - smooth(20.4, 20.7, h));
  return {
    open, cookies: true, broom: h < 20 || h > 20.6,
    time: w.time, playing: h > 10 && h < 20,
    tipps: griff(w, 'ding:angel').tipps, ruhig, here: true, bite: smooth(0.93, 1, Math.sin(w.time * 0.11)) * w.events.deep,
    wear: h < 9.8 ? 0.12 : h < 20 ? 0.12 + 0.88 * smooth(9.8, 14, h) : 0.12 + 0.88 * (1 - smooth(20, 20.6, h)),
  };
}

/** Innenräume in Tischkoordinaten: `shell` steht im festen Netz, `gear` kommt aus der Nähe dazu. */
export const rooms: readonly { readonly at: V3; readonly ry: number; readonly plan: InteriorPlan; readonly shell: Draw; readonly gear: Draw }[] = [
  { at: [HUT.x, heightAt(HUT.x, HUT.z), HUT.z], ry: HUT.ry, plan: hutRoom((w) => stateOf(w).open), shell: hutShell, gear: hutGear },
  { at: [STOOL.x + TENT.x, ANGLER_Y, STOOL.z + TENT.z], ry: TENT.ry, plan: tentRoom, shell: tentShell, gear: tentGear },
];

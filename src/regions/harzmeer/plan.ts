import type { RegionPlan } from '../contract.ts';
import { plan as hafen } from './hafen/plan.ts';
import { plan as leuchtturm } from './leuchtturm/plan.ts';
import { BRIDGE, WINCH } from './masse.ts';
import { place } from './ort.ts';
import { plots } from './plots.ts';

const [wx, wy, wz] = WINCH;
/** Zur Region gehört, was zwischen den Arealen im Meer steht: Brücke, Sandbank, Luftblase. */
export const plan: RegionPlan = {
  key: 'harzmeer', plots,
  blocks: [
    // Dreibein mit Schacht, Windenbock, Sandhaufen
    { x: wx, z: wz, ry: 0, w: 5.6, d: 5, top: 8.9, solid: true },
    { x: wx + 3.7, z: wz, ry: 0, w: 1.7, d: 3, top: 2.1, solid: true },
    { x: wx - 5.3, z: wz, ry: 0, w: 3.6, d: 3.6, top: 1.35, solid: true },
  ],
  places: [
    // Kennung kommt vom Halt „Brückenhalt“ in world/table/network.ts
    place('brückenhalt', 'Zollstockbrücke', 'Zwei Meter lang, wenn man ihr glaubt.', 'brücke', [10, 0, BRIDGE.z], 1, 34, 0.35),
    place('sandwinde', 'Sandwinde', 'Hier wird Glassand gehoben. Ein Fingerhut voll nach dem anderen.', 'kurbel', [wx, wy + 3, wz], 2, 20),
  ],
  walk: {
    nodes: {
      // Übergabe an die Nachbarn, siehe network.ts: Kopf des Mehlstegs, Ende des Fähranlegers
      mehlsteg: [-119.5, 140], faehranleger: [178.7, 160],
      winde: [wx + 1.4, wz + 5.4], kurbel: [wx + 3.9, wz + 2.2], haufen: [wx - 7.4, wz + 3.2],
    },
    links: [{ a: 'winde', b: 'kurbel', mid: [[wx + 3.6, wz + 4]] }, { a: 'winde', b: 'haufen', mid: [[wx - 3.4, wz + 5]] }],
  },
  districts: { 'harzmeer/hafen': hafen, 'harzmeer/leuchtturm': leuchtturm },
};

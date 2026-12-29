import type { RegionPlan } from '../contract.ts';
import { plan as eiskante } from './eiskante/plan.ts';
import { plan as hafen } from './hafen/plan.ts';
import { plan as kante } from './kante/plan.ts';
import { plan as leuchtturm } from './leuchtturm/plan.ts';
import { ANLEGER, BRIDGE, FOOTBRIDGE, WINCH } from './masse.ts';
import { place } from './ort.ts';
import { plots } from './plots.ts';
import { ganz } from '../umriss.ts';

const [wx, wy, wz] = WINCH, [fx, fy, fz] = FOOTBRIDGE.at;
/** Zur Region gehört, was zwischen den Arealen im Meer steht: Brücke, Sandbank samt Steg zur Leuchtturminsel, Luftblase. */
export const plan: RegionPlan = {
  key: 'harzmeer', plots,
  decks: [{ area: { x: fx + FOOTBRIDGE.length / 2, z: fz, ry: 0, w: FOOTBRIDGE.length, d: FOOTBRIDGE.width }, height: () => fy }, { area: { x: ANLEGER.at[0], z: ANLEGER.at[2] + ANLEGER.length / 2, ry: 0, w: ANLEGER.width, d: ANLEGER.length }, height: () => ANLEGER.at[1] }],
  blocks: [
    // Dreibein mit Schacht, Windenbock, Sandhaufen
    { x: wx, z: wz, ry: 0, w: 5.6, d: 5, top: 8.9, solid: true },
    { x: wx + 3.7, z: wz, ry: 0, w: 1.7, d: 3, top: 2.1, solid: true },
    { x: wx - 5.3, z: wz, ry: 0, w: 3.6, d: 3.6, top: 1.35, solid: true },
  ],
  places: [
    // Kennung kommt vom Halt „Brückenhalt“ in world/table/network.ts
    ganz(place('brückenhalt', 'Zollstockbrücke', 'Zwei Meter lang, wenn man ihr glaubt.', 'brücke', [10, 0, BRIDGE.z], 1, 34, 0.35), [-11, 31], [-7.2, 1], [146.8, 153.3]),
    ganz(place('sandwinde', 'Sandwinde', 'Hier wird Glassand gehoben. Ein Fingerhut voll nach dem anderen.', 'kurbel', [wx, wy + 3, wz], 2, 20), [52.8, 64.5], [-4.7, 4.2], [201.8, 208.5]),
  ],
  walk: {
    nodes: {
      // Übergabe an die Nachbarn, siehe network.ts: Kopf des Mehlstegs, Ende des Fähranlegers
      mehlsteg: [-119.5, 141], faehranleger: [178.7, 160],
      winde: [wx + 1.4, wz + 5.4], kurbel: [wx + 3.9, wz + 2.2], haufen: [wx - 7.4, wz + 3.2],
      // Beide Enden des Stegs, noch auf dem Sand. Am östlichen schließt der Leuchtturm an.
      sandbank: [fx - 1, fz], sandsteg: [fx + FOOTBRIDGE.length + 0.9, fz],
    },
    links: [{ a: 'winde', b: 'kurbel', mid: [[wx + 3.6, wz + 4]] }, { a: 'winde', b: 'haufen', mid: [[wx - 3.4, wz + 5]] }, { a: 'winde', b: 'sandbank' }, { a: 'sandbank', b: 'sandsteg' }],
  },
  districts: { 'harzmeer/hafen': hafen, 'harzmeer/kante': kante, 'harzmeer/leuchtturm': leuchtturm, 'harzmeer/eiskante': eiskante },
};

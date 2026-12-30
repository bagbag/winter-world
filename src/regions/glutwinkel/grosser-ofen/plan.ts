import { clamp } from '../../../core/math.ts';
import type { Thing } from '../../../contract.ts';
import type { Content } from '../../contract.ts';
import { BALG, KACHELHAUS, OFEN, SCHMIEDE, SICHERUNG, SIEDLUNG, TURM, blockAt, ort, rectAt, toLocal, toTable } from '../lage.ts';
import { RÄDER, ding } from './kronkorken.ts';
import { ganz } from '../../umriss.ts';

/** Zwei Quadrate um ±22,5° gedreht: Keine Ecke zeigt zur Tür. */
const CROSS = [Math.PI / 8, -Math.PI / 8] as const;

const am = (o: typeof TURM, lx: number, y: number, lz: number) => { const [x, z] = toTable(o, lx, lz); return { x, y: o.y + y, z }; };
/** Vorn, hinten und oben am Balg */
const balg = ([[-0.5, 2.8, 2.9], [-0.5, 2.8, -2.9], [-1, 5, 0]] as const).map(([lx, y, lz]) => { const [x, z] = toTable(BALG, lx, lz); return { x, y: BALG.y + y, z }; });
/** Kronkorken am Verteiler und der Kamin, der dazugehört: Beide spielen denselben Ton. Reihenfolge wie RÄDER. */
const AM_KAMIN: readonly (readonly [x: number, z: number, höhen: readonly number[], r: number])[] = [[-8, -7, [2, 4.4, 6.8], 1.9], [7.5, 6.5, [2, 4.2, 6], 1.9], [0, 0, [5.4], 0.1], [9, -8, [2, 4.4, 6.8], 1.9]];
const NAMEN = { gelb: 'Gelber Kronkorken', blau: 'Blauer Kronkorken', rot: 'Roter Kronkorken', petrol: 'Grüner Kronkorken' } as const;
const räder = RÄDER.map(({ rad, teil }, i): Thing => {
  const a = (teil * Math.PI) / 2, [kx, kz, höhen, r] = AM_KAMIN[i]!, punkt = (x: number, y: number, z: number) => ({ x: SIEDLUNG.x + x, y: SIEDLUNG.y + y, z: SIEDLUNG.z + z });
  const also = höhen.flatMap((y) => (r < 1 ? [0] : [0, 1, 2, 3]).map((k) => punkt(kx + Math.sin((k * Math.PI) / 2) * r, y, kz + Math.cos((k * Math.PI) / 2) * r)));
  return { kind: 'griff', id: ding(rad), place: 'ort:werkssiedlung', name: NAMEN[rad], verb: 'Am Kronkorken drehen', sign: 'knopf', at: punkt(Math.sin(a) * 3.1, 3.65, Math.cos(a) * 3.1), also, reach: 1.5, brass: false };
});
/** Grundflächen zu den Bauwerken in index.ts. */
export const plan: Content = {
  houses: [{ ...KACHELHAUS, key: 'kachelhaus', name: 'Kachelhaus', floors: 2, style: 'putz', hue: 0.45, roof: 0, gable: false, role: 'wohn', shell: 'eigen' }],
  blocks: [
    // Topf als Achteck, Radius 12,2 bis 13,2: Zwischen ihm und den Bänken geht man. Untersetzer.
    ...[0, 1, 2, 3].map((i) => blockAt(OFEN, 0, 0, 24.4, 10.1, 19.1, (i * Math.PI) / 4)),
    ...CROSS.map((t) => blockAt(OFEN, 0, 0, 26, 26, 1.6, t, false)),
    // Blasebalg, Trichter, Aschelager, Werkzeugwand, Schmiede
    blockAt(OFEN, -19.2, -1.1, 5.4, 4, 4.5), blockAt(OFEN, 13.6, 21.8, 8, 8, 7.5), blockAt(OFEN, -9.5, 22.8, 6, 5.6, 2, 0.35), blockAt(OFEN, 21.5, 7.5, 7.6, 1, 4.5, -0.75),
    blockAt(SCHMIEDE, 0, 0, 9.6, 5.4, 5), blockAt(SICHERUNG, 0, 0, 1.2, 0.5, 1.4),
    // Thermometerturm
    blockAt(TURM, 0, 0, 7.6, 7.6, 1.6), blockAt(TURM, 0, 0, 7.7, 1.2, 28),
    // Siedlung: Dose und drei Kamine; unter den Rohren geht man hindurch
    blockAt(SIEDLUNG, 0, 0, 4.2, 4.2, 4.3), ...([[7.5, 6.5, 0.3], [-8, -7, -0.2], [9, -8, 2.6]] as const).map(([x, z, t]) => blockAt(SIEDLUNG, x, z, 2.7, 2.7, 7, t)),
  ],
  decks: [
    // Rampe durch die ausgebrochene Stelle, dahinter der warme Boden vor der Tür
    { area: rectAt(OFEN, 0, 16.95, 6.4, 3.7), height: (x, z) => OFEN.y + 0.5 - 0.48 * clamp((toLocal(OFEN, x, z)[1] - 15.1) / 3.7) },
    { area: rectAt(OFEN, 0, 13.9, 9, 2.42), height: () => OFEN.y + 0.5 },
    // Untersetzer mit den Wärmebänken
    { area: rectAt(OFEN, 0, 0, 32, 32), height: (x, z) => OFEN.y + (Math.hypot(...toLocal(OFEN, x, z)) < 15.4 ? 0.5 : 0) },
    // Schmiede mit Trittstufe, Sockel des Turms unter der Leiter
    { area: rectAt(SCHMIEDE, 0, 0.1, 8.2, 5.2), height: () => OFEN.y + 0.32 }, { area: rectAt(SCHMIEDE, 0.4, 3.4, 4.4, 1.1), height: () => OFEN.y + 0.18 },
    { area: rectAt(TURM, 4.6, 2, 1.6, 5), height: (x, z) => TURM.y + (Math.hypot(...toLocal(TURM, x, z)) < 5.4 ? 0.5 : 0) },
  ],
  walk: {
    nodes: {
      feuer: toTable(OFEN, 0, 14), rampe: toTable(OFEN, -1.8, 20), asche: toTable(OFEN, -3.6, 25.6), schmiede: toTable(SCHMIEDE, 0.4, 5.2), hofweg: [284, -151],
      gasse: toTable(OFEN, -14.6, 12), balg: toTable(OFEN, -29.6, 3.4), rund: toTable(OFEN, 17.9, 1), leine: [331, -145.6],
      bogen: [341, -144.6], verteiler: [347.6, -144.6], rohrbank: [353.4, -138.2], siedlung: [341, -152], turm: toTable(TURM, 0, 6.8),
    },
    links: [
      { a: 'feuer', b: 'rampe' }, { a: 'rampe', b: 'asche' }, { a: 'asche', b: 'ofenhof' }, { a: 'ofenhof', b: 'hofweg' }, { a: 'halt', b: 'hofweg' }, { a: 'hofweg', b: 'schmiede', mid: [[283.4, -159]] },
      // Westlich am Topf entlang zu Schmiede und Blasebalg, östlich herum zur Siedlung
      { a: 'rampe', b: 'gasse', mid: [toTable(OFEN, -5, 18), toTable(OFEN, -10, 15.6)] }, { a: 'gasse', b: 'schmiede', mid: [toTable(SCHMIEDE, 7.4, 5)] },
      { a: 'gasse', b: 'balg', mid: [toTable(SCHMIEDE, 7.2, -3.8), toTable(SCHMIEDE, 1, -6)] }, { a: 'hinterweg', b: 'balg', mid: [[274.6, -172], [274.8, -182]] }, { a: 'hinterweg', b: 'schmiede', mid: [[275, -163], [281, -161.6]] },
      { a: 'rampe', b: 'rund', mid: [toTable(OFEN, 5, 18.6), toTable(OFEN, 10.6, 15.2), toTable(OFEN, 15.6, 9.2)] }, { a: 'rund', b: 'siedlung', mid: [[329, -168], [336, -160]] },
      { a: 'ofenhof', b: 'leine', mid: [[318, -144.4]] }, { a: 'leine', b: 'bogen' }, { a: 'tür:kachelhaus', b: 'siedlung' }, { a: 'bogen', b: 'verteiler' }, { a: 'verteiler', b: 'rohrbank', mid: [[349, -139.4], [349.6, -135], [353.4, -134.4]] },
      { a: 'bogen', b: 'siedlung' }, { a: 'siedlung', b: 'turm', mid: [[336, -160], [338, -186]] },
    ],
  },
  things: [{ kind: 'griff', id: 'ding:blasebalg', place: 'ort:ofen', name: 'Blasebalg', verb: 'Den Blasebalg drücken', sign: 'flamme', at: balg[0]!, also: balg.slice(1), reach: 2.6, brass: true },
    { kind: 'griff', id: 'ding:thermometer', place: 'ort:thermometerturm', name: 'Das große Thermometer', verb: 'Das Thermometer anhauchen', sign: 'wetter', at: am(TURM, 0, 16, 1), also: [4, 8, 12, 20, 24, 28].map((y) => am(TURM, 0, y, 1)), reach: 3, brass: false },
    { kind: 'griff', id: 'ding:schmiedehammer', place: 'ort:schmiede', name: 'Hammer in der Schmiede', verb: 'Den Hammer schlagen lassen', sign: 'knopf', at: am(SCHMIEDE, 0.4, 1.7, 2), also: [am(SCHMIEDE, -2, 1.9, 2.4), am(SCHMIEDE, 2.4, 1.9, 2.4), am(SCHMIEDE, 0, 3.6, 2.6)], reach: 1.6, brass: false },
    ...räder],
  places: [
    ganz(ort('ofen', 'Der Große Ofen', 'Ein Teelicht, so groß wie ein Haus. Wie lange es noch brennt, fragt niemand laut.', 'flamme', toTable(OFEN, 0, 0), 9, 1, 44), [294, 323], [0, 21], [-193, -162]),
    ganz(ort('thermometerturm', 'Thermometerturm', 'Zeigt, wie kalt es ist. Alle schauen hin, niemand ändert etwas.', 'wetter', [TURM.x, TURM.z], 15, 2, 42), [336.9, 353.1], [0.3, 32], [-207.4, -192.6]),
    ganz(ort('schmiede', 'Schmiede in der Büchse', 'Haken, Ösen, Bügel. Seit null Tagen ohne verbogenen Nagel.', 'knopf', [SCHMIEDE.x, SCHMIEDE.z], 2.5, 2, 16), [276.8, 288.3], [0, 8.5], [-172.8, -164.9]),
    ganz(ort('werkssiedlung', 'Werkssiedlung', 'Geheizt wird mit Trinkhalmen. Eine Socke sucht noch ihren Partner.', 'haus', [SIEDLUNG.x, SIEDLUNG.z], 2, 2, 26), [336, 366], [0, 8.1], [-163, -133]),
  ],
};

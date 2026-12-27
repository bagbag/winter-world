import { smooth } from '../../../core/math.ts';
import type { World } from '../../../sim/world.ts';
import type { Geo } from '../../../view/geo.ts';
import type { Model, Pose } from '../../model.ts';
import { HAUPTTURM_HAKEN, hauptturm, keramikscheibe, tantal, turmKlein, turmMittel } from './kondensatoren.ts';
import { LED, hakenVon, leitung, leuchte, mastGross, mastKlein, spanne, type MastPlatz } from './leitung.ts';
import { LEITWARTE_HAKEN, leitwarte } from './leitwarte.ts';
import { sicherungsbank, sicherungskasten, stiftzaun, trafo, warntafel } from './kleinteile.ts';
import { ringelhaus, type Ringel } from './ringelhaus.ts';
import { schaltpult } from './schaltpult.ts';
import { KLEMME, spulenDrehung, spulenhaus } from './spulenhaus.ts';

export { FARBCODE, RINGELHAUS, ringelhaus, ringelhausFern } from './ringelhaus.ts';
export { HAKEN, LED, draht, hakenVon, leitung, leuchte, leuchteFern, mastFern, mastGross, mastKlein, spanne } from './leitung.ts';
export { hauptturm, keramikscheibe, leitwarte, schaltpult, sicherungsbank, sicherungskasten, spulenDrehung, spulenhaus, stiftzaun, tantal, trafo, turmKlein, turmMittel, warntafel };

/** Bauwerk an seinem Platz in Tischkoordinaten. Die Höhe setzt später das Gelände. */
export type Lage = { readonly key: string; readonly model: Omit<Model, 'pose'>; readonly x: number; readonly z: number; readonly ry: number; readonly pose: (w: World) => Readonly<Record<string, Pose>> };
const lage = <S>(key: string, model: Model<S>, x: number, z: number, ry: number, state: (w: World) => S): Lage => ({ key, model, x, z, ry, pose: (w) => model.pose(state(w)) });
const fest = (key: string, model: Model, x: number, z: number, ry = 0): Lage => lage(key, model, x, z, ry, () => undefined);

const mittel = (l: readonly number[]): number => l.reduce((a, b) => a + b, 0) / l.length;
/** Ohmke hebt ab, wenn etwas ausfällt, und täglich um vier zum Tee mit Volta. */
const hoerer = (w: World): number => Math.max(smooth(15.95, 16, w.hour) * (1 - smooth(16.6, 16.65, w.hour)), smooth(0, 0.3, 1 - Math.min(...w.power.level)));

/** Werte nach der Reihe für Widerstände. Haus 24 trägt das Schild Nr. 13 am roten Faden, Ohmke wohnt in 91. */
export const RINGELHAEUSER: readonly (Ringel & { readonly x: number; readonly z: number; readonly ry: number })[] = [
  { nr: 15, art: 'kohle', x: 262, z: 17, ry: 0.05 }, { nr: 47, art: 'metall', x: 273, z: 17.5, ry: -0.04 }, { nr: 68, art: 'kohle', x: 283.5, z: 17, ry: 0.03 },
  { nr: 24, art: 'kohle', x: 262, z: 30, ry: -0.03, besonders: 'faden' as const }, { nr: 91, art: 'metall', x: 273, z: 30, ry: 0, besonders: 'ohmke' as const }, { nr: 33, art: 'kohle', x: 283.5, z: 29.5, ry: 0.06 },
  { nr: 56, art: 'metall', x: 267, z: 43, ry: 0.04 }, { nr: 82, art: 'kohle', x: 278.5, z: 43, ry: -0.05 },
].map((h, i) => ({ ...h, art: h.art as Ringel['art'], seed: 401 + i * 17 }));

/** Fernleitung vom großen Elko nach Westen bis vor die Stadt, Ortsleitung zum Spulenhaus und in die Siedlung */
export const FERNLEITUNG: readonly MastPlatz[] = [[212, -32], [191, -31], [170, -30], [149, -28], [128, -26]].map(([x, z]) => ({ art: 'gross', x: x!, y: 0, z: z!, ry: -Math.PI / 2 }));
export const ORTSLEITUNG: readonly MastPlatz[] = ([[226, 9, 0.9], [241, 16, 1.4], [255, 23.5, 1.3], [267.5, 24.9, 1.6], [279, 24.9, 1.57]] as const).map(([x, z, ry]) => ({ art: 'klein', x, y: 0, z, ry }));
/** Alle Drähte als ein Stück, in Tischkoordinaten */
export function draehte(g: Geo): void {
  const ab = HAUPTTURM_HAKEN.map(([x, y, z]) => [240 + x, y, -33 + z] as const);
  spanne(g, ab, hakenVon(FERNLEITUNG[0]!), { sag: 1.6, n: 10 });
  leitung(g, FERNLEITUNG);
  leitung(g, ORTSLEITUNG);
  // Speisung vom Dach der Leitwarte, Abzweig zum Spulenhaus
  const orts = hakenVon(ORTSLEITUNG[0]!);
  spanne(g, LEITWARTE_HAKEN.map(([x, y, z]) => [240 + x, y, -13 + z] as const), orts);
  spanne(g, [-0.42, 0.42].map((s) => [215 + KLEMME[0] + s, KLEMME[1], 20 + KLEMME[2]] as const), orts, { sag: 0.5 });
}

const L = Math.PI / 2;
const lampen: readonly (readonly [x: number, z: number, ry: number, art: 'steht' | 'beugt', farbe?: number])[] = [
  [229, -6, 0, 'steht'], [249, -6, 0, 'steht'], [224, -20, L, 'beugt'], [257, -17, -L, 'beugt'], [240, -24, 0, 'steht', LED.gruen],
  [208, 28, 0, 'beugt'], [224.5, 27, 0, 'beugt'], [241, 27, 0, 'beugt'], [256, 36, 0, 'beugt'],
  [267.4, 22.6, 0, 'beugt'], [278.2, 22.6, 0, 'beugt'], [267.4, 35.6, 0, 'beugt'], [278.2, 35.6, 0, 'beugt'], [289, 36, 0, 'steht'],
];
/** Alles in Klemmenau außer Katzenwarte, Gelände und Wegen. Der Ring wird östlich von x = 290 angenommen. */
export const lagen: readonly Lage[] = [
  lage('hauptturm', hauptturm, 240, -33, 0, (w) => ({ ladung: mittel(w.power.level.slice(0, 5)) })),
  fest('turm-mittel', turmMittel, 250.5, -31), fest('turm-klein', turmKlein, 230, -31), fest('tantal', tantal, 257.5, -34, -0.3),
  ...[0, 1, 2].map((i) => fest(`scheibe${i}`, keramikscheibe, 256 + i * 1.6, -26 + i * 1.7, L - 0.25)),
  fest('trafo-west', trafo, 232, -22.5), fest('trafo-ost', trafo, 247, -22.5),
  lage('leitwarte', leitwarte, 240, -13, 0, (w) => ({ level: w.power.level, hoerer: hoerer(w), zittern: Math.sin(w.time * 7.3) * Math.sin(w.time * 1.9) })),
  lage('sicherungskasten', sicherungskasten, 252, -13.5, -0.12, (w) => ({ offen: smooth(0, 0.5, 1 - Math.min(...w.power.level)), failed: w.power.failed })),
  fest('warntafel', warntafel, 235, -4.6, 0.15), fest('bank-werk', sicherungsbank, 245.5, -5.5),
  ...[[227, -3.8], [250.5, -3.8]].map(([x, z], i) => fest(`zaun-süd${i}`, stiftzaun(i ? 22 : 24), x!, z!)),
  ...[[227, -41], [239, -41], [251, -41]].map(([x, z], i) => fest(`zaun-nord${i}`, stiftzaun(24), x!, z!)),
  ...[-35, -23, -11].flatMap((z, i) => [fest(`zaun-west${i}`, stiftzaun(24), 220.8, z, L), fest(`zaun-ost${i}`, stiftzaun(24), 261.5, z, L)]),
  lage('spulenhaus', spulenhaus, 215, 20, 0, (w) => ({ drehung: spulenDrehung(w.hour) })),
  fest('bank-spule', sicherungsbank, 221.5, 27.6), fest('bank-siedlung', sicherungsbank, 272.8, 36.6),
  ...RINGELHAEUSER.map((h) => fest(`ring-${h.nr}`, ringelhaus(h), h.x, h.z, h.ry)),
  ...FERNLEITUNG.map((m, i) => fest(`mast${i}`, mastGross, m.x, m.z, m.ry)), ...ORTSLEITUNG.map((m, i) => fest(`stift${i}`, mastKlein, m.x, m.z, m.ry)),
  ...lampen.map(([x, z, ry, art, farbe], i) => fest(`lampe${i}`, leuchte(art, farbe), x, z, ry)),
];
/** Schaltpult im Zimmer: x, z ab Rahmenmitte wie `Room.panel`, y ist die Oberkante des Rahmens */
export const pult = { model: schaltpult, ry: L, pose: (w: World) => schaltpult.pose({ level: w.power.level }) } as const;

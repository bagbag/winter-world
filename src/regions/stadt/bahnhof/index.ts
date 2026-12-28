import type { Model } from '../../model.ts';
import { platform, PLATFORM_BOARD } from './bahnsteig.ts';
import { STROKE, TALLY_MAX, tally } from './dienststube.ts';
import { innenbau, lights, rooms, station } from './gebaeude.ts';
import { luggageRoof, piles, trolley } from './gepaeck.ts';
import { HALL_BOARD } from './halle.ts';
import { kiosk, kioskHaut, kioskLicht, kioskWaren } from './kiosk.ts';
import type { GlassModel } from './kit.ts';

export { glassMaterial } from './glas.ts';
export { flapBoard, frist, timetable, type Arrival, type FlapBoard, type FlapSpec } from './klapptafel.ts';
export { station, rooms, innenbau, lights, tally, STROKE, TALLY_MAX, platform, kiosk, kioskHaut, kioskLicht, kioskWaren, trolley, piles, luggageRoof, HALL_BOARD, PLATFORM_BOARD };

/** Ein Modell mit beliebigem Zustand; `glass` haben nur die verglasten Bauten. */
export type Placed = { readonly key: string; readonly model: Model<never> & Partial<Pick<GlassModel, 'glass'>>; readonly x: number; readonly y: number; readonly z: number; readonly ry: number };

/** Lage in Tischkoordinaten. Alles auf dem Bahnsteig steht auf dessen Oberkante. */
const DECK = 0.3;
export const placement: readonly Placed[] = [
  { key: 'gebäude', model: station, x: -12, y: 0, z: 41.6, ry: 0 },
  { key: 'bahnsteig', model: platform, x: -12, y: 0, z: 45, ry: 0 },
  { key: 'kiosk', model: kiosk, x: -0.9, y: 0, z: 41.85, ry: 0 },
  { key: 'gepäckdach', model: luggageRoof, x: -24.2, y: 0, z: 41.75, ry: 0 },
  { key: 'wagen', model: trolley, x: -20.75, y: DECK, z: 44.42, ry: 0.06 },
  { key: 'stapel/1', model: piles[0]!, x: -10.35, y: DECK, z: 43.92, ry: 0.1 },
  { key: 'stapel/2', model: piles[1]!, x: 1.15, y: DECK, z: 43.95, ry: -0.1 },
  { key: 'stapel/3', model: piles[2]!, x: -26.25, y: DECK, z: 43.88, ry: 0.15 },
];
/** Klapptafeln in Tischkoordinaten, ersetzen `built.board` */
export const boards = [
  { ...HALL_BOARD, at: [HALL_BOARD.at[0] - 12, HALL_BOARD.at[1], HALL_BOARD.at[2] + 41.6 + 0.012] as const },
  { ...PLATFORM_BOARD, at: [PLATFORM_BOARD.at[0] - 12, PLATFORM_BOARD.at[1], PLATFORM_BOARD.at[2] + 45 + 0.012] as const },
];

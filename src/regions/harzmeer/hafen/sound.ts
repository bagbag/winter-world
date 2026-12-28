import { bed, seldom } from '../../../audio/kinds.ts';
import type { SoundPlan } from '../../contract.ts';
import { manned } from '../../hear.ts';
import { craneRuns } from './dienst.ts';
import { wal } from '../wal.ts';
import { CRANE, EDGE, RAFT, onRaft } from './masse.ts';

/** Hafen: Harz schwappt träger als Wasser. */
export const sound: SoundPlan = {
  kinds: { kran: bed('motor', 0.22, 0.8), tauwerk: seldom('knarren', 0.16, [3, 11], [0.55, 0.8]) },
  sounds: () => [
    { id: 'hafen/meer', kind: 'meer', at: [EDGE[0], EDGE[1], EDGE[2] + 9], near: 16, reach: 80, gain: 0.7 },
    { id: 'hafen/möwen', kind: 'möwen', at: [EDGE[0] + 8, 4, EDGE[2] + 6], near: 14, reach: 80, level: (w) => (w.daylight > 0.25 ? 1 : 0) },
    { id: 'hafen/kran', kind: 'kran', at: [CRANE[0], CRANE[1] + 3, CRANE[2]], near: 8, reach: 48, level: (w) => (craneRuns(w) ? 1 : 0) },
    { id: 'hafen/tauwerk', kind: 'tauwerk', at: [EDGE[0] - 12, EDGE[1], EDGE[2] + 1], near: 8, reach: 42 },
    { id: 'hafen/bude', kind: 'bratfett', at: [...onRaft(-0.4, -1.7)], near: 8, reach: 42, level: manned('harzmeer/hafen:ausschank') },
    { id: 'hafen/wal', kind: 'wal', at: (w, out) => { const q = wal(w.hour); return Object.assign(out, { x: q?.x ?? -96, y: -7, z: q?.z ?? 184, muffle: 0.3 }); }, near: 20, reach: 105, level: (w) => wal(w.hour)?.kraft ?? 0 },
    { id: 'hafen/floß', kind: 'wasser', at: [RAFT[0], RAFT[1], RAFT[2] + 3], near: 8, reach: 42, gain: 0.6, seed: 5 },
  ],
};

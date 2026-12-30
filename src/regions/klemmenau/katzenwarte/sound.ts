import { strike } from '../../../audio/cues.ts';
import { bell } from '../../../audio/kinds.ts';
import type { SoundPlan } from '../../contract.ts';
import { net, spot } from '../../hear.ts';
import { AUSGUCK, KATZENGLOCKE, SCHUTZRAUM } from './lage.ts';
import { standVon } from './zustand.ts';

/** Katzenwarte. Die Katze selbst klingt aus src/audio, hier ruft man nur nach ihr. */
export const sound: SoundPlan = {
  kinds: { halsband: bell('schelle', 0.5, 1.3) },
  cues: { [KATZENGLOCKE]: (s, mal) => strike(s, spot(AUSGUCK, 0, 11, 0), 10, 70, [0, 1, 2, 3, 4].map((k) => ['schelle', k * 0.45, 0.45 - k * 0.06, 1.2 + (mal % 3) * 0.12] as const)) },
  sounds: () => [
    { id: 'katzenwarte/glöckchen', kind: 'halsband', at: spot(AUSGUCK, 0, 11, 0), near: 8, reach: 60, level: (w) => (w.events.t.katze! >= 0 ? 1 : 0), drive: (w) => standVon(w).ausguck.läuten },
    { id: 'katzenwarte/schutzraum', kind: 'stimmen', at: spot(SCHUTZRAUM, 0, 1, 0), near: 8, reach: 46, gain: 0.8, seed: 51 },
    { id: 'katzenwarte/griff', kind: 'trafo', at: spot(AUSGUCK, 0, 13, 0), near: 6, reach: 34, quarter: net('Klemmenau') },
  ],
};

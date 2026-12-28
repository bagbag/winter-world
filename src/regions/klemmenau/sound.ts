import type { DistrictId, SoundPlan } from '../contract.ts';
import { sound as katzenwarte } from './katzenwarte/sound.ts';
import { sound as ladestation } from './ladestation/sound.ts';
import { sound as umspannwerk } from './umspannwerk/sound.ts';

export const sounds: Readonly<Record<DistrictId, SoundPlan>> = {
  'klemmenau/katzenwarte': katzenwarte, 'klemmenau/ladestation': ladestation,
  'klemmenau/umspannwerk': umspannwerk,
};

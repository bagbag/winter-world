import type { Sound } from '../audio.ts';
import type { World } from '../sim/world.ts';
import type { DistrictId, SoundPlan } from './contract.ts';

/** Klang der Areale. Die Stadt klingt noch aus src/audio, neue Areale tragen sich hier mit ihrer sound.ts ein. */
export const sounds: Readonly<Record<DistrictId, SoundPlan>> = {};

/** Meldet alle Klänge der Areale an. Einmal nach dem Anlegen von Welt und Ton rufen. */
export function announce(to: Sound, w: World): void {
  for (const s of Object.values(sounds)) {
    for (const [name, kind] of Object.entries(s.kinds ?? {})) to.kind(name, kind);
    for (const [event, cue] of Object.entries(s.cues ?? {})) to.cue(event, cue);
    to.add(...(s.sounds?.(w) ?? []));
    for (const v of s.venues?.(w) ?? []) to.venue(v);
  }
}

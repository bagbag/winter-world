import type { Sound } from '../audio.ts';
import type { World } from '../sim/world.ts';
import type { DistrictId, SoundPlan } from './contract.ts';
import { sounds as vorlaeufig } from './vorlaeufig/sound.ts';
import { sounds as klemmenau } from './klemmenau/sound.ts';
import { sounds as glutwinkel } from './glutwinkel/sound.ts';
import { sounds as streichholzwald } from './streichholzwald/sound.ts';
import { sounds as wollweiden } from './wollweiden/sound.ts';
import { sounds as gipsgebirge } from './gipsgebirge/sound.ts';
import { sounds as harzmeer } from './harzmeer/sound.ts';
import { sounds as buecherkuppen } from './buecherkuppen/sound.ts';
import { sounds as stadt } from './stadt/sound.ts';

/**
 * Klang der Areale. Eine Region kommt hier zugleich mit `all-plans.ts` dazu: `...harzmeer` aus `./harzmeer/sound.ts`.
 * Was die Stadt schon immer hören lässt, Züge, Markt und Musik, steht in src/audio.
 */
export const sounds: Readonly<Record<DistrictId, SoundPlan>> = { ...stadt, ...buecherkuppen, ...harzmeer, ...gipsgebirge, ...wollweiden, ...streichholzwald, ...glutwinkel, ...klemmenau, ...vorlaeufig };

/** Meldet alle Klänge der Areale an. Einmal nach dem Anlegen von Welt und Ton rufen. */
export function announce(to: Sound, w: World): void {
  for (const s of Object.values(sounds)) {
    for (const [name, kind] of Object.entries(s.kinds ?? {})) to.kind(name, kind);
    for (const [event, cue] of Object.entries(s.cues ?? {})) to.cue(event, cue);
    to.add(...(s.sounds?.(w) ?? []));
    for (const v of s.venues?.(w) ?? []) to.venue(v);
  }
}

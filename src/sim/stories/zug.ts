import type { World } from '../world.ts';
import type { Tale } from './index.ts';

/* Herr Eilig verpasst jeden Zug. Sein Päckchen bringt ihm einen, den er nicht verpassen kann. */

export const zug: Tale = {
  id: 'geschichte:zug', title: 'Sein eigener Zug', who: ['Herr Eilig'], kind: 'eigener-zug', facts: {},
  awake: () => true,
  states: {
    wartet: ({ w: { parcels, people: { eilig } }, go, tell }) => {
      if (!eilig.inside || !eilig.home || !parcels.delivered.has(eilig.home.id)) return;
      go('fährt');
      tell('fährt');
    },
    // Er bleibt, auch wenn die nächste Runde Päckchen beginnt.
    fährt: () => undefined,
  },
  beats: { fährt: { at: 'Herr Eilig', weight: 7, text: () => 'Herr Eilig hat jetzt einen eigenen Zug. Er fährt im Schaufenster und kommt immer wieder.' } },
  open: () => null,
};
/** Fährt der kleine rote Zug im Schaufenster unter seiner Wohnung? */
export const zugImFenster = (w: World): boolean => w.stories.get(zug).state === 'fährt';

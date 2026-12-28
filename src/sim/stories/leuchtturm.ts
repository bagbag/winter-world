import type { World } from '../world.ts';
import type { Tale } from './index.ts';

/* G1 bis zum leuchtenden Turm. Der abgebrannte Docht kommt mit den Booten, die den neuen bringen. */

const TURM = 'ort:leuchtturm';
export const leuchtturm: Tale = {
  id: 'geschichte:leuchtturm', title: 'Wir haben jetzt einen', who: ['Leuchtturmwärter Quast', TURM], kind: 'leuchtturm', facts: {},
  awake: (w) => w.people.visits.rooms.has('harzmeer/leuchtturm:wache'),
  states: {
    dunkel: ({ w, age, go, tell }) => {
      if (w.weather.kind !== 'nebel' && age < 24) return;
      go('gekränkt');
      tell('leserbrief');
    },
    gekränkt: ({ w, age, go, tell }) => {
      if (age < 6 || w.hour < 16) return;
      go('leuchtet');
      tell('leuchtet');
    },
    leuchtet: () => undefined,
  },
  beats: {
    leserbrief: { at: TURM, weight: 6, text: () => 'Ein Leserbrief. Er lautet: „Doch.“ Gezeichnet Quast, Leuchtturm.' },
    leuchtet: { at: TURM, weight: 8, text: () => 'Es gibt einen Leuchtturm. Er war vermutlich schon länger da.' },
  },
  open: ({ state }) => (state === 'gekränkt' ? 'Was macht er jetzt?' : null),
};
export const leuchtet = (w: World): boolean => w.stories.get(leuchtturm).state === 'leuchtet';

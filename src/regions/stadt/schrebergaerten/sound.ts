import { counted, mixed, seldom } from '../../../audio/kinds.ts';
import { hours } from '../../../audio/sources.ts';
import type { SoundPlan } from '../../contract.ts';
import { bahngarten } from './bahn.ts';
import { lage } from './index.ts';

const yard = lage.find((l) => l.model === bahngarten)!.at;
/** Auch im Stand entweicht ein wenig Dampf. */
const steam = seldom('zisch', 0.05, [3, 9], [1.8, 2.2]);
const lid = [hours(11.5, 14), hours(17, 21)] as const;
/** Schrebergärten. Die Meisen wohnen in src/audio unter „gärten“. */
export const sound: SoundPlan = {
  kinds: { gartenbahn: mixed(steam, counted(['auspuff', 0, 0.1, 2])), schranke: counted(['schelle', 0, 0.12, 1.3]) },
  sounds: () => {
    let x = 0, z = 0, way = 0, shut = 0, rings = 0;
    return [
      {
        id: 'gärten/bahn', kind: 'gartenbahn', near: 5, reach: 25,
        at: (w, out) => {
          const o = bahngarten.pose(w)['lok']!;
          out.x = yard[0] + (o.x ?? 0);
          out.y = 0.7;
          out.z = yard[2] + (o.z ?? 0);
          way += Math.hypot(out.x - x, out.z - z);
          x = out.x;
          z = out.z;
        },
        drive: () => way / 0.35,
      },
      {
        id: 'gärten/schranke', kind: 'schranke', at: [yard[0], 1, 67.1], near: 5, reach: 27,
        drive: (w) => {
          const now = (bahngarten.pose(w)['pforte']?.rz ?? 1) < 0.7 ? 1 : 0;
          if (now > shut) rings++;
          shut = now;
          return rings;
        },
      },
      { id: 'gärten/glut', kind: 'öfchen', at: [31.65, 1.2, 71.55], near: 6, reach: 27 },
      { id: 'gärten/grill', kind: 'bratfett', at: [31.65, 1.2, 71.55], near: 7, reach: 38, level: (w) => lid[0](w) + lid[1](w) },
    ];
  },
};

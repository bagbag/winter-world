import { heightAt } from '../../../world/layout.ts';
import type { Scene } from '../../contract.ts';
import type { Model } from '../../model.ts';
import { place } from '../../place.ts';
import { punkt, type Fuß } from '../lage.ts';
import { ausguck, dorfplatz, fischkran, gabentisch, schutzFest, schutzLicht, schutzNah, schutzraum, warntafel } from './index.ts';
import { AUSGUCK, DORFPLATZ, FISCHKRAN, GABENTISCH, SCHUTZRAUM, WARNTAFEL } from './lage.ts';
import { standVon } from './zustand.ts';

/** Die Katze selbst steht nicht hier: Sie sitzt im Zimmer und gehört zu view/room.ts. */
export const scene: Scene = {
  build: (site) => {
    const put = <S>(model: Model<S>, o: Fuß, lit?: string) => place(site, model, [o.x, heightAt(o.x, o.z), o.z], o.ry, lit);
    put(dorfplatz, DORFPLATZ);
    let licht = 1;
    const turm = put({ ...ausguck, lamps: ausguck.lamps.map((l, i) => (i ? l : { ...l, on: () => licht })) }, AUSGUCK, 'kork'), tafel = put(warntafel, WARNTAFEL), kran = put(fischkran, FISCHKRAN), tisch = put(gabentisch, GABENTISCH);
    // Kerze und Petroleumlaterne: Im Schutzraum brennt auch ohne Netz Licht.
    const { x: sx, z: sz, ry } = SCHUTZRAUM, stube = site.interior({ at: [sx, heightAt(sx, sz), sz], ry, ...schutzLicht((w) => standVon(w).schutzraum.tür) });
    const raum = put({
      ...schutzraum, lamps: [],
      base: (g) => { schutzraum.base(g); stube(schutzFest)(g); }, detail: (g) => { schutzraum.detail(g); stube(schutzNah)(g); },
    }, SCHUTZRAUM);
    for (const { x, z, r, color, power } of schutzraum.lamps) {
      const [a, b] = punkt(SCHUTZRAUM, x, z);
      site.lamp({ x: a, z: b, r, color, power, q: -1 });
    }
    return {
      update: (w, _dt, eye) => {
        const s = standVon(w, eye.calm);
        licht = +s.ausguck.licht;
        turm.pose(s.ausguck);
        tafel.pose(s.tafel);
        kran.pose(s.kran);
        raum.pose(s.schutzraum);
        tisch.pose(s.gaben);
      },
    };
  },
};

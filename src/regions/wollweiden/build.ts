import { smooth } from '../../core/math.ts';
import { Path, pose, spline } from '../../core/path.ts';
import { heightAt } from '../../world/layout.ts';
import { ring } from '../../world/table/index.ts';
import type { RegionScene } from '../contract.ts';
import type { V3 } from '../model.ts';
import { place } from '../place.ts';
import { scene as land } from './land/build.ts';
import { scene as muehlen } from './muehlen/build.ts';
import { RUHE, faden, landschaft } from './muehlen/index.ts';
import { scene as schafweide } from './schafweide/build.ts';
import { scene as spinnerei } from './spinnerei/build.ts';

/** Verlauf des roten Fadens: vom Ende am Roten Knäuel um die Weide, unter dem Ring hindurch, am Dorf vorbei in Mutter Masches Korb. */
export const FADEN_WEG = [
  [-275.1, 183.9], [-273.5, 187], [-269, 190], [-262, 190.4], [-252, 190.7], [-243, 189.8], [-236, 186.6], [-229, 180], [-227.4, 168], [-227, 156], [-226.4, 150.4], [-222, 148], [-214.5, 146.4], [-210.6, 142], [-209.4, 135], [-208, 131.6], [-206.4, 131.1],
] as const;

/** Unter dem Gleisbett verschwindet der Faden im Boden, davor und dahinter taucht er weich ab. */
const tiefe = (x: number, z: number): number => 0.6 * smooth(3.4, 2.4, ring.nearest(x, z).d);

export const scene: RegionScene = {
  build: (site) => {
    for (const p of landschaft) place(site, p.model, [p.x, p.y ?? heightAt(p.x, p.z), p.z], p.ry).pose(RUHE);
    const way = new Path(spline(FADEN_WEG)), o = pose(), n = Math.round(way.len);
    faden(site.g, Array.from({ length: n + 1 }, (_, i): V3 => { way.at((i / n) * way.len, o); return [o.x, heightAt(o.x, o.z) - tiefe(o.x, o.z), o.z]; }));
    return land.build(site);
  },
  districts: { 'wollweiden/muehlen': muehlen, 'wollweiden/schafweide': schafweide, 'wollweiden/spinnerei': spinnerei },
};

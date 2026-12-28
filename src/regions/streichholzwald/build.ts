import { heightAt } from '../../world/layout.ts';
import type { Draw, RegionScene } from '../contract.ts';
import { scene as baumschule } from './baumschule/build.ts';
import { scene as feuerwache } from './feuerwache/build.ts';
import { scene as kalterOfen } from './kalter-ofen/build.ts';
import { abgebrannt, muetzenleine, warnschild } from './kleinteile.ts';
import { scene as kragenknopf } from './kragenknopf/build.ts';
import { land } from './land/build.ts';
import { kleines, type Kleines } from './plan.ts';
import { scene as saegewerk } from './saegewerk/build.ts';

const FORM: Readonly<Record<Kleines['art'], Draw>> = {
  abgebrannt, 'mützen': muetzenleine, flamme: (g) => warnschild(g, 'flamme'), sonne: (g) => warnschild(g, 'sonne'),
};

/** Die Bäume zeichnet der Kern, siehe wald.ts. */
export const scene: RegionScene = {
  build: (site) => {
    for (const k of kleines) site.near(k.x, k.z, (g) => g.at(k.x, heightAt(k.x, k.z), k.z, k.ry, () => FORM[k.art](g)));
    return land.build(site);
  },
  districts: {
    'streichholzwald/saegewerk': saegewerk, 'streichholzwald/baumschule': baumschule, 'streichholzwald/feuerwache': feuerwache, 'streichholzwald/kalter-ofen': kalterOfen, 'streichholzwald/kragenknopf': kragenknopf,
  },
};

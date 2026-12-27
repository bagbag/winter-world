import type { Plot } from './contract.ts';
import { plots as stadt } from './stadt/plots.ts';
import { plots as buecherkuppen } from './buecherkuppen/plots.ts';
import { plots as gipsgebirge } from './gipsgebirge/plots.ts';
import { plots as glutwinkel } from './glutwinkel/plots.ts';
import { plots as harzmeer } from './harzmeer/plots.ts';
import { plots as klemmenau } from './klemmenau/plots.ts';
import { plots as streichholzwald } from './streichholzwald/plots.ts';
import { plots as vorlaeufig } from './vorlaeufig/plots.ts';
import { plots as wollweiden } from './wollweiden/plots.ts';

/** Grundstücke aller Regionen, auch der noch rohen: Wer hier baut, kennt so schon seine Nachbarn. */
export const plots: readonly Plot[] = [...stadt, ...buecherkuppen, ...gipsgebirge, ...glutwinkel, ...harzmeer, ...klemmenau, ...streichholzwald, ...vorlaeufig, ...wollweiden];

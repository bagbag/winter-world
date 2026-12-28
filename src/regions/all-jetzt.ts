import { jetzt as buecherkuppen } from './buecherkuppen/jetzt.ts';
import { quarterOf } from '../world/layout.ts';
import { REGIONS, regionId } from '../world/table/regions.ts';
import type { Jetzt } from './contract.ts';
import { jetzt as gipsgebirge } from './gipsgebirge/jetzt.ts';
import { jetzt as glutwinkel } from './glutwinkel/jetzt.ts';
import { jetzt as harzmeer } from './harzmeer/jetzt.ts';
import { jetzt as klemmenau } from './klemmenau/jetzt.ts';
import { jetzt as stadt } from './stadt/jetzt.ts';
import { jetzt as streichholzwald } from './streichholzwald/jetzt.ts';
import { jetzt as vorlaeufig } from './vorlaeufig/jetzt.ts';
import { jetzt as wollweiden } from './wollweiden/jetzt.ts';

/** Eine Gegend ist dunkel. Beim großen Stromausfall steht das schon beim Pult. */
const dunkel = REGIONS.filter((r) => r.key !== 'stadt').map(({ key }): Jetzt => ({ id: `dunkel-${key}`, text: 'Hier ist das Licht ausgegangen. Gleich kommt jemand', at: regionId(key), weight: 5, when: (w) => w.power.failed[quarterOf(key)]! && !w.power.out }));

/** Was gerade geschieht, aus allen Gegenden, das Wichtigste zuerst. Gelesen wird es in sim/port.ts. */
export const jetzt: readonly Jetzt[] = [...stadt, ...streichholzwald, ...klemmenau, ...gipsgebirge, ...buecherkuppen, ...glutwinkel, ...wollweiden, ...vorlaeufig, ...harzmeer, ...dunkel].sort((a, b) => b.weight - a.weight);

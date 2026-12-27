import type { Look } from './look.ts';

/** Handverlesen, wo der Zufall Nachbarn zu ähnlich macht. Schlüssel ist die feste Hausnummer der Stadt. */
export const TOWN: Readonly<Record<number, Partial<Look>>> = {
  3: { shop: 'bücher' },
  4: { shop: 'blumen' },
  5: { shop: 'hüte' },
  9: { shop: 'uhren' },
  11: { shop: 'tee' },
  23: { shop: 'schlüssel', bay: 'erker' },
};

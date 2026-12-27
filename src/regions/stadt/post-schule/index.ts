import type { Model, V3 } from '../../model.ts';
import { schneeburg, wettbewerb } from './hof.ts';
import { post, postGlas } from './post.ts';
import { klassenzimmer, schulGlas } from './schule.ts';

export { POST_FIGUREN, POST_RAUM, überlauf } from './post.ts';
export { SCHUL_FIGUREN, SCHUL_RAUM } from './schule.ts';
/** Bauwerke mit ihrer Lage am Tisch, Fuß am Boden, alle nach Süden ausgerichtet */
const ort = <S>(model: Model<S>, x: number, z: number): { readonly model: Model<S>; readonly at: V3 } => ({ model, at: [x, 0, z] });
export const orte = {
  post: ort(post, 14.6, -3.3),
  klasse: ort(klassenzimmer, -40.25, -4.2),
  figuren: ort(wettbewerb, -39.2, -1.66),
  burg: ort(schneeburg, -36.15, -4.7),
} as const;
export const glas = { post: postGlas, klasse: schulGlas } as const;

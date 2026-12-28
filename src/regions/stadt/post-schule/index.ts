import type { Model, V3 } from '../../model.ts';
import { schneeburg, wettbewerb } from './hof.ts';
import { POST_RAUM, post, postGlas, postInnen } from './post.ts';
import { SCHUL_RAUM, klasseInnen, klassenzimmer, schulGlas } from './schule.ts';

export { POST_FIGUREN, überlauf } from './post.ts';
export { SCHUL_FIGUREN } from './schule.ts';
/** Bauwerke mit ihrer Lage am Tisch, Fuß am Boden, alle nach Süden ausgerichtet */
const ort = <S>(model: Model<S>, x: number, z: number): { readonly model: Model<S>; readonly at: V3 } => ({ model, at: [x, 0, z] });
export const orte = {
  post: ort(post, 14.6, -3.3),
  klasse: ort(klassenzimmer, -40.25, -4.2),
  figuren: ort(wettbewerb, -39.2, -1.66),
  burg: ort(schneeburg, -36.15, -4.7),
} as const;
export const glas = { post: postGlas, klasse: schulGlas } as const;
/** Innenräume: Licht und Kasten, dazu die Zeichner, die darunter gehören */
export const räume = { post: { plan: POST_RAUM, ...postInnen }, klasse: { plan: SCHUL_RAUM, ...klasseInnen } } as const;

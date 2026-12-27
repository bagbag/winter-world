import type { Shot } from './shots.ts';
import { shots as stadt } from './stadt/film.ts';

export const shots: readonly Shot[] = [...stadt];

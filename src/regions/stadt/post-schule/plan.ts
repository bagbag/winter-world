import type { Content } from '../../contract.ts';
import { place } from '../ort.ts';

export const plan: Content = {
  places: [place('post', 'Post', 'Zwei Schalter, einer davon zur Zierde.', 'brief', [12, 3, -7.5], 2)],
};

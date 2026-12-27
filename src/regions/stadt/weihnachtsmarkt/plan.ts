import type { Content } from '../../contract.ts';
import { place } from '../ort.ts';

export const plan: Content = {
  places: [
    place('markt', 'Weihnachtsmarkt', 'Acht Buden, ein Karussell und der Geruch von gebrannten Mandeln.', 'stand', [-12, 2, 5], 1),
    place('baum', 'Der Große Baum', 'Elf Einheiten hoch, davon eine Stern.', 'tanne', [-12, 6, 5], 2),
  ],
};

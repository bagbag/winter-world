import { dolly, type Shot } from '../../shots.ts';
import { ORT, TISCH, hinaus } from './masse.ts';

const ab = (x: number, y: number, z: number): [number, number, number] => { const p = hinaus(x, z); return [p.x, y, p.z]; };
/** Über die Mauerkrone hinein bis zum Klubhaus auf der Anlage */
export const shots: readonly Shot[] = [
  dolly('klub', 18, ab(4.5, 13.5, 10.5), ab(0.5, 8.6, 4.6), [ORT.x, 3.4, ORT.z], ab(0.16, TISCH.y, 0.6), () => 0.9, { ap: 1.2 }),
];

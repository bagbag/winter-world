import * as THREE from 'three';
import { Mood } from './light.ts';

/** So weit liegen die Stände auseinander, für die `tools/masken.mjs` rechnet, und so weit daneben darf das Licht stehen. In Grad. */
const SCHRITT = 6, DANEBEN = 5;
/** Woher das Licht kommen kann: Die Sonne läuft jeden Tag dieselbe Bahn, der Mond steht still. Vormittag, Nachmittag (ein Stand gehört zu beiden), Mond. */
export function lichtbahn(): readonly (readonly THREE.Vector3[])[] {
  const m = new Mood(), sonne: THREE.Vector3[] = [];
  for (let hour = 5; hour < 20; hour += 0.05) {
    const { sunDir } = m.set({ hour, daylight: 1, cloud: 0, snowfall: 0 });
    if (!sonne.length || sonne.at(-1)!.angleTo(sunDir) >= THREE.MathUtils.degToRad(SCHRITT)) sonne.push(sunDir.clone());
  }
  const mitte = sonne.length >> 1;
  return [sonne.slice(0, mitte + 1), sonne.slice(mitte), [m.set({ hour: 0, daylight: 0, cloud: 0, snowfall: 0 }).sunDir.clone()]];
}
/** Zu welchem Teil der Bahn eine Richtung gehört; −1: zu keinem */
export function lichtteil(): (dir: THREE.Vector3) => number {
  const bahn = lichtbahn(), nah = Math.cos(THREE.MathUtils.degToRad(DANEBEN));
  return (dir) => {
    let best = nah, teil = -1;
    for (let i = 0; i < bahn.length; i++) for (const d of bahn[i]!) {
      const c = d.dot(dir);
      if (c > best) {
        best = c;
        teil = i;
      }
    }
    return teil;
  };
}

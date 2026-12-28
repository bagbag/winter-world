/** Gemeinsam für market.test.ts und market-sprung.test.ts: eine Welt mit festem Wetter, Zeit bis zu einer Stunde, die Fläche des Markts */
import './nur-stadt.ts';
import { DAY_SECONDS, STEP, World } from '../src/sim/world.ts';

const HOUR = DAY_SECONDS / 24;
export const onMarket = (p: { x: number; z: number }) => p.x > -26.3 && p.x < 2.3 && p.z > -4.2 && p.z < 14.2;
/** Läuft bis zur nächsten vollen Stunde h und ruft bei jedem Schritt `each`. */
export const runTo = (w: World, h: number, each: () => void = () => {}) => {
  let left = (((h - w.hour) % 24) + 24) % 24 || 24;
  for (left *= HOUR; left > 0; left -= STEP) {
    w.step(STEP);
    each();
  }
};
export const settled = (kind: 'klar' | 'schnee' = 'klar'): World => {
  const w = new World();
  w.weather.auto = false;
  w.weather.set(kind, 1e9);
  return w;
};

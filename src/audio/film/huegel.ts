import type { World } from '../../sim/world.ts';
import type { FilmTon } from './filmton.ts';
import { instrumente, type Stück } from './stueck.ts';
import type { Folgenton, Szene } from './szenen.ts';

/** Folge 3. Zwirn stapft: „Das ist ein Hü-gel, das ist ein Hü-gel.“ Viermal derselbe Schritt, sehr überzeugt, auf der Tuba. */
export const STAPFEN: Stück = {
  tempo: 116, gain: 0.95,
  spuren: { tuba: { noten: "f'4 f' c' c' | f' g' a'2 | g'4 g' c' c' | g' a' f'2", klang: [['tuba', -12, 0.34, 0.62]] } },
};
/** Krümel hüpft hoch auf dem Xylophon darüber hin, zwei Töne je Hüpfer, in derselben Tonart. */
export const HÜPFEN = [[77, 81], [84, 81], [79, 82], [84, 79], [81, 84], [89, 84]] as const;

const hüpft = (f: FilmTon, w: World): void => {
  const k = w.regie.lage('krümel');
  if (!k) return;
  f.gang('krümel', k, 0.42, (n) => k.haltung === 'schleicht' && f.nah(['knirsch', 0, 0.16, n % 2 ? 1.5 : 1.35]), () => {
    if (k.haltung !== 'hüpfen') return;
    f.töne('klangstab', HÜPFEN[f.zähle('hüpfer') % HÜPFEN.length]!, 0.2, 0.2);
    f.nah(['schneeball', 0.55, 0.12, 1.5]);
  });
};
const weide = (k: number) => (id: string): number => (id === 'schafweide/herde' ? k : 0);
const SCHNEE = [['wind', 0.035, 0.8, 900]] as const;

const szenen: Record<string, Szene> = {
  '1.1': { grund: SCHNEE, welt: weide(0.35), weiter: hüpft },
  '1.2': { grund: SCHNEE, musik: { stück: STAPFEN, warte: 0.25 } },
  // Ein tiefer Atemzug, ein und aus. Danach gehört die Stille den Kindern: Das ist ein Schaf!
  '1.3': { grund: SCHNEE, beginn: (f) => { f.laut('luftholen', 0.2, { nach: 0.3, tempo: 0.62 }); f.laut('sausen', 0.14, { nach: 2.8, tempo: 1.1 }); } },
  '1.4': { grund: SCHNEE, weiter: (f, w) => { const k = w.regie.lage('krümel'); if (k?.haltung === 'schleicht') f.einmal('schwupp', () => f.laut('quietschen', 0.13, { tempo: 1.5 })); hüpft(f, w); } },
};
export const hügel: Folgenton = {
  szenen,
  vorrat: { 1: [...instrumente(STAPFEN), 'klangstab', 'knirsch', 'schneeball', 'wind'] },
  laute: { 1: ['luftholen', 'sausen', 'quietschen'] },
};

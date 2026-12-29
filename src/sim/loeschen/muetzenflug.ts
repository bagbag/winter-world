import type { Spot } from '../../contract.ts';
import { lerp } from '../../core/math.ts';
import { floorAt, houses, inRect } from '../../world/layout.ts';
import { KOPF, hölzer, landWald } from '../../world/wald.ts';
import type { World } from '../world.ts';
import { verdeckt } from './sicht.ts';
import { begehbar } from './wege.ts';

/** So lange fliegt eine heruntergestupste Mütze, so lange liegt sie danach da, und so lange versinkt sie. */
export const FLUG = 1.15, LIEGT = 14, VERSINKT = 1.2;
/** So hoch steigt sie über die gerade Linie. */
const BOGEN = 4.5;
/** Wo sie nach dem Anteil `u` ihres Flugs ist */
export const mützenbahn = (von: Spot, nach: Spot, u: number): Spot => ({ x: lerp(von.x, nach.x, u), y: lerp(von.y, nach.y, u) + 4 * BOGEN * u * (1 - u), z: lerp(von.z, nach.z, u) });

/** Ob sie auf diesem Weg an jedem Stamm, Baum und Haus vorbeikommt, mit ihrer ganzen Breite */
function frei(von: Spot, nach: Spot, i: number): boolean {
  const breit = 0.55 * hölzer()[i]!.s, nah = (q: { readonly x: number; readonly z: number }): boolean => Math.abs(q.x - von.x) < 10 && Math.abs(q.z - von.z) < 10;
  const stämme = hölzer().filter((h, n) => n !== i && nah(h)), bäume = landWald().filter((b) => b.kind !== 'streichholz' && b.kind !== 'muetzenholz' && nah(b));
  // Wen sie schon oben auf dem Kopf berührt, von dem löst sie sich erst.
  const eng = new Set(stämme.filter((h) => Math.hypot(von.x - h.x, von.z - h.z) < 0.5 * h.s + breit));
  for (let u = 0.05; u <= 1.001; u += 0.05) {
    const p = mützenbahn(von, nach, u);
    if (stämme.some((h) => (u > 0.3 || !eng.has(h)) && p.y < h.y + (KOPF + 1) * h.hoch + breit && Math.hypot(p.x - h.x, p.z - h.z) < 0.5 * h.s + breit)) return false;
    // Tannen werden nach oben schmaler.
    if (bäume.some((b) => { const hoch = (p.y - breit - floorAt(b.x, b.z)) / (5.2 * b.s); return hoch < 1 && Math.hypot(p.x - b.x, p.z - b.z) < 1.3 * b.s * (1 - Math.max(0, hoch)) + breit; })) return false;
    if (houses.some((h) => inRect(h, p.x, p.z, breit))) return false;
  }
  return true;
}
/** Wohin die Mütze von diesem Kopf fliegt: dorthin, wo man sie am besten liegen sieht. null: Rundum steht alles zu dicht, dann bleibt sie oben. */
export function landeplatz(w: World, i: number, von: Spot): Spot | null {
  const blick = Math.atan2(w.viewer.x - von.x, w.viewer.z - von.z), orte: { at: Spot; wert: number }[] = [];
  for (let n = 0; n < 24; n++) for (const r of [4.2, 3.2, 5.4, 6.6, 2.2, 1.7, 7.8]) {
    const a = (n / 24) * Math.PI * 2, x = von.x + Math.sin(a) * r, z = von.z + Math.cos(a) * r, seite = Math.abs(Math.atan2(Math.sin(a - blick), Math.cos(a - blick)));
    // Wo niemand gehen kann, landet sie nur, wenn sonst nirgends Platz ist.
    orte.push({ at: { x, y: floorAt(x, z), z }, wert: Math.abs(seite - 0.9) + 0.35 * Math.abs(r - 4.2) + (begehbar(x, z) ? 0 : 9) });
  }
  const gut = orte.sort((a, b) => a.wert - b.wert).filter(({ at }) => frei(von, at, i));
  return (gut.find(({ at }) => !verdeckt(w, at.x, at.z)) ?? gut[0])?.at ?? null;
}

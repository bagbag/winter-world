import type { Spot } from '../../contract.ts';
import { clamp } from '../../core/math.ts';
import type { XZ } from '../../core/path.ts';
import { floorAt, houses, inRect } from '../../world/layout.ts';
import { KOPF, hölzer, landWald } from '../../world/wald.ts';
import type { World } from '../world.ts';
import { spitze } from '../streichholz.ts';
import { verdeckt } from './sicht.ts';
import { begehbar } from './wege.ts';

/** Wie Wasser fliegt, für die Ansicht und für die Frage, wo man sich zum Löschen hinstellt. Es fällt etwas milder als in echt. */
export const FALL = 11;
const TEMPO = 15, KURZ = 0.22, LANG = 0.75;
/** Sekunden von hier bis dort */
export const flugzeit = (a: Spot, b: Spot): number => clamp(Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) / TEMPO, KURZ, LANG);
/** So viel Platz braucht der Strahl neben einem Stamm. */
const LUFT = 0.75;

/** Ob die Bahn von einem, der bei x, z steht, zum Kopf dieses Holzes frei ist: kein anderes Holz, kein Baum, kein Haus */
export function bahnFrei(w: World, x: number, z: number, i: number): boolean {
  const k = spitze(w, i), a = { x, y: floorAt(x, z) + 0.6, z }, dx = k.x - x, dz = k.z - z, l2 = dx * dx + dz * dz, t = flugzeit(a, k), hoch = (u: number): number => a.y + (k.y - a.y) * u + (FALL * t * t * u * (1 - u)) / 2;
  const imWeg = (q: { readonly x: number; readonly z: number }, breit: number, oben: number): boolean => {
    const u = ((q.x - x) * dx + (q.z - z) * dz) / l2;
    return u > -0.05 && u < 0.97 && Math.hypot(x + dx * u - q.x, z + dz * u - q.z) < breit + LUFT && hoch(clamp(u)) < oben;
  };
  if (hölzer().some((h, n) => n !== i && Math.abs(h.x - x) < 9 && Math.abs(h.z - z) < 9 && imWeg(h, 0.25, h.y + (KOPF + 0.8) * h.hoch))) return false;
  if (landWald().some((b) => b.kind !== 'streichholz' && b.kind !== 'muetzenholz' && Math.abs(b.x - x) < 10 && Math.abs(b.z - z) < 10 && imWeg(b, 0.9 * b.s, floorAt(b.x, b.z) + 5.2 * b.s))) return false;
  for (let u = 0.15; u < 0.95; u += 0.2) if (houses.some((h) => inRect(h, x + dx * u, z + dz * u, 0.4))) return false;
  return true;
}
/**
 * Wo man sich zum Löschen dieses Holzes hinstellt, die besten zuerst: `nah` davon entfernt, mit freier Bahn, seitlich im Bild und nie dahinter.
 * Hinter einem Stamm steht nur, wer sonst nirgends hinkommt; das zählt auch für den Zweiten, einen Schritt weiter hinten.
 */
export function standplätze(w: World, von: { readonly x: number; readonly z: number }, i: number, nah: number): XZ[] {
  const h = hölzer()[i]!, blick = Math.atan2(w.viewer.x - h.x, w.viewer.z - h.z), gut: { at: XZ; wert: number }[] = [];
  for (let n = 0; n < 24; n++) for (const r of [nah, nah + 0.9, nah - 0.7]) {
    const a = (n / 24) * Math.PI * 2, x = h.x + Math.sin(a) * r, z = h.z + Math.cos(a) * r, seite = Math.abs(Math.atan2(Math.sin(a - blick), Math.cos(a - blick)));
    if (begehbar(x, z) && bahnFrei(w, x, z, i)) gut.push({ at: [x, z], wert: Math.abs(seite - 1.15) * 5 + Math.hypot(x - von.x, z - von.z) * 0.08 + Math.abs(r - nah) });
  }
  // Die Sicht wird nur an den besten geprüft: Sie kostet am meisten.
  const erste = gut.sort((a, b) => a.wert - b.wert).slice(0, 24);
  for (const q of erste) { const [x, z] = q.at, l = Math.hypot(x - h.x, z - h.z) || 1; q.wert += 3 * Math.min(2, verdeckt(w, x, z)) + 1.5 * Math.min(2, verdeckt(w, x + (x - h.x) / l * 1.1, z + (z - h.z) / l * 1.1)); }
  return erste.sort((a, b) => a.wert - b.wert).map((q) => q.at);
}

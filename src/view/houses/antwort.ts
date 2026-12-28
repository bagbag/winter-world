import { smooth } from '../../core/math.ts';
import { klopfen } from '../../sim/antworten.ts';
import type { World } from '../../sim/world.ts';
import type { House } from '../../world/layout.ts';
import { floorAt } from '../../world/layout.ts';
import type { Folk } from '../folk/folk.ts';
import type { Sky } from '../sky.ts';

/** `licht`, `tür`, `katzen` und `vorhang` 0…1 */
export type Hausbild = { readonly licht: number; readonly tür: number; readonly katzen: number; readonly vorhang: number; readonly leute: readonly Folk[] };

/** Wie ein Haus einen Tipp beantwortet, im laufenden Bild. Null: Es ruht. */
export function hausantwort(w: World, h: House, dt: number, sky: Sky, smokes: readonly { readonly x: number; readonly y: number; readonly z: number }[]): Hausbild | null {
  const k = klopfen(w, h);
  if (!k) return null;
  const { art, seit, mal } = k, s = Math.sin(h.ry), c = Math.cos(h.ry), auf = smooth(0, 0.2, seit) * (1 - smooth(4.4, 5.2, seit));
  /** `l` entlang der Vorderseite, `v` davor */
  const at = (l: number, v: number): [number, number] => [h.x + c * l + s * (h.d / 2 + v), h.z - s * l + c * (h.d / 2 + v)];
  /** So viele Wölkchen kommen in diesem Bild dazu, wenn es zwischen `von` und `bis` zusammen `n` sind. */
  const neu = (n: number, von: number, bis: number): number[] => {
    const zahl = (t: number): number => Math.floor((sky.calm ? n / 3 : n) * Math.min(1, Math.max(0, (t - von) / (bis - von))));
    const a = zahl(seit - dt), b = zahl(seit);
    return Array.from({ length: b - a }, (_, i) => a + i);
  };
  // Häuser mit eigener Hülle sind Türme, Kannen und Mützen. Wo dort das Dach endet, weiß niemand, also geschieht es an der getroffenen Stelle.
  const wo = h.shell ? k.wo : undefined, breit = wo ? 2.4 : h.w * 0.9;
  // Dort weht es von der Mitte weg zur getroffenen Seite, sonst nach vorn.
  const weg = wo ? Math.hypot(wo.x - h.x, wo.z - h.z) : 0, vs = weg > 0.3 ? (wo!.x - h.x) / weg : s, vc = weg > 0.3 ? (wo!.z - h.z) / weg : c;
  if (art === 'lawine') for (const i of neu(110, 0.35, 1.5)) {
    const l = ((i * 0.618) % 1 - 0.5) * breit, [x, z] = wo ? [wo.x + vc * l + vs * 0.3, wo.z - vs * l + vc * 0.3] : at(l, 0.25 + (i % 3) * 0.12);
    sky.puff(x, (wo ? wo.y + 0.4 : h.y + h.floors * 2 + 0.5) + (i % 4) * 0.12, z, 0.6 + (i % 3) * 0.25, 1.25, 1.3 + (i % 4) * 0.2, -2.6, vs * 0.6, vc * 0.6, 0.12);
  }
  if (art === 'niest') for (const i of neu(44, 0.8, 1.2)) {
    const a = (i * 2.4) % 6.28, groß = wo ? 2 : 1, r = (0.4 + (i % 5) * 0.25) * groß, { x, y, z } = wo ?? { x: h.door[0], y: h.y + 0.9, z: h.door[1] };
    sky.puff(x + vs * 0.3, y, z + vc * 0.3, (0.4 + (i % 4) * 0.18) * groß, 1.25, 1.1 + (i % 3) * 0.35, Math.sin(a) * r, vs * (2.6 + (i % 5) * 0.8) + vc * Math.cos(a) * r, vc * (2.6 + (i % 5) * 0.8) - vs * Math.cos(a) * r, 0.15);
  }
  if (art === 'schläft') for (const i of neu(9, 0.9, 4.4)) sky.puff(h.door[0], h.y + 2.2, h.door[1], 0.16 + (i % 3) * 0.12, 1.2, 1.6, 0.8, c * 0.25, -s * 0.25, 0.4);
  if (art === 'rauch') for (const q of smokes) {
    const dx = q.x - h.x, dz = q.z - h.z;
    if (Math.abs(dx * c - dz * s) > h.w / 2 + 0.6 || Math.abs(dx * s + dz * c) > h.d / 2 + 0.6) continue;
    // Drei Ringe aus je zehn Wölkchen
    for (const n of neu(3, 0.3, 2.1)) for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      sky.puff(q.x + Math.cos(a) * 0.3, q.y + 0.1, q.z + Math.sin(a) * 0.3, 0.5, 0.9, 3 + n * 0.2, 1.3, Math.cos(a) * 0.6, Math.sin(a) * 0.6, 1);
    }
  }
  const da = smooth(0.35, 0.8, seit) * (1 - smooth(4, 4.6, seit));
  const leute = art !== 'auf' || da <= 0 ? [] : k.wer.map((p, i): Folk => {
    const l = k.wer.length > 1 ? (i ? 0.42 : -0.42) : 0, x = h.door[0] + c * l + s * 0.1, z = h.door[1] - s * l + c * 0.1;
    return { x, y: Math.max(h.y, floorAt(x, z)), z, heading: h.ry, phase: w.time * 1 + i, size: p.size, coat: p.coat, hat: p.hat, name: p.name, kind: p.kind, pose: mal > 2 && !sky.calm ? 'jubel' : 'wink', hold: '', carry: false, alpha: da, mood: 'froh' };
  });
  return { licht: art === 'lawine' || art === 'niest' || art === 'rauch' ? 0 : auf, tür: art === 'auf' ? auf : art === 'niest' ? smooth(0.6, 0.8, seit) * (1 - smooth(1.6, 2.2, seit)) : 0, katzen: art === 'katzen' ? auf : 0, vorhang: art === 'vorhang' || art === 'schläft' ? smooth(0.9, 1.9, seit) * (1 - smooth(4.3, 5.1, seit)) : 0, leute };
}

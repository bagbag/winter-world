import { clamp } from '../../core/math.ts';
import { heightAt } from '../../world/layout.ts';
import { FEUERPLATZ } from '../../sim/town.ts';
import type { Person } from '../../sim/people.ts';
import type { World } from '../../sim/world.ts';
import type { Source } from '../cabin/types.ts';
import { schau, type Bühne } from './quelle.ts';

/** Etwas hinter den beiden Kindern, so sieht man links und rechts eines und das Feuer dazwischen. Dahinter steht die Mauer. */
const HINTEN = 2.05, AUGE = 0.98;
/** So lange sitzt man dabei, dann winken alle zum Abschied. In Sekunden */
const DABEI = 60, ABSCHIED = 4.5;
/** Zum Abschied steht man gegenüber den Kindern, sonst sähe man nur Hinterköpfe. Winkel ab +x nach +z, Abstand zum Feuer. Dort sitzt nie jemand. */
const DRÜBEN = (60 / 180) * Math.PI, WEITER = 2.1;
/** Der Weg dorthin führte durchs Feuer: So lange schließt und öffnet sich stattdessen der Schleier. */
const LID = 0.35;
/** Steht vorher eines der Kinder auf, winkt es gleich. Aber nicht, kaum dass man sitzt. */
const MINDESTENS = 20;
/** Um neun müssen die Kinder heim, vorher winken sie noch. */
const SPÄT = 20.7;

/** Wer gerade am Feuer sitzt, die Kinder zuerst */
const runde = (w: World): Person[] => w.people.list.filter((p) => p.visible && Math.hypot(p.x - FEUERPLATZ.mitte[0], p.z - FEUERPLATZ.mitte[1]) < 2 && p.pose === 'sitz').sort((p, q) => +(q.kind === 'kind') - +(p.kind === 'kind'));

export function amFeuer(b: Bühne): Source {
  const dabei = new Set<Person>();
  let seit = -1, ende = -1, nr = 0, gewinkt = -Infinity;
  return (w, out) => {
    if (seit < 0) seit = w.time;
    const u = w.time - seit;
    if (ende < 0) {
      const sitzt = runde(w).filter((p) => p.kind === 'kind').slice(0, 2);
      if (u > DABEI || w.hour > SPÄT || (u > MINDESTENS && [...dabei].some((p) => p.pose !== 'sitz'))) ende = w.time;
      else for (const p of sitzt) dabei.add(p);
    }
    // Niemand geht, bevor er dir gewinkt hat.
    for (const p of dabei) w.people.visits.bleib(p, 3);
    if (ende >= 0 && w.time - ende > LID + ABSCHIED) return null;
    const { mitte: [fx, fz], frei } = FEUERPLATZ, boden = heightAt(fx, fz), x = fx + Math.cos(frei) * HINTEN, z = fz + Math.sin(frei) * HINTEN, y = boden + AUGE;
    schau(out, x, y, z, fx, y - 0.32, fz);
    // Hochkant passen nicht alle ins Bild: Dann rückt der Blick zu den Großen, neben dem Feuer.
    if (b.hoch()) out.heading -= 0.2;
    out.look = { side: 1.4, up: 0.8, down: 0.3 };
    out.veil = 0;
    out.after = { x: fx, y: 1.5, z: fz, yaw: 0.3, pitch: 0.42, dist: 20, still: true };
    if (ende >= 0) {
      const v = w.time - ende - LID;
      if (v < 0) return Object.assign(out, { veil: clamp(1 + v / LID) });
      const da = runde(w), kinder = da.filter((p) => p.kind === 'kind'), px = fx + Math.cos(DRÜBEN) * WEITER, pz = fz + Math.sin(DRÜBEN) * WEITER;
      // Hochkant passen nicht alle ins Bild: Dann gilt der Blick den Kindern, spät am Abend zwei Großen, die nicht hinter den Flammen sitzen.
      const neben = da.filter((p) => Math.abs((p.x - px) * (fz - pz) - (p.z - pz) * (fx - px)) > 0.2 * WEITER * Math.hypot(p.x - px, p.z - pz)), zwei = kinder.length > 1 ? kinder : neben.slice(0, 2);
      const wen = b.hoch() && zwei.length ? zwei : [{ x: fx, z: fz }], mitte = (k: 'x' | 'z') => wen.reduce((n, p) => n + (p[k] - (k === 'x' ? px : pz)) / Math.hypot(p.x - px, p.z - pz), 0) / wen.length;
      // Beide gleich weit vom Rand, auch wenn einer näher sitzt.
      schau(out, px, y, pz, px + mitte('x') * WEITER, y - 0.3, pz + mitte('z') * WEITER);
      Object.assign(out, { veil: clamp(1 - v / LID), abschied: true });
      if (w.time - gewinkt > 1.4) {
        if (gewinkt < 0 && da[0]) b.stimme(da[0], 'gruß');
        gewinkt = w.time;
        for (const p of da) winkt(w, p, px, pz);
      }
      return out;
    }
    out.rat = 'Tipp ins Feuer.';
    out.ziel = { x: fx, y: boden + 0.35, z: fz };
    out.tipp = () => {
      b.funken({ x: fx, y: boden + 0.4, z: fz });
      b.klang('funken', { x: fx, y: boden, z: fz });
      const da = ++nr % 3 ? [] : runde(w).filter((p) => p.kind === 'kind');
      for (const p of da) {
        b.stimme(p, 'staunen');
        winkt(w, p, x, z);
      }
      return { ok: true, when: 'sofort', text: da.length ? 'So viele Funken! Die Kinder lachen.' : 'Es knistert, und Funken fliegen.' };
    };
    return out;
  };
}
function winkt(w: World, p: Person, x: number, z: number): void {
  if (w.people.winkt(p)) p.blick = { x, z, von: w.time, bis: w.time + 2.6 };
}

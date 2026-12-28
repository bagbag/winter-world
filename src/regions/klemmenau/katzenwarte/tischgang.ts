import { smooth } from '../../../core/math.ts';
import { Path, bezier, pose, type XZ } from '../../../core/path.ts';
import { RAHMEN } from '../../../world/fundstuecke.ts';
import { heightAt } from '../../../world/layout.ts';
import { TABLE } from '../../../world/table/regions.ts';
import type { V3 } from '../../model.ts';
import { BANK } from './haltungen.ts';

/**
 * Der Spaziergang über den Tisch: vom vorderen Rahmen in einem Bogen durch Vorläufig zum rechten.
 * Bahn und Tritte liegen fest. Jede Pfote steht auf einem Punkt der Landschaft, bis sie wieder abhebt, und der Leib folgt der Bahn.
 */
const VON: XZ = [195.2, TABLE.z1 + 3], NACH: XZ = [TABLE.x1 + 3, 113.6], BUG: readonly [XZ, XZ] = [[228.5, 75.8], [340.7, 58.9]];
/** So weit reicht die Bahn gerade über beide Rahmen hinaus. */
const ÜBER = 40;
export const BAHN = (() => {
  const hinaus = ([ax, az]: XZ, [bx, bz]: XZ): XZ => { const l = Math.hypot(ax - bx, az - bz); return [ax + ((ax - bx) / l) * ÜBER, az + ((az - bz) / l) * ÜBER]; };
  return new Path([hinaus(VON, BUG[0]), ...Array.from({ length: 241 }, (_, i) => bezier(VON, ...BUG, NACH, i / 240)), hinaus(NACH, BUG[1])]);
})();
/** Von den Schultern zur Hüfte */
export const RUMPF = 17;
/** Ein ganzer Schritt aller vier Beine und der Teil davon, den eine Pfote am Boden bleibt */
export const RUNDE = 15;
const STEHT = 0.76, HUB = 2.7;
/** Pfoten: links und rechts vorn, links und rechts hinten. Versatz im Schritt, Abstand hinter den Schultern, Seite (rechts der Bahn ist +). */
export const PFOTEN = [
  { phase: 0, hinten: 0, seite: -1.3 }, { phase: 0.5, hinten: 0, seite: 1.3 },
  { phase: 0.75, hinten: RUMPF, seite: -1.5 }, { phase: 0.25, hinten: RUMPF, seite: 1.5 },
] as const;
/** Einzelne Tritte setzt sie ein Stück weiter oder kürzer: über das Gleis, auf festes Holz. `Pfote:Schritt` und Weg längs der Bahn. */
export const VERSATZ: Readonly<Record<string, number>> = { '0:9': -1, '0:11': 0.6, '0:17': 1, '0:19': 0.2, '1:9': 2.2, '1:17': 1.6, '1:21': -3, '2:11': -1.2, '2:17': 1.8, '2:19': -3, '3:5': -2.8, '3:10': -1, '3:20': 0.2 };
/** Vor diesem Tritt hebt sie die Pfote höher, weil etwas im Weg liegt oder in der Kehre ein Bus parkt. */
export const HEBT: Readonly<Record<string, number>> = { '0:10': 4.7, '1:10': 4.7, '2:11': 4.7, '3:11': 4.7 };
export type Tritt = { readonly x: number; readonly y: number; readonly z: number; readonly ry: number };

/** Boden unter einer Pfote, auf dem Rahmen dessen Holz */
export const boden = (x: number, z: number): number => (x > TABLE.x1 || x < TABLE.x0 || z > TABLE.z1 || z < TABLE.z0 ? RAHMEN : heightAt(x, z));
const p = pose();
/** Der `k`-te Tritt der Pfote `i`: Er steht fest, solange sie den Boden berührt. */
export function trittVon(i: number, k: number): Tritt {
  const { phase, hinten, seite } = PFOTEN[i]!;
  BAHN.at((k + phase) * RUNDE - hinten + (VERSATZ[`${i}:${k}`] ?? 0), p, seite);
  return { x: p.x, y: boden(p.x, p.z), z: p.z, ry: Math.atan2(p.dx, p.dz) };
}
/** Pfote `i`, wenn die Schultern bei `s` auf der Bahn sind. `hub` 0…1 sagt, wie hoch sie gerade ist. */
export function pfote(i: number, s: number): Tritt & { readonly hub: number; readonly unten: number } {
  const u = s / RUNDE - PFOTEN[i]!.phase, k = Math.round(u), rest = u - k;
  if (Math.abs(rest) <= STEHT / 2) return { ...trittVon(i, k), hub: 0, unten: trittVon(i, k).y };
  const von = rest > 0 ? k : k - 1, a = trittVon(i, von), b = trittVon(i, von + 1), hoch = HEBT[`${i}:${von}`] ?? HUB, f = (rest > 0 ? rest - STEHT / 2 : rest + 1 - STEHT / 2) / (1 - STEHT), v = smooth(0, 1, f), hub = Math.sin(f * Math.PI) ** (hoch > HUB ? 0.6 : 1);
  return { x: a.x + (b.x - a.x) * v, y: a.y + (b.y - a.y) * smooth(0.1, 0.9, f) + hub * hoch, z: a.z + (b.z - a.z) * v, ry: a.ry + (b.ry - a.ry) * v, hub, unten: a.y + (b.y - a.y) * smooth(0.1, 0.9, f) };
}
/** Gemittelter Boden unter Schultern oder Hüfte, damit der Leib ruhig über Kanten geht */
function sohle(s: number): number {
  let y = 0;
  for (let i = -4; i <= 4; i++) {
    BAHN.at(s + i * 1.5, p);
    y += boden(p.x, p.z);
  }
  return y / 9;
}

/** Wo die Schultern beginnen und enden: Dann stehen die einen Pfoten auf dem Tisch und die anderen auf dem Rahmen. */
export const ANFANG = ÜBER + RUMPF, ENDE = BAHN.len - ÜBER;
/** Lage des Leibs: Ursprung wie in haltungen.ts, dazu wie viel Schultern und Hüfte über der Mitte liegen */
export function leib(s: number): { readonly at: V3; readonly ry: number; readonly vorn: number } {
  BAHN.at(s, p);
  const [x, z] = [p.x, p.z];
  BAHN.at(s - RUMPF, p);
  const l = Math.hypot(x - p.x, z - p.z), dx = (x - p.x) / l, dz = (z - p.z) / l, v = sohle(s), h = sohle(s - RUMPF);
  return { at: [x + dx * -VORN, (v + h) / 2 - BANK, z + dz * -VORN], ry: Math.atan2(dx, dz), vorn: (v - h) / 2 };
}
/** Lage der Schultern in ihrem eigenen Maß */
export const VORN = -9.6;
/** Die vier Pfoten im Maß des Leibs, für `Katzenstand.tritte` */
export function tritte(s: number): readonly { readonly at: V3; readonly dreh: number; readonly hub: number; readonly boden: number }[] {
  const { at, ry } = leib(s), c = Math.cos(ry), n = Math.sin(ry);
  return PFOTEN.map((_, i) => {
    const q = pfote(i, s), x = q.x - at[0], z = q.z - at[2];
    return { at: [x * c - z * n, q.y - at[1], x * n + z * c], dreh: q.ry - ry, hub: q.hub, boden: q.unten - at[1] };
  });
}

/** Sekunden: Der Boden bebt, sie springt herauf, sie geht. Hinter dem Rathaus bleibt sie stehen, alle vier Pfoten am Boden, und schaut darüber hinweg. */
export const BEBT = 5, SPRUNG = 1.8, TEMPO = 11;
const LOS = BEBT + SPRUNG + 0.6, MITTE = 14.125 * RUNDE, RAST = 8.5, S = 2;
const anlauf = (t: number): number => (t < 0 ? 0 : t < S ? (t * t) / (2 * S) : t - S / 2);
const HIN = (MITTE - ANFANG) / TEMPO, HER = (ENDE - MITTE) / TEMPO;
export const RUHT = [LOS + HIN + S, LOS + HIN + S + RAST] as const, AN = RUHT[1] + HER + S;
/** Vor ihrer Nase, während sie steht: Dort warten die Mutigsten. */
export const NASE: XZ = (([x, , z]) => [x, z] as const)(leib(MITTE).at);
export const DAUER = AN + 0.5 + SPRUNG;
/** Lage der Schultern auf der Bahn nach `t` Sekunden */
export function stelle(t: number): number {
  const a = LOS, b = RUHT[1];
  return ANFANG + TEMPO * (anlauf(t - a) - anlauf(t - a - HIN) + anlauf(t - b) - anlauf(t - b - HER));
}
/** Beim Sprung herauf und hinunter: wie weit sie hinter dem Rahmen und wie weit sie darunter ist */
export function sprung(t: number): { readonly hinter: number; readonly tief: number } {
  const da = (u: number): { hinter: number; tief: number } => ({ hinter: 26 * (1 - smooth(0.45, 1, u)), tief: 46 * (1 - smooth(0, 0.6, u)) - 5 * Math.sin(Math.PI * smooth(0.45, 1, u)) });
  return t < LOS ? da((t - BEBT) / SPRUNG) : t > AN ? { ...da(1 - (t - AN - 0.5) / SPRUNG) } : { hinter: 0, tief: 0 };
}

/** Sekunden, zu denen es rumst, bevor man sie sieht: immer näher */
export const RUMMS = [0.4, 1.6, 2.7, 3.7, 4.6] as const;
/** Wie der Boden bebt, −1…1. Beim Gehen nur noch ein Hauch bei jedem Tritt. */
export function beben(t: number): number {
  const stoß = (seit: number): number => (seit < 0 ? 0 : Math.exp(-seit * 5) * Math.sin(seit * 38));
  if (t < BEBT + 1) return RUMMS.reduce((s, ab, i) => s + stoß(t - ab) * (0.25 + i * 0.15), 0);
  const s = stelle(t), geht = t > LOS && t < AN && !(t > RUHT[0] && t < RUHT[1]);
  return 0.5 * stoß(t - BEBT - SPRUNG) + (geht ? 0.12 * stoß(((s / RUNDE) * 4 % 1) * (RUNDE / 4 / TEMPO)) : 0);
}

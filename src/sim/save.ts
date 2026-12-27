import { houses } from '../world/layout.ts';
import type { World } from './world.ts';

/** Speicherstand der Welt. Häuser stehen mit ihrem Schlüssel darin, damit neue Regionen und Bauten nichts verschieben. Andere legen eigene Felder daneben. */
export type Saved = { readonly v: 2; readonly day: number; readonly hour: number; readonly snowman: number; readonly delivered: readonly string[]; readonly misses: number; readonly at: number };

const num = (v: unknown, low: number, high: number): number | null => (typeof v === 'number' && v >= low && v <= high ? v : null);

export function snapshot(w: World): Saved {
  return { v: 2, day: w.day, hour: w.hour, snowman: w.people.snowman, delivered: [...w.parcels.delivered].map((id) => houses[id]!.key), misses: w.people.misses, at: Date.now() };
}
/** Liest, was gespeichert war. Stand 1 merkte sich Hausnummern. null: kein Stand oder keiner, dem man trauen kann. */
export function read(raw: unknown): Saved | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const s = raw as Record<string, unknown>;
  if ((s.v !== 1 && s.v !== 2) || !Array.isArray(s.delivered)) return null;
  const day = num(s.day, 1, 1e6), hour = num(s.hour, 0, 24), snowman = num(s.snowman, 0, 1), misses = num(s.misses, 0, 1e9), at = num(s.at, 0, 1e15);
  if (day === null || hour === null || snowman === null || misses === null || at === null) return null;
  const keys = (s.delivered as unknown[]).map((k) => (typeof k === 'number' ? houses[k]?.key : k));
  return { v: 2, day: Math.floor(day), hour: hour % 24, snowman, delivered: keys.filter((k) => typeof k === 'string'), misses, at };
}
/** Nur für eine frische Welt. Häuser, die es nicht mehr gibt, fallen weg. */
export function restore(w: World, s: Saved): void {
  w.day = s.day;
  w.hour = s.hour;
  w.people.snowman = s.snowman;
  w.people.misses = s.misses;
  w.parcels.restore(houses.filter((h) => s.delivered.includes(h.key)).map((h) => h.id));
}

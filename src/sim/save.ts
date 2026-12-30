import { houses } from '../world/layout.ts';
import type { SavedFreight } from './freight.ts';
import type { SavedFreitag } from './freitag.ts';
import type { SavedVehicle } from './line.ts';
import { merke, setzeFort, type SavedBau } from './schneebau.ts';
import { merkeStift, setzeStift } from '../regions/vorlaeufig/land/bild.ts';
import type { World } from './world.ts';

/** Speicherstand der Welt. Häuser stehen mit ihrem Schlüssel darin, damit neue Regionen und Bauten nichts verschieben. Andere legen eigene Felder daneben. */
export type Saved = { readonly v: 2; readonly day: number; readonly hour: number; readonly snowman: number; readonly delivered: readonly string[]; readonly misses: number; readonly at: number;
  /** Lage der Züge des Großen Rings; fehlt in älteren Ständen */
  readonly ring?: readonly SavedVehicle[];
  /** Lage und Ladung des Kurzen Freitags; fehlt in älteren Ständen */
  readonly freitag?: SavedFreitag;
  /** Fracht des Rings; fehlt in älteren Ständen */
  readonly freight?: SavedFreight;
  /** Wessen Hut der Schneemann trägt und seit welchem Tag; fehlt ohne Hut und in älteren Ständen */
  readonly hat?: { readonly who: string; readonly day: number };
  /** Der Schneemann zum Selberbauen, geprüft in `setzeFort` (sim/schneebau.ts); fehlt, solange niemand geworfen hat, und in älteren Ständen */
  readonly bau?: unknown;
  /** Was der Zeichenstift nach einem Tipp tut, geprüft in `setzeStift` (vorlaeufig/land/bild.ts); fehlt, solange niemand getippt hat, und in älteren Ständen */
  readonly stift?: unknown;
  /** Stand der Geschichten, geprüft in `Stories.load`; fehlt in älteren Ständen */
  readonly stories?: unknown;
  /** Sekunden seit den besonderen Momenten, geprüft in `Takt.load`; fehlt in älteren Ständen */
  readonly takt?: unknown };

const num = (v: unknown, low: number, high: number): number | null => (typeof v === 'number' && v >= low && v <= high ? v : null);

export function snapshot(w: World): Saved {
  const bau: SavedBau | null = merke(w), stift = merkeStift(w);
  return { v: 2, day: w.day, hour: w.hour, snowman: w.people.snowman, ...(bau && { bau }), ...(stift !== null && { stift }), ...(w.people.hat && { hat: { who: w.people.hat.p.name, day: w.people.hat.day } }), delivered: [...w.parcels.delivered].map((id) => houses[id]!.key), misses: w.people.misses, at: Date.now(), ring: w.ring.line.save(), ...(w.ring.freitag && { freitag: w.ring.freitag.save() }), freight: w.ring.freight.save(), stories: w.stories.save(), ...(w.events.takt && { takt: w.events.takt.save() }) };
}
/** Nur die bekannten Felder; ob Lage und Zustand zum Fahrplan passen, prüft Line.load. */
function vehicle(raw: unknown): SavedVehicle | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const { id, s, v, push, next, left, state, timer } = raw as SavedVehicle;
  return { id, s, v, push, next, left, state, timer, berths: [] };
}
function hat(raw: unknown): Saved['hat'] {
  if (typeof raw !== 'object' || raw === null) return undefined;
  const { who, day } = raw as Record<string, unknown>, d = num(day, 1, 1e6);
  return typeof who === 'string' && d !== null ? { who, day: Math.floor(d) } : undefined;
}
function friday(raw: unknown): { freitag?: SavedFreitag } {
  if (typeof raw !== 'object' || raw === null) return {};
  const { train, aboard, letters } = raw as SavedFreitag, v = vehicle(train);
  return v ? { freitag: { train: v, aboard, letters } } : {};
}
/** Liest, was gespeichert war. Stand 1 merkte sich Hausnummern. null: kein Stand oder keiner, dem man trauen kann. */
export function read(raw: unknown): Saved | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const s = raw as Record<string, unknown>;
  if ((s.v !== 1 && s.v !== 2) || !Array.isArray(s.delivered)) return null;
  const day = num(s.day, 1, 1e6), hour = num(s.hour, 0, 24), snowman = num(s.snowman, 0, 1), misses = num(s.misses, 0, 1e9), at = num(s.at, 0, 1e15);
  if (day === null || hour === null || snowman === null || misses === null || at === null) return null;
  const keys = (s.delivered as unknown[]).map((k) => (typeof k === 'number' ? houses[k]?.key : k));
  return { v: 2, day: Math.floor(day), hour: hour % 24, snowman, delivered: keys.filter((k) => typeof k === 'string'), misses, at, ...(hat(s.hat) && { hat: hat(s.hat)! }), ...(Array.isArray(s.ring) && { ring: s.ring.map(vehicle).filter((v) => v !== null) }), ...friday(s.freitag), ...(typeof s.freight === 'object' && s.freight !== null && { freight: s.freight as SavedFreight }), ...(s.bau !== undefined && { bau: s.bau }), ...(s.stift !== undefined && { stift: s.stift }), ...(s.stories !== undefined && { stories: s.stories }), ...(s.takt !== undefined && { takt: s.takt }) };
}
/** Nur für eine frische Welt. Häuser, die es nicht mehr gibt, fallen weg. Passt der Stand der Ringzüge nicht mehr zum Fahrplan, beginnen sie an ihrem Startplatz. */
export function restore(w: World, s: Saved): void {
  w.day = s.day;
  w.hour = s.hour;
  w.people.snowman = s.snowman;
  w.people.misses = s.misses;
  // Nur wer ihn auch wieder abholt, bekommt seinen Hut zurück auf den Schneemann.
  const owner = s.hat && w.people.list.find((p) => p.name === s.hat!.who && p.day?.call);
  w.people.hat = owner ? { p: owner, day: s.hat!.day, up: null, down: null } : null;
  w.parcels.restore(houses.filter((h) => s.delivered.includes(h.key)).map((h) => h.id));
  if (s.ring) w.ring.load(s.ring, s.freitag);
  if (s.freight) w.ring.freight.load(s.freight);
  setzeFort(w, s.bau);
  setzeStift(w, s.stift);
  w.stories.load(s.stories);
}

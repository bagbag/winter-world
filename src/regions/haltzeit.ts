import type { PlaceId } from '../contract.ts';
import type { World } from '../sim/world.ts';

/** Wie viele Sekunden der Lange Samstag schon an diesem Halt steht, sonst −1. Die Ladekräne und wer sie bedient richten sich danach. */
export function haltZeit({ ring: { line } }: World, halt: PlaceId): number {
  const zug = line.vehicles.find((v) => v.id === 'fahrzeug:samstag');
  return zug?.state === 'hält' && line.stopOf(zug)?.place === halt ? zug.timer : -1;
}

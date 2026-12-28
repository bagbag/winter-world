import type { World } from '../../../sim/world.ts';

/** Wie viele Sekunden der Lange Samstag schon in Span hält, sonst −1. Der Kran und wer ihn bedient richten sich danach. */
export function haltZeit({ ring: { line } }: World): number {
  const zug = line.vehicles.find((v) => v.id === 'fahrzeug:samstag');
  return zug?.state === 'hält' && line.stopOf(zug)?.place === 'ort:span' ? zug.timer : -1;
}

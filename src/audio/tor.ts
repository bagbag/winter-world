/**
 * Das Tor zum Ton. Browser öffnen ihn nur in einer Berührung, und die erste gilt dem Startbild, das vor dem großen Programm da ist.
 * Deshalb ist dieser Teil klein und für sich: Das Startbild macht auf, `Sound` übernimmt.
 */
let ctx: AudioContext | null = null;

/** In der Berührung rufen. Liefert immer denselben Audiokontext und weckt ihn, falls er schläft. */
export function öffne(): AudioContext {
  sitzung('playback');
  ctx ??= new AudioContext({ latencyHint: 'interactive' });
  // Ohne Berührung bleibt die Bitte offen oder wird abgelehnt. `Sound` versucht es bei der nächsten wieder.
  ctx.resume().catch(() => undefined);
  return ctx;
}
/** iPhone und iPad: `playback` klingt trotz Stummschalter, `auto` nicht. Nur solange jemand den Ton eingeschaltet hat, denn er unterbricht die Musik anderer Apps. */
export function sitzung(art: 'playback' | 'auto'): void {
  const s = (navigator as { audioSession?: { type: string } }).audioSession;
  if (s) s.type = art;
}

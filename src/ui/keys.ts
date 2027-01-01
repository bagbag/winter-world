/** Alles, was eine Taste auslösen kann. Kamerabewegung (Pfeile, WASD, Q, E, Plus, Minus, Bild auf/ab) gehört der Kamera. */
export type KeyAction =
  | { do: 'rundgang' | 'weiter' | 'foto' | 'ton' | 'vollbild' | 'griffe' | 'ausblenden' | 'suchen' | 'zurück' | 'ebene' | 'auslösen' | 'tisch' }
  | { do: 'fläche'; which: 'karte' | 'heft' | 'uhr' | 'pult' | 'spiel' }
  | { do: 'region'; index: number }
  | { do: 'schärfe'; dx: number; dy: number };
export type KeyInput = { key: string; ctrlKey: boolean; metaKey: boolean; altKey: boolean };
/** Wo der Fokus liegt: Textfelder behalten alle Zeichen, Regler ihre Pfeile, Tasten Leerzeichen und Eingabe. */
export type KeyFocus = 'frei' | 'text' | 'regler' | 'taste';

const LETTERS: Record<string, KeyAction> = {
  k: { do: 'fläche', which: 'karte' }, n: { do: 'fläche', which: 'heft' }, u: { do: 'fläche', which: 'uhr' }, p: { do: 'fläche', which: 'pult' }, j: { do: 'fläche', which: 'spiel' },
  f: { do: 'foto' }, m: { do: 'ton' }, v: { do: 'vollbild' }, g: { do: 'griffe' }, h: { do: 'ausblenden' }, '/': { do: 'suchen' }, 0: { do: 'tisch' },
};
const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

/** `tour`: Läuft oder wartet der Rundgang, heißt Pfeil rechts „Weiter“. Die anderen Pfeile nehmen auch dort die Kamera in die Hand. `event.key`, nicht `code`: Der Schrägstrich liegt auf deutscher Tastatur auf Umschalt+7. */
export function keyAction(e: KeyInput, focus: KeyFocus, photo: boolean, letters: boolean, tour = false): KeyAction | null {
  if (e.ctrlKey || e.metaKey || e.altKey) return null;
  if (e.key === 'Escape') return { do: 'ebene' };
  if (focus === 'text') return null;
  if (tour && focus !== 'regler' && e.key === 'ArrowRight') return { do: 'weiter' };
  if (photo && focus !== 'regler') {
    const a = ARROWS[e.key];
    if (a) return { do: 'schärfe', dx: a[0], dy: a[1] };
  }
  if (focus !== 'taste') {
    if (e.key === ' ') return { do: photo ? 'auslösen' : 'rundgang' };
    if (photo && e.key === 'Enter') return { do: 'auslösen' };
  }
  if (e.key === 'Backspace') return { do: 'zurück' };
  if (!letters) return null;
  if (/^[1-9]$/.test(e.key)) return { do: 'region', index: Number(e.key) - 1 };
  return LETTERS[e.key.toLowerCase()] ?? null;
}

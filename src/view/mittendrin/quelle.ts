import type { Eye, Schein } from '../cabin/types.ts';
import type { Folk } from '../folk/folk.ts';

/** Was ein Erlebnis vom Bild braucht */
export type Bühne = {
  /** Ruhige Bewegung: nichts bebt, nichts fährt */
  readonly calm: () => boolean;
  /** Hochkant gehalten: Der Blick geht höher, sonst sieht man nur Boden. */
  readonly hoch: () => boolean;
  readonly puff: (x: number, y: number, z: number, size: number, tone: number, life: number, vy?: number, vx?: number, vz?: number, dense?: number) => void;
  /** Nummer des Päckchens, in dem man in diesem Bild sitzt: Seine Schleife hinge sonst vor der Kamera. */
  readonly rider: (id: number) => void;
  /** Wer in diesem Bild neben einem steht */
  readonly leute: (figuren: readonly Folk[]) => void;
  /** Licht um den eigenen Platz in diesem Bild */
  readonly schein: (s: Schein) => void;
  /** In diesem Bild steht man im Korb des Heißluftballons. */
  readonly ballon: () => void;
  /** Nummer des Zugs, dessen Lokführer in diesem Bild winkt */
  readonly winkt: (id: number) => void;
};

/** Richtet den Blick von (x, y, z) auf einen Punkt. Der Horizont bleibt gerade. */
export function schau(out: Eye, x: number, y: number, z: number, tx: number, ty: number, tz: number): Eye {
  // Die Fahrt schaut von sich aus 0,7 auf 12 Einheiten nach unten (session.ts).
  const pitch = Math.atan((ty - y) / Math.max(0.1, Math.hypot(tx - x, tz - z)) + 0.7 / 12);
  return Object.assign(out, { x, y, z, heading: Math.atan2(tx - x, tz - z), pitch });
}

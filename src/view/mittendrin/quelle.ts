import type { Person } from '../../sim/people.ts';
import type { Answer, Ask, PersonId, Spot } from '../../contract.ts';
import type { Mood } from '../../audio/dsp.ts';
import type { Eye, Schein, Strahl } from '../cabin/types.ts';
import type { InteriorPlan } from '../../regions/contract.ts';
import type { Folk } from '../folk/folk.ts';

/** Laternenlicht auf Gesichter, die sich einem zuwenden: Die Sonne steht oft hinter ihnen. +z zeigt zum Betrachter. */
export const GESICHTER: InteriorPlan = {
  box: { x0: -0.9, x1: 0.9, y0: 0.02, y1: 1.7, z0: -0.9, z1: 0.9 },
  // Eine Lampe brennt nur im Dunkeln, das hier soll auch mittags leuchten.
  lights: [{ kind: 'ofen', at: [0, 1.2, 0.85], power: 1, color: 0xffd9ae }],
};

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
  /** In diesem Bild steht man im Korb des Heißluftballons. Mit `landung` sieht man ihn stattdessen von außen dort landen. */
  readonly ballon: (landung?: Spot & { readonly kurs: number }) => void;
  /** Nummer des Zugs, dessen Lokführer in diesem Bild winkt */
  readonly winkt: (id: number) => void;
  /** Bittet die Welt um dasselbe wie ein Tipp von außen */
  readonly bitte: (a: Ask) => Answer;
  /** Ein Schwung Funken steigt aus einem Feuer. */
  readonly funken: (at: Spot) => void;
  /** Handgriff, den man hört (`TOUCHES` in audio/cues.ts) */
  readonly klang: (name: string, at: Spot) => void;
  /** Jemand sagt etwas. */
  readonly stimme: (wer: Folk, mood: Mood) => void;
  /** Kennung eines Bewohners, wie sie in einer Bitte steht */
  readonly wer: (p: Person) => PersonId;
  /** Hat das Auge bei `von` Platz, und ist die Sicht bis `nach` frei von Häusern, Bäumen und Gelände? */
  readonly sieht: (von: Spot, nach: Spot) => boolean;
  /** Lässt die eigene Welt schneller vergehen, solange man es in jedem Bild ruft, und hält an, sobald `bis` zutrifft. Nur hinter geschlossenem Schleier. */
  readonly eile: (bis?: () => boolean) => void;
};

/** Wie weit ein Tipp an einer Kugel vorbeigeht, als Winkel in rad; getroffen: null oder kleiner */
export function daneben({ von, hin }: Strahl, x: number, y: number, z: number, r: number): number {
  const dx = x - von[0], dy = y - von[1], dz = z - von[2], d = Math.hypot(dx, dy, dz) || 1;
  return Math.acos(Math.max(-1, Math.min(1, (dx * hin[0] + dy * hin[1] + dz * hin[2]) / d))) - Math.asin(Math.min(1, r / d));
}
/** Wo ein Tipp die Höhe `y` erreicht; null: Er geht darüber hinweg oder weiter als `weit`. */
export function aufBoden({ von, hin }: Strahl, y: number, weit: number): Spot | null {
  const t = (y - von[1]) / hin[1];
  return t > 0 && t * Math.hypot(hin[0], hin[2]) < weit ? { x: von[0] + hin[0] * t, y, z: von[2] + hin[2] * t } : null;
}

/** Ein Geschenk freut sich: ein paar Funken und ein Glöckchen */
export function funkeln(b: Bühne, { x, y, z }: Spot): Answer {
  for (let i = 0; i < 6; i++) b.puff(x + 0.3 * Math.sin(i * 2.4), y + 0.25, z + 0.3 * Math.cos(i * 2.4), 0.1, 1, 0.8, 0.8, 0.5 * Math.sin(i * 2.4), 0.5 * Math.cos(i * 2.4), 0.6);
  b.klang('glöckchen', { x, y, z });
  return { ok: true, when: 'sofort', text: 'Es klingelt und funkelt.' };
}

/** Richtet den Blick von (x, y, z) auf einen Punkt. Der Horizont bleibt gerade. */
export function schau(out: Eye, x: number, y: number, z: number, tx: number, ty: number, tz: number): Eye {
  // Die Fahrt schaut von sich aus 0,7 auf 12 Einheiten nach unten (session.ts).
  const pitch = Math.atan((ty - y) / Math.max(0.1, Math.hypot(tx - x, tz - z)) + 0.7 / 12);
  return Object.assign(out, { x, y, z, heading: Math.atan2(tx - x, tz - z), pitch });
}

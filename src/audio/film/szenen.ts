import type { World } from '../../sim/world.ts';
import type { TakeName } from '../takes.ts';
import type { FilmTon } from './filmton.ts';
import { UHREN_KLÄNGE, type Gang } from './uhren.ts';
import { instrumente, type Fassung } from './weise.ts';

/**
 * Was zu jeder Einstellung klingt. Alles hängt an ihrem Beginn oder an dem, was danach in der Filmwelt geschieht,
 * nie an festen Sekunden: Eine Einstellung kann ausfallen, länger stehen oder angehalten werden.
 * Was eine Einstellung nicht nennt, endet mit ihrem Beginn.
 */
export type Szene = {
  /** Geräusche der Welt: Kennung der Quelle → 0…1 */
  readonly welt?: (id: string) => number;
  /** Der Zug, um den es geht. Wartend brummt er, rollend rattert er. */
  readonly zug?: (rollt: boolean, f: FilmTon) => number;
  readonly uhren?: Gang;
  /** Läuft diese Fassung schon, spielt sie ungestört weiter. `warte` lässt dem ersten Klang der Einstellung Platz. */
  readonly weise?: { readonly fassung: Fassung; readonly laut?: number; readonly warte?: number };
  /** Die Weise bricht mitten im Ton ab, statt auszuklingen. */
  readonly schnitt?: true;
  /** Einmal, wenn das Bild aufgeht */
  readonly beginn?: (f: FilmTon) => void;
  /** Jedes Bild, für Klänge zu Augenblicken mittendrin */
  readonly weiter?: (f: FilmTon, w: World) => void;
};

const umgebung = (k: number) => (id: string): number => k * (/^(fluss|wald)/.test(id) ? 0.5 : /^(zug|ring)/.test(id) ? 0.15 : 0.3);
const seufzt = (f: FilmTon, w: World): void => {
  if (w.people.eilig.pose === 'seufz') f.einmal('seufzer', () => f.seufze());
};

export const SZENEN: Readonly<Record<string, Szene>> = {
  '1.1': { welt: umgebung(1), uhren: 'verschieden' },
  '1.2': { welt: umgebung(0.7), zug: () => 0.5, weise: { fassung: 'eilig', warte: 1.3 }, beginn: (f) => f.pfiff() },
  '1.3': { welt: umgebung(0.4), zug: () => 1, weise: { fassung: 'eilig', laut: 0.55 } },
  // Stille. Auch der Zug hält den Atem an, bis er rollt.
  '1.4': { zug: (rollt) => (rollt ? 0.9 : 0.12), schnitt: true },
  '1.5': { zug: (_, f) => (f.war('seufzer') ? 0.4 : 0.9), weiter: seufzt },
};
/** Was ein Kapitel von der ersten Sekunde an braucht */
export const VORRAT: Readonly<Record<string, readonly TakeName[]>> = {
  '1': [...UHREN_KLÄNGE, ...instrumente('eilig'), 'horn', 'knirsch', 'pflaster', 'schiene', 'rollen', 'diesel'],
};

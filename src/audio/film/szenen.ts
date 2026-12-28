import type { World } from '../../sim/world.ts';
import type { Laut } from '../dsp.ts';
import type { TakeName } from '../takes.ts';
import { eilig } from './eilig.ts';
import type { FilmTon } from './filmton.ts';
import { flieger } from './flieger.ts';
import type { Grund } from './grund.ts';
import { hatschi } from './hatschi.ts';
import { hügel } from './huegel.ts';
import type { Lauf } from './platte.ts';
import { stopp } from './stopp.ts';
import type { Spielweise } from './stueck.ts';
import type { Gang } from './uhren.ts';
import type { Fassung } from './weise.ts';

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
  /** Die Kamera sitzt im Wagen: Draußen klingt dumpf. */
  readonly drinnen?: true;
  readonly uhren?: Gang;
  /** Läuft diese Fassung schon, spielt sie ungestört weiter. `warte` lässt dem ersten Klang der Einstellung Platz. `ausklang`: Ihr Schluss aus dem vorigen Bild darf zu Ende klingen. */
  readonly weise?: { readonly fassung: Fassung; readonly laut?: number; readonly warte?: number } | 'ausklang';
  /** Die Melodie der Folge. Sie läuft über Schnitte weiter, solange die nächste Einstellung sie auch nennt. */
  readonly musik?: Spielweise;
  /** Die Weise bricht mitten im Ton ab, statt auszuklingen. */
  readonly schnitt?: true;
  /** Musik des Karussells und der Chor. Beide laufen über Schnitte weiter. */
  readonly karussell?: Lauf;
  /** Der Vogelschwarm fliegt hörbar auf. */
  readonly vögel?: boolean;
  /** Der Zug kommt gerade erst an den Bahnsteig. */
  readonly einfahrt?: boolean;
  readonly chor?: Lauf;
  readonly schnurren?: number;
  /** Leise Dauerklänge, für die in der Welt keine Quelle steht */
  readonly grund?: readonly Grund[];
  /** Einmal, wenn das Bild aufgeht */
  readonly beginn?: (f: FilmTon) => void;
  /** Jedes Bild, für Klänge zu Augenblicken mittendrin */
  readonly weiter?: (f: FilmTon, w: World) => void;
};
/** Ton einer Folge. Die Schlüssel sind die Nummern aus ihrem Drehbuch. */
export type Folgenton = {
  readonly szenen: Readonly<Record<string, Szene>>;
  /** Was ein Kapitel von der ersten Sekunde an braucht */
  readonly vorrat: Readonly<Record<string, readonly TakeName[]>>;
  /** Gerechnete Laute, die ein Kapitel auf den Punkt braucht */
  readonly laute?: Readonly<Record<string, readonly Laut[]>>;
};

export const FOLGEN: Readonly<Record<string, Folgenton>> = { eilig, hatschi, hügel, flieger, stopp };
/** Zerlegt „eilig/1.2“ in Folge und Nummer. Unbekanntes bleibt still. */
export function finde(id: string): { readonly kapitel: string; readonly nummer: string; readonly szene: Szene; readonly vorrat: readonly TakeName[]; readonly laute: readonly Laut[] } {
  const [folge, nummer] = id.split('/') as [string, string], k = nummer.split('.')[0]!, f = FOLGEN[folge];
  return { kapitel: `${folge}/${k}`, nummer, szene: f?.szenen[nummer] ?? {}, vorrat: f?.vorrat[k] ?? [], laute: f?.laute?.[k] ?? [] };
}

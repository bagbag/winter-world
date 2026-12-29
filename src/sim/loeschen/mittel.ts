import type { Spot } from '../../contract.ts';
import type { XZ } from '../../core/path.ts';
import type { Person } from '../people.ts';
import type { World } from '../world.ts';

/** Ein Feuer und wer davorsteht. `kurz`: Alle schlafen. Dann ohne Panne und ohne Umwege. */
export type Bühne = { readonly ziel: number; readonly kurz: boolean; readonly chef: Person; readonly leute: readonly Person[] };
/**
 * Womit ein Trupp löscht. Jedes Mittel hat eine eigene Datei mit eigenem Ablauf und eigener Panne, bewegt seine Leute selbst und merkt sich seinen
 * Stand selbst, damit mehrere Trupps zugleich arbeiten können. Kleiner wird die Flamme nur durch `trifft`. Alles davor und danach (Schneebälle,
 * Funke, Laterne, Mütze, Jubel) macht `loeschke.ts` für alle gleich.
 */
export type Mittel = {
  /** Es gehört zu jemandem: Nur der bringt es. Sonst helfen die, die am nächsten sind. */
  readonly wer?: string;
  /** Die hier fragt er zuerst, wenn sie Zeit haben. Andere Mittel lassen sie in Ruhe. */
  readonly zuerst?: readonly string[];
  /** Es braucht so viele, dass auch Nachbarn aus den Orten ringsum durch die Tore kommen. Kinder und wer einen Hund führt, bleiben dabei weg, und nachts kommt es gar nicht. */
  readonly weit?: boolean;
  /** Davon gibt es nur eines: Erst wenn es wieder an seinem Platz steht, bekommt es der nächste Trupp. */
  readonly einzig?: boolean;
  /** So lange wartet der Chef darauf, wenn es länger dauern darf als sonst. */
  readonly geduld?: number;
  /** Ob es an diesem Holz geht und `wer` von `von` aus hinkommt. Fehlt das, geht es überall. */
  readonly geht?: (w: World, ziel: number, von: XZ) => boolean;
  /** So viele Nachbarn hätte es gern, und so viele braucht es */
  readonly helfer: number; readonly mindestens: number;
  /** Auf zu diesem Feuer. Beim nächsten darf es an das vorige anknüpfen. */
  readonly beginnt: (w: World, b: Bühne) => void;
  /** Wo es steht oder gleich stehen wird und wo die Leute daran arbeiten, zuerst seine Mitte, dann der Platz des Chefs: Das soll die Kamera ganz zeigen. Es steht vom Ruf an fest. Fehlt das, steht nichts am Boden. */
  readonly aufbau?: () => readonly XZ[];
  /** Alles ist da. Bis dahin wirft der Chef Schneebälle. */
  readonly bereit: () => boolean;
  /** Ein Schritt für den Chef, sobald es bereit ist, und für Nachbar Nummer `n` vom Ruf an, bis die Flamme müde ist */
  readonly chef: (w: World, b: Bühne, dt: number) => void;
  readonly nachbar: (w: World, b: Bühne, n: number, dt: number) => void;
  /** Gerade geht etwas schief, oder die Flamme treibt ihren Spaß. Das will man sehen. */
  readonly panne: () => boolean;
  /** Ein Tipp hierhin löst die Panne. Was dann zu sagen ist, sonst null */
  readonly tipp: (w: World, at: Spot) => string | null;
  /** Es wird eingepackt. `leute`: wer bis eben dabei war */
  readonly packtEin: (w: World, leute: readonly Person[]) => void;
  /** Über diese Punkte geht `e` heim, um etwas dorthin zurückzubringen. null: Er hat nichts bei sich. */
  readonly zurück?: (w: World, e: Person) => readonly XZ[] | null;
};

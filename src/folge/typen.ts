import type { FolgeBild } from '../contract.ts';
import type { Blick } from '../regions/shots.ts';
import type { World } from '../sim/world.ts';

/**
 * Eine Folge ist eine erzählte Geschichte in Kapiteln, als Daten. Der Erzähler (erzaehler.ts) spielt sie in einer eigenen Filmwelt ab,
 * die für jedes Kapitel frisch beginnt. Texte stehen hier deutsch, das Englische daneben in `<datei>.en.ts` (docs/sprache.md).
 * Alle Zeiten sind Sekunden der Filmwelt. Wird angehalten, steht auch diese Uhr.
 */
export type Folge = {
  /** Steht nach außen vor jeder Kennung: Kapitel „eilig/1“, Einstellung „eilig/1.1“. Ändert sich nie: Gemerktes und Ton hängen daran. */
  readonly id: string;
  readonly titel: string;
  readonly bild: FolgeBild;
  readonly kapitel: readonly Kapitel[];
};

export type Kapitel = {
  /** Zugleich die Nummer im Drehbuch: „1“ */
  readonly id: string;
  readonly titel: string;
  readonly bild: FolgeBild;
  /** Ein Satz fürs Kapitelbild, wenn jemand hierher springt. Läuft der Film durch, entfällt er. */
  readonly einstieg: string | null;
  /** Anfangslage der frischen Welt: Uhrzeit, Wetter, Wünsche */
  readonly lage: (w: World) => void;
  /** So viel wird vor dem ersten Bild unsichtbar vorgerechnet, damit ringsum Leben ist. Die Geschichte darf nicht davon abhängen. */
  readonly vorlauf: number;
  /** Stellt nach dem Vorlauf die Hauptfiguren bereit (aufstellung.ts). */
  readonly aufstellung: (w: World) => void;
  /** Vor jedem Schritt ab dem ersten Bild, `t` Sekunden danach: Auslöser zu festen Zeiten */
  readonly ablauf?: (w: World, t: number) => void;
  /** Jeder Schnitt wird eine kurze Blende. */
  readonly blendet?: true;
  readonly einstellungen: readonly Einstellung[];
};

/**
 * Eine Einstellung beginnt, sobald die vorige ihre Dauer hatte und `wenn` gilt. Bis dahin bleibt die vorige stehen, nach einer Blende bleibt es dunkel.
 * Gilt `wenn` auch nach der Frist nicht, gilt der Ersatz.
 */
export type Einstellung = {
  /** „1.2“: Kapitel und Nummer aus dem Drehbuch. Ändert sich nie, Ton und Prüfung hängen daran. */
  readonly id: string;
  /** Mindestens so lange. Danach wartet sie höchstens, bis die nächste beginnen kann. */
  readonly dauer: number;
  /** Beschreibt eine Lage, keinen Augenblick: Sie muss noch stimmen, wenn das Bild aufgeht. Ohne Angabe sofort. */
  readonly wenn?: (w: World) => boolean;
  /** So lange wird auf `wenn` gewartet, gerechnet ab dem Ende der vorigen Dauer. */
  readonly frist?: number;
  readonly ersatz?: Ersatz;
  /** blende: dazwischen dunkel, die Wartezeit wird unsichtbar vorgerechnet. Ohne Angabe ein Schnitt. */
  readonly davor?: 'blende';
  /** Nur, wenn jene Einstellung zu sehen war */
  readonly nach?: string;
  /** Einmal, wenn sie beginnt */
  readonly beginn?: (w: World) => void;
  /** Endet vorzeitig, sobald das gilt */
  readonly bis?: (w: World) => boolean;
  /** Sein `u` läuft über die Dauer von 0 bis 1 und bleibt dort, wenn länger gewartet wird. */
  readonly blick: Blick;
  /** Wo auf ihrer Fahrt die Kamera bei „weniger Bewegung“ steht, 0…1, sonst in der Mitte. Von dort muss man sehen, wovon der Satz spricht. */
  readonly ruhig?: number;
  readonly text: string | null;
  /** Der Text erscheint erst, wenn das gilt, und bleibt dann. Tritt es nie ein, bleibt das Bild ohne Text. */
  readonly textWenn?: (w: World) => boolean;
  /** Von wem sie erzählt: mindestens ein Viertel der Bildhöhe groß und nicht verdeckt */
  readonly figur?: (w: World) => Figur | null;
};
export type Figur = { readonly x: number; readonly y: number; readonly z: number; /** vom Fuß bis zum Hut */ readonly hoch: number; /** Blickrichtung wie `Person.heading` */ readonly heading?: number };
export type Ersatz =
  | 'auslassen'
  /** Trotzdem zeigen, mit diesem Text oder ohne, vielleicht aus einem anderen Blick */
  | { readonly text: string | null; readonly blick?: Blick }
  /** Nachhelfen und noch einmal eine Frist warten, danach auslassen */
  | { readonly tu: (w: World) => void };

/**
 * Was der Ton vom Erzähler erfährt. Alles Übrige liest er aus der gezeigten Welt.
 * Eine Welt, die im Hintergrund vorgerechnet wird, hört er nie. Was dort schon begonnen hat, liest er bei `einstellung` aus ihrem Zustand.
 */
export interface FolgeTon {
  /** `id` samt Folge: „eilig/1.1“. Genau einmal je Einstellung, im Augenblick, in dem das Bild aufgeht; auch bei „Noch einmal“ und beim Springen */
  einstellung(id: string, w: World, ersatz: boolean): void;
  /** true: Es ist dunkel, und die gezeigte Welt eilt voraus. Ihre Ereignisse kommen weiter an, sollen aber nicht klingen. */
  blende(an: boolean): void;
  /** Der Film hält an oder läuft weiter. */
  halt(an: boolean): void;
  /** Der Film ist vorbei: „Hierbleiben“, „In meine Welt“ und wenn das Schlussbild erscheint */
  ende(): void;
}

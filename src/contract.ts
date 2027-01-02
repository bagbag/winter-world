/**
 * Vertrag zwischen Welt, Kamera und Oberfläche. Nur Daten und Kennungen, kein three, keine Weltklassen.
 * Die Oberfläche (src/ui) kennt von der übrigen App nur diese Datei und src/sprache.
 */
import type { Sprache } from './sprache/index.ts';

export type RegionId = `region:${string}`;
export type PlaceId = `ort:${string}`;
export type PersonId = `person:${string}`;
export type VehicleId = `fahrzeug:${string}`;
export type ThingId = `ding:${string}`;
export type StoryId = `geschichte:${string}`;
/** Alles, was man ansehen, antippen und besuchen kann. */
export type Ref = RegionId | PlaceId | PersonId | VehicleId | ThingId;

/** Boden und Bäume haben keine Kennung; ohne Zeiger gilt die Bildmitte. */
export type Target = Ref | 'boden' | 'baum';

export type XZ = readonly [number, number];
export type Spot = { readonly x: number; readonly y: number; readonly z: number };
/** height: sichtbare Bildhöhe in Einheiten, unabhängig vom Öffnungswinkel */
export type Framing = { readonly yaw: number; readonly pitch: number; readonly height: number };
/** Die Hauptsache eines Orts als Kasten auf dem Tisch: Mitte, Drehung, Breite und Tiefe wie bei einer Grundfläche, `y0` ihr Fuß, `y1` ihre Spitze. `hochkant`: Mitte und Breite des Wichtigsten, wenn das Ganze hochkant nicht ins Bild passt */
export type Umriss = { readonly x: number; readonly z: number; readonly ry: number; readonly w: number; readonly d: number; readonly y0: number; readonly y1: number; readonly hochkant?: { readonly x: number; readonly w: number } };
export type ZoomStage = 'tisch' | 'region' | 'straße' | 'nah';

/* ----------------------------------------------- Bilder statt Worte */
/** Bildzeichen für alles, was kein Gesicht hat. Gezeichnet werden sie in src/ui/icons.ts. */
export type Sign =
  | 'stadt' | 'schiff' | 'windmühle' | 'streichholz' | 'buch' | 'berg' | 'flamme' | 'blitz' | 'zwinge'
  | 'haus' | 'kirche' | 'tanne' | 'stand' | 'bahnhof' | 'geschenk' | 'leuchtturm' | 'brücke' | 'garn' | 'säge' | 'stern' | 'kugel' | 'brot' | 'eis' | 'wetter'
  | 'zug' | 'auto' | 'gondel' | 'ballon' | 'boot' | 'glocke' | 'hebel' | 'weiche' | 'laterne' | 'brief' | 'kurbel' | 'pinzette' | 'schneemann' | 'schal' | 'knopf' | 'zwerg' | 'uhr' | 'wurst' | 'schild';
/** Aussehen einer Figur, damit ihr Bild zur Figur in der Welt passt. Farben als #rrggbb. */
export type Look = { readonly form: 'mensch' | 'kind' | 'wichtel' | 'fuchs' | 'katze' | 'schaf'; readonly coat: string; readonly hat: string };

/* ------------------------------------------------ Fest: Lage der Dinge */
export type Region = { readonly id: RegionId; readonly name: string; readonly sign: Sign; readonly at: Spot; readonly outline: readonly XZ[]; readonly framing: Framing };
export type Place = {
  readonly id: PlaceId; readonly region: RegionId; readonly name: string; readonly text: string; readonly sign: Sign;
  /** `framing` nennt den Wunsch beim Hinreisen. Mit `umriss` ist `height` das Mindeste. */
  readonly at: Spot; readonly framing: Framing;
  /** Wer hinreist, sieht das hier ganz und unverdeckt. Ohne Angabe zielt die Kamera auf den Boden bei `at`. */
  readonly umriss?: Umriss;
  /** 1 steht zuerst auf der Karte. 3 nur in der Suche, so auch jedes einzelne Haus. */
  readonly rank: 1 | 2 | 3;
  /** Hat eine Haustür: Antippen klopft. */
  readonly door?: true;
  /** Hier ist alles winzig: Die freie Kamera zeigt es ohne Unschärfe. */
  readonly scharf?: true;
};
/**
 * Etwas zum Anfassen. Mehrere Stellungen laufen im Kreis.
 * weiche: erscheint auch auf dem Gleisbild; hebel: auch im Pult; schild: Wort am roten Faden.
 * brass false: Lebendiges und Großes, das von selbst einlädt (Schaf, Mühle, Zwerg).
 */
export type Thing = {
  readonly kind: 'griff' | 'weiche' | 'hebel' | 'schild';
  readonly id: ThingId; readonly place: PlaceId; readonly name: string; readonly sign: Sign;
  /** Knopftext in der Liste „In Sicht“: „Glocke läuten“ */
  readonly verb: string;
  /** An der sichtbaren Oberfläche: Verdecktes lässt sich nicht antippen. */
  readonly at: Spot; readonly brass: boolean;
  /** Weitere Stellen, an denen man dasselbe anfasst: oben die Glocke, unten ihr Seil */
  readonly also?: readonly Spot[];
  /** Größe zum Antippen in Einheiten. Ohne Angabe 1,4. */
  readonly reach?: number;
  readonly positions?: readonly { readonly id: string; readonly name: string }[];
  /** Bildausschnitt, in dem die ganze Reaktion zu sehen ist, für den Besuch von der Tafel: Mitte, Höhe und Breite in Einheiten. Ohne Angabe die nahe Stelle selbst. */
  readonly blick?: { readonly at: Spot; readonly height: number; readonly width: number; readonly pitch?: number };
};
export type Atlas = {
  readonly half: XZ;
  /** Grenzen der sichtbaren Bildhöhe */
  readonly view: { readonly min: number; readonly max: number };
  readonly regions: readonly Region[]; readonly places: readonly Place[]; readonly things: readonly Thing[];
  readonly tracks: readonly (readonly XZ[])[]; readonly water: readonly (readonly XZ[])[];
  /** Landstraßen; `pencil`: nur aufgezeichnet */
  readonly roads: readonly { readonly line: readonly XZ[]; readonly pencil: boolean }[];
  /** Zahnrad- und Seilbahn */
  readonly lifts: readonly { readonly line: readonly XZ[]; readonly kind: 'zahn' | 'seil' }[];
  /** Halte des Großen Rings */
  readonly stops: readonly { readonly name: string; readonly at: XZ }[];
  /** Was als Fund ins Heft darf, mit seinem Satz */
  readonly finds: readonly { readonly ref: Ref; readonly name: string; readonly text: string; readonly sign: Sign }[];
  /** Der rote Faden in Satzreihenfolge */
  readonly thread: readonly { readonly thing: ThingId; readonly word: string }[];
};

/* --------------------------------------------- Lebendig: nur zum Lesen */
export type WeatherName = 'klar' | 'wolken' | 'schnee' | 'sturm' | 'nebel';
/** steht: nur die Uhrzeit hält an, das Leben geht weiter */
export type Pace = 'läuft' | 'eilt' | 'steht';
export type Clock = { readonly day: number; readonly hour: number; readonly pace: Pace; readonly weather: WeatherName; readonly weatherAuto: boolean; readonly night: number };

export type Whereabouts =
  | { readonly kind: 'draußen'; readonly place: PlaceId | null }
  | { readonly kind: 'haus'; readonly place: PlaceId; readonly awake: boolean }
  | { readonly kind: 'fahrzeug'; readonly vehicle: VehicleId; readonly text: string };
/** hour null: wartet auf ein Ereignis statt auf eine Uhrzeit */
export type PlanStop = { readonly hour: number | null; readonly text: string; readonly place: PlaceId | null; readonly state: 'vorbei' | 'jetzt' | 'geplant' | 'geplatzt' };
export type Tie = { readonly who: PersonId; readonly text: string };
export type PersonView = {
  readonly id: PersonId; readonly number: number; readonly name: string; readonly look: Look; readonly role: string; readonly now: string;
  /** Gerücht oder Bemerkung in eigenen Worten */
  readonly says: string | null;
  readonly where: Whereabouts; readonly plan: readonly PlanStop[]; readonly ties: readonly Tie[]; readonly story: StoryId | null;
};
export type VehicleView = { readonly id: VehicleId; readonly name: string; readonly sign: Sign; readonly now: string; readonly rideable: boolean; readonly aboard: readonly PersonId[] };
export type PlaceView = { readonly id: PlaceId; readonly now: string; readonly here: readonly PersonId[] };
export type TrainDot = { readonly id: VehicleId; readonly name: string; readonly line: readonly XZ[] };
export type Happening = { readonly id: string; readonly text: string; readonly at: Ref; readonly region: RegionId; readonly weight: number; readonly mein?: Mein; /** Wer hinreist, sieht ihr zu wie nach einem Tipp auf ihre Kachel. */ readonly zeigt?: BoardPicture };
/** Gehört dem Zuschauer: Er findet jederzeit mit einem Tipp dorthin. `ruft`: Wenn es beginnt, gibt es Zettel und Ton. */
export type Mein = 'still' | 'ruft';
/** Ein Satz dazu, was in einer Gegend gerade zu sehen ist; `who`: um wen es geht */
export type Glimpse = { readonly who: PersonId | null; readonly text: string };
export type StoryView = {
  readonly id: StoryId; readonly title: string; readonly who: readonly Ref[]; readonly open: string | null;
  readonly beats: readonly { readonly day: number; readonly hour: number; readonly text: string; readonly at: Ref | null }[];
};
export type PaperItem = { readonly text: string; readonly at: Ref | null; readonly story: StoryId | null };
export type Paper = { readonly day: number; readonly lead: PaperItem; readonly items: readonly PaperItem[]; readonly ad: string; readonly forecast: string; readonly forecastWeather: WeatherName | null; readonly sky: string };
export type DoorView = { readonly n: number; readonly title: string; readonly text: string; readonly sign: Sign; readonly available: boolean };
export type Hit = { readonly ref: Ref; readonly name: string; readonly now: string; readonly picture: Look | Sign };

/* --------------------------------------------------------- Bitten */
export type Ask =
  | { readonly kind: 'berühren'; readonly thing: ThingId; readonly position?: string; /** Welche Stelle getroffen ist, wenn das Ding mehrere hat */ readonly at?: Spot }
  | { readonly kind: 'klopfen'; readonly place: PlaceId; /** Wo das Haus getroffen ist */ readonly at?: Spot }
  /** Jemand winkt zurück, ein Fahrzeug hupt. */
  | { readonly kind: 'grüßen'; readonly who: PersonId | VehicleId }
  | { readonly kind: 'werfen'; readonly at: Spot; readonly on: Ref | null }
  | { readonly kind: 'baum'; readonly at: Spot }
  | { readonly kind: 'stunde'; readonly hour: number }
  | { readonly kind: 'gang'; readonly pace: Pace }
  | { readonly kind: 'wetter'; readonly weather: WeatherName | 'auto' }
  | { readonly kind: 'gruß'; readonly text: string }
  | { readonly kind: 'überraschung' }
  /** Beim Weihnachtsmann mitfliegen. einsteigen: Ist er nicht unterwegs, fährt er dafür los. loslassen: Das Päckchen auf dem Schornstein fällt hinein. */
  | { readonly kind: 'schlitten'; readonly was: 'einsteigen' | 'loslassen' };
/** Die Welt darf aufschieben und ablehnen; text erklärt es in einem Satz. */
export type Answer =
  | { readonly ok: true; readonly when: 'sofort' | 'gleich'; readonly text?: string }
  | { readonly ok: false; readonly text: string };

export type WorldEvent =
  | { readonly kind: 'zeitung'; readonly day: number }
  | { readonly kind: 'geschehen'; readonly what: Happening; readonly on: boolean }
  | { readonly kind: 'geschichte'; readonly story: StoryId }
  | { readonly kind: 'griff'; readonly thing: ThingId; readonly position: string | null };

export interface WorldPort {
  readonly atlas: Atlas;
  clock(): Clock;
  person(id: PersonId): PersonView | null;
  vehicle(id: VehicleId): VehicleView | null;
  place(id: PlaceId): PlaceView | null;
  position(id: ThingId): string | null;
  /** Wo etwas gerade ist; bei Figuren im Haus oder Zug dessen Lage */
  locate(ref: Ref): XZ | null;
  trains(): readonly TrainDot[];
  happenings(): readonly Happening[];
  stories(): readonly StoryView[];
  papers(): readonly Paper[];
  doors(): readonly DoorView[];
  greeting(): string;
  /** Wen man in einer Gegend gerade am ehesten antrifft. Ist niemand draußen, sagt der Satz, wie es dort sonst steht. */
  busy(region: RegionId): Glimpse;
  /** Leerer Text: wer draußen gerade etwas Sehenswertes tut. */
  find(text: string, limit: number): readonly Hit[];
  ask(what: Ask): Answer;
  on(listener: (e: WorldEvent) => void): () => void;
}

/* ------------------------------------------------ Kamera, Film, Auswahl */
/* -------------------------------------------------- Der Film in Kapiteln */
/** Bild, an dem ein Kind sein Kapitel erkennt */
export type FolgeBild = 'schuh' | 'brief' | 'schleife' | 'schlafmütze' | 'pfote' | 'zug' | 'fenster' | 'hügel' | 'teddy' | 'kreisel' | 'lehnstuhl' | 'laterne' | 'nase' | 'zelt' | 'segel' | 'taschentuch' | 'socke'
  | 'zeichnung' | 'hut' | 'leuchtturm' | 'lampe' | 'perle' | 'boing' | 'bommeln' | 'danke';
/** `id` gilt über alle Folgen hinweg: „eilig/1“ */
export type FilmChapter = { readonly id: string; readonly picture: FolgeBild; readonly title: string };
export type FilmEpisode = { readonly id: string; readonly picture: FolgeBild; readonly title: string; readonly chapters: readonly FilmChapter[] };
/** lädt: dunkel, gleich geht es los. einstieg: das Kapitelbild steht. hält: Welt und Kamera stehen still. schluss: die Folge ist aus, die Bilder zur Wahl. */
export type FolgeState = 'lädt' | 'einstieg' | 'läuft' | 'hält' | 'schluss';

/** Plätze in einem Zug: das gegenüberliegende Fenster oder vorn beim Lokführer */
export type Sitz = 'drüben' | 'vorn';
export type Mode =
  /** Ruhebild: läuft nebenher durch die eigene Welt */
  | { readonly kind: 'film' }
  /** Erzählter Film in einer eigenen Filmwelt; die eigene Welt hält so lange an. */
  | { readonly kind: 'folge'; readonly chapter: string; readonly state: FolgeState }
  | { readonly kind: 'frei' }
  | { readonly kind: 'begleiten'; readonly who: PersonId | VehicleId }
  /** Auf einem Platz sitzen, in einem Fahrzeug oder an einem Ort. seat: ohne Angabe am Fenster mit der besseren Aussicht. who: wessen Fahrkarte offen liegt; train: sonst die Karte, die gilt, etwa die des Zugs, auf den man dort wartet. Endet der Platz von selbst, folgt „frei“. */
  | { readonly kind: 'mitfahren'; readonly on: VehicleId | PlaceId; readonly who: PersonId | null; readonly train?: VehicleId | PlaceId; readonly seat?: Sitz }
  | { readonly kind: 'foto'; readonly frozen: boolean; readonly aperture: number };
export type Order =
  /** Rundgang: Die Kamera fliegt von dort los, wo sie steht. region: dorthin, und er bleibt länger. */
  | { readonly kind: 'film'; readonly region?: RegionId }
  /** Sofort zum nächsten Ort, danach läuft der Rundgang weiter. Beginnt ihn auch aus der freien Ansicht und beim Begleiten; auf einem Platz und beim Fotografieren geschieht nichts. */
  | { readonly kind: 'weiter' }
  /** Dieses Kapitel von vorn, auch „Noch einmal“ und mitten aus einem anderen. Läuft danach, auch wenn vorher angehalten war. */
  | { readonly kind: 'folge'; readonly chapter: string }
  | { readonly kind: 'folge-halt'; readonly on: boolean }
  /** Zurück in die eigene Welt. stay: „Hierbleiben“, am selben Ort; sonst dorthin, wo man vorher war. */
  | { readonly kind: 'folge-ende'; readonly stay: boolean }
  /** Beendet Film, Begleiten, Mitfahren. Was ausgewählt ist, bleibt ausgewählt. */
  | { readonly kind: 'frei' }
  /** Fahrkarte weglegen; beendet auch Begleiten und Mitfahren, nicht aber Film oder Foto. */
  | { readonly kind: 'abwählen' }
  /** Foto verlassen: zurück in die Art, aus der es begann. */
  | { readonly kind: 'fotoende' }
  | { readonly kind: 'begleiten'; readonly who: PersonId | VehicleId }
  | { readonly kind: 'mitfahren'; readonly on: VehicleId | PlaceId; readonly who: PersonId | null; readonly train?: VehicleId | PlaceId; readonly seat?: Sitz }
  | { readonly kind: 'foto'; readonly frozen: boolean; readonly aperture: number; /** Die Kamera sucht ein schönes Motiv und kehrt mit „fotoende“ zurück. */ readonly motiv?: boolean }
  /** Wählt das Ziel auch aus, meldet also „gewählt“ (außer bei Regionen und 'tisch'). Fahrzeuge und wer darin sitzt, werden begleitet, sonst wären sie bei der Ankunft weg. */
  | { readonly kind: 'reisen'; readonly to: Ref | 'tisch' }
  /** Fliegt nah zu einem Ding, und der Rat (`hint`) zeigt darauf, bis es einmal geantwortet hat. */
  | { readonly kind: 'besuchen'; readonly was: ThingId }
  | { readonly kind: 'tür'; readonly n: number }
  /** Startet eine Überraschung aus `board()`, nötigenfalls zur passenden Stunde, und fliegt hin. Läuft sie schon, fliegt nur die Kamera. Sie geht mit, bis jemand selbst schaut. Nur in der eigenen Welt. */
  | { readonly kind: 'überraschung'; readonly was: BoardPicture }
  | { readonly kind: 'zurück' };
/** Ein Platz, auf den man sich setzen kann. Ohne `later` geht es jetzt. */
export type Seat = { readonly verb: string; readonly order: Order; readonly later?: Later };
/**
 * hour: Zu dieser Stunde geht es. Wer nicht warten will, stellt die Uhr dorthin und fragt den Platz dann neu.
 * why: Es liegt nicht an der Uhr und dauert nicht lange. `order` führt derweil dorthin, wo man sieht, warum.
 */
export type Later = { readonly hour: number } | { readonly why: string };
/** Bild auf der Spieltafel. Gezeichnet in src/ui/spiel-bilder.ts. */
export type BoardPicture = 'zug' | 'hölzer' | 'schlitten' | 'kleinewelt' | 'ballon' | 'kirche' | 'feuer' | 'zipper' | 'gondel' | 'riesenrad' | 'paket' | 'bus' | 'gleis' | 'geschenk' | 'schneeball' | 'baum' | 'katze' | 'weiche' | 'begleiten' | 'fernrohr'
  // Besuche bei etwas, das auf einen Tipp antwortet
  | 'schafe' | 'maus' | 'glaskugel' | 'papierdrache'
  // Überraschungen
  | 'katzenbesuch' | 'tapp' | 'tischgang' | 'polarlicht' | 'sternregen' | 'feuerwerk' | 'laternen' | 'blase' | 'chor' | 'schneerolle' | 'baummütze' | 'papierflieger';
/** group: Fahrt, ein Ort zum Dasein und Antippen, etwas zum Ausprobieren oder eine Überraschung zum Zuschauen */
export type BoardEntry = Seat & { readonly picture: BoardPicture; readonly name: string; readonly group: 'mitfahren' | 'besuchen' | 'tun' | 'staunen'; /** Geschieht gerade. Ein Tipp bringt hin und startet nichts neu. */ readonly läuft?: true };
/** Lage auf dem Bildschirm in CSS-Pixeln; edge: außerhalb, am Rand angelegt */
export type OnScreen = { readonly x: number; readonly y: number; readonly edge: boolean };
export type Insets = { readonly top: number; readonly right: number; readonly bottom: number; readonly left: number };
export type ViewEvent =
  | { readonly kind: 'art'; readonly mode: Mode }
  | { readonly kind: 'stufe'; readonly stage: ZoomStage }
  /** Die Fahrt ist von selbst zu Ende. Gleich danach kommt „art“. */
  | { readonly kind: 'angekommen' }
  /** Der Platz verabschiedet sich, das letzte Bild steht noch eine Weile. Der Satz zum Ende gehört hierher und nicht mehr zu „angekommen“. */
  | { readonly kind: 'abschied' }
  /** Fotoapparat: worauf er scharf stellt, in Bildpunkten, und dass er ausgelöst hat */
  | { readonly kind: 'scharf'; readonly x: number; readonly y: number }
  | { readonly kind: 'ausgelöst' }
  | { readonly kind: 'gewählt'; readonly ref: Ref | null; readonly also: readonly Ref[] }
  | { readonly kind: 'gesehen'; readonly ref: Ref }
  | { readonly kind: 'antwort'; readonly thing: Ref | null; readonly answer: Answer }
  /** Ansage auf dem Platz, kurz vor dem Halt; stop: sein Name, deutsch */
  | { readonly kind: 'ansage'; readonly stop: string }
  | { readonly kind: 'einstellung'; readonly about: Ref | null; readonly text: string | null }
  /** Vorlesetext der Folge, deutsch (`t` übersetzt). Gilt bis zum nächsten; null: ein Bild ohne Text. */
  | { readonly kind: 'vorlesen'; readonly text: string | null }
  /** Ein Kapitel beginnt. lead: Einstiegssatz, nur nach einem Sprung. */
  | { readonly kind: 'kapitel'; readonly chapter: string; readonly lead: string | null }
  /** Bis zum Ende gesehen, nicht weggesprungen */
  | { readonly kind: 'kapitel-gesehen'; readonly chapter: string };

export interface ViewPort {
  /** Wohin „Platz wechseln“ führt; null, wenn es hier nur einen Platz gibt */
  change(): Order | null;
  mode(): Mode;
  /** Läuft der Rundgang, oder wartet er nur, weil jemand etwas angetippt hat, und fliegt gleich von selbst weiter? Beim Warten ist die Betriebsart „frei“. */
  readonly tour: boolean;
  stage(): ZoomStage;
  /** Beschreibung des vorigen Blicks oder null */
  previous(): string | null;
  order(what: Order): void;
  /** Platz, den es hier außer dem Mitfahren gibt („Auf den Zug warten“), oder null. Hat er Öffnungszeiten, kommt er mit `later` auch außerhalb. */
  seat(ref: Ref): Seat | null;
  /** Alles, wo man hinein, mitfahren oder etwas ausprobieren kann, immer in derselben Reihenfolge. Was gerade nicht geht, sagt `later`. */
  board(): readonly BoardEntry[];
  /** Welche Überraschung die Kamera gerade zeigt, bis sie vorbei ist oder jemand selbst schaut, oder welchen Besuch der Rat noch erklärt */
  readonly zeigtVor: BoardPicture | null;
  /** Dieselbe Überraschung noch einmal bestellt führt gerade zu jemand anderem */
  readonly zeigtWeiter: boolean;
  /**
   * Was man auf diesem Platz oder beim besuchten Ding tun kann, deutsch (`t` übersetzt); null: nur schauen. `due`: Noch nicht getan oder lange nicht mehr.
   * `at`: Bildpunkt, auf den man am besten tippt; null, wenn man selbst suchen soll oder ein Tipp dort gerade nicht träfe.
   */
  hint(): { readonly text: string; readonly due: boolean; readonly at: { readonly x: number; readonly y: number } | null; /** Der Satz ist selbst die Taste, etwa „Noch einen!“. */ readonly taste?: boolean } | null;
  /** Tut es, wie ein Tipp dorthin. Steht ein besuchtes Ding nicht gut im Bild, fliegt die Kamera erst hin. Für Knopf, Tastatur und Vorleser. */
  touch(): void;
  /** Ob der Film in dieser Gegend Einstellungen hat */
  films(region: RegionId): boolean;
  /** Folgen, die fertig sind, mit den Kapiteln, die es schon gibt, in der Reihenfolge der Geschichte */
  episodes(): readonly FilmEpisode[];
  /** Dasselbe wie Antippen. Für Knöpfe, Liste und Tastatur. */
  activate(target: Target): void;
  highlight(target: Target | null): void;
  revealThings(seconds: number): void;
  /** Was sich im Bild antippen lässt. Wartet dafür auf das Bild, also nur nach einer Eingabe. `grob` wartet nicht und darf regelmäßig fragen, nennt aber auch manches Verdeckte. */
  inSight(max: number, grob?: boolean): readonly { readonly target: Target; readonly label: string }[];
  onScreen(ref: Ref): OnScreen | null;
  /** Wohin man gerade schaut: Punkt auf dem Tisch, Standort der Kamera und Gegend; null: der ganze Tisch */
  where(): { readonly at: XZ; readonly from: XZ; readonly region: RegionId | null };
  /** Im Fotomodus: Schärfe auf einen Bildpunkt legen. Die Oberfläche ruft es für die Pfeiltasten; Tippen ins Bild erledigt die Kamera selbst. */
  focusAt(x: number, y: number): void;
  /** Von der Oberfläche verdeckter Rand */
  insets(i: Insets): void;
  /** Solange true, fliegt der Rundgang nicht von selbst los, und wartete er, ist er aus. Jeder Ruf zählt als Eingabe: Die Ruhe beginnt von vorn. */
  busy(on: boolean): void;
  shoot(): Promise<Blob>;
  on(listener: (e: ViewEvent) => void): () => void;
}

/* ------------------------------------------------ Einstellungen, Einbau */
/** Lautstärken, je 0…1. Musik und Umgebung liegen hinter Gesamt. */
export type Volume = { readonly gesamt: number; readonly musik: number; readonly umgebung: number };
export type Quality = 'niedrig' | 'mittel' | 'hoch';
/** Jede Reihe für sich, von sparsam nach schön (Werte: `QUALITY` in view/engine.ts). Woraus eine Stufe besteht, steht in stufen.ts. Auflösung („voll“: jeder Punkt des Bildschirms), Schatten, Kleinteile, Effekte */
export type Own = { readonly pixel: Quality | 'voll'; readonly shadow: Quality; readonly parts: Quality; readonly effects: Quality; /** höchstens so viele Bildpunkte je CSS-Pixel: die Zwischenschritte der Automatik, nie gespeicherte Wahl */ readonly dichte?: number };
export type Prefs = {
  readonly v: 2;
  /** auto: Deutsch oder Englisch, wie der Browser es wünscht */
  readonly sprache: 'auto' | Sprache;
  readonly motion: 'system' | 'ruhig' | 'voll'; readonly quality: 'auto' | Quality | 'eigene';
  /** Zuletzt selbst zusammengestellt, gilt mit „eigene“. null: noch nie */
  readonly own: Own | null;
  readonly captions: boolean; readonly beacon: boolean; readonly autoFilm: boolean; readonly keys: boolean; readonly sound: boolean;
  /** Namen der Gegenden und Orte über der Welt */
  readonly names: boolean;
  /** Unschärfe der gewöhnlichen Ansicht (Film, frei, begleiten). Der Fotomodus hat seinen eigenen Regler. */
  readonly blur: 'dezent' | 'aus';
  readonly volume: Volume;
};
export type Book = {
  readonly v: 1; readonly known: readonly PersonId[]; readonly recent: readonly Ref[]; readonly doors: readonly number[];
  readonly met: readonly StoryId[]; readonly finds: readonly { readonly ref: Ref; readonly day: number }[]; readonly hints: readonly string[];
  /** Zuletzt gelesene Ausgabe, damit die Lampe am Heft auch nach dem Neuladen stimmt */
  readonly read: string;
};
export interface SoundPort { readonly on: boolean; toggle(on: boolean): Promise<void>; volume(v: Volume): void }
/** Fremdes Werk, das mitläuft. `licenceUrl` null: gemeinfrei ohne eigenen Text; `edit` null: unverändert; `notice`: voller Lizenztext, wo er mitgegeben werden muss;
 * `described`: `author` ist unsere eigene Beschreibung und wird übersetzt, sonst bleibt er im Original */
export type Credit = {
  readonly title: string; readonly author: string; readonly licence: string; readonly licenceUrl: string | null; readonly source: string;
  readonly edit: string | null; readonly notice?: string; readonly described?: boolean;
};
export type CreditGroup = { readonly title: string; readonly items: readonly Credit[] };
export type Store = Pick<Storage, 'getItem' | 'setItem'>;
/** Startbild. Steht schon, bevor es die Oberfläche gibt, und bleibt über einen Sprachwechsel dieselbe. Gebaut in ui/startbild.ts. */
export interface Opening {
  readonly el: HTMLElement;
  language: ((l: Prefs['sprache']) => void) | null;
  renew(): void;
  /** Was in der Abwesenheit geschah */
  tell(away: string, meanwhile?: string): void;
  /** Ab jetzt kann es losgehen, die Knöpfe erscheinen. Nach verlorenem Bild geht es ohne sie weiter. Noch einmal gerufen, gilt das neue `begin`. */
  ready(begin: (loud: boolean) => void): void;
}
export type UiHost = {
  readonly start: Opening;
  readonly root: HTMLElement; readonly world: WorldPort; readonly view: ViewPort; readonly sound: SoundPort;
  /** Wie lange die Welt allein war und was derweil geschah; steht auf dem Startbild. Fehlt nach kurzer Pause und beim ersten Besuch. */
  readonly away?: string;
  /** localStorage in der App, eine Attrappe in ui.html */
  readonly store: Store;
  readonly prefs: (p: Prefs) => void;
  /** Was gerade gezeichnet wird, auch wenn es die Automatik oder ein Bildverlust bestimmt hat, und wie viele Bildpunkte je CSS-Pixel eine Einstellung hier ergäbe */
  readonly grafik: { readonly level: Own; ratio(o: Own): number };
  /** Lädt die Sprache und stellt alles darauf um. false: Laden misslang, es bleibt bei der alten. Fehlt sie, zeigt die Oberfläche keinen Umschalter. */
  readonly language?: (l: Prefs['sprache']) => Promise<boolean>;
  /** Wer mitgewirkt hat; geladen erst, wenn es jemand lesen will */
  readonly credits: () => Promise<readonly CreditGroup[]>;
};
export interface UiHandle {
  /** Einmal je Bild nach der Kamera: nur Marken verschieben, kein Layout lesen */
  frame(): void;
  /** 0 frei … 1 schwarz */
  veil(amount: number): void;
  /** Baut sich nach einem Sprachwechsel neu auf. Auswahl, offene Fläche und Fokus bleiben. */
  renew(): void;
  dispose(): void;
}
export type MountUi = (host: UiHost) => UiHandle;

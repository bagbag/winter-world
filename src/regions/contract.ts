/** Vertrag zwischen Kern, Regionen und Arealen. Nur Typen. */
import type * as THREE from 'three';
import type { Cue, Kind, SoundSource, Venue } from '../audio.ts';
import type { BoardPicture, Mein, Place, PlaceId, Ref, Spot, Thing, ThingId, VehicleId } from '../contract.ts';
import type { Rng } from '../core/math.ts';
import type { XZ } from '../core/path.ts';
import type { LineTrain } from '../sim/line.ts';
import type { Person } from '../sim/people.ts';
import type { VehicleKind } from '../sim/traffic.ts';
import type { Acting, Offer, PlanStep, Script, Stand } from '../sim/visit.ts';
import type { World } from '../sim/world.ts';
import type { Beast } from '../view/folk/beasts.ts';
import type { Figure, Folk } from '../view/folk/folk.ts';
import type { Festes, Geo } from '../view/geo.ts';
import type { Aufschrift } from '../view/material.ts';
import type { Lamp } from '../view/lightmap.ts';
import type { House, Quarter, Rect } from '../world/layout.ts';
import type { RegionKey } from '../world/table/regions.ts';
import type { SignSpot, V3, WindowSpot } from './model.ts';

/** „stadt/see“, zugleich der Ordner unter src/regions */
export type DistrictId = `${string}/${string}`;
export type Bounds = { readonly x0: number; readonly x1: number; readonly z0: number; readonly z1: number };

/* ---------------------------------------------------------- plots.ts */
/** Obergrenzen: feste Dreiecke samt eigener Netze, davon nah; bewegte aus `Site.part` in feinster Stufe; eigene Zeichenaufrufe ohne Schatten; Lampen; Figuren; ms Rechenzeit je Bild */
export type Budget = { readonly triangles: number; readonly near: number; readonly moving: number; readonly calls: number; readonly lamps: number; readonly people: number; readonly ms: number };
/** Name eines Wegpunkts. Eigene schlicht („markt“). */
export type NodeName = string;
/** Grundstück. Legt die Region fest, bevor das Areal gebaut wird. */
export type Plot = {
  readonly id: DistrictId; readonly name: string;
  readonly ground: readonly Bounds[];
  /** Wegpunkte an der Grundstücksgrenze, an die das Areal seine Wege knüpft */
  readonly gates: Readonly<Record<NodeName, XZ>>;
  /** Stromviertel, das hier versorgt. Gilt von selbst für alles, was das Areal baut. */
  readonly power: Quarter;
  /** Der Ring darf hier hindurch: Halle, Buchtunnel, Verladung. */
  readonly ring?: true;
  /** Angebote, die andere Areale fest einplanen dürfen. Das Areal muss sie liefern. */
  readonly offers: readonly string[];
  readonly budget: Budget;
};

/* ------------------------------------------------------------ plan.ts */
/* Reine Daten ohne three und ohne world/layout.ts, das sich erst aus den Plänen baut. */
/** Begehbar über Gelände, Wasser oder Gleis: Steg, Treppe, Brücke, Bahnsteig. Darf bis 15 Einheiten über das Grundstück reichen. */
export type Deck = { readonly area: Rect; readonly height: (x: number, z: number) => number };
/** Grundfläche eines Sonderbaus, `top` ist die Oberkante über dem Boden oder über `base`, `solid` heißt: niemand geht hindurch. Der Kontaktschatten liest sie und, außer in der Stadt, die Kamera; Stadt und Wald führen noch eigene Listen. */
export type Block = Rect & { readonly top: number; readonly solid: boolean; /** Höhe des Fußes, wenn der Bau nicht auf dem Gelände steht: auf Kai, Floß oder Bücherstapel */ readonly base?: number };
/** Wege knüpfen an eigene Punkte, an die `gates` der Region oder an eine Haustür („tür:mühle“). */
export type Walk = {
  readonly nodes: Readonly<Record<NodeName, XZ>>;
  readonly links: readonly { readonly a: NodeName; readonly b: NodeName; readonly mid?: readonly XZ[] }[];
};
export type HousePlan = Pick<House, 'x' | 'z' | 'ry' | 'w' | 'd' | 'floors' | 'style' | 'hue' | 'roof' | 'gable' | 'role' | 'shell'> & {
  /** Fest für immer: daran hängt der Speicherstand */
  readonly key: string; readonly name?: string;
};
/** Was auf einem Stück Boden steht. Region und Areal liefern dasselbe, jede auf ihrem Grund. */
export type Content = {
  readonly houses?: readonly HousePlan[];
  readonly blocks?: readonly Block[];
  readonly decks?: readonly Deck[];
  readonly walk?: Walk;
  /** Der erste Ort eines Areals ist sein Eintrag auf der Karte. */
  readonly places: readonly Place[];
  readonly things?: readonly Thing[];
};
export type RegionPlan = Content & {
  readonly key: RegionKey; readonly plots: readonly Plot[]; readonly districts: Readonly<Record<DistrictId, Content>>;
  /** Belag aller Fußwege der Region: Farbe und Breite. Ohne Angabe bleiben sie unsichtbar. */
  readonly trail?: { readonly color: number; readonly width: number };
  /** Obergrenze für das, was die Region zwischen ihren Arealen baut */
  readonly budget?: Budget;
};

/* ------------------------------------------------------------ life.ts */
/**
 * Wer hier lebt und was es zu tun gibt. `sim` und `world/layout.ts` hier nur als `import type`: Die Simulation lädt diese Dateien selbst.
 * Wegpunkte heißen wie in `plan.ts` und gelten erst im Areal, dann in der Region. In einem `script` nennt `a.walk` den vollen Namen („harzmeer/hafen:kai“).
 */
export type PersonPlan = {
  /** Einmalig in der ganzen Welt: daraus wird die Kennung */
  readonly name: string; readonly kind?: 'mensch' | 'kind';
  /** Schlüssel eines Hauses der eigenen Region */
  readonly home: string;
  /** Farbton 0…1. Ohne `hat` gewürfelt. */
  readonly coat: number; readonly hat?: number;
  /** Arten („essen“) sucht man sich nur in der eigenen Region. Ein Angebot anderswo, auch in der Stadt, nennt der Plan beim vollen Namen. */
  readonly day: readonly PlanStep[];
  readonly ruf?: Ruf;
};
/** Einsatz, der allem vorgeht, auch dem Schlaf. Wer gerufen wird, gibt seinen Platz frei und geht zu `node`; `tut` beginnt und endet dort. Es läuft, bis `wann` nicht mehr gilt. */
export type Ruf = { readonly wann: (w: World) => boolean; readonly node: NodeName; readonly tut: (p: Person, a: Acting) => Script };
export type Life = {
  readonly people?: readonly PersonPlan[];
  /** Kennung „region/areal:name“. `inside` ist der Schlüssel eines Hauses der Region. */
  readonly offers?: readonly Offer[];
};
/** Wer das Viertel der Region wieder einschaltet. Ohne diese Angabe fällt dort nie der Strom aus. */
export type Repair = {
  /** Name aus `people`. Geht sofort los, auch nachts. */
  readonly who: string;
  readonly node: NodeName; readonly stand: Stand;
  readonly note: string;
  /** Meldung für die Zeitung */
  readonly done: string;
};
export type RegionLife = { readonly key: Exclude<RegionKey, 'stadt'>; readonly repair?: Repair; readonly districts: Readonly<Record<DistrictId, Life>> };

/* ---------------------------------------------------------- griffe.ts */
/**
 * Was geschieht, wenn jemand ein `Thing` der Art „griff“ anfasst. Die Welt führt es aus, das Bild liest `griff(w, id)` aus sim/griffe.ts,
 * den Klang meldet `cues` in sound.ts unter derselben Kennung an. Danach stellt sich alles von selbst zurück.
 * Kein Zufall und kein Eingriff in Abläufe: Ohne Tipp bleibt die Welt genau dieselbe.
 */
export type Griff = {
  /** So lange klingt ein Tipp aus */
  readonly sekunden: number;
  /** Bewegt sich etwas in ganzen Durchgängen, etwa ein Hammer: Sekunden für einen, und wie viele ein Tipp auslöst (ohne Angabe einen). Gelesen mit `imTakt`. */
  readonly takt?: { readonly dauer: number; readonly mal?: number };
  /** Umkreis, in dem sich umdreht, wer gerade steht */
  readonly weit?: number;
  /** Warum es gerade nicht geht, sonst null */
  readonly nein?: (w: World) => string | null;
  /** Einmalige Wirkung, bis der Griff wieder ruht */
  readonly tut?: (w: World) => void;
  /** Wirkt bei jedem Tipp, auch mitten im Ausschlag */
  readonly stets?: (w: World, mal: number) => void;
  /** Ist es lebendig: der Satz dazu auf der Karte seines Ortes, wenn sonst niemand dort ist. null: gerade unterwegs */
  readonly da?: (w: World) => string | null;
  /** Stellen, die mit ihm wandern: Zu `at` und `also` im Plan kommt, wo der Stift oder Wagen gerade steht. */
  readonly wo?: (w: World) => readonly Spot[];
  /** `mal`: Tipps seit der Ruhe; `wer`: wer sich umdreht, die Nächsten zuerst */
  readonly sagt: (w: World, tipp: { readonly mal: number; readonly wer: readonly Person[] }) => string;
};
export type Griffe = Readonly<Record<ThingId, Griff>>;

/* ----------------------------------------------------------- jetzt.ts */
/**
 * Was gerade geschieht und wohin sich eine Reise lohnt. Das Gleisbild zeigt es unter „Gerade jetzt“ und beim Namen der Gegend.
 * Nur aus der Welt abgelesen, nichts gemerkt: Der Satz muss stimmen, solange `when` gilt.
 */
export type Jetzt = {
  /** Einmalig in der ganzen Welt */
  readonly id: string;
  readonly text: string; readonly at: Ref;
  /** Alltag 2, sehenswert 3, dann steht es auf der ganzen Tafel; ab 4 brennt eine Lampe am Schild der Gegend, ab 5 auch im Pult */
  readonly weight: number;
  readonly mein?: Mein;
  /** Hat es eine Kachel unter „Überraschungen“, führt die Reise zu deren Blick statt nach `at`. */
  readonly zeigt?: BoardPicture;
  readonly when: (w: World) => boolean;
};

/* ---------------------------------------------------------- Fahrzeuge */
export type FleetPlan =
  | { readonly kind: 'auto'; readonly id: VehicleId; readonly name: string; readonly type: VehicleKind; readonly length: number; /** Wegpunkt, an dem es parkt und startet */ readonly home: NodeName }
  /** Linie auf dem Wasser, `sim/line.ts` fährt sie. Länge und Startplatz stehen in `vessel`. */
  | { readonly kind: 'boot'; readonly route: readonly XZ[]; readonly closed: boolean; readonly vessel: LineTrain; readonly stops: readonly { readonly at: XZ; readonly place: PlaceId; readonly dwell: number }[] };

/* ----------------------------------------------------------- sound.ts */
/** Klang eines Areals. Ohne three. `kinds` meldet eigene Klangarten an, bevor `sounds` sie nutzt. */
export type SoundPlan = {
  readonly kinds?: Readonly<Record<string, Kind>>;
  readonly sounds?: (w: World) => readonly SoundSource[];
  readonly venues?: (w: World) => readonly Venue[];
  readonly cues?: Readonly<Record<string, Cue>>;
};

/* ----------------------------------------------------------- build.ts */
/** 0…1, allein aus dem Zustand der Welt */
export type Level = (w: World) => number;
/** Dampf oder Rauch: Lage, Größe, Helligkeit, Dauer in Sekunden, Geschwindigkeit, Dichte (0 Dunst … 1 Lokdampf) */
export type Puff = (x: number, y: number, z: number, size: number, tone: number, life: number, vy?: number, vx?: number, vz?: number, dense?: number) => void;
export type Draw = (g: Geo) => void;
/** Eine Feinheit eines Teils bis zu dieser Entfernung der Kamera; die feinste zuerst */
export type Step = { readonly draw: Draw; readonly until: number };
/** Wann etwas zu sehen ist. Zu Kleines blendet der Kern von selbst aus, hier steht nur, was er nicht wissen kann. */
export type Sight = {
  /** höchstens bis zu dieser Entfernung der Kamera */
  readonly until?: number;
  /** nur wenn die Kamera hier steht, etwa vor der offenen Front (`before` in place.ts) */
  readonly seen?: (e: Eye) => boolean;
};
export type LampPlan = {
  readonly x: number; readonly z: number; readonly r: number; readonly color: number; readonly power: number;
  /** Stromviertel, -1 brennt immer ohne Netz. Ohne Angabe das eigene. */
  readonly q?: number;
  /** Ohne Angabe brennt sie bei Dunkelheit. */
  readonly on?: () => number;
};
/**
 * Sichtbare Lichtquelle eines Innenraums. Ohne `on` richtet sie sich nach Stunde und Netz: Fenster geben Tageslicht, Lampen brennen
 * im Dunkeln mit Strom, Kerzen im Dunkeln und bei Stromausfall, der Ofen immer. Teile mit `glow` leuchten so hell wie die nächste Quelle,
 * mit `stuff: 'birne'` wie die nächste Lampe.
 */
export type LightPlan = { readonly at: V3; readonly color?: number; readonly power?: number; readonly on?: Level } & (
  | { readonly kind: 'lampe' | 'kerze' | 'ofen' }
  /** Mitte und Maße der Öffnung, auch einer offenen Front. `ry` zeigt in den Raum, `above` heißt Oberlicht. Nahe Fenster zusammenfassen. */
  | { readonly kind: 'fenster'; readonly size: readonly [w: number, h: number]; readonly ry?: number; readonly above?: true }
);
/**
 * Innenraum: Kasten bis an die Innenseite der Wände. `at` und `ry` sind Tischkoordinaten wie bei `near`, bei `place()` dessen Bezugspunkt;
 * Kasten und Quellen gelten von dort aus.
 */
export type InteriorPlan = {
  readonly at?: V3; readonly ry?: number;
  readonly box: { readonly x0: number; readonly x1: number; readonly y0: number; readonly y1: number; readonly z0: number; readonly z1: number };
  readonly lights: readonly LightPlan[];
  /** Fester Grundton der Schatten. Ohne Angabe entsteht er aus Quellen und Farben des Raums. */
  readonly shade?: number;
  /** Stromviertel, wenn das Haus nicht am Netz seines Grundstücks hängt */
  readonly q?: number;
};
/** Alle Lagen in Tischkoordinaten. */
export interface Site {
  /** Unbewegtes. Der Kern macht daraus Netze und bestimmt, was aus der Ferne entfällt. */
  readonly g: Festes;
  /** Nahdetail. `draw` läuft erst nach dem ersten Bild, nächste Orte zuerst. Je Aufruf höchstens rund 15 000 Dreiecke, sonst ruckelt es. */
  near(x: number, z: number, draw: Draw, sight?: Sight): void;
  /**
   * Innenraum oder mehrere zusammenhängende. Liefert einen Umschlag für alles, was darin steht, auch Bewegtes: `near(x, z, stube(draw))`.
   * Darin gilt das Raumlicht statt Straßenlicht, Schnee und Nebel. Kein `glow` zum Aufhellen, kein eigenes `q` an Teilen.
   */
  interior(plan: InteriorPlan | readonly InteriorPlan[]): (draw: Draw) => Draw;
  /** Bewegtes Teil. Alle zusammen kosten einen Zeichenaufruf. Dasselbe `draw` mehrfach angemeldet teilt sich die Form. Nur beim Aufbau. */
  part(draw: Draw | readonly Step[], sight?: Sight): THREE.Object3D;
  /** Eigener Zufall aus dem Ordnernamen */
  readonly rng: Rng;
  /** Stromviertel des Grundstücks, in `g` und `near` schon gesetzt */
  readonly q: number;
  /** Die gerade gezeigte Welt. Der Film wechselt sie: Beim Aufbau nur lesen, was in jeder gleich ist, etwa die Zahl der Wagen; Leute, Züge und Autos sucht `update` in seinem `w`. */
  readonly world: World;
  house(key: string): House;
  /** Die Rückgabe darf ihre Stärke im `update` ändern. */
  lamp(l: LampPlan): Lamp;
  /** lit: Schlüssel eines Hauses oder eigene Regel */
  window(w: WindowSpot, lit: string | Level): void;
  /** Schornstein, raucht tagsüber */
  chimney(x: number, y: number, z: number): void;
  /** Alle Schilder teilen sich wenige Bögen. `write` malt den ganzen Bogen neu in den Grafikspeicher: nur bei neuem Text rufen, und nur für Schilder mit `wechselt`, deren Bogen ist klein. */
  sign(s: SignSpot): { write(text: Aufschrift): void };
  /**
   * Schrift aus Körpern statt Farbe. Wie `near`, aber in einem eigenen Netz, das nach einem Sprachwechsel neu entsteht: In `draw` gehört nur,
   * was Buchstaben zeichnet. Mit `an` hängt sie an einem bewegten Teil. Kostet je Areal und je Teil einen Zeichenaufruf aus der Nähe.
   */
  schrift(x: number, z: number, draw: Draw, o?: Sight & { readonly an?: THREE.Object3D }): void;
  readonly puff: Puff;
}
export type Eye = {
  readonly x: number; readonly y: number; readonly z: number;
  /** bis zur Mitte des Grundstücks */
  readonly distance: number;
  /** Ruhige Bewegung gewünscht: kleiner ausschlagen, nichts fliegen lassen */
  readonly calm: boolean;
  readonly camera: THREE.Camera;
};
/**
 * Was an `group` und `detail` hängt, steht am Ende von `build` fest. Äste ohne eigenes Netz nimmt `Scenery` dann aus der Szene und bewegt sie nur noch mit:
 * Ein Netz, das später dort hineinkommt, bleibt unsichtbar, und `remove` trennt nichts. Ein- und ausgeblendet wird mit `visible`.
 */
export type View = {
  /** Bewegtes und Veränderliches. Verteilt ein Netz seine Teile über das Areal hinaus oder verschiebt sie erst im Shader, braucht es `frustumCulled = false`: Dann gilt das Areal nie als außerhalb des Bildes. Gefragt wird nur einmal nach dem Bauen, und Lampen oder Shaderwerte, die über das Areal hinaus wirken, zählen nicht mit. */
  readonly group?: THREE.Object3D;
  /** Bewegtes, Innenräume und Beschriftung für die Nähe. Jenseits von `until` ausgeblendet. */
  readonly detail?: Sight & { readonly group: THREE.Object3D };
  /** Figuren, die nur zum Bild gehören und nicht zur Simulation */
  readonly figures?: readonly (Figure | Folk)[];
  /** Tiere. Wie bei Figuren gilt: Objekte behalten und verändern, nicht je Bild neu anlegen */
  readonly beasts?: readonly Beast[];
  /** Zustand stets aus `w` ableiten: Ferne und gerade nicht sichtbare Orte bekommen nicht jedes Bild einen Aufruf. Nur hier darf sich etwas bewegen. */
  readonly update?: (w: World, dt: number, eye: Eye) => void;
};
export type Scene = { readonly build: (site: Site) => View | null };
export type RegionScene = Scene & { readonly districts: Readonly<Record<DistrictId, Scene>> };

import { clamp, lerp, smooth } from '../../../core/math.ts';
import { griff, imTakt } from '../../../sim/griffe.ts';
import type { World } from '../../../sim/world.ts';
import type { Model, Pose, V3 } from '../../model.ts';
import { busy } from '../dienst.ts';
import { ASCHE, BALG, KACHELHAUS, OFEN, SCHMIEDE, SICHERUNG, SIEDLUNG, TURM, toTable, type Lage } from '../lage.ts';
import { kachelhaus } from './kachelhaus.ts';
import type { Fired, Raum } from './kit.ts';
import { RÄDER, kamin } from './kronkorken.ts';
import { ofen, type OfenState } from './ofen.ts';
import { schmiede, type SchmiedeState } from './schmiede.ts';
import { kamine, rohrbogen, verteiler, waescheWind, warmleitung, type VerteilerState, type WaescheState } from './siedlung.ts';
import { celsius, thermometer, type ThermometerState } from './thermometer.ts';
import { FAHRT, SCHLAG, ZUG, BUNKER, HAUT, fahrt, schlag, stoß, zug } from './takt.ts';
import { aschelager, blasebalg, sandbunker, sicherung, werkzeugwand, type BalgState, type BunkerState } from './werkshof.ts';

/** Areal Großer Ofen im Glutwinkel: Ofen mit Werkshof, Thermometerturm, Einzelstücke der Werkssiedlung. */
export { DECK, FLOOR } from './ofen.ts';
export { celsius, waescheWind };

/** Alles, was die Bauwerke dieses Areals bewegt, in einem Zustand */
export type Werk = OfenState & BalgState & BunkerState & SchmiedeState & ThermometerState & VerteilerState & WaescheState & { readonly asche: number };

/** Bauwerk an seinem Platz. `pose`, `bright` und `lampLevel` nehmen den Zustand des ganzen Areals. */
export type Placed = {
  readonly id: string;
  readonly model: Omit<Model, 'pose'>;
  readonly at: V3; readonly ry: number;
  /** Schlüssel des Hauses, dessen Bewohner die Fenster erhellen */
  readonly home?: string;
  readonly pose: (w: Werk) => Readonly<Record<string, Pose>>;
  /** Helligkeit der Glutteile; sie brauchen je ein eigenes Material, siehe `Fired` */
  readonly bright?: (w: Werk) => Readonly<Record<string, number>>;
  /** Kraft je Eintrag in `model.lamps`. Fehlt sie oder ist sie `null`, folgt die Lampe der Nacht und dem Strom. */
  readonly lampLevel?: (w: Werk) => readonly (number | null)[];
  readonly raum?: Raum<Werk>;
};
const isFired = <S>(m: Model<S>): m is Fired<S> => 'bright' in m;
const place = <S>(id: string, m: Model<S>, at: V3, ry: number, state: (w: Werk) => S): Placed => ({
  id, model: m, at, ry, pose: (w) => m.pose(state(w)),
  ...(isFired(m) ? { bright: (w: Werk) => m.bright(state(w)), lampLevel: (w: Werk) => m.lampLevel(state(w)) } : {}),
  ...(isFired(m) && m.raum ? { raum: { ...m.raum, plan: (w: () => Werk) => m.raum!.plan(() => state(w())) } } : {}),
});

/* ------------------------------------------------ Lage in Tischkoordinaten */
const near = (o: Lage, x: number, z: number): V3 => { const [a, b] = toTable(o, x, z); return [a, o.y, b]; };

const all = (w: Werk): Werk => w, none = (): void => {};
const pieces: readonly (readonly [id: string, m: Model<WaescheState>, x: number, z: number, ry: number])[] = [
  ['leitung-ost', warmleitung('socken'), 10, 0, 0], ['leitung-west', warmleitung('decken'), -20, 0, 0],
  ['leitung-sued', warmleitung('leer'), 0, 10, Math.PI / 2], ['leitung-nord', warmleitung('decken'), 0, -10, -Math.PI / 2],
];
/** Kamine der Siedlung. Hier stehen Rauch und Grundfläche, ihr Körper bläst mit und steht in kaminbild.ts. */
export const chimneys: readonly (readonly [x: number, z: number, ry: number])[] = [[7.5, 6.5, 0.3], [-8, -7, -0.2], [9, -8, 2.6]];

export const placements: readonly Placed[] = [
  place('ofen', ofen, near(OFEN, 0, 0), OFEN.ry, all),
  place('blasebalg', blasebalg, near(BALG, 0, 0), BALG.ry, all),
  place('sandbunker', sandbunker, near(OFEN, BUNKER.x, BUNKER.z), OFEN.ry, all),
  place('aschelager', aschelager, near(ASCHE, 0, 0), ASCHE.ry, all),
  place('werkzeugwand', werkzeugwand, near(OFEN, 21.5, 7.5), OFEN.ry - 0.75, none),
  place('schmiede', schmiede, near(SCHMIEDE, 0, 0), SCHMIEDE.ry, all),
  place('thermometer', thermometer, near(TURM, 0, 0), TURM.ry, all),
  place('verteiler', verteiler, near(SIEDLUNG, 0, 0), 0, all),
  place('rohrbogen', rohrbogen, near(SIEDLUNG, -10, 0), 0, none),
  place('sicherung', sicherung, near(SICHERUNG, 0, 0), SICHERUNG.ry, none),
  { ...place('kachelhaus', kachelhaus, near(KACHELHAUS, 0, 0), KACHELHAUS.ry, none), home: 'kachelhaus' },
  ...pieces.map(([id, m, x, z, ry]) => place(id, m, near(SIEDLUNG, x, z), ry, all)),
  ...kamine.map((m, i) => { const [x, z, ry] = chimneys[i]!; return place(`kamin-${i + 1}`, { ...m, base: none, detail: none }, near(SIEDLUNG, x, z), ry, none); }),
];

/** Sekunden, seit an Seil, Wagen und Amboss gearbeitet wird; null heißt: Dort ist niemand. */
type Seit = { readonly seil: number | null; readonly wagen: number | null; readonly amboss: number | null };
/** Feuer und Druck folgen Rußmanns Schicht (22–6 Uhr). Balg, Wagen und Hammer gehen nur, solange jemand sie bedient. */
function betrieb(hour: number, zeit: number, seit: Seit, wind: number): Omit<Werk, 'celsius' | 'gestern' | 'sand' | 'asche' | 'haengt' | 'dreh'> {
  const h = (hour + 12) % 24, shift = smooth(8.5, 10.5, h) * (1 - smooth(17.8, 19.5, h)), work = smooth(6.5, 7.5, hour) * (1 - smooth(17, 18, hour));
  const part = (t: number | null, period: number) => (t === null ? 0 : (t / period) % 1), trip = part(seit.wagen, FAHRT);
  return {
    glut: 0.5 + 0.5 * shift, // Weiter offen versperrten die Flügel den Weg zu den Bänken.
    tuer: 0.25 + 0.37 * shift, klappe: 0.35 + 0.35 * shift, zeit,
    hub: zug(part(seit.seil, ZUG)),
    fahrt: fahrt(trip), ladung: seit.wagen === null ? 'leer' : trip < 0.45 ? 'sand' : trip < 0.95 ? 'glas' : 'leer',
    esse: 0.15 + 0.85 * work, hammer: schlag(part(seit.amboss, SCHLAG)),
    druck: clamp(0.55 + 0.35 * shift), rad: 0.4 * Math.sin(zeit * 0.05), ...waescheWind(wind, zeit),
  };
}
const AREAL = 'glutwinkel/grosser-ofen';
/** Wer selbst pumpt, drückt den Balg ganz zusammen, und das Feuer glüht auf. */
function gepumpt<T extends { readonly hub: number; readonly glut: number }>(w: World, b: T): T {
  const { schwung } = griff(w, 'ding:blasebalg');
  return schwung ? { ...b, hub: b.hub * (1 - stoß(imTakt(w, 'ding:blasebalg') ?? 0)), glut: b.glut + 0.6 * schwung } : b;
}
/** Auf einen Tipp schlägt der Hammer dreimal zu, auch wenn niemand am Amboss steht. Steht jemand dort, übernimmt er dessen Takt weich. */
function geschlagen<T extends { readonly hammer: number }>(w: World, b: T, ruhig: boolean): T {
  const { schwung } = griff(w, 'ding:schmiedehammer'), t = imTakt(w, 'ding:schmiedehammer');
  return schwung ? { ...b, hammer: lerp(b.hammer, t === null ? 0 : (ruhig ? 0.4 : 1) * schlag(t / HAUT), schwung) } : b;
}
/** Angehaucht klettert die Säule bis ganz oben, und die Glocke am Nullpunkt läutet. Danach zeigt sie wieder, wie kalt es ist. */
function gehaucht(w: World, ruhig: boolean): ThermometerState {
  const { schwung, seit } = griff(w, 'ding:thermometer');
  return { celsius: lerp(celsius(w), 21, schwung), gestern: -5 + 4 * Math.sin(w.day * 2.4), glocke: schwung ? (ruhig ? 0.15 : 0.5) * schwung * Math.sin(seit * 8) : 0 };
}
/** Alles aus dem Zustand der Welt. Sand und Asche stehen fest, bis die Waren K3 und K4 fahren. `ruhig`: Was ein Tipp auslöst, schlägt nur wenig aus. */
export const werk = (w: World, ruhig = false): Werk => ({
  ...geschlagen(w, gepumpt(w, betrieb(w.hour, w.time, { seil: busy(w, `${AREAL}:zugseil`), wagen: busy(w, `${AREAL}:wagen`), amboss: busy(w, `${AREAL}:amboss`) }, w.weather.wind)), ruhig),
  ...gehaucht(w, ruhig), sand: 0.7, asche: 0.55, haengt: w.weather.snowfall < 0.05,
  dreh: [0, 1, 2, 3].map((teil) => kamin(w, RÄDER.findIndex((r) => r.teil === teil)).dreh),
});

import { clamp, lerp, smooth } from '../core/math.ts';
import { perWorld } from '../core/per-world.ts';
import type { Anker as Halteort, Halt, Lage as Ort } from '../sim/regie.ts';
import type { World } from '../sim/world.ts';

/* Der Papierflieger zwischen seinen Halten. Wo er ist, führt die Regie; hier steht, auf welcher Bahn und wie er dabei liegt. Ohne Gedächtnis: gleiche Zeit, gleiche Lage. Ohne three. */

/** So heißt er in der Regie. */
export const FLIEGER = 'flieger';
export type V3 = readonly [x: number, y: number, z: number];
/** Ein Ort in der Welt, in jedem Schritt neu gelesen. */
export type Punkt = (w: World) => { readonly x: number; readonly y: number; readonly z: number };
/** Punkt der Bahn, `t` Sekunden nach dem Losfliegen. `v`: Tempo gegenüber dem Punkt, ohne Angabe wie die Nachbarn es ergeben. */
export type Knoten = { readonly t: number; readonly an: Punkt; readonly v?: V3 };
export type Strecke = {
  /** Tempo am Anfang und am Ende, gegenüber dem Halt */ readonly ab: V3; readonly an: V3;
  readonly dauer: number;
  /** Punkte dazwischen */ readonly ueber: readonly Knoten[];
  /** Größe je Zeitpunkt: In der Luft ist er größer, damit man ihm nachsehen kann. */ readonly gross: (t: number) => number;
};
export type Lage = {
  readonly x: number; readonly y: number; readonly z: number; readonly ry: number; readonly rx: number; readonly rz: number; readonly k: number;
  /** 0…1: wie sehr er auf dem Hut sitzt. Die Ansicht legt ihn dann auf den wirklichen Kopf. */ readonly hut: number;
};
export const fest = (x: number, y: number, z: number): Punkt => () => ({ x, y, z });
export const halt = (x: number, y: number, z: number, ry = 0): Halteort => () => ({ x, y, z, ry });
/** Ein Stück neben einem Halt, in Tischrichtungen: So wackelt die Bahn nicht mit, wenn er sich dreht. */
export const neben = (an: Punkt, dx: number, dy: number, dz: number): Punkt => (w) => {
  const a = an(w);
  return { x: a.x + dx, y: a.y + dy, z: a.z + dz };
};

/** Ort nach `t` Sekunden, stetig in Ort und Tempo */
function ort({ ab, an, dauer, ueber }: Strecke, von: Ort, nach: Ort, w: World, t: number): V3 {
  const K = [{ t: 0, v: ab }, ...ueber, { t: dauer, v: an }], P = [von, ...ueber.map((k) => k.an(w)), nach], n = K.length;
  let i = 0;
  while (i < n - 2 && t >= K[i + 1]!.t) i++;
  const tempo = (j: number): V3 => {
    const k = K[j]!;
    if (k.v) return k.v;
    const a = P[j - 1]!, b = P[j + 1]!, d = K[j + 1]!.t - K[j - 1]!.t;
    return [(b.x - a.x) / d, (b.y - a.y) / d, (b.z - a.z) / d];
  };
  const a = P[i]!, b = P[i + 1]!, T = K[i + 1]!.t - K[i]!.t, u = clamp((t - K[i]!.t) / T), q = u * u, c = q * u, va = tempo(i), vb = tempo(i + 1);
  const h0 = 2 * c - 3 * q + 1, h1 = (c - 2 * q + u) * T, h2 = 3 * q - 2 * c, h3 = (c - q) * T;
  return [h0 * a.x + h1 * va[0] + h2 * b.x + h3 * vb[0], h0 * a.y + h1 * va[1] + h2 * b.y + h3 * vb[1], h0 * a.z + h1 * va[2] + h2 * b.z + h3 * vb[2]];
}
/** Ein Halt. Die Strecke führt hierher, der erste hat keine. */
export type Etappe = Pick<Halt, 'name' | 'ort' | 'bleibt'> & { readonly strecke?: Strecke; /** Hier liegt er gelandet und ist weiter zu sehen. */ readonly liegt?: true };
/** Der Flug eines Kapitels. `hut`: an welchem Halt er auf Herrn Eilig sitzt und wie schnell der dabei rennt */
export type Flugplan = { readonly etappen: readonly Etappe[]; readonly hut?: { readonly halt: string; readonly tempo: (w: World) => number } };
const alsHalt = ({ strecke: s, ...e }: Etappe): Halt => (s ? {
  ...e, dauer: s.dauer,
  bahn: (u, von, nach, w) => {
    const t = u * s.dauer, [x, y, z] = ort(s, von, nach, w, t), a = ort(s, von, nach, w, Math.max(0, t - 0.06)), b = ort(s, von, nach, w, Math.min(s.dauer, t + 0.06));
    return { x, y, z, ry: Math.atan2(b[0] - a[0], b[2] - a[2]) };
  },
} : e);
const plan = perWorld('folge/flug', () => ({ ist: null as Flugplan | null }));
/** Übergibt ihn der Regie, am ersten Halt. */
export function fliegt(w: World, p: Flugplan): void {
  plan(w).ist = p;
  w.regie.bewege(FLIEGER, p.etappen.map(alsHalt));
}
/** Er ist aufgefaltet, es gibt ihn nicht mehr. */
export const aufgefaltet = (w: World): void => void (plan(w).ist = null);
/** Sekunden seit dem Aufbruch zu diesem Halt, auch noch nach der Ankunft; vorher −1 */
export function unterwegs(w: World, halt: string): number {
  const s = w.regie.stand(FLIEGER), p = plan(w).ist;
  if (!s || !p || s.station !== halt) return -1;
  return w.time - s.seit + (s.da ? (p.etappen.find((e) => e.name === halt)?.strecke?.dauer ?? 0) : 0);
}
/** So lange dauert das Aufsetzen und das Abheben für die Ansicht */
const AUFSETZEN = 0.45;

/** null: Er ist nicht in der Luft und sitzt auf keinem Hut, dann zeichnet ihn die Folge nicht. */
export function lage(w: World): Lage | null {
  const p = plan(w).ist, r = w.regie.lage(FLIEGER);
  if (!p || !r) return null;
  const E = p.etappen, i = E.findIndex((h) => h.name === r.station), s = E[i]!.strecke, sitzt = r.da && p.hut?.halt === r.station;
  if (r.da && E[i]!.liegt) return { x: r.x, y: r.y, z: r.z, ry: r.ry, rx: 0, rz: 0, k: 1, hut: 0 };
  if (r.da && !sitzt) return null;
  const t = sitzt ? 0 : w.time - r.seit, nach = E[i]!.ort(w), von = i > 0 ? E[i - 1]!.ort(w) : nach;
  // Wie nah er am Hut ist: 1 im Sitzen, davor und danach weich
  const zu = !sitzt && p.hut?.halt === r.station, los = !sitzt && i > 0 && p.hut?.halt === E[i - 1]!.name, D = s?.dauer ?? 0;
  const nah = sitzt ? 1 : zu ? smooth(D - 1.1, D - 0.1, t) : los ? 1 - smooth(0.1, 1, t) : 0, hut = sitzt ? 1 : zu ? smooth(D - AUFSETZEN, D, t) : los ? 1 - smooth(0, AUFSETZEN, t) : 0;
  if (sitzt || !s) return { x: r.x, y: r.y, z: r.z, ry: r.ry, rx: 0, rz: 0, k: 1, hut };
  const H = zu ? nach.ry : von.ry, mit = nah ? p.hut!.tempo(w) * nah : 0;
  const kurs = (at: number): V3 => {
    const m = clamp(at, 0.06, D - 0.06), a = ort(s, von, nach, w, m - 0.06), b = ort(s, von, nach, w, m + 0.06);
    return [(b[0] - a[0]) / 0.12 + Math.sin(H) * mit, (b[1] - a[1]) / 0.12, (b[2] - a[2]) / 0.12 + Math.cos(H) * mit];
  };
  const k = kurs(t), k0 = kurs(t - 0.4), k1 = kurs(t + 0.4), d = Math.atan2(k1[0], k1[2]) - Math.atan2(k0[0], k0[2]), dreh = Math.atan2(Math.sin(d), Math.cos(d));
  // Papier wiegt sich in der Luft; am Start und auf dem Hut liegt es still.
  const frei = smooth(0, 1.5, t) * (1 - nah) * (E[i]!.liegt ? 1 - smooth(D - 1.6, D - 0.3, t) : 1);
  return {
    x: r.x, y: r.y + Math.sin(t * 1.7) * 0.12 * frei, z: r.z, ry: Math.atan2(k[0], k[2]),
    rx: lerp(-Math.atan2(k[1], Math.max(1, Math.hypot(k[0], k[2]))) + Math.sin(t * 1.9 + 1) * 0.05 * frei, 0, hut),
    rz: (clamp(-dreh * 1.1, -0.7, 0.7) + Math.sin(t * 2.3) * 0.09) * frei,
    k: s.gross(t), hut,
  };
}

/** Wo die Folge hoch über dem Gelände spielt: Laternen leuchten sonst nur, was knapp über dem Boden steht. */
export const buehne = perWorld('folge/buehne', () => ({ x: 0, z: 0, r: 0, y: 0 }));
/** Requisiten der Folge. `blatt`: die Zeichnung auf dem Malbrett, seit wann daran gemalt wird. `sims`: der Fensterkasten, auf den sich Komma lehnt */
export const requisiten = perWorld('folge/papierflieger', () => ({ blatt: null as number | null, sims: false, /** Abendlicht auf dem Papier */ warm: false, /** Quast hat ihn aufgefaltet. */ bild: false, /** Buch als Tritt am Geländer */ tritt: false, /** Falz' Laterne steht daneben auf Büchern. */ steht: false, /** Falz' Stirnlampe ist aus. */ aus: false }));
/** Eine Lampe nur für den Film, `farbe` wie 0xffa040; null: keine. Ihr Licht fällt auf Boden und Figuren wie das jeder Laterne. */
export const filmlicht = perWorld('folge/filmlicht', () => ({ ist: null as { readonly x: number; readonly z: number; readonly r: number; readonly farbe: number; readonly power: number } | null }));

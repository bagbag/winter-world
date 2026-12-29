import { lerp, smooth } from '../core/math.ts';
import { perWorld } from '../core/per-world.ts';
import type { Spot } from '../contract.ts';
import { WACHE } from '../regions/streichholzwald/feuerwache/plan.ts';
import { floorAt } from '../world/layout.ts';
import { KOPF, hölzer, type Holz } from '../world/wald.ts';
import { FLUG, LIEGT, VERSINKT, landeplatz } from './loeschen/muetzenflug.ts';
import type { World } from './world.ts';

/**
 * Streichhölzer zum Antippen: Erst raucht eines, dann glüht es, dann brennt es. Hier steht, wann was mit welchem Holz geschah und wie stark
 * seine Flamme ist; Bild, Ton und Brandwart Löschke (`loeschke.ts`) leiten alles daraus ab. Die Flamme wehrt sich selbst: Ob Kind, Löschke oder
 * Schlauch, alle rufen `trifft`, und nur dort oder weil das Holz abgebrannt ist, wird sie zum müden Funken. Den holt Löschke ab.
 * Ein Feuer springt nie über. Was abbrennt, bleibt als Stummel, bis das Sägewerk es ersetzt (`sägtAb`, `stehtNeu`). Gespeichert wird nichts, und ohne Tipp geschieht hier nichts.
 */

/** So lange raucht und glüht es ohne einen weiteren Tipp, dann verpufft es mit einem Kringel. */
const RAUCHT = 10, GLÜHT = 18;
/** So lange bleibt die Mütze oben, und so lange hüpft sie. */
const MÜTZE = 240;
export const HÜPFT = 0.9;
/** So lange fliegt eine Mütze zu ihrem Kopf hinauf, und so lange hüpft ein Funke in die Laterne hinunter. */
export const WURF = 0.8, HÜPFER = 1;
/** Frisch angezündet prallt alles ab: Wer schnell tippt, soll sie erst einmal sehen. Nach dem Auflodern gilt das kürzer. */
const SCHONT = 3, SCHONT_WIEDER = 0.7;
/** So viel Kraft nimmt ein Schneeball des Kindes und was ein kleines Flämmchen noch hat. Voll ist 1, nach dem Auflodern mehr. */
const BALL = 0.3, WINZIG = 0.2, LODERT = 1.3;
/** So lange stellt sie sich müde, bevor sie wieder hochschießt. */
const STELLT_SICH = 2.1;
/** Nach einem Treffer wächst sie erst wieder, wenn so lange nichts kommt, und dann so viel je Sekunde. */
const HÄLT = 2.5, WÄCHST = 0.06;
/** Ab wann es am Holz zehrt, wie lange es danach bis zum Ende dauert, und wie lange es nach einem Treffer damit wartet */
const VERZUG = 2, ABBRAND = 24, KÜHLT = 1.5;
/** So viele Sekunden macht das Feuer nur Ruß: jedes Holz ist anders zäh, und dasselbe immer gleich. */
const zäh = (i: number): number => 80 + 140 * ((i * 0.618) % 1);
const STUMMEL = 0.09;
/** Beim Aufsetzen rubbelt die Mütze den Ruß in dieser Zeit ab. */
const PUTZT = [0.7, 3.2] as const;
/** Wer eine Mütze in dieser Zeit noch einmal antippt, stupst sie herunter. */
const NOCHMAL = 4;
/** Holt niemand den Funken, schwebt er davon. */
const WARTET = 600;

export type Stufe = 0 | 1 | 2 | 3;
/** Wer eine Flamme müde gemacht hat. `holz`: Sie hat ihres aufgebraucht. */
export type Löscher = 'kind' | 'leute' | 'holz';
type Brand = {
  /** Welche Stufe zuletzt angezündet wurde, und wann. Bei „alle“ liegt das noch in der Zukunft. */ stufe: Stufe; zeit: number;
  /** Ab wann die Flamme nur noch ein Funke ist, und wer das war */ aus: number; wer: Löscher | null;
  /** Kraft vor und nach dem letzten Wechsel und wann der war; `hoch`: wann sie wieder auflodert */ vor: number; kraft: number; ab: number; hoch: number;
  /** So oft lodert sie noch wieder auf. */ trotz: number; /** Wann sie zuletzt für den Kerzenlöscher aufgehoben war, und wann sie einen Schneeball zurückprustete */ stur: number; prustet: number;
  /** Letzter Treffer; wann sie sich zuletzt duckt und wie */ getroffen: number; duckt: number; seite: number; /** Wann zuletzt ein Trupp zu ihr unterwegs war */ naht: number; /** Wann sie zuletzt woanders war als auf ihrem Holz */ fort: number; /** So hoch hebt sie gerade etwas von ihrem Holz, und wann zuletzt */ luft: number; hob: number;
  /** Sekunden, die am Holz schon gezehrt haben, und ab wann es weitergeht. Unendlich: Dieses Holz brennt nicht ab. */ brannte: number; zehrt: number; /** So lange wird es nur rußig. */ readonly zäh: number;
  /** Wann der Funke losgehüpft ist und wohin */ geholt: number; laterne: Spot | null;
  /** Wann die Mütze oben ankommt und woher sie kam */ mütze: number; her: Spot | null;
  /** Letzter Tipp auf die Mütze oder den Stummel */ hüpft: number;
  /** Wann die Mütze heruntergestupst wurde und wo sie landet */ stups: number; landet: Spot | null;
  /** Das Schildchen neben dem Stummel: wann es steckt und in welcher Richtung vom Holz */ schild: number; schildRy: number;
  /** Der Stummel ist abgesägt, ein neues steht noch nicht. */ leer: boolean;
};
const buch = perWorld('streichholz', () => ({ brand: new Map<number, Brand>(), alle: null as number | null }));
const neu = (i: number): Brand => ({ zäh: zäh(i), stufe: 0, zeit: -Infinity, aus: Infinity, wer: null, vor: 1, kraft: 1, ab: -Infinity, hoch: Infinity, trotz: 0, stur: -Infinity, prustet: -Infinity, getroffen: -Infinity, duckt: -Infinity, seite: 0, naht: -Infinity, fort: -Infinity, luft: 0, hob: -Infinity, brannte: 0, zehrt: 0, geholt: Infinity, laterne: null, mütze: Infinity, her: null, hüpft: -Infinity, stups: -Infinity, landet: null, schild: Infinity, schildRy: 0, leer: false });

/** Was mit einem Holz gerade ist. Alle „seit“ sind Sekunden, unendlich heißt nie. */
export type Lage = {
  readonly stufe: Stufe; /** in dieser Stufe */ readonly seit: number; /** seit sie nur noch ein Funke ist */ readonly aus: number; readonly wer: Löscher | null;
  /** seit die Mütze oben ist, negativ im Flug, sonst null */ readonly mütze: number | null; readonly hüpft: number; readonly her: Spot | null;
  /** seit sie heruntergestupst wurde, solange sie noch fliegt oder daliegt, sonst null; und wo sie landet */ readonly stups: number | null; readonly landet: Spot | null;
  /** 0.2 Flämmchen, 1 voll, darüber wütend groß */ readonly kraft: number;
  /** Sie stellt sich müde und lodert gleich wieder auf. */ readonly stelltSich: boolean; readonly winzig: boolean; /** seit sie einen Schneeball zurückgeprustet hat */ readonly prustet: number; /** Sie ist gerade nicht auf ihrem Holz, sondern unterwegs. */ readonly unterwegs: boolean;
  readonly lodert: number; readonly getroffen: number; /** negativ: So bald duckt sie sich. */ readonly duckt: number; readonly seite: number; /** So hoch hebt sie gerade etwas von ihrem Holz. */ readonly gehoben: number;
  /** Der Funke sitzt müde auf dem Holz; `geholt`: Er hüpft gerade oder ist schon in der Laterne. */ readonly funke: boolean; readonly geholt: number; readonly laterne: Spot | null;
  /** seit Rauch oder Glut von selbst verpufft sind, oder der Funke davongeschwebt ist */ readonly verpufft: number;
  /** So schwarz ist es, 0…1. Ist es noch ganz lang, putzt die Mütze es wieder sauber. */ readonly ruß: number;
  /** So viel vom Holz steht noch: 1 ganz, `STUMMEL` abgebrannt, dazwischen angebrannt. Es bleibt so, bis ein neues steht. */ readonly rest: number;
  /** Was an seinem Platz zu sehen ist: das Holz, wie es ist; oder nichts mehr, der Stummel ist abgesägt und ein neues noch unterwegs */ readonly platz: 'holz' | 'leer';
  /** Seit das Schildchen daneben steckt, sonst unendlich, und in welcher Richtung vom Holz */ readonly schild: number; readonly schildRy: number;
};
const KALT: Lage = { stufe: 0, seit: 0, aus: Infinity, wer: null, mütze: null, hüpft: Infinity, her: null, stups: null, landet: null, kraft: 1, stelltSich: false, winzig: false, prustet: Infinity, unterwegs: false, lodert: Infinity, getroffen: Infinity, duckt: Infinity, seite: 0, gehoben: 0, funke: false, geholt: Infinity, laterne: null, verpufft: Infinity, ruß: 0, rest: 1, platz: 'holz', schild: Infinity, schildRy: 0 };
const kraftBei = (b: Brand, t: number): number => {
  if (t >= b.hoch) return lerp(WINZIG, LODERT, smooth(0, 0.45, t - b.hoch));
  const s = t - b.ab, k = lerp(b.vor, b.kraft, smooth(0, 0.3, s));
  return b.hoch < Infinity || s < HÄLT ? k : Math.max(k, Math.min(1, k + (s - HÄLT) * WÄCHST));
};
/** Wann vom Holz nur noch der Stummel übrig ist */
const abgebrannt = (b: Brand): number => (b.stufe === 3 ? b.zehrt + b.zäh + ABBRAND * (1 - STUMMEL) - b.brannte : Infinity);
function lies(w: World, b: Brand): Lage {
  const t = w.time, seit = t - b.zeit, m = t - b.mütze, ende = Math.min(b.aus, abgebrannt(b)), aus = t >= ende ? t - ende : Infinity;
  const frist = b.stufe === 1 ? RAUCHT : b.stufe === 2 ? GLÜHT : Infinity, kalt = seit > frist && b.aus === Infinity;
  const stufe = seit < 0 || aus < Infinity || kalt ? 0 : b.stufe, kraft = kraftBei(b, Math.min(t, ende));
  const holte = t >= b.geholt, fort = aus - WARTET, funke = aus < Infinity && !holte && fort < 0 && b.zehrt < Infinity;
  const zehrte = b.brannte + (b.stufe === 3 ? Math.max(0, Math.min(t, ende) - b.zehrt) : 0), rest = Math.max(STUMMEL, Math.min(1, 1 - (zehrte - b.zäh) / ABBRAND));
  return {
    stufe, seit, aus, wer: b.aus <= ende ? b.wer : 'holz', mütze: m > -WURF && m < MÜTZE ? m : null, hüpft: t - b.hüpft, her: b.her, stups: t - b.stups < FLUG + LIEGT + VERSINKT ? t - b.stups : null, landet: b.landet,
    kraft, stelltSich: b.hoch < Infinity && t < b.hoch, winzig: stufe === 3 && b.trotz < 0 && kraft < WINZIG + 0.12, prustet: t - b.prustet, unterwegs: stufe === 3 && t - b.fort < 0.3, lodert: t >= b.hoch ? t - b.hoch : Infinity, getroffen: t - b.getroffen, duckt: t - b.duckt, seite: b.seite, gehoben: stufe === 3 && t - b.hob < 0.1 ? b.luft : 0,
    funke, geholt: holte ? t - b.geholt : Infinity, laterne: b.laterne, verpufft: kalt ? seit - frist : !holte && fort >= 0 && b.zehrt < Infinity ? fort : Infinity,
    ruß: Math.min(1, zehrte / b.zäh) * (rest < 1 ? 1 : 1 - smooth(...PUTZT, m)), rest, platz: b.leer ? 'leer' : 'holz', schild: t >= b.schild ? t - b.schild : Infinity, schildRy: b.schildRy,
  };
}
export const lage = (w: World, i: number): Lage => { const b = buch(w).brand.get(i); return b ? lies(w, b) : KALT; };
/** Es hat gebrannt und wartet auf Löschke: Funke holen, Mütze auf oder Schildchen daneben. */
export const wartet = (l: Lage): boolean => l.funke && l.mütze === null;
/** Nicht mehr zu retten: Es ist nur noch ein schwarzer Stummel. */
export const stummel = (l: Lage): boolean => l.rest < 0.28;
/** Alle, mit denen etwas ist. Wo alles vorbei ist, wird vergessen. */
export function* brände(w: World): Generator<readonly [number, Lage]> {
  const { brand } = buch(w);
  for (const [i, b] of brand) {
    const l = lies(w, b);
    if (!l.stufe && l.mütze === null && l.stups === null && l.rest === 1 && !l.funke && (l.geholt < Infinity ? l.geholt > 120 : l.aus < Infinity ? l.aus > 20 : l.verpufft > 4) && l.hüpft > HÜPFT && w.time > b.zeit && !(b.mütze > w.time && b.mütze < Infinity)) brand.delete(i);
    else yield [i, l];
  }
}
export const kopf = (h: Holz): Spot => ({ x: h.x, y: h.y + KOPF * h.hoch, z: h.z });
/** Wo die Flamme sitzt. Am kürzeren Holz sitzt sie tiefer. */
export const spitze = (w: World, i: number): Spot => { const h = hölzer()[i]!, l = lage(w, i); return { x: h.x, y: h.y + KOPF * h.hoch * l.rest, z: h.z }; };
/** Mitten in ihr drin: Dorthin fliegen Schneebälle. */
export const herz = (w: World, i: number): Spot => { const k = spitze(w, i), l = lage(w, i); return { ...k, y: k.y + (l.stufe === 3 ? (0.35 + 0.4 * l.kraft) * hölzer()[i]!.s + l.gehoben : 0.3) }; };
/** Welches Holz an dieser Stelle steht, sonst -1 */
export const holzBei = (at: { readonly x: number; readonly z: number }): number => hölzer().findIndex((h) => Math.abs(h.x - at.x) < 0.3 && Math.abs(h.z - at.z) < 0.3);
const behütet = (w: World, i: number): boolean => hölzer()[i]!.mütze || (lage(w, i).mütze ?? -1) >= 0;

/** Was das Feuer vom Holz schon genommen hat, damit es dort weitergeht. Bloßer Ruß zählt nicht. */
const verbraucht = (i: number, l: Lage): number => (l.rest < 1 ? zäh(i) + (1 - l.rest) * ABBRAND : 0);
/** Ein Trupp hat hier gerade zu tun. */
const besetzt = (w: World, i: number): boolean => w.time - (buch(w).brand.get(i)?.naht ?? -Infinity) < 0.5;

export type Tipp = 'mütze' | /** Die Mütze fliegt herunter. */ 'fort' | 'raucht' | 'glüht' | 'brennt' | 'stummel' | /** Hier fliegt ein Schneeball: frisch angezündet, sonst, sie stellt sich müde, sie ist wieder groß, ein letztes Flämmchen, nur noch ein Funke, gerade nicht da, sie prustet ihn gleich zurück */ 'stur' | 'frisch' | 'ball' | 'müde' | 'groß' | 'winzig' | 'funke' | 'unterwegs';
/** Ein Tipp auf ein Holz */
export function tippt(w: World, i: number): Tipp {
  const { brand } = buch(w), b = brand.get(i) ?? neu(i), l = lage(w, i), { stufe } = l;
  brand.set(i, b);
  if (behütet(w, i)) {
    const ab = !hölzer()[i]!.mütze && l.hüpft < NOCHMAL && l.mütze! > PUTZT[1] && !besetzt(w, i) ? landeplatz(w, i, spitze(w, i)) : null;
    // Darunter ist es wieder frei. War es nur rußig, ist es jetzt sauber; war es angebrannt, bleibt es so kurz und wird noch ersetzt.
    if (ab) return brand.set(i, { ...neu(i), brannte: verbraucht(i, l), hüpft: b.hüpft, stups: w.time, landet: ab }), 'fort';
    b.hüpft = w.time;
    return 'mütze';
  }
  if (stufe === 3) return l.unterwegs ? 'unterwegs' : l.seit < SCHONT ? 'frisch' : stur(w, b) ? 'stur' : l.stelltSich ? 'müde' : l.winzig ? 'winzig' : l.kraft > 1.05 ? 'groß' : 'ball';
  if (l.funke || (l.aus < Infinity && l.rest === 1) || l.mütze !== null) return 'funke';
  // Ein angebranntes brennt erst wieder, wenn seine Mütze herunter ist und niemand daran arbeitet.
  if (l.rest < 1 && (stummel(l) || l.platz === 'leer' || besetzt(w, i) || (l.aus < Infinity && !(w.time - b.mütze >= MÜTZE)))) {
    b.hüpft = w.time;
    return 'stummel';
  }
  // Brennt schon eines, ist dieses weniger trotzig: Niemand soll minutenlang warten.
  const andere = [...brände(w)].some(([k, q]) => k !== i && (q.stufe === 3 || wartet(q)));
  brand.set(i, { ...neu(i), stufe: (stufe + 1) as Stufe, zeit: w.time, zehrt: w.time + VERZUG, brannte: verbraucht(i, l), trotz: andere ? 0 : 1, hüpft: b.hüpft, stups: b.stups, landet: b.landet });
  return (['raucht', 'glüht', 'brennt'] as const)[stufe]!;
}
/** Ein Trupp ist zu diesem Holz unterwegs oder arbeitet daran. Jeden Schritt neu rufen. So lange bleibt eine Mütze oben, und den letzten Treffer setzt der Trupp. */
export function naht(w: World, i: number): void {
  const b = buch(w).brand.get(i);
  if (b) b.naht = w.time;
}
/** Sie sitzt gerade nicht auf ihrem Holz. Jeden Schritt neu rufen, sonst ist sie von selbst wieder dort. So lange trifft sie nichts, sie wächst nicht, und am Holz zehrt nichts. */
export function verreist(w: World, i: number): void {
  const b = buch(w).brand.get(i), l = lage(w, i);
  if (!b || l.stufe !== 3) return;
  b.brannte += Math.max(0, w.time - b.zehrt);
  Object.assign(b, { fort: w.time, zehrt: w.time + KÜHLT, vor: l.kraft, kraft: l.kraft, ab: w.time, hoch: Infinity });
}
/** Etwas hebt sie von ihrem Holz, so hoch. Jeden Schritt neu rufen, sonst sitzt sie von selbst wieder dort. */
export function hebt(w: World, i: number, hoch: number): void {
  const b = buch(w).brand.get(i);
  if (b) Object.assign(b, { luft: hoch, hob: w.time });
}
/** Diese hebt sich der Kerzenlöscher auf (`loeschen/kerzenloescher.ts`). Jeden Schritt neu rufen: So lange zehrt nichts am Holz, und kein Schneeball macht sie kleiner: Sie prustet ihn zurück. */
export function hebtAuf(w: World, i: number): void {
  const b = buch(w).brand.get(i);
  if (b && lage(w, i).stufe === 3) b.brannte += Math.max(0, w.time - b.zehrt), (b.zehrt = w.time + KÜHLT), (b.stur = w.time);
}
/** Sie ist für den Kerzenlöscher aufgehoben. */
const stur = (w: World, b: Brand): boolean => w.time - b.stur < 0.5;
/** Sie holt noch einmal tief Luft und lodert auf, so groß sie kann. */
export function holtLuft(w: World, i: number): void {
  const b = buch(w).brand.get(i), l = lage(w, i);
  if (b && l.stufe === 3) Object.assign(b, { vor: l.kraft, kraft: l.kraft, ab: w.time, hoch: w.time, trotz: 0 }), w.emit('holz-lodert', i);
}
/** Etwas stülpt sich über sie. Ohne Luft geht sie sofort aus, gleich wie groß sie ist. */
export function stülpt(w: World, i: number): void {
  const b = buch(w).brand.get(i);
  if (b && lage(w, i).stufe === 3) Object.assign(b, { getroffen: w.time, aus: w.time, wer: 'leute' });
}
/** Bei `um` kommt etwas geflogen, und sie duckt sich weg. Beim nächsten Mal zur anderen Seite. */
export function duckt(w: World, i: number, um: number): void {
  const b = buch(w).brand.get(i);
  if (b) b.duckt = um, b.seite++;
}
/**
 * Jetzt trifft etwas dieses Holz. Allein hierdurch wird eine Flamme kleiner: Erst stellt sie sich müde und lodert wieder auf, beim zweiten Mal
 * bleibt ein Flämmchen, und das nächste macht daraus einen müden Funken.
 */
export function trifft(w: World, i: number, wer: 'kind' | 'leute', wucht = BALL): void {
  const b = buch(w).brand.get(i), l = lage(w, i);
  if (!b || !l.stufe) return;
  b.getroffen = w.time;
  if (l.stufe === 3 && stur(w, b)) {
    // Er prallt ab und plumpst neben dem in den Schnee, der ihn geworfen hat.
    const q = herz(w, i), a = Math.atan2(w.viewer.x - q.x, w.viewer.z - q.z) + (b.seite++ % 2 ? 0.5 : -0.5), x = q.x + Math.sin(a) * 5, z = q.z + Math.cos(a) * 5;
    w.people.fliegt({ x: q.x + Math.sin(a), y: q.y, z: q.z + Math.cos(a) }, { x, y: floorAt(x, z), z }, 1.5);
    b.prustet = w.time;
    return w.emit('holz-prustet', i);
  }
  if (l.stufe < 3) return aus(w, b, i, wer);
  if (l.unterwegs || l.stelltSich || l.seit < SCHONT || l.lodert < SCHONT_WIEDER) return;
  b.brannte += Math.max(0, w.time - b.zehrt);
  b.zehrt = Math.max(b.zehrt, w.time + KÜHLT);
  const k = l.kraft - wucht;
  // Das Kind hält sie klein, den letzten Treffer setzt der Trupp, der schon unterwegs ist.
  if (l.winzig && wer === 'kind' && w.time - b.naht < 0.5) return void (Object.assign(b, { vor: WINZIG, kraft: WINZIG, ab: w.time }), w.emit('holz-klein', i));
  if (l.winzig) return aus(w, b, i, wer);
  Object.assign(b, { vor: l.kraft, kraft: Math.max(WINZIG, k), ab: w.time, hoch: Infinity });
  if (k > WINZIG) return;
  w.emit('holz-klein', i);
  if (b.trotz-- > 0) b.hoch = w.time + STELLT_SICH;
}
function aus(w: World, b: Brand, i: number, wer: Löscher): void {
  Object.assign(b, { aus: w.time, wer });
  w.emit('holz-aus', i);
}
/** Meldet einmal je Schritt, was von selbst geschieht, damit man es hört. */
export function meldet(w: World, dt: number): void {
  const gerade = (t: number): boolean => t >= 0 && t < dt;
  for (const [i, l] of brände(w)) {
    if (gerade(l.lodert)) w.emit('holz-lodert', i);
    if (l.wer === 'holz' && gerade(l.aus)) w.emit('holz-aus', i);
    if (gerade(l.verpufft)) w.emit('holz-verpufft', i);
  }
}
/** Der Funke hüpft hinunter in die Laterne bei `laterne`. null: Er geht zu Fuß (`loeschen/lichterketten.ts`). */
export function holt(w: World, i: number, laterne: Spot | null, leise = false): void {
  const b = buch(w).brand.get(i);
  if (!b) return;
  Object.assign(b, { geholt: w.time, laterne });
  if (!leise) w.emit('holz-hüpft', i);
}
/** Steckt das Schildchen neben den Stummel, vom Holz aus in Richtung `ry`. */
export function beschildert(w: World, i: number, ry: number): void {
  const b = buch(w).brand.get(i);
  if (b) Object.assign(b, { schild: w.time, schildRy: ry });
}

/* ------------------------------------------------------------------- Ersatz aus dem Sägewerk */

/** Alle, die ersetzt werden wollen: kein Feuer und kein Funke mehr daran. `stummel`: nur noch ein schwarzer Rest, eilt mehr als eines, das nur angebrannt ist und seine Mütze trägt. `seit`: Sekunden seit dem Brand */
export function* ersatz(w: World): Generator<{ readonly i: number; readonly stummel: boolean; readonly seit: number; readonly platz: Lage['platz'] }> {
  for (const [i, l] of brände(w)) if (l.rest < 1 && !l.stufe && !l.funke) yield { i, stummel: stummel(l), seit: l.aus, platz: l.platz };
}
/** Der Stummel ist abgesägt und fort, mit ihm Mütze und Schildchen. Der Platz ist leer. */
export function sägtAb(w: World, i: number): void {
  const b = buch(w).brand.get(i), l = lage(w, i);
  if (b && l.rest < 1 && !l.stufe && !l.funke) Object.assign(b, { leer: true, mütze: Infinity, her: null, schild: Infinity });
}
/** Das neue Holz steht fest. Von da an ist es eines wie alle. Geht aus jedem Stand, damit nie etwas kaputt bleibt. */
export function stehtNeu(w: World, i: number): void {
  if (lage(w, i).rest < 1) buch(w).brand.delete(i);
}

/** Wirft eine Mütze von `her` hinauf. */
export function bemützt(w: World, i: number, her: Spot): void {
  const { brand } = buch(w), b = brand.get(i) ?? neu(i);
  brand.set(i, Object.assign(b, { mütze: w.time + WURF, her }));
}

/* ------------------------------------------------------------------- Alle auf einmal */

/** So lange läuft die Welle von der Wache aus durch den Wald. Danach ist es ein Brand wie jeder andere, und Löschke ruft alle, die er braucht. */
export const WELLE = 13;
const fern = (h: Holz): number => Math.hypot(h.x - WACHE[0], h.z - WACHE[2]);
/** Sekunden seit dem Beginn, negativ: So bald geht es los. Sonst null */
export const alle = (w: World): number | null => { const { alle: um } = buch(w); return um === null ? null : w.time - um; };
export function zündeAlle(w: World): boolean {
  const s = buch(w), l = hölzer(), weit = Math.max(...l.map(fern));
  if (s.alle !== null) return false;
  let brennt = false;
  l.forEach((h, i) => {
    const an = w.time + 1 + (fern(h) / weit) * WELLE, q = lage(w, i);
    // Wessen Mütze angewachsen ist, der brennt nicht: Sie hüpft, wenn die Welle vorbeikommt.
    if (h.mütze) return void s.brand.set(i, { ...neu(i), hüpft: an });
    // Stummel bleiben Stummel, und ein leerer Platz bleibt leer. Was noch steht, brennt, so kurz es auch schon ist. Löschkes Mützen gehen dabei verloren.
    if (q.platz !== 'holz' || stummel(q) || q.stufe === 3) return;
    brennt = true;
    s.brand.set(i, { ...neu(i), stufe: 3, zeit: an, zehrt: an + VERZUG, brannte: verbraucht(i, q) });
  });
  if (brennt) s.alle = w.time;
  return brennt;
}
/** Es beginnt erst in `sek` Sekunden, wenn die Kamera da ist. */
export function wartetAlle(w: World, sek: number): void {
  const s = buch(w);
  if (s.alle === null) return;
  s.alle += sek;
  for (const b of s.brand.values()) if (b.zeit > w.time || b.hüpft > w.time) b.zeit += sek, (b.zehrt += sek), (b.hüpft += sek);
}
/** Alles ist gelöscht und versorgt. */
export const alleVorbei = (w: World): void => void (buch(w).alle = null);

import { perWorld } from '../../../core/per-world.ts';
import { smooth } from '../../../core/math.ts';
import type { ThingId } from '../../../contract.ts';
import { griff, type Lage } from '../../../sim/griffe.ts';
import type { World } from '../../../sim/world.ts';
import { DAUER, gähntSeit, weit } from './gaehnen.ts';

/*
 * Was der Hügel gerade treibt, als Zeitpunkte aus der Uhr der Welt. Geweckt wird er vom Zuschauer (Griff) oder vom Film.
 * Miene, Herde und Mühlen rechnen daraus, was man sieht. Im Bild merkt sich niemand etwas.
 */
export const HÜGEL_GRIFF: ThingId = 'ding:hoher-huegel';
/** So lange dauert ein Mäh, danach senkt sich der Kopf. */
export const MÄH = 2.6;
/** Erstes Mäh so lange nach dem Wecken, dann höchstens alle `TAKT` Sekunden: Sonst fiele er sich selbst ins Wort. */
export const HOLT_LUFT = 0.9;
const TAKT = 5;
/** Vom letzten Tipp bis er weiterschläft */
const WACH = 5;
/** So lange nach einem Mäh dreht sich noch eine Mühle davon. Danach ruht auch der Griff. */
export const NACHHALL = 8.6;
export const GRIFF_SEKUNDEN = TAKT + NACHHALL;

type Treiben = {
  /** Ein Auge geht auf … */ auf: number;
  /** … und wieder zu. Noch nicht: +∞ */ zu: number;
  zwinkert: number; /** So lange bleibt das Auge dabei zu. Vom Film länger: Darauf hat der Zuschauer gewartet. */ hält: number; mäht: number; /** Das Mäh davor */ davor: number;
  /** Die Mütze rutscht bei diesem Mäh und bleibt schief, bis er weiterschläft. */ rutscht: number;
  /** Er schiebt die Mütze wieder hoch und macht auch das zweite Auge auf. Nur im Film */ schiebt: number;
  /** Wohin das Auge schaut: quer nach links, nach oben, −1…1 */ blick: { x: number; y: number };
  /** 0…1: So weit war das Auge schon wieder zu, als er zuletzt gestört wurde, und wann */ halbZu: number; gestört: number;
};
const HÄLT = 0.26;
const schläft = (): Treiben => ({ auf: -Infinity, zu: Infinity, zwinkert: -Infinity, hält: HÄLT, mäht: -Infinity, davor: -Infinity, rutscht: -Infinity, schiebt: -Infinity, blick: { x: 0, y: 0 }, halbZu: 0, gestört: -Infinity });
/** Der Film stellt hier Zeitpunkte ein. In der eigenen Welt schläft er. */
export const hügel = perWorld('wollweiden/land/hügel', schläft);

const GEHT_ZU = 0.6, GEHT_ZURÜCK = 1.4;
/** Mäh Nummer `k` seit dem Wecken. Das nullte kommt immer, jedes weitere nur, wenn in den Sekunden davor jemand getippt hat. */
const platz = (beginn: number, k: number): number => beginn + HOLT_LUFT + k * TAKT;
const verlangt = ({ tipps }: Lage, beginn: number, k: number): boolean => {
  const bis = platz(beginn, k), erster = tipps[0]!;
  // Wer so schnell tippt, dass der Griff die älteren vergessen hat, hat gewiss auch davor getippt.
  return k === 0 || (erster.nr > 1 && erster.zeit >= bis) || tipps.some((q) => q.zeit < bis && q.zeit >= bis - TAKT);
};
/** Wann er sich nach diesem Tipp wieder hinlegt */
const legtSich = (beginn: number, tipp: number): number => Math.max(tipp + WACH, platz(beginn, Math.max(0, Math.floor((tipp - beginn - HOLT_LUFT) / TAKT) + 1)) + MÄH + 0.8);
function geweckt(l: Lage, t: number): Treiben {
  const beginn = t - l.seit, k = Math.floor((t - platz(beginn, 0)) / TAKT), letzter = l.tipps.at(-1)!.zeit, vorher = l.tipps.at(-2)?.zeit;
  // Das vorige klingt noch nach, wenn das nächste beginnt.
  const mähs = [k, k - 1].filter((i) => i >= 0 && verlangt(l, beginn, i)).map((i) => platz(beginn, i));
  // Zwinkern, wenn er gerade nicht anders antwortet
  const zwinkert = l.tipps.findLast((q, i) => q.nr > 1 && q.zeit - (l.tipps[i - 1]?.zeit ?? -Infinity) > 0.7)?.zeit ?? -Infinity;
  return {
    auf: beginn, zu: legtSich(beginn, letzter), zwinkert, hält: HÄLT, schiebt: -Infinity, mäht: mähs[0] ?? -Infinity, davor: mähs[1] ?? -Infinity, rutscht: k >= 0 ? platz(beginn, 0) : -Infinity, blick: { x: -0.35, y: 0.1 },
    halbZu: vorher === undefined ? 0 : smooth(0, GEHT_ZURÜCK, letzter - legtSich(beginn, vorher)), gestört: letzter,
  };
}
/** Der Zuschauer geht vor: Im Film kann niemand etwas anfassen. */
export function treibt(w: World): Treiben {
  const l = griff(w, HÜGEL_GRIFF);
  return l.tipps.length ? geweckt(l, w.time) : hügel(w);
}
/** Weltzeit des Mähs, das dieser jüngste Tipp auslöst; null, wenn es schon bestellt ist. Für den Ton. */
export function bestellt(w: World): number | null {
  const l = griff(w, HÜGEL_GRIFF), letzter = l.tipps.at(-1);
  if (!letzter) return null;
  const beginn = w.time - l.seit, k = Math.max(0, Math.floor((letzter.zeit - beginn - HOLT_LUFT) / TAKT) + 1), bis = platz(beginn, k);
  return (k === 0 ? letzter.nr > 1 : l.tipps.some((q) => q !== letzter && q.zeit >= bis - TAKT)) ? null : bis;
}

export type Miene = { /** 0 zu, 1 offen */ readonly auge: number; /** Das andere, sonst unter der Mütze */ readonly zweites: number; /** 0…1: Das Unterlid steigt, das Auge lacht. */ readonly lacht: number; readonly maul: number; /** 0…1: Der Kopf hebt sich. */ readonly hoch: number; readonly mütze: number; readonly blick: { readonly x: number; readonly y: number } };
const fenster = (t: number, a: number, b: number, c: number, d: number): number => smooth(a, b, t) * (1 - smooth(c, d, t));
/** `ruhig`: Die Stimme zittert nicht. */
export function miene(w: World, ruhig = false): Miene {
  const h = treibt(w), t = w.time, m = Math.min(99, t - h.mäht), seit = Math.min(99, t - h.auf), z = Math.min(99, t - h.zwinkert), s = h.schiebt === -Infinity ? 0 : Math.max(0, t - h.schiebt);
  // Wer mitten im Einschlafen gestört wird, reißt das Auge nicht schlagartig auf.
  const wieder = 1 - h.halbZu * (1 - smooth(0, 0.45, Math.min(99, t - h.gestört)));
  const an = seit >= 99 && h.auf === -Infinity ? 0 : 1, wach = an * wieder;
  // Zügig auf, mit einem kleinen Schwung darüber hinaus: wach und vergnügt, nicht schläfrig
  const offen = wach * smooth(0, 0.38, seit) * (1 + 0.1 * fenster(seit, 0.25, 0.4, 0.45, 0.75)) * (1 - smooth(0, GEHT_ZU, t - h.zu));
  const zwinkern = fenster(z, 0, 0.16, 0.16 + h.hält, 0.42 + h.hält), zittern = ruhig ? 0 : Math.sin(m * 38) * 0.07 * fenster(m, 0.8, 1.1, 1.9, 2.3), gähnt = weit(gähntSeit(w), DAUER.hügel);
  return {
    auge: offen * (1 - zwinkern),
    zweites: wach * smooth(0.05, 0.3, s),
    lacht: smooth(0.5, 0.95, seit) * offen * 0.75 + zwinkern * 0.25,
    maul: Math.max(fenster(m, 0.25, 0.7, 1.7, MÄH) * (0.94 + zittern), gähnt),
    // Ein kleiner Ruck mit dem Kopf, und die Mütze sitzt wieder.
    hoch: Math.max(fenster(m, 0, 0.55, 1.9, MÄH + 0.3), gähnt, 0.45 * fenster(s, 0, 0.35, 0.45, 1)),
    mütze: an * smooth(0.55, 1.05, Math.min(99, t - h.rutscht)) * (h.rutscht === -Infinity ? 0 : 1) * wieder * (1 - smooth(0, GEHT_ZURÜCK, t - h.zu)) * (1 - smooth(0.1, 0.6, s)),
    blick: h.blick,
  };
}
/** Sekunden seit den letzten beiden Mähs, das jüngste zuerst, für alle, die darauf antworten. Nie: unendlich */
export function seitMäh(w: World): readonly [number, number] {
  const { mäht, davor } = treibt(w);
  return [w.time - mäht, w.time - davor];
}

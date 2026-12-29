import { clamp, lerp, smooth } from '../../../core/math.ts';
import { bühne, type Auftritt } from '../auftritte.ts';
import { ABSTAND, BERG, Y, ZUG, at, fahrt, gleis, wagen } from './gleis.ts';

/*
 * Die Gartenbahn bekommt Fahrgäste: Eine Meise landet auf dem letzten Wagen und fährt mit, dann kommen zwei dazu. Beim dritten Tipp flattern alle zugleich
 * und tragen den Zug über den Berg davon, bis sie ihn wieder aufs Gleis setzen. Am Fahrplan ändert das nichts. Ohne three. Orte gelten im Garten.
 */
/** Wo die drei sitzen: Fahrzeug (0 Lok), Höhe über dem Gleis, vor oder hinter dessen Mitte */
export const DACH = [[3, 0.17, -0.05], [1, 0.205, 0], [0, 0.24, -0.1]] as const;
/** Wie viele nach jedem Tipp mitfahren */
const GÄSTE = [1, 3, 3] as const;
/** Anflug, Abflug, so lange fahren sie mit, und so spät hebt der Zug ab, wenn alle schon sitzen */
export const FLIEGT = 1.5, FÄHRT = 9, NACH = 0.22;
const HEBT = 0.5, SCHWEBT = 5, HUB = 1.2, HOCH = 1.25;
const NEST = [6.9, 3.3, 1.1] as const;

/* ---------------------------------------------------------------- Berg */
/** Der Tunnel als Stück des Gleises */
const [EIN, AUS] = ((): readonly [number, number] => {
  const [bx, bz, r] = BERG, drin = (s: number): boolean => { const p = at(s); return Math.hypot((p.x - bx) / 0.92, (p.z - bz) / 0.86) < r * 1.05; };
  const n = 600, alle = Array.from({ length: n }, (_, i) => (i / n) * gleis.len).filter(drin);
  return [alle[0]!, alle.at(-1)!];
})();
/** Weg bis zur Tunnelmitte, kürzeste Richtung */
const zurMitte = (s: number): number => { const L = gleis.len, d = (((s - (EIN + AUS) / 2) % L) + L) % L; return Math.min(d, L - d); };
const HALB = (AUS - EIN) / 2;
/** So hoch fliegen Fahrgäste über den Berg, während ihr Wagen darunter hindurchfährt. */
const überBerg = (s: number): number => 1.15 * (1 - smooth(HALB - 0.2, HALB + 0.6, zurMitte(s)));
const frei = (t: number): boolean => { const s = fahrt(t); for (let i = 0; i < ZUG; i++) if (zurMitte(s - i * ABSTAND) < HALB + 0.25) return false; return true; };
const abWann = (t: number, um: readonly number[]): number => { let q = t; while (q < t + 40 && !um.every((d) => frei(q + d))) q += 0.1; return q; };

/* ---------------------------------------------------------------- Zeiten */
type Flug = { readonly auf: number; readonly ab: number };
let gemerkt: { ab: number; flug: Flug } | null = null;
/** Wann der Zug schwebt. Im Tunnel geht das nicht: Dann warten sie, bis der letzte Wagen heraus ist, und landen auch erst wieder auf freier Strecke. */
export function flug(ab: number): Flug {
  if (gemerkt?.ab !== ab) {
    const auf = abWann(ab + HEBT, [0, HUB / 2, HUB]);
    gemerkt = { ab, flug: { auf, ab: abWann(auf + SCHWEBT, [-HUB, -HUB / 2, 0]) } };
  }
  return gemerkt!.flug;
}
/** Wann alle wieder heimfliegen */
const heim = ({ ab, stufe }: Pick<Auftritt, 'ab' | 'stufe'>): number => (stufe === 2 ? flug(ab).ab + 0.7 : ab + FÄHRT);
export const GARTENBAHN = bühne('ding:gartenbahn', (a) => (a.stufe === 2 ? heim(a) - a.ab + FLIEGT + 2 * NACH : 1.4), (a) => heim(a) - a.ab);
export const SEKUNDEN = 36;

/** Von wann bis wann Meise `i` da ist, Anflug eingerechnet. Wer schon sitzt, bleibt bis zum letzten Auftritt sitzen. */
function gast(i: number, folge: readonly Auftritt[], jetzt: number): { readonly an: number; readonly weg: number } | null {
  let da: { an: number; weg: number } | null = null;
  for (const a of folge) if (a.ab <= jetzt) {
    if (da && a.ab < da.weg) da = { an: da.an, weg: heim(a) + i * NACH };
    else if (i < GÄSTE[a.stufe]) {
      const an = Math.max(a.ab + Math.max(0, i - 1) * NACH, da ? da.weg + FLIEGT : -Infinity);
      if (an <= jetzt || !da) da = { an, weg: heim(a) + i * NACH };
    }
  }
  return da && jetzt >= da.an && jetzt < da.weg + FLIEGT ? da : null;
}
const hub = (folge: readonly Auftritt[], jetzt: number, ruhig: boolean): number => {
  const a = folge.findLast((f) => f.ab <= jetzt);
  if (a?.stufe !== 2) return 0;
  const { auf, ab } = flug(a.ab);
  return (ruhig ? 0.05 : HOCH) * smooth(auf, auf + HUB, jetzt) * (1 - smooth(ab - HUB, ab, jetzt));
};
/** Was der Flug und schwere Gäste mit Fahrzeug `i` machen: Höhe, Pendeln, Einfedern */
export function zug(i: number, folge: readonly Auftritt[], jetzt: number, ruhig = false): { readonly y: number; readonly rz: number; readonly rx: number; readonly sy: number } {
  if (!folge.length) return { y: 0, rz: 0, rx: 0, sy: 1 };
  // Der mittlere Wagen hat keinen Träger und hängt etwas durch.
  const y = hub(folge, jetzt - i * 0.06, ruhig), luft = clamp(y / HOCH), sitzt = DACH.findIndex(([f]) => f === i), g = sitzt < 0 ? null : gast(sitzt, folge, jetzt), seit = g ? jetzt - g.an - FLIEGT : -1;
  const federt = seit > 0 ? 0.28 * Math.exp(-seit * 5) * Math.cos(seit * 16) : 0;
  return { y: y - (sitzt < 0 ? 0.05 * luft : 0), rz: 0.16 * luft * Math.sin(jetzt * 4 - i * 0.8), rx: 0.1 * luft * Math.sin(jetzt * 3 - i), sy: 1 - (ruhig ? 0.4 : 1) * federt };
}
export type Meise = { readonly x: number; readonly y: number; readonly z: number; readonly ry: number; readonly rx: number; readonly da: boolean; readonly fliegt: boolean };
const FORT: Meise = { x: 0, y: 0, z: 0, ry: 0, rx: 0, da: false, fliegt: false };
export function meisen(folge: readonly Auftritt[], jetzt: number, ruhig = false): readonly Meise[] {
  return DACH.map(([f, hoch, vor], i) => {
    const g = folge.length ? gast(i, folge, jetzt) : null;
    if (!g) return FORT;
    const s = fahrt(jetzt) - f * ABSTAND, w = wagen(s), a = folge.findLast((q) => q.ab <= jetzt)!, { y: h, sy } = zug(f, folge, jetzt, ruhig);
    const an = clamp((jetzt - g.an) / FLIEGT), weg = clamp((jetzt - g.weg) / FLIEGT), k = smooth(0, 1, an) * (1 - smooth(0, 1, weg)), berg = Math.max(0, überBerg(s) - h);
    // Beim dritten Mal flattern sie, bis der Zug wieder steht, und zerren schon, bevor er sich rührt.
    const zerrt = a.stufe === 2 && jetzt < flug(a.ab).ab && an >= 1, wohin = Math.atan2(NEST[0] - w.x, NEST[2] - w.z), luft = an < 1 || weg > 0;
    const heimwärts = an < 1 ? wohin + Math.PI : wohin, dreh = Math.atan2(Math.sin(heimwärts - w.ry), Math.cos(heimwärts - w.ry));
    return {
      x: lerp(NEST[0], w.x + Math.sin(w.ry) * vor, k), y: lerp(NEST[1], Y + 0.036 + hoch * sy + h + berg + (zerrt ? 0.05 + (ruhig ? 0 : 0.02 * Math.sin(jetzt * 11 + i)) : 0), k) + 0.5 * k * (1 - k) * 4 * (luft ? 1 : 0), z: lerp(NEST[2] + i * 0.4, w.z + Math.cos(w.ry) * vor, k),
      ry: w.ry + dreh * (luft ? 1 - smooth(0.8, 1, k) : 0), rx: luft || zerrt || berg > 0.03 ? 0 : 0.35 * Math.max(0, Math.sin(jetzt * 2.1 + i * 2)) ** 8, da: true, fliegt: luft || zerrt || berg > 0.03,
    };
  });
}

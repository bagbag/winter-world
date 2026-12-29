import { TAU, clamp, lerp, smooth } from '../../../core/math.ts';
import type { Tipp } from '../../../sim/griffe.ts';
import { HERDE, KLEIN, boden, schlafplatz, type Herde, type Lage, type Tier } from './herde.ts';
import { ANKER, GROSS } from './masse.ts';

/**
 * Was die Herde tut, wenn man sie antippt. Der angetippte Buchstabe hüpft und verbeugt sich, beim zweiten Mal mit Drehung. Jeder dritte Tipp
 * lockt sie doch zu einem Wort. Alles liegt als Zugabe auf der Lage aus herde.ts und kehrt dorthin zurück, ohne Tipp ändert sich nichts.
 */
export const BUCHSTABEN = 'ding:buchstaben';
/** Sprung, Verbeugung */
const SPRUNG = 0.6, FERTIG = 1.9;
/** Zum Wort hin, stehen, zurück. `WORT_DAUER` ist der ganze Auftritt. */
const FLUG = 0.8, STEHT = 5.6;
export const WORT_DAUER = STEHT + 1.8;
const MITTE = { x: 0, z: 4 }, WEITE = 2.2;
/** Plätze der Zuschauer links und rechts, die nächsten zuerst */
const RANG = { links: [[-7, 6.6], [-8.6, 1.8]], rechts: [[7, 6.2], [8.6, 1.8], [5.6, 10]] } as const;

/** Welcher Buchstabe mit dieser Stelle gemeint ist. Ein Tipp trifft immer eine der festen Stellen aus dem Plan. */
export function gemeint({ x, z }: { readonly x: number; readonly z: number }): Tier {
  let wer: Tier = 'A', nah = Infinity;
  for (const a of ANKER) {
    const d = Math.hypot(a.at.x - x, a.at.z - z);
    if (d < nah) [nah, wer] = [d, a.tier];
  }
  return wer;
}
/** Wer zweimal hintereinander denselben Buchstaben antippt, bekommt eine Drehung. */
export const mitDrehung = (tipps: readonly Tipp[], nr: number): boolean => {
  const i = tipps.findIndex((q) => q.nr === nr), vor = tipps[i - 1];
  return nr % 3 !== 0 && !!vor && gemeint(vor.wo) === gemeint(tipps[i]!.wo);
};
/** War die Herde zu dieser Weltzeit im Stall? Dann hüpft sie nur im Halbschlaf und legt keine Wörter. */
const warDrin = ({ drin, seit }: Herde, zeit: number): boolean => (zeit < seit ? !drin : drin);

const hälfte = (t: Tier): number => (t === '!' ? 0.8 : t === 'a' ? KLEIN / 2 : GROSS / 2);
type Platz = { readonly x: number; readonly z: number; readonly ry: number; /** Stelle im Wort, -1 schaut zu */ readonly k: number };
/** Wer wo steht: das Wort in der Mitte, das Ausrufezeichen dahinter, alle übrigen schauen von der Seite zu. */
function aufstellung(wort: string): Record<Tier, Platz> {
  const dabei = [...wort] as Tier[], n = dabei.length, out = {} as Record<Tier, Platz>;
  dabei.forEach((t, k) => { out[t] = { x: MITTE.x + (k - n / 2 + 0.2) * WEITE, z: MITTE.z, ry: 0, k }; });
  out['!'] = { x: MITTE.x + (n / 2 + 0.05) * WEITE, z: MITTE.z, ry: 0, k: n };
  if (!out.a) out.a = { x: -4.2, z: 7, ry: 0.7, k: -1 };
  // Links steht, wer auch sonst links grast. So kommt keiner dem anderen in die Quere.
  const rest = HERDE.filter((t) => !out[t]), l = Math.floor(rest.length / 2);
  rest.forEach((t, i) => { const [x, z] = i < l ? RANG.links[l - 1 - i]! : RANG.rechts[i - l]!; out[t] = { x, z, ry: i < l ? 0.45 : -0.45, k: -1 }; });
  return out;
}
/** Hüpfer hin und zurück, je 0 bis 1; dazwischen steht er */
const unterwegs = (s: number, ab: number, heim: number): number => clamp((s - ab) / FLUG) * (1 - clamp((s - heim) / FLUG));

export function gelockt(ruhe: Record<Tier, Lage>, t: number, herde: Herde, tipps: readonly Tipp[], wort: string, ruhig: boolean): Record<Tier, Lage> {
  if (!tipps.length) return ruhe;
  const plätze = aufstellung(wort), wörter = tipps.filter((q) => q.nr % 3 === 0 && t - q.zeit < WORT_DAUER && !warDrin(herde, q.zeit)), out = {} as Record<Tier, Lage>;
  for (const tier of Object.keys(ruhe) as Tier[]) {
    const p = plätze[tier], H = hälfte(tier);
    let l = ruhe[tier], q = 0, seit = 0;
    for (const { zeit } of wörter) {
      const s = t - zeit, v = p.k < 0 ? unterwegs(s, 0.5, STEHT + 0.7) : unterwegs(s, 0.15 + p.k * 0.28, STEHT + p.k * 0.12);
      if (v > q) [q, seit] = [v, s];
    }
    if (q > 0) {
      const g = smooth(0, 1, q), hoch = p.k < 0 ? 1.6 : 2.7;
      // Im Wort wippen sie der Reihe nach, so liest es sich von selbst.
      const wippt = p.k < 0 ? 0 : Math.max(0, Math.sin(clamp((((seit - 1.7) / 1.6) % 1) * 4 - p.k) * Math.PI)) * (seit > 1.7 && seit < 4.9 ? 0.55 : 0);
      // Gleich fliegt es auf: Erst zucken alle zusammen.
      const zuckt = p.k >= 0 && seit > 5 && seit < STEHT ? Math.sin(seit * 38) * 0.06 : 0;
      l = {
        x: lerp(l.x, p.x, g), z: lerp(l.z, p.z, g), y: lerp(l.y, boden(p.x, p.z) + H, g) + 4 * q * (1 - q) * (ruhig ? 0.25 : hoch) + wippt * (ruhig ? 0.4 : 1),
        rx: lerp(l.rx, 0, g), ry: lerp(l.ry, p.ry, g), rz: lerp(l.rz, Math.round(l.rz / TAU) * TAU, g) + (ruhig ? 0 : zuckt),
      };
    }
    // Nachts antwortet beim dritten Mal der ganze Stall, ein Fach nach dem anderen.
    for (const { zeit, nr } of tipps) if (nr % 3 === 0 && warDrin(herde, zeit)) {
      const h = clamp((t - zeit - 0.5 - (tier === '!' ? 7 : Math.max(0, HERDE.indexOf(tier as (typeof HERDE)[number]))) * 0.16) / SPRUNG);
      l = { ...l, y: l.y + 4 * h * (1 - h) * (ruhig ? 0.2 : 0.42) };
    }
    const letzter = tipps.findLast((e) => gemeint(e.wo) === tier), s = letzter ? t - letzter.zeit : Infinity;
    if (letzter && s < FERTIG) {
      const h = clamp(s / SPRUNG), bogen = 4 * h * (1 - h), drin = warDrin(herde, letzter.zeit), zurück = smooth(FERTIG, FERTIG - 0.5, s), an = smooth(0, 0.2, s) * zurück;
      if (drin) {
        // Im Fach ist wenig Platz. Wer liegt oder kopfsteht, richtet sich kurz auf.
        const wach = schlafplatz(tier, 1 - an);
        l = { ...l, y: l.y + bogen * 0.4, ...(wach && { rz: wach.rz, y: wach.y + bogen * 0.4 }) };
      } else {
        const diener = ruhig ? 0.4 : 0.62, q = (letzter.nr % 3 === 0 && p.k >= 0 ? 0 : diener) * smooth(SPRUNG, SPRUNG + 0.35, s) * smooth(1.75, 1.3, s), dreht = mitDrehung(tipps, letzter.nr) && !ruhig ? TAU * smooth(0.05, SPRUNG, s) : 0;
        const rx = lerp(l.rx, q, an);
        // Um die vordere Unterkante nach vorn, sonst taucht er in den Schnee.
        l = { ...l, rx, ry: lerp(l.ry, 0, an) + dreht, y: l.y + bogen * (ruhig ? 0.6 : 1.5) + (H * Math.cos(rx) + 0.28 * Math.sin(rx) - (H * Math.cos(l.rx) + 0.28 * Math.sin(l.rx))), z: l.z + H * (Math.sin(rx) - Math.sin(l.rx)) };
      }
    }
    out[tier] = l;
  }
  return out;
}

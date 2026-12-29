import type { ThingId } from '../../../contract.ts';
import { clamp, lerp, smooth } from '../../../core/math.ts';
import { griff } from '../../../sim/griffe.ts';
import type { World } from '../../../sim/world.ts';
import { BAHN, HOBEL, LOCKEN, SPAN, bahn } from './lage.ts';

/*
 * Schneekugeln auf dem langen Span: Sie rollen hinunter, werden dabei dicker, prallen vom Kissen am Hobel ab und landen im Schnee.
 * Unten steht eine Holzlocke im Weg. Beim dritten Mal rollen zwei um die Wette, und daraus wird ein Schneemann.
 * Alle Orte vom Mast aus gerechnet. Ohne three, denn Bild und Ton lesen beide hier.
 */
export const KUGEL: ThingId = 'ding:schneekugel';
/** Vom Tipp bis unten ans Kissen */
export const FAHRT = 4.2;
export const SEKUNDEN = 14;
/** Flug vom Kissen in den Schnee, kleiner Hopser, letzter Meter */
const PRALL = FAHRT + 0.14, LANDET = PRALL + 0.75, HOPST = LANDET + 0.35;
export const PLATZT = HOPST + 0.3;
/** So lange steht der Schneemann nach dem Zieleinlauf. */
export const OBEN = LANDET + 0.45, STEHT = OBEN + 5.6;
export const zeiten = { PRALL, LANDET, HOPST, PLATZT } as const;

type P = readonly [x: number, y: number, z: number];
/** Die kleine Holzlocke vorn, vom Mast aus */
export const LOCKE = LOCKEN[1]!, HEIM: readonly [number, number] = [LOCKE.x - SPAN.x, LOCKE.z - SPAN.z];
/** Hier landen die Kugeln, hier bleibt der Schneemann stehen. */
const TUPF: readonly [number, number] = [-0.6, 9.4];
export const MANN: readonly [number, number] = [-2.6, 10.6];
export const DICK = { bauch: 0.95, kopf: 0.66 } as const;

export type Art = 'klein' | 'dick' | 'rot' | 'blau';
export type Kugel = {
  readonly nr: number; readonly art: Art; readonly wo: P; readonly r: number;
  /** Gerollte Strecke durch Halbmesser, in rad */ readonly dreh: number;
  /** Richtung der Rollachse, waagrecht */ readonly achse: number;
  /** 0…1: Der Schneemann ist zusammengesetzt, die Schals liegen waagrecht. */ readonly sitzt: number;
};
/** Los geht es ein Stück über dem Finger: Wer nah dran ist, sieht sonst nur das Ende. Mindestens anderthalb Runden rollt sie immer. */
const start = (y: number): number => clamp((BAHN.y0 - y - 1.6) / (BAHN.y0 - BAHN.y1), 0, 0.4);
const strecke = 2 * Math.PI * BAHN.turns * ((BAHN.r0 + BAHN.r1) / 2);
/** `boden` gibt die Höhe des Schnees an einer Stelle, vom Fuß des Mastes aus. */
function kugel(t: number, nr: number, art: Art, oben: number, boden: (x: number, z: number) => number, ruhig: boolean): Kugel | null {
  const rennt = art === 'rot' || art === 'blau', seite = art === 'rot' ? 1 : -1, ende = { klein: 0.78, dick: 1.12, rot: DICK.kopf, blau: DICK.bauch }[art];
  if (t < 0 || t > (rennt ? STEHT : PLATZT)) return null;
  const u = clamp(t / FAHRT), vorn = lerp(0.45 * u, u * u, 0.6) / (0.45 * 0.4 + 0.6);
  // Im Rennen liegt mal der eine vorn, mal der andere. Unten kommt Blau zuerst an.
  const k = lerp(oben, 1, clamp(vorn + (rennt ? seite * 0.035 * Math.sin(u * 9.4) * Math.sin(u * Math.PI) : 0))), r = lerp(0.32, rennt ? ende * 0.86 : ende, (k - oben) / (1 - oben)) * smooth(0, 0.22, t);
  const [x, y, z] = bahn(k), l = Math.hypot(x, z), ab = rennt ? seite * 0.56 : 0, dreh = (strecke * k) / 0.62;
  // Außen liegt die Bahn höher; dort ist sie 0,22 je Einheit steiler.
  const auf: P = [x + (x / l) * ab - (x / l) * r * 0.2, y + 0.22 * ab + 0.42 * (ab / BAHN.half) ** 2 + r, z + (z / l) * ab - (z / l) * r * 0.2];
  if (t < FAHRT) return { nr, art, wo: [auf[0], auf[1] + 1.4 * (1 - smooth(0, 0.28, t)), auf[2]], r, dreh, achse: Math.atan2(x, z), sitzt: 0 };
  const kissen: P = [HOBEL.maul - 0.3, auf[1] + 0.25, auf[2]], fest = lerp(r, ende, smooth(PRALL, LANDET, t));
  if (t < PRALL) { const s = (t - FAHRT) / (PRALL - FAHRT); return { nr, art, wo: [lerp(auf[0], kissen[0], s), lerp(auf[1], kissen[1], s), auf[2]], r: fest, dreh: dreh + s * 4, achse: 0, sitzt: 0 }; }
  const bogen = (von: P, nach: P, s: number, hoch: number): P => [lerp(von[0], nach[0], s), lerp(von[1], nach[1], s) + 4 * hoch * (ruhig ? 0.4 : 1) * s * (1 - s), lerp(von[2], nach[2], s)];
  const liegt = ([a, b]: readonly [number, number], h = fest): P => [a, boden(a, b) + h * 0.93, b], weiter = dreh + 4 + (t - PRALL) * 7;
  if (rennt) {
    const bauch = liegt(MANN, DICK.bauch), ziel: P = art === 'blau' ? bauch : [MANN[0], bauch[1] + DICK.bauch * 0.72 + DICK.kopf * 0.8, MANN[1]], bis = art === 'blau' ? LANDET : OBEN;
    const s = clamp((t - PRALL) / (bis - PRALL));
    return { nr, art, wo: bogen(kissen, ziel, s, art === 'blau' ? 1.6 : 3.4), r: fest, dreh: weiter, achse: 0.6, sitzt: smooth(bis - 0.25, bis + 0.05, t) };
  }
  const steht = liegt(TUPF), hüpft = liegt([lerp(TUPF[0], HEIM[0], 0.55), lerp(TUPF[1], HEIM[1], 0.55)]), trifft = art === 'dick' ? ([HEIM[0], boden(...HEIM) + LOCKE.r * 2 + fest * 0.5, HEIM[1]] as const) : liegt(HEIM);
  const wo = t < LANDET ? bogen(kissen, steht, (t - PRALL) / (LANDET - PRALL), 1.7) : t < HOPST ? bogen(steht, hüpft, (t - LANDET) / (HOPST - LANDET), 0.7) : bogen(hüpft, trifft, (t - HOPST) / (PLATZT - HOPST), art === 'dick' ? 0.9 : 0.1);
  return { nr, art, wo, r: fest, dreh: weiter, achse: 0.6, sitzt: 0 };
}
export const boden = (hoch: (x: number, z: number) => number) => (x: number, z: number): number => hoch(SPAN.x + x, SPAN.z + z) - hoch(SPAN.x, SPAN.z);
export function kugeln(w: World, b: (x: number, z: number) => number, fuß: number, ruhig = false): readonly Kugel[] {
  return griff(w, KUGEL).tipps.flatMap((q) => (q.nr % 3 ? [q.nr % 3 === 1 ? 'klein' : 'dick'] as const : ['blau', 'rot'] as const).flatMap((art) => kugel(w.time - q.zeit, q.nr, art, start(q.wo.y - fuß), b, ruhig) ?? []));
}

export type Locke = {
  /** Vom Heimplatz aus */ readonly x: number; readonly y: number; readonly z: number; readonly dreht: number;
  readonly augen: number; /** 0…1 Schneehaube */ readonly haube: number; readonly schüttelt: number; readonly staunt: boolean;
};
type Zug = { readonly ab: number; readonly dauer: number; readonly nach: P; readonly hoch: number; readonly runden: number };
/** Wann Schneemänner stehen, in Weltzeit */
const männer = (w: World): readonly (readonly [von: number, bis: number])[] => griff(w, KUGEL).tipps.filter((q) => q.nr % 3 === 0).map((q) => [q.zeit + OBEN, q.zeit + STEHT]);
/** Alle Sprünge der Holzlocke der Reihe nach. Jeder beginnt dort, wo sie gerade ist: So bleibt sie auch bei schnellem Tippen in einem Zug. */
function züge(w: World, b: (x: number, z: number) => number): readonly Zug[] {
  const stehen = männer(w), heim: P = [0, 0, 0], neben: P = [-1.9, b(HEIM[0] - 1.9, HEIM[1] + 1.1) - b(...HEIM), 1.1];
  const hut: P = [MANN[0] - HEIM[0], b(...MANN) - b(...HEIM) + DICK.bauch * 1.65 + DICK.kopf * 1.55 + 0.22, MANN[1] - HEIM[1]];
  // Solange sie Hut ist, weicht sie keiner Kugel aus. Heim geht es erst, wenn kein Schneemann mehr steht.
  const istHut = (t: number): boolean => stehen.some(([von, bis]) => t >= von + 0.5 && t < bis + 0.7);
  const aus = griff(w, KUGEL).tipps.filter((q) => q.nr % 3 === 1).flatMap(({ zeit }): Zug[] => [{ ab: zeit + PLATZT - 0.45, dauer: 0.45, nach: neben, hoch: 1.7, runden: -1 }, { ab: zeit + PLATZT + 1.6, dauer: 0.5, nach: heim, hoch: 0.5, runden: 0 }]).filter((z) => !istHut(z.ab));
  const auf = stehen.flatMap(([von, bis], i): Zug[] => [
    ...(stehen.some(([v, e], j) => j < i && von + 0.5 < e && v < von) ? [] : [{ ab: von + 0.5, dauer: 0.6, nach: hut, hoch: 1.6, runden: 1 }]),
    ...(stehen.some(([v, e], j) => j > i && v < bis && e > bis) ? [] : [{ ab: bis, dauer: 0.7, nach: heim, hoch: 0.8, runden: 0 }]),
  ]);
  return [...aus, ...auf].sort((x, y) => x.ab - y.ab);
}
/** Was die Holzlocke tut: beiseitespringen, eine Haube tragen, dem Schneemann als Hut dienen. */
export function locke(w: World, b: (x: number, z: number) => number, ruhig = false): Locke {
  const { tipps } = griff(w, KUGEL), letzter = tipps.at(-1);
  if (!letzter) return { x: 0, y: 0, z: 0, dreht: 0, augen: 0, haube: 0, schüttelt: 0, staunt: false };
  const alle = züge(w, b);
  const wo = (t: number, n = alle.length): P => {
    const i = alle.slice(0, n).findLastIndex((z) => z.ab <= t), z = alle[i];
    if (!z) return [0, 0, 0];
    const von = wo(z.ab, i), s = clamp((t - z.ab) / z.dauer);
    return [lerp(von[0], z.nach[0], s), lerp(von[1], z.nach[1], s) + 4 * z.hoch * (ruhig ? 0.3 : 1) * s * (1 - s), lerp(von[2], z.nach[2], s)];
  };
  const jetzt = w.time, [x, y, z] = wo(jetzt), dreht = alle.reduce((s, q) => s + Math.PI * 2 * q.runden * clamp((jetzt - q.ab) / q.dauer), 0);
  // Die Haube bekommt sie nur, wenn sie zu Hause ist, sobald die dicke Kugel ankommt.
  const dick = tipps.findLast((q) => q.nr % 3 === 2 && jetzt >= q.zeit + PLATZT && jetzt < q.zeit + PLATZT + 3.1 && Math.hypot(...wo(q.zeit + PLATZT)) < 0.3), seit = dick ? jetzt - dick.zeit - PLATZT : -1;
  return {
    x, y, z, dreht, augen: smooth(0.1, 0.4, jetzt - tipps[0]!.zeit) * (1 - smooth(SEKUNDEN - 1.2, SEKUNDEN - 0.4, jetzt - letzter.zeit)),
    haube: dick ? smooth(0, 0.08, seit) * (1 - smooth(2.5, 2.9, seit)) : 0, schüttelt: dick ? 0.35 * smooth(1.9, 2.1, seit) * (1 - smooth(2.8, 3.1, seit)) * Math.sin(seit * 30) : 0,
    staunt: Boolean(dick) || (Math.hypot(x, z) > 0.05 && y < 1.5),
  };
}
/** Sekunden, seit ein Schneemann steht, sonst null. Rollt schon der nächste an, bleibt er stehen. */
export function schneemann(w: World): number | null {
  const da = männer(w).filter(([von, bis]) => w.time > von && w.time < bis);
  return da.length ? w.time - da[0]![0] : null;
}

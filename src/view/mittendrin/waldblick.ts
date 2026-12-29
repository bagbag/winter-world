import { damp, lerp } from '../../core/math.ts';
import { perWorld } from '../../core/per-world.ts';
import { WACHE } from '../../regions/streichholzwald/feuerwache/plan.ts';
import type { Person } from '../../sim/people.ts';
import { szenen, type Szene } from '../../sim/loeschke.ts';
import { brände, herz, lage } from '../../sim/streichholz.ts';
import type { World } from '../../sim/world.ts';
import { floorAt, heightAt } from '../../world/layout.ts';
import { KOPF, hölzer, landWald } from '../../world/wald.ts';
import type { View } from '../camera/arc.ts';
import type { Motiv } from '../camera/rahmen.ts';
import type { Solid } from '../camera/sight.ts';
import type { Point } from '../camera/subjects.ts';

/** Aus dem Wald ein Bild: erst alles, dann immer ein Einsatz an einem Holz, von der Ankunft bis der Funke geholt ist. Ob eines brennt oder alle, ist gleich. */
const GANZES = 8;
/** So lange wartet sie nach dem Ende hier auf einen neuen Einsatz, dann zeigt sie wieder das Ganze. */
const WARTET = 10;
/** Nach dem Löschen: So lange sieht man noch den schwarzen Kopf, dann den Funken unten aus der Nähe. Länger als `HÖCHSTENS` bleibt sie nicht. */
const KOPFBILD = 3, HÖCHSTENS = 16;
/** So lange bleibt sie bei einer Flamme, die plötzlich allein ist. */
const ALLEIN = 5;
/** Wer so nah an seinem Holz ist, kommt gerade an. */
const NAH = 20;
/** Platz unter seinen Füßen: Hochkant liegt unten im Bild die Leiste, quer steht er links von ihr. */
const LEISTE = { hoch: 1.1, quer: 0.4 };
/** So weit darf jemand umhergehen, ohne dass sich das Bild rührt. Weiter wäre er hochkant schon draußen. */
const RUHIG = 1;

/** Alle, die am selben Holz arbeiten */
export type Einsatz = { readonly holz: number; readonly leute: readonly Szene[] };
type Bei = {
  readonly holz: number; wer: Person; /** Er ist an seinem Platz und löscht. Vorher steht die Kamera schon da und wartet auf ihn. */ kämpft: boolean; /** Fußpunkt im Bild: Ziel und wo er gerade ist */ soll: Point; ist: Point;
  /** Wie hoch die Spitze der Flamme ist: Ziel und gerade */ spitze: number; oben: number; /** 1 die Flamme ist mit im Bild, 0 nur noch er */ flamme: number;
  /** Seit wann hier nichts mehr zu sehen ist */ fertig: number; /** Seit wann niemand mehr da ist */ allein: number; zeit: number;
};
const stand = perWorld('waldblick', (): { bei: Bei | null; ganz: number } => ({ bei: null, ganz: 0 }));

/** Was gerade gelöscht wird, je Holz */
export function einsätze(w: World): Einsatz[] {
  const je = new Map<number, Szene[]>();
  for (const q of szenen(w)) if (q.holz >= 0 && q.tat !== 'bringt' && q.tat !== 'baut') je.set(q.holz, [...(je.get(q.holz) ?? []), q]);
  return [...je].map(([holz, leute]) => ({ holz, leute }));
}
const weg = ({ wer: p, holz }: Szene): number => Math.hypot(hölzer()[holz]!.x - p.x, hölzer()[holz]!.z - p.z);
/** Der Trupp kommt gerade an oder baut noch auf. Läutet Löschke erst, dauert es noch. */
export const beginnt = ({ leute }: Einsatz): boolean => leute.some((q) => q.tat === 'rennt' && weg(q) < NAH) && !leute.some((q) => q.tat === 'mittel' || q.tat === 'panne' || q.tat === 'läutet');
const eines = <T>(l: readonly T[], zufall: () => number): T | null => l[Math.floor(zufall() * l.length)] ?? null;
/** Zu einem anderen Einsatz, sofort: zu einem zufälligen, lieber zu einem, der erst beginnt. `alle`: wo es brennt */
export function anderer(alle: readonly Einsatz[], hier: number | null, zufall: () => number = Math.random): Einsatz | null {
  const l = alle.filter((e) => e.holz !== hier), neu = l.filter(beginnt);
  return eines(neu.length ? neu : l, zufall);
}
const brennt = (w: World): Einsatz[] => einsätze(w).filter((e) => lage(w, e.holz).stufe === 3);
/** Wen man zeigt: wer das Mittel bedient, sonst wer löscht, sonst wer am nächsten ist. Wer bei einer Panne weit weg etwas holt, gerade nicht. */
const vorn = ({ leute }: Einsatz): Szene => leute.reduce((a, b) => (rang(b) > rang(a) || (rang(b) === rang(a) && weg(b) < weg(a)) ? b : a));
const rang = (q: Szene): number => (weg(q) >= NAH ? 0 : q.tat === 'mittel' || q.tat === 'panne' || q.tat === 'holt' ? 2 : q.tat === 'rennt' ? 0 : 1);
function geht(w: World, e: Einsatz | null): void {
  if (!e) return;
  // Sie steht schon da, wo er gleich arbeitet, und er läuft ins Bild.
  const { wer } = vorn(e), h = hölzer()[e.holz]!, d = Math.hypot(wer.x - h.x, wer.z - h.z), r = Math.min(1, 3.5 / d), x = lerp(h.x, wer.x, r), z = lerp(h.z, wer.z, r), fuß = { x, y: floorAt(x, z), z };
  const oben = herz(w, e.holz).y + 1.3 * h.s;
  stand(w).bei = { holz: e.holz, wer, kämpft: false, soll: fuß, ist: fuß, spitze: oben, oben, flamme: 1, fertig: Infinity, allein: Infinity, zeit: w.time };
}
/** Gleich weiter zu einem anderen */
export const weiter = (w: World): void => geht(w, anderer(brennt(w), stand(w).bei?.holz ?? null));
export const andere = (w: World): boolean => brennt(w).some((e) => e.holz !== stand(w).bei?.holz);

/** Was hier im Wald vor ihm stehen kann: die anderen, denn in der Eimerkette stehen sie dicht an dicht, die Hölzer so hoch, wie sie gerade noch sind, und was auf ihnen brennt */
function* wald(w: World, wer: Person, hoch: boolean): Generator<Solid> {
  // Quer ist Platz, auch neben Zweigen und Mützen etwas Luft zu lassen.
  const { x, z } = wer, luft = hoch ? 0 : 1;
  const nah = (q: { readonly x: number; readonly z: number }): boolean => Math.hypot(q.x - x, q.z - z) < 40, brennt = new Map(brände(w));
  for (const [i, h] of hölzer().entries()) {
    const l = brennt.get(i);
    if (!nah(h) || l?.platz === 'leer') continue;
    const oben = h.y + KOPF * h.hoch * (l?.rest ?? 1), of = `holz:${i}`;
    yield { kind: 'kegel', x: h.x, z: h.z, r0: (0.32 + 0.08 * luft) * h.s, r1: (0.32 + 0.08 * luft) * h.s, y0: h.y, y1: oben, of };
    yield { kind: 'kegel', x: h.x, z: h.z, ...(l?.stufe === 3 ? { r0: h.s, r1: 0.4 * h.s, y1: oben + 2.6 * h.s } : { r0: (0.5 + 0.2 * luft) * h.s, r1: (0.3 + 0.2 * luft) * h.s, y1: oben + 0.7 * h.s }), y0: oben - 0.6 * h.s, of };
  }
  for (const p of w.people.list) if (p !== wer && p.visible && Math.hypot(p.x - x, p.z - z) < 12) yield { kind: 'kegel', x: p.x, z: p.z, r0: 0.34 * p.size, r1: 0.26 * p.size, y0: p.y, y1: p.y + 1.3 * p.size };
  for (const b of landWald()) if (b.kind !== 'streichholz' && b.kind !== 'muetzenholz' && nah(b)) yield { kind: 'kegel', x: b.x, z: b.z, r0: (1.25 + 0.3 * luft) * b.s, r1: 0.08 + 0.17 * luft, y0: heightAt(b.x, b.z) + 0.3 * b.s, y1: heightAt(b.x, b.z) + 4.9 * b.s };
}

/** Führt nach, was beim Einsatz `b` geschieht. true: Hier ist alles gezeigt. */
function verfolgt(w: World, b: Bei, dt: number): boolean {
  const e = einsätze(w).find((q) => q.holz === b.holz), l = lage(w, b.holz), h = hölzer()[b.holz]!, aus = l.stufe !== 3;
  if (e) {
    const da = e.leute.find((q) => q.wer === b.wer), v = vorn(e);
    // Der Blick wechselt nur zu jemandem, der mehr zu tun hat. Sonst bleibt er bei ihm.
    if (!da || rang(v) > rang(da)) b.wer = v.wer;
    b.kämpft ||= rang(v) > 0;
    b.allein = Infinity;
  } else b.allein = Math.min(b.allein, w.time);
  const p = b.wer;
  if (b.kämpft && e && Math.hypot(p.x - h.x, p.z - h.z) < NAH && Math.hypot(p.x - b.soll.x, p.z - b.soll.z) > RUHIG) b.soll = { x: p.x, y: p.y, z: p.z };
  const spitze = herz(w, b.holz).y + 1.3 * h.s;
  if (!aus && Math.abs(spitze - b.spitze) > 1.2) b.spitze = spitze;
  b.ist = { x: damp(b.ist.x, b.soll.x, 1.2, dt), y: damp(b.ist.y, b.soll.y, 1.2, dt), z: damp(b.ist.z, b.soll.z, 1.2, dt) };
  b.oben = damp(b.oben, b.spitze, 1.2, dt);
  b.flamme = damp(b.flamme, aus && l.aus > KOPFBILD ? 0 : 1, 1, dt);
  const zuEnde = aus ? l.aus > HÖCHSTENS || (l.aus > KOPFBILD * 2 && !e?.leute.some((q) => q.tat === 'holt' || q.tat === 'mützt')) : w.time - b.allein > ALLEIN;
  if (zuEnde) b.fertig = Math.min(b.fertig, w.time);
  return zuEnde;
}
/** Der Blick auf den Wald nach `t` Sekunden, mit dem, worauf es dann ankommt */
export function überWald(w: World, t: number, hoch: boolean): View & { readonly motiv?: Motiv } {
  const s = stand(w), [x, , z] = WACHE;
  if (t === 0) s.bei = null, (s.ganz = w.time);
  const dt = s.bei ? Math.min(0.1, w.time - s.bei.zeit) : 0;
  if (s.bei ? verfolgt(w, s.bei, dt) : w.time - s.ganz > GANZES) {
    // Weiter geht es nur zu einem, der gerade beginnt, und zum nächstgelegenen: Dann ist der Weg kurz.
    const von = s.bei ? hölzer()[s.bei.holz]! : { x, z }, fern = (e: Einsatz): number => Math.hypot(hölzer()[e.holz]!.x - von.x, hölzer()[e.holz]!.z - von.z);
    const neu = brennt(w).filter((e) => e.holz !== s.bei?.holz && beginnt(e)).sort((a, b) => fern(a) - fern(b))[0];
    if (neu) geht(w, neu);
    else if (s.bei && w.time - s.bei.fertig > WARTET) s.bei = null, (s.ganz = w.time);
  }
  const { bei: b } = s;
  if (!b) return { x: x + 26, y: 5, z: z + 6, yaw: 0.25, pitch: 0.36, dist: hoch ? 190 : 140 };
  b.zeit = w.time;
  const h = hölzer()[b.holz]!, p = b.wer, l = lage(w, b.holz), dabei = b.kämpft && Math.hypot(p.x - b.soll.x, p.z - b.soll.z) < RUHIG * 4, fuß = dabei ? p : b.soll, kopf = { x: fuß.x, y: fuß.y + 1.05 * p.size, z: fuß.z };
  const rand = (u: Point, oben: number, f: number): Point[] => [{ ...u, y: u.y - (hoch ? LEISTE.hoch : LEISTE.quer) }, { x: lerp(u.x, h.x, f), y: lerp(u.y + 4.2, oben, f), z: lerp(u.z, h.z, f) }], mit = l.stufe === 3 || l.aus < KOPFBILD;
  return {
    x: h.x, y: h.y + 1, z: h.z, yaw: 0.3, pitch: 0.4, dist: 14,
    motiv: {
      wer: b, held: { ...kopf, heading: p.heading }, davor: () => wald(w, p, hoch),
      rand: rand(b.ist, b.oben, b.flamme), bald: rand(b.soll, b.spitze, mit ? 1 : 0),
      frei: [kopf, ...(mit ? [{ ...herz(w, b.holz), eigen: `holz:${b.holz}` }] : []), { ...kopf, y: fuß.y + 0.5 * p.size }],
    },
  };
}

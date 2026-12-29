import { TAU, clamp, damp, lerp } from '../../core/math.ts';
import { perWorld } from '../../core/per-world.ts';
import { WACHE } from '../../regions/streichholzwald/feuerwache/plan.ts';
import { kleines } from '../../regions/streichholzwald/plan.ts';
import type { Person } from '../../sim/people.ts';
import { aufbau, einsatz, szenen, type Szene } from '../../sim/loeschke.ts';
import { brände, herz, lage, spitze } from '../../sim/streichholz.ts';
import type { World } from '../../sim/world.ts';
import { floorAt, heightAt } from '../../world/layout.ts';
import { KOPF, hölzer, landWald } from '../../world/wald.ts';
import type { View } from '../camera/arc.ts';
import { GENUG, type Motiv } from '../camera/rahmen.ts';
import type { Solid } from '../camera/sight.ts';
import type { Point } from '../camera/subjects.ts';
import { HÖHE } from '../loeschen/flammen.ts';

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
/** So lange davon wartet sie auf andere Leute mit einem anderen Mittel, dann auf andere Leute. Auch am Anfang: Da rennen einige noch allein los. */
const WÄHLT = 2, KENNT = 4;
/** Platz unter seinen Füßen, denn er geht noch etwas umher */
const FUSS = 0.7;
/** So viele Gesichter merkt sie sich: ungefähr zwei Trupps. */
const GESICHTER = 8;
/** So weit darf jemand umhergehen, ohne dass sich das Bild rührt. Weiter wäre er hochkant schon draußen. */
const RUHIG = 1;
/** Nennt ein Mittel keinen Platz, gehört dazu, wer so nah bei ihm steht. */
const DARAN = 2;
/** In so viele Richtungen merkt sie sich, wie weit Gerät und Leute reichen, und so viel Luft lässt sie um sie. */
const RUNDUM = 8, LUFT = 0.35;

/** So lange gilt, was sie davon weiß, wie gut man es an einem Holz sähe. */
const WEISS = 1.5;
/** Wie gut man ein Motiv von der besten Stelle aus sähe, 0 bis 1 */
export type Sicht = (m: Motiv) => number;

/** Alle, die am selben Holz arbeiten */
export type Einsatz = { readonly holz: number; readonly leute: readonly Szene[] };
/** Was zuletzt zu sehen war, das Neueste zuerst */
export type Gesehen = { mittel: readonly string[]; leute: readonly Person[] };
type Bei = {
  readonly holz: number; wer: Person; /** Er ist an seinem Platz und löscht. Vorher steht die Kamera schon da und wartet auf ihn. */ kämpft: boolean; /** Fußpunkt im Bild: Ziel und wo er gerade ist */ soll: Point; ist: Point;
  /** Wie weit Gerät und Leute daran ringsum reichen, am Boden: Ziel und gerade */ weit: Point[]; rund: Point[]; /** Mitte des Geräts, null: Das Mittel nennt keinen Platz. `platz`: Dort steht oder läuft der Chef dafür gleich hin. `warte`: Bis alles da ist, wirft er hier Schneebälle. */ gerät: Point | null; platz: Point | null; warte: Point | null;
  /** Wie hoch die Spitze der Flamme ist: Ziel und gerade */ spitze: number; oben: number; /** 1 die Flamme ist mit im Bild, 0 nur noch er */ flamme: number;
  /** Seit wann hier nichts mehr zu sehen ist */ fertig: number; /** Der Funke wird geholt, und man sieht es gut. null: noch nicht entschieden */ funke: boolean | null; /** Seit wann niemand mehr da ist */ allein: number; zeit: number;
};
const stand = perWorld('waldblick', (): { bei: Bei | null; ganz: number; gesehen: Gesehen; /** Wie gut man es an einem Holz sähe, und wann sie das geprüft hat */ geprüft: Map<number, { readonly um: number; readonly mit: string | null; readonly wert: number }> } => ({ bei: null, ganz: 0, gesehen: { mittel: [], leute: [] }, geprüft: new Map() }));

/** Was gerade gelöscht wird, je Holz */
export function einsätze(w: World): Einsatz[] {
  const je = new Map<number, Szene[]>();
  for (const q of szenen(w)) if (q.holz >= 0 && q.tat !== 'bringt' && q.tat !== 'baut') je.set(q.holz, [...(je.get(q.holz) ?? []), q]);
  return [...je].map(([holz, leute]) => ({ holz, leute }));
}
const weg = ({ wer: p, holz }: Szene): number => Math.hypot(hölzer()[holz]!.x - p.x, hölzer()[holz]!.z - p.z);
/** Wer den Trupp anführt, solange er selbst noch rennt oder auf Helfer wartet. Wer allein wirft, ist schon mittendrin. Ohne ihn geht es nicht los, und die Helfer stehen so lange irgendwo herum. */
const kommt = ({ leute }: Einsatz): Szene | undefined => (leute.some((q) => q.tat !== 'rennt' && q.tat !== 'löscht') ? undefined : leute.find((q) => !q.mittel && (q.tat === 'rennt' || leute.some((o) => o.mittel && o.tat === 'rennt'))));
const fern = (e: Einsatz): number => { const q = kommt(e); return q ? weg(q) : Infinity; };
/** Der Trupp kommt gerade an oder baut noch auf. Läutet Löschke erst, dauert es noch. */
export const beginnt = (e: Einsatz): boolean => fern(e) < NAH;
/** Womit sie löschen. Solange kein Helfer da ist, weiß man es nicht, meist wird es der Schlauch. */
const womit = ({ leute }: Einsatz): string | null => leute.find((q) => q.mittel)?.mittel ?? null;
/** Wie viel Neues es dort zu sehen gibt, unter 1 nichts: zuerst zählt, wie lange das Mittel nicht zu sehen war, dann andere Leute */
function neues(e: Einsatz, g: Gesehen): number {
  const mittel = womit(e), n = mittel ? g.mittel.indexOf(mittel) : 0;
  return (n < 0 ? g.mittel.length + 1 : n) + (bekannt(e, g) ? 0 : 0.5);
}
const bekannt = ({ leute }: Einsatz, g: Gesehen): boolean => leute.some((q) => g.leute.includes(q.wer));
/** Wo man es gut sieht. Geht das nirgends, dann der beste davon */
function sichtbare(l: readonly Einsatz[], sieht: (e: Einsatz) => number): readonly Einsatz[] {
  const gut = l.filter((e) => sieht(e) >= GENUG), best = gut.length ? 0 : Math.max(...l.map(sieht));
  return gut.length ? gut : l.filter((e) => sieht(e) === best);
}
/** Zu einem anderen Einsatz, sofort: zu einem, den man gut sieht, davon lieber zu einem, der erst beginnt, dann zu dem mit dem meisten Neuen, sonst zu einem zufälligen. `alle`: wo es brennt */
export function anderer(alle: readonly Einsatz[], hier: number | null, g: Gesehen, zufall: () => number = Math.random, sieht: (e: Einsatz) => number = () => 1): Einsatz | null {
  const l = sichtbare(alle.filter((e) => e.holz !== hier), sieht), b = l.filter(beginnt), aus = b.length ? b : l, viel = Math.max(...aus.map((e) => neues(e, g))), gut = aus.filter((e) => neues(e, g) === viel);
  return gut[Math.floor(zufall() * gut.length)] ?? null;
}
/** Von selbst nur zu einem, der gerade beginnt: der mit dem meisten Neuen. `seit`: So lange wartet sie schon. Erst wenn sonst keiner kommt, sind es dieselben Leute wie eben, oder man sieht es schlechter. */
export function nächster(alle: readonly Einsatz[], hier: number | null, g: Gesehen, seit: number, sieht: (e: Einsatz) => number = () => 1): Einsatz | undefined {
  const da = alle.filter((e) => e.holz !== hier && beginnt(e) && (seit > KENNT || !bekannt(e, g)) && (seit > WÄHLT || neues(e, g) >= 1));
  return [...(seit > KENNT ? sichtbare(da, sieht) : da.filter((e) => sieht(e) >= GENUG))].sort((a, b) => neues(b, g) - neues(a, g) || fern(a) - fern(b))[0];
}
const brennt = (w: World): Einsatz[] => einsätze(w).filter((e) => lage(w, e.holz).stufe === 3);
/** Wen man zeigt: wer das Mittel bedient, sonst wer löscht, sonst wer am nächsten ist. Wer bei einer Panne weit weg etwas holt, gerade nicht. */
const vorn = ({ leute }: Einsatz): Szene => leute.reduce((a, b) => (rang(b) > rang(a) || (rang(b) === rang(a) && weg(b) < weg(a)) ? b : a));
const rang = (q: Szene): number => (weg(q) >= NAH ? 0 : q.tat === 'mittel' || q.tat === 'panne' || q.tat === 'holt' ? 2 : q.tat === 'rennt' ? 0 : 1);
/** So hoch reicht die Flamme. */
const zipfel = (w: World, i: number): number => { const { kraft, gehoben } = lage(w, i); return spitze(w, i).y + gehoben + HÖHE(kraft) * hölzer()[i]!.s; };
function kommtAn(w: World, e: Einsatz): Bei {
  // Sie steht schon da, wo er gleich arbeitet, und er läuft ins Bild.
  const q = kommt(e) ?? vorn(e), { wer } = q, [x, z] = (rang(q) ? null : einsatz(w).get(wer)?.pts.at(-1)) ?? [wer.x, wer.z], fuß = { x, y: floorAt(x, z), z };
  const oben = zipfel(w, e.holz);
  const b: Bei = { holz: e.holz, wer, kämpft: false, soll: fuß, ist: fuß, weit: Array<Point>(RUNDUM).fill(fuß), rund: Array<Point>(RUNDUM).fill(fuß), gerät: null, platz: null, warte: null, spitze: oben, oben, flamme: 1, fertig: Infinity, funke: null, allein: Infinity, zeit: w.time };
  umfasst(w, b, e.leute);
  b.rund = [...b.weit];
  b.ist = b.soll;
  return b;
}
/** Was bei `b` ins Bild soll */
function motiv(w: World, b: Bei, hoch: boolean): Motiv {
  const h = hölzer()[b.holz]!, p = b.wer, l = lage(w, b.holz), dabei = b.kämpft && Math.hypot(p.x - b.soll.x, p.z - b.soll.z) < RUHIG * 4, fuß = b.platz ?? (dabei ? p : b.soll), kopf = { x: fuß.x, y: fuß.y + 1.05 * p.size, z: fuß.z };
  const rand = (u: Point, oben: number, f: number): Point[] => [{ ...u, y: u.y - FUSS }, { x: lerp(u.x, h.x, f), y: lerp(u.y + 4.2, oben, f), z: lerp(u.z, h.z, f) }], mit = !b.funke && (l.stufe === 3 || b.weit.length > 0);
  return {
    wer: b, held: { ...kopf, heading: p.heading }, davor: (von = h) => wald(w, p, h, hoch, von),
    rand: [...rand(b.ist, b.oben, b.flamme), ...b.rund], bald: [...rand(b.soll, b.spitze, mit ? 1 : 0), ...b.weit],
    frei: [kopf, ...(b.warte ? [b.warte] : []), ...(mit ? [{ ...herz(w, b.holz), eigen: `holz:${b.holz}` }] : []), { ...kopf, y: fuß.y + 0.5 * p.size }, ...(b.gerät ? [b.gerät] : [])],
  };
}
/** Bevor sie hinfliegt: Wie gut wird man es dort sehen? */
const sieht = (w: World, hoch: boolean, sicht: Sicht) => (e: Einsatz): number => {
  const { geprüft } = stand(w), alt = geprüft.get(e.holz), mit = womit(e);
  if (alt && alt.mit === mit && w.time - alt.um < WEISS) return alt.wert;
  // Ohne Mittel weiß man noch nicht, wo sie stehen werden.
  const wert = sicht(motiv(w, kommtAn(w, e), hoch)) * (mit ? 1 : 0.9 * GENUG);
  geprüft.set(e.holz, { um: w.time, mit, wert });
  return wert;
};
/** Gleich weiter zu einem anderen */
export function weiter(w: World, hoch = false, sicht: Sicht = () => 1): void {
  const s = stand(w), e = anderer(brennt(w), s.bei?.holz ?? null, s.gesehen, Math.random, sieht(w, hoch, sicht));
  if (e) s.bei = kommtAn(w, e);
}
export const andere = (w: World): boolean => brennt(w).some((e) => e.holz !== stand(w).bei?.holz);

/** Was hier im Wald und auf dem Weg von `von` vor ihm stehen kann: die anderen, denn in der Eimerkette stehen sie dicht an dicht, die Hölzer so hoch, wie sie gerade noch sind, was auf ihnen brennt, und was sonst mannshoch dasteht: der krumme schwarze Stamm, die Mützenleine */
function* wald(w: World, wer: Person, { x, z }: Point, hoch: boolean, von: Point): Generator<Solid> {
  // Quer ist Platz, auch neben Zweigen und Mützen etwas Luft zu lassen.
  const luft = hoch ? 0 : 1, dx = von.x - x, dz = von.z - z;
  const nah = (q: { readonly x: number; readonly z: number }): boolean => { const u = clamp(((q.x - x) * dx + (q.z - z) * dz) / (dx * dx + dz * dz || 1)); return Math.hypot(q.x - x, q.z - z) < 40 || Math.hypot(q.x - x - u * dx, q.z - z - u * dz) < 25; }, brennt = new Map(brände(w));
  for (const [i, h] of hölzer().entries()) {
    const l = brennt.get(i);
    if (!nah(h) || l?.platz === 'leer') continue;
    const oben = h.y + KOPF * h.hoch * (l?.rest ?? 1), of = `holz:${i}`;
    yield { kind: 'kegel', x: h.x, z: h.z, r0: (0.32 + 0.08 * luft) * h.s, r1: (0.32 + 0.08 * luft) * h.s, y0: h.y, y1: oben, of };
    yield { kind: 'kegel', x: h.x, z: h.z, ...(l?.stufe === 3 ? { r0: h.s, r1: 0.4 * h.s, y1: oben + 2.6 * h.s } : { r0: (0.5 + 0.2 * luft) * h.s, r1: (0.3 + 0.2 * luft) * h.s, y1: oben + 0.7 * h.s }), y0: oben - 0.6 * h.s, of };
  }
  for (const k of kleines) if (nah(k)) yield { kind: 'kegel', x: k.x, z: k.z, r0: k.r / 2, r1: k.r / 2, y0: heightAt(k.x, k.z), y1: heightAt(k.x, k.z) + 4.4 };
  for (const p of w.people.list) if (p !== wer && p.visible && Math.hypot(p.x - x, p.z - z) < 12) yield { kind: 'kegel', x: p.x, z: p.z, r0: 0.34 * p.size, r1: 0.26 * p.size, y0: p.y, y1: p.y + 1.3 * p.size };
  for (const b of landWald()) if (b.kind !== 'streichholz' && b.kind !== 'muetzenholz' && nah(b)) yield { kind: 'kegel', x: b.x, z: b.z, r0: (1.25 + 0.3 * luft) * b.s, r1: 0.08 + 0.17 * luft, y0: heightAt(b.x, b.z) + 0.3 * b.s, y1: heightAt(b.x, b.z) + 4.9 * b.s };
}

/** Was die Szene ausmacht: das Gerät und die Leute daran, auch schon bevor sie da sind. Es wächst nur, damit das Bild beim Löschen still steht. */
function umfasst(w: World, b: Bei, leute: readonly Szene[]): void {
  const da = aufbau(w, b.holz), [m, c] = da, g = m ? { x: m[0], y: floorAt(...m) + 0.4, z: m[1] } : null;
  // Kommt ein anderes Mittel, fängt sie neu an.
  if (g && (b.gerät?.x !== g.x || b.gerät.z !== g.z)) b.weit = b.weit.map(() => b.soll);
  b.gerät = g;
  b.platz = c ? { x: c[0], y: floorAt(...c), z: c[1] } : null;
  if (b.platz) b.soll = b.platz;
  const chef = g && leute.find((q) => !q.mittel && (q.tat === 'rennt' || q.tat === 'löscht'))?.wer, hier = chef && (einsatz(w).get(chef)?.pts.at(-1) ?? [chef.x, chef.z] as const);
  b.warte = hier ? { x: hier[0], y: floorAt(...hier) + 1.05 * chef.size, z: hier[1] } : null;
  for (const [x, z] of g ? [...da, ...(hier ? [hier] : [])] : leute.filter(({ wer: p, mittel }) => mittel && Math.hypot(p.x - b.wer.x, p.z - b.wer.z) < DARAN).map(({ wer: p }) => [p.x, p.z] as const)) b.weit.forEach((q, i) => {
    const dx = Math.sin((i * TAU) / RUNDUM), dz = Math.cos((i * TAU) / RUNDUM);
    if ((x - q.x) * dx + (z - q.z) * dz > -LUFT / 2) b.weit[i] = { x: x + dx * LUFT, y: floorAt(x, z) - LUFT / 2, z: z + dz * LUFT };
  });
}

/** Führt nach, was beim Einsatz `b` geschieht. true: Hier ist alles gezeigt. */
function verfolgt(w: World, b: Bei, dt: number, hoch: boolean, sicht: Sicht): boolean {
  const e = einsätze(w).find((q) => q.holz === b.holz), l = lage(w, b.holz), h = hölzer()[b.holz]!, aus = l.stufe !== 3;
  if (e) {
    const da = e.leute.find((q) => q.wer === b.wer), v = vorn(e);
    // Der Blick wechselt nur zu jemandem, der mehr zu tun hat. Sonst bleibt er bei ihm.
    if (!da || rang(v) > rang(da)) b.wer = v.wer;
    b.kämpft ||= rang(v) > 0;
    b.allein = Infinity;
    if (!aus) umfasst(w, b, e.leute);
    const { gesehen: g } = stand(w), leute = e.leute.map((q) => q.wer), mittel = womit(e);
    if (mittel && g.mittel[0] !== mittel) g.mittel = [mittel, ...g.mittel.filter((m) => m !== mittel)];
    g.leute = [...leute, ...g.leute.filter((p) => !leute.includes(p))].slice(0, GESICHTER);
  } else b.allein = Math.min(b.allein, w.time);
  const p = b.wer;
  if (b.kämpft && e && !b.platz && Math.hypot(p.x - h.x, p.z - h.z) < NAH && Math.hypot(p.x - b.soll.x, p.z - b.soll.z) > RUHIG) b.soll = { x: p.x, y: p.y, z: p.z };
  // Wächst sie, geht das Bild gleich mit, sonst wäre sie oben abgeschnitten. Sinkt sie nur etwas, bleibt es stehen.
  const oben = zipfel(w, b.holz);
  if (!aus && (oben > b.spitze + 0.1 || oben < b.spitze - 1.2)) b.spitze = oben;
  b.ist = { x: damp(b.ist.x, b.soll.x, 1.2, dt), y: damp(b.ist.y, b.soll.y, 1.2, dt), z: damp(b.ist.z, b.soll.z, 1.2, dt) };
  // Danach zählt nur noch er mit seiner Laterne, wenn man ihn dabei gut sieht. Sonst bleibt der Blick beim schwarzen Kopf, und es geht weiter.
  if (aus && l.aus > KOPFBILD && b.funke === null) {
    const q = e?.leute.find((o) => o.tat === 'holt' && !o.mittel), [x, z] = q ? einsatz(w).get(q.wer)?.pts.at(-1) ?? [q.wer.x, q.wer.z] : [0, 0], da = { x, y: floorAt(x, z), z };
    b.funke = !!q && sicht(motiv(w, { ...b, wer: q.wer, soll: da, weit: [], platz: null, gerät: null, warte: null }, hoch)) >= GENUG;
    if (b.funke) (b.wer = q!.wer), (b.soll = da);
  }
  if (b.funke) b.weit = b.weit.map(() => b.soll), (b.gerät = b.platz = b.warte = null);
  b.rund = b.rund.map((q, i) => { const z = b.weit[i]!; return { x: damp(q.x, z.x, 1.2, dt), y: damp(q.y, z.y, 1.2, dt), z: damp(q.z, z.z, 1.2, dt) }; });
  b.oben = damp(b.oben, b.spitze, b.spitze > b.oben ? 3 : 1.2, dt);
  b.flamme = damp(b.flamme, b.funke ? 0 : 1, 1, dt);
  const zuEnde = aus ? l.aus > HÖCHSTENS || b.funke === false || (l.aus > KOPFBILD * 2 && !e?.leute.some((q) => q.tat === 'holt' || q.tat === 'mützt')) : w.time - b.allein > ALLEIN;
  if (zuEnde) b.fertig = Math.min(b.fertig, w.time);
  return zuEnde;
}
/** Der Blick auf den Wald nach `t` Sekunden, mit dem, worauf es dann ankommt */
export function überWald(w: World, t: number, hoch: boolean, sicht: Sicht = () => 1): View & { readonly motiv?: Motiv } {
  const s = stand(w), [x, , z] = WACHE;
  if (t === 0) s.bei = null, (s.ganz = w.time);
  const dt = s.bei ? Math.min(0.1, w.time - s.bei.zeit) : 0;
  if (s.bei ? verfolgt(w, s.bei, dt, hoch, sicht) : w.time - s.ganz > GANZES) {
    const neu = nächster(brennt(w), s.bei?.holz ?? null, s.gesehen, w.time - (s.bei?.fertig ?? s.ganz + GANZES), sieht(w, hoch, sicht));
    if (neu) s.bei = kommtAn(w, neu);
    else if (s.bei && w.time - s.bei.fertig > WARTET) s.bei = null, (s.ganz = w.time);
  }
  const { bei: b } = s;
  if (!b) return { x: x + 26, y: 5, z: z + 6, yaw: 0.25, pitch: 0.36, dist: hoch ? 190 : 140 };
  b.zeit = w.time;
  const h = hölzer()[b.holz]!;
  return { x: h.x, y: h.y + 1, z: h.z, yaw: 0.3, pitch: 0.4, dist: 14, motiv: motiv(w, b, hoch) };
}

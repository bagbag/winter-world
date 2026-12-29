import { clamp, damp, lerp, smooth } from '../core/math.ts';
import { pose, type XZ } from '../core/path.ts';
import { perWorld } from '../core/per-world.ts';
import { stürmt } from '../regions/streichholzwald/ablauf.ts';
import { GESELLE, LEHRLING, fertigung, gibtHer } from '../regions/streichholzwald/saegewerk/fertigung.ts';
import { floorAt } from '../world/layout.ts';
import { ALTHOLZ, SCHACHTEL } from '../regions/streichholzwald/land/lage.ts';
import { ring, ringGates } from '../world/table/network.ts';
import { KOPF, hölzer } from '../world/wald.ts';
import { ALTE, FALSCH, FUSS, GELENK, GLIED, GRIFF, KRAN, LEINE, MITTE, SPITZE, hinten, hub, luft, platzFür, richtung, type Platz, vonHier, zurStrecke, umAlles } from './holzplatz.ts';
import { einsatz, holtHeraus, zuFuß, type Szene, type Vorher } from './loeschke.ts';
import { KÜHL } from './loeschen/eistee.ts';
import { begehbar, laufen, wegZu, zelle, type Lauf } from './loeschen/wege.ts';
import { GRIFFE, STÜTZE, WEG, aufgelegt, fußBei, gerollt, getragen, hinüber, lässtHoch, punkt, stange, verstaut, wippeFür, wippt, type Wippe, type Zeug } from './holzwippe.ts';
import { altholzTakt, wirftAb } from './altholz.ts';
import type { Person, Pose } from './people.ts';
import { brände, ersatz, lage, naht, stehtNeu, sägtAb } from './streichholz.ts';
import type { World } from './world.ts';

/*
 * Wo ein Streichholz abgebrannt ist, kommt ein neues hin. Ein Trupp zieht das neue Holz und einen kleinen Kran in den Wald, sägt den Rest ab, zieht
 * die Wurzel heraus wie einen Zahn und stellt das neue Holz mit der Wäscheklammer ins Loch. Der Trupp behält seine Arbeit: Fällt jemand aus, springt
 * ein anderer ein und macht dort weiter. Solange es brennt, ruht alles; nur was an der Klammer hängt, stellen sie noch hin.
 * Jedes Stück Holz hat hier jederzeit etwas, das es hält. Gespeichert wird nichts davon.
 */
const ERNA = 'Sägemeisterin Erna Span', HASPEL = 'Kranführerin Haspel', LÖSCHKE = 'Brandwart Löschke';
/** Höchstens so viele Trupps mit so vielen Leuten. Ist mehr zu tun, dauert es eben länger. Unter `WENIG` Hölzern reicht einer. */
const TRUPPS = 3, LEUTE = 4, WENIG = 4;
export const FUHRE = 12;
/** So viele Hölzer schaffen sie dann höchstens in einem Halt, und so weit liegen sie höchstens auseinander. */
const HALT = 5, NEBENAN = 12;
/** Ab so vielen Hölzern muss es schneller gehen: Dann helfen auch Nachbarn, zwei gehen immer schon zum nächsten voraus, und jeder Handgriff sitzt. */
const VIELE = 10, FLINK = 0.44;
/** So lange rütteln die zwei, die vorausgehen, an einem Stummel. */
const RÜTTELT = 2.6;
/** Sekunden nach dem letzten Feuer, bis es losgeht. Angebranntes hat es nicht eilig. */
const VERSCHNAUFT = 6, OHNE_EILE = 45, WARTET = 90;
/** Ab so viel Rest hält die Klammer das alte Holz schon beim Sägen fest. Was kürzer ist, kippt in den Schnee. */
const HOCH = 0.3;
/** So hoch über dem Boden sägen sie. Darunter steckt die Wurzel. */
export const SCHNITT = 0.42;
/** So weit reicht die liegende Wurzel nach hinten und nach vorn. */
const WURZEL = [0.32, 0.46] as const;
/** Sekunden je Handgriff */
const DAUER = { klappt: 4.5, packtAlt: 3, sägt: 6, fällt: 1.3, legtAlt: 6.5, zieht: 6, packt: 2.6, falsch: 6.4, richtet: 5, schwenkt: 3, senkt: 3, schief: 5, stampft: 3, prüft: 3, faltet: 3.6, häuft: 5, rollt: 4, legtAuf: 5, hebtNeu: 4.5, springt: 0.55, hängt: 7.5, wippt: 1.9, gerade: 3, räumt: 9 } as const;
type Handgriff = keyof typeof DAUER;
type Phase = 'sammelt' | 'lädt' | 'spannt' | 'fährt' | 'heim' | 'stellt' | Handgriff;
/** Dann hängt etwas an der Klammer, oder sie haben es in den Händen. */
const HÄNGT: ReadonlySet<Phase> = new Set(['legtAlt', 'zieht', 'richtet', 'falsch', 'schwenkt', 'senkt', 'schief', 'legtAuf', 'hebtNeu', 'wippt', 'gerade', 'räumt']);

type Punkt = { x: number; y: number; z: number };
/** Ein Stück Holz: Der Punkt `an` darauf (in Holzmaß über dem Fuß) liegt bei x, y, z. `ry` zeigt zum Kopf, `steil` ist 0 im Liegen und π/2 im Stehen. */
export type Stück = Punkt & { readonly art: 'neu' | 'alt' | 'wurzel'; /** Für dieses Holz ist es, oder von diesem stammt es. */ i: number; readonly rest: number; an: number; ry: number; steil: number; /** Platz auf dem Schlitten, sonst -1 */ fach: number; /** Rest und Wurzel sind noch ein Stück. */ readonly ganz?: true };
/** Zwei, die vorausgehen: Sie rütteln den nächsten Stummel samt Wurzel los und tragen ihn auf den Schlitten, sobald der daneben hält. */
type Vorweg = { readonly i: number; phase: 'geht' | 'rüttelt' | 'wartet' | 'trägt'; t: number; readonly quer: number; /** Wohin beim Tragen zuerst der Kopf zeigt: weg vom Schlitten */ ab: number; weg: XZ[]; /** Hier lassen sie das Gespann vorbei. */ abseits: XZ[]; wem: string; /** Das Loch und der Platz davor sind frei. */ vorbei: boolean };
/** Zwei, die ein neues Holz zum Schlitten tragen */
type Träger = { stück: Stück | null; t: number; von: Punkt; platz: number };
type Reise = { readonly teile: readonly XZ[][]; k: number; lauf: Lauf; /** So viele Meter noch, bis der Übergang wieder frei ist */ tor: number };
type Rolle = { readonly vorher: Vorher & { readonly lift: number }; readonly script: Person['script']; readonly trupp: Trupp; reise: Reise | null; ziel: string; fertig: boolean; /** Kam er durchs Tor, geht er dort auch wieder hinaus. */ readonly tor: XZ | null; /** Seit wann er draußen ist, Infinity: noch da */ raus: number };
export type Trupp = {
  readonly nr: number; phase: Phase; t: number; leute: Person[]; /** noch aufzustellen, das nächste zuerst */ hölzer: number[]; stücke: Stück[]; /** Wo der Erste entlangkam */ spur: XZ[];
  /** Holz auf dem Schlitten: So weit schwingt es gerade, und so schnell */ schwenk: number; dreht: number; /** So weit hinter dem Ersten fährt der Kran. */ kran: number; platz: Platz | null;
  /** Zollstock aufgeklappt 0…1, wohin er zeigt und wo die Klammer hängt; `zu`: Sie hält fest. */ klapp: number; klammer: Punkt; von: Punkt; zu: boolean;
  /** Richtung der Säge und in die der Rest fällt */ quer: number; fällt: number; /** Hier stehen die zwei mit den Seilen, und hier wartet die Vierte. */ seile: readonly XZ[]; /** Und hier stampfen sie. */ tritte: readonly XZ[]; wache: XZ | null; /** Dorthin zeigt die Klammer, wenn das Holz steht, so weit ist sie gekippt, und so weit war sie es zu Beginn des Handgriffs. */ seite: number; kipp: number; kippte: number; /** So viele Leute gehören dazu. */ groß: number; panne: '' | 'falsch' | 'schief' | 'leicht'; /** Hier geht es mit der Wippe, der Kran bleibt gefaltet. */ wippe: Wippe | null; /** So weit ist es dafür vom Schlitten bis zum Loch, und so weit ist die Rolle schon gerollt. */ weit: number; rollt: number; schub: number; kurbelt: boolean; /** Es ist nur ein neues Holz auf dem Schlitten. */ einzeln: boolean; /** Es ist viel zu tun. */ eilig: boolean; /** Halbe Länge des längsten alten Stücks an diesem Platz */ lang: number; vor: Vorweg | null; träger: Träger[]; k: number; rast: number; /** So lange stehen sie im Hof noch still, während die Stummel vom Schlitten hüpfen. */ lädtAb: number; /** Was sie vom selben Halt aus auch noch schaffen, der Reihe nach */ halt: { readonly i: number; readonly platz: Platz }[];
};
type Stand = { zeit: number; /** Ob es in diesem Schritt brennt; wann zuletzt Arbeit verteilt wurde */ feuer: boolean; verteilt: number; trupps: Trupp[]; wer: Map<Person, Rolle>; ruhig: number; /** Dann liegt an der Schachtel das nächste Holz bereit. */ bereit: number; /** Wer an der Schachtel ansteht, der Reihe nach */ reihe: Träger[]; /** Dieses Gespann rangiert gerade im Hof. Die anderen warten so lange. */ rangiert: Trupp | null; /** So viele Hölzer waren schon dran, so viele davon mit der Wippe, und ob das letzte eines davon war */ dran: number; gewippt: number; zuletzt: boolean };
/** So lange rutscht ein Holz aus der Schachtel. */
const RUTSCHT = 1.6;
const stand = perWorld('sim:holztausch', (): Stand => ({ zeit: -1, feuer: false, verteilt: -1, trupps: [], wer: new Map(), ruhig: -1e3, bereit: -1e3, reihe: [], rangiert: null, dran: 0, gewippt: 0, zuletzt: false }));
export const trupps = (w: World): readonly Trupp[] => stand(w).trupps;
/** Wie weit das nächste Holz aus der großen Schachtel gerutscht ist. 1: Es liegt bereit. */
export const rutscht = (w: World): number => clamp(1 - (stand(w).bereit - w.time) / RUTSCHT);
export const tauscher = (w: World): ReadonlyMap<Person, unknown> => stand(w).wer;

/* ----------------------------------------------------------------- Orte */
/** Hinter dem Werk stehen die drei Gespanne nebeneinander, Blick nach Osten. Hier steht der Erste an der Leine. */
const HOF: readonly XZ[] = [[-235.4, 23.6], [-235.4, 26.8], [-235.4, 30]];
export const hof = (nr: number): readonly XZ[] => { const [x, z] = HOF[nr]!; return [[x - 17, z], [x, z]]; };
/** Die Hölzer aus der Schachtel sind so groß wie die meisten im Wald. */
export const GROSS = 1.26;
/** Hier liegt das nächste Holz bereit, das aus der großen Schachtel gerutscht ist: Mitte des Holzes, Kopf nach Westen wie auf dem Schlitten */
export const LAGER: XZ = [-240.2, 20.8];
const bereit = (): Punkt => ({ x: LAGER[0], y: floorAt(...LAGER) + 0.62, z: LAGER[1] });
/** Hier sind sie südlich an allen Gespannen vorbei. */
const NACH: XZ = [-252, 33.8];
/** So schnell dreht sich die Ladung höchstens, in rad je Sekunde. */
const DREHT = 1.5;
const TOR = ringGates.findIndex((g) => Math.hypot(g.x + 182, g.z + 41.2) < 2), NORD: XZ = [-181.8, -37], SÜD: XZ = [-182.4, -45.6];
/** Auf welcher Seite des Gleises: Das Vorzeichen allein sagt nichts, der Vergleich mit dem Werk schon. */
const seite = (x: number, z: number): number => { const o = ring.at(ring.nearest(x, z).s, pose()); return Math.sign((x - o.x) * o.dz - (z - o.z) * o.dx); };
const jenseits = (x: number, z: number): boolean => seite(x, z) !== (drüberhalb ??= seite(...HOF[0]!));
let drüberhalb: number | null = null;
const drüber = new Map<number, boolean>();
/** Steht dieses Holz jenseits des Gleises? Hölzer wandern nicht, einmal nachsehen reicht. */
const holzDrüben = (i: number): boolean => { let j = drüber.get(i); if (j === undefined) { const h = hölzer()[i]!; drüber.set(i, (j = jenseits(h.x, h.z))); } return j; };

/* ----------------------------------------------------------------- Wege */
/** `wegZu` sieht sich nur ein Stück weit um. Ist es weiter, fragt er unterwegs noch einmal. */
function weg(x: number, z: number, ziel: XZ, nah: number): XZ[] {
  const out: XZ[] = [[x, z]];
  for (let n = 0; n < 6 && Math.hypot(x - ziel[0], z - ziel[1]) > nah; n++) {
    const l = wegZu(x, z, ziel, nah), e = l.at(-1);
    if (!e) break;
    out.push(...l);
    [x, z] = e;
  }
  // Kommt er wieder dort vorbei, wo er schon war, lässt er den Abstecher weg. Ein Gespann kann nicht auf der Stelle kehrt machen.
  for (let n = 0; n < out.length; n++) {
    const wieder = out.findLastIndex((q) => Math.hypot(q[0] - out[n]![0], q[1] - out[n]![1]) < 1.6);
    if (wieder > n + 1) out.splice(n + 1, wieder - n - 1);
  }
  return umAlles(out).slice(1);
}
function reise(p: { readonly x: number; readonly z: number }, ziel: XZ, nah: number, genau: boolean): Reise {
  const hier = jenseits(p.x, p.z), a = hier ? SÜD : NORD, b = hier ? NORD : SÜD;
  const letzt = (x: number, z: number): XZ[] => [...weg(x, z, ziel, nah), ...(genau ? [ziel] : [])];
  const teile = hier === jenseits(...ziel) ? [letzt(p.x, p.z)] : [[...weg(p.x, p.z, a, 1.3), a], [b], letzt(...b)];
  return { teile, k: 0, lauf: { pts: teile[0]!, i: 0 }, tor: 0 };
}
const schranke = (w: World) => w.gates[w.rail.crossings.length + TOR]!;
/** true: angekommen. `lang`: So viel kommt hinter ihm noch über das Gleis. */
function reist(w: World, p: Person, r: Reise, dt: number, tempo: number, lang = 1): boolean {
  const { x, z } = p, da = laufen(p, r.lauf, dt, tempo);
  if (r.tor > 0 && r.k !== 1 && (r.tor -= Math.hypot(p.x - x, p.z - z)) <= 0) schranke(w).peds--, (r.tor = 0);
  if (!da) return false;
  if (r.k + 1 >= r.teile.length) return true;
  if (r.k === 0) {
    const c = schranke(w);
    if (c.closed || c.bar > 0.1) return (p.pose = 'schau'), (p.note = 'wartet an der Schranke'), false;
    c.peds++;
    r.tor = lang;
  }
  r.lauf = { pts: r.teile[++r.k]!, i: 0 };
  return false;
}
/** Wer nicht weitergeht, gibt den Übergang wieder frei. */
const lässt = (w: World, r: Rolle): void => { if (r.reise && r.reise.tor > 0) schranke(w).peds--, (r.reise.tor = 0); r.reise = null; r.ziel = ''; };

/* ----------------------------------------------------------------- Leute */
/** Durch das südliche Waldtor kommen die Nachbarn, das ist am nächsten beim Werk. */
const TOR_SÜD: XZ = [-234.9, 76];
const fern = (p: Person): boolean => zelle(p.x, p.z) < 0;
/** Sie hält das Werk am Laufen: Wer den Hebel bedient, geht weder mit in den Wald noch löschen, auch nachts nicht. So ein Einsatz dauert oft bis in den Tag, und ohne sie steht die Säge. */
const amWerk = (p: Person): boolean => p.name === ERNA;
/** `weit`: Bei viel Arbeit kommen auch Nachbarn aus den Orten ringsum. Von überall nur ein paar, und niemand, den man gerade ansieht oder der irgendwo mitmacht: nur wer daheim ist oder unterwegs. Löschke und die Wirtin haben ihre eigene Arbeit. */
function beiHand(w: World, p: Person, weit: boolean): boolean {
  if (p.kind !== 'mensch' || p.name === LÖSCHKE || p.name === KÜHL || amWerk(p) || p.pet || stand(w).wer.has(p) || einsatz(w).has(p) || (p.inside && !p.home) || (fern(p) && !(weit && p.id % 3 && !p.day?.call && (p.inside || p.pose === 'geh') && (p.inside || Math.hypot(p.x - w.viewer.x, p.z - w.viewer.z) > 60)))) return false;
  // Wer am Tauchtopf steht, macht erst das fertig.
  if ((p.name === GESELLE || p.name === LEHRLING) && fertigung(w).phase !== 'ruht') return false;
  // Auf dem Kranpodest steht man etwas erhöht.
  return zuFuß(p.name === HASPEL && p.lift < 0.6 ? { ...p, lift: 0 } : p);
}
/** Am liebsten die vom Werk: Splint zieht, Spreißel und Haspel schieben den Kran, Haspel kurbelt. Wer sonst da ist, geht voraus. */
const WERK = [LEHRLING, GESELLE, HASPEL] as const;
function ergänzt(w: World, t: Trupp): void {
  const [x, z] = hinten(t.spur, LEINE);
  for (let n = 0; n < t.groß; n++) {
    if (t.leute.length > n) continue;
    // Wer noch auf dem Heimweg ist, zählt mit.
    if (stand(w).wer.size >= TRUPPS * LEUTE) return;
    const frei = w.people.list.filter((p) => beiHand(w, p, t.eilig));
    if (!frei.length) return;
    const wert = (p: Person): number => (fern(p) ? 100 + Math.hypot(p.x - x, p.z - z) / 100 : Math.hypot(p.x - x, p.z - z)) - (p.name === WERK[n] ? 3000 : 0) + (p.name !== WERK[n] && (WERK as readonly string[]).includes(p.name) ? 60 : 0);
    const p = frei.reduce((a, b) => (wert(b) < wert(a) ? b : a)), { lift } = p, tor = fern(p) ? TOR_SÜD : null, vorher = { ...holtHeraus(p), lift };
    if (tor) Object.assign(p, { x: tor[0] + (n - 1.5) * 1.1, z: tor[1], visible: true, inside: false, alpha: 0, fade: 2, speed: 0 });
    Object.assign(p, { greet: 0, lift: 0, hold: '', mood: 'froh' });
    stand(w).wer.set(p, { vorher, script: p.script, trupp: t, reise: null, ziel: '', fertig: false, tor, raus: Infinity });
    t.leute.push(p);
  }
}
const zu = (p: Person, x: number, z: number): void => void (p.goal = Math.atan2(x - p.x, z - p.z));
/** Schickt ihn zu einer Stelle. true: Er ist dort. */
function geht(w: World, p: Person, name: string, ziel: XZ, dt: number, tempo: number, nah = 1.3, genau = true): boolean {
  const r = stand(w).wer.get(p)!;
  if (r.ziel !== name) lässt(w, r), (r.reise = reise(p, ziel, nah, genau)), (r.ziel = name);
  // Ist viel zu tun, geht auch keiner langsam.
  return reist(w, p, r.reise!, dt, r.trupp.eilig && !r.fertig ? Math.max(tempo, Math.min(5, tempo * 1.5)) : tempo);
}
/** So weit links der Mitte liegen sie: Bei einer vollen Fuhre sind es drei nebeneinander. */
const links = (t: Trupp): number => (t.eilig ? 0.4 : 0);
/** Von hier bis hier liegen neue Hölzer auf dem Schlitten: erst der Fuß, dann der Kopf. */
function bahn(t: Trupp): readonly [XZ, XZ] | null {
  const da = t.stücke.filter((q) => q.art === 'neu' && q.fach >= 0);
  if (!da.length) return null;
  const [x, z] = hinten(t.spur, LEINE), ry = t.platz && t.phase !== 'stellt' ? t.platz.ry : richtung(t.spur, LEINE) + t.schwenk, hoch = Math.max(...da.map((q) => hölzer()[q.i]!.hoch)), q = links(t), vom = (weit: number): XZ => [x + Math.sin(ry) * weit * hoch + Math.cos(ry) * q, z + Math.cos(ry) * weit * hoch - Math.sin(ry) * q];
  return [vom(MITTE - FUSS), vom(MITTE - SPITZE - 0.3)];
}
/** Hier rechts auf dem Schlitten liegen die alten Hölzer, wenn er bei x, z steht und nach `ry` zeigt. */
function alte(t: Trupp, x: number, z: number, ry: number): readonly [XZ, XZ] {
  const lang = t.lang, sx = Math.sin(ry), sz = Math.cos(ry), mx = x - sz * ALTE - sx * 0.78, mz = z + sx * ALTE - sz * 0.78;
  return [[mx + sx * lang, mz + sz * lang], [mx - sx * lang, mz - sz * lang]];
}
/** So weit um die Mitte der großen Schachtel im Hof steht niemand. Die Ecken liegen etwas weiter draußen. */
const inSchachtel = (x: number, z: number): boolean => Math.abs(x - SCHACHTEL.x) < 6.4 && Math.abs(z - SCHACHTEL.z) < 1.25;
const ECKEN: readonly XZ[] = [-1, 1].flatMap((a) => [-1, 1].map((b): XZ => [SCHACHTEL.x + a * 6.55, SCHACHTEL.z + b * 1.5]));
/** Wie `geht`, aber um das Holz auf dem Schlitten herum: Es liegt in Kopfhöhe, und `wegZu` weiß nichts davon. */
function gehtUm(w: World, t: Trupp, p: Person, name: string, ziel: XZ, dt: number, tempo: number): boolean {
  const r = stand(w).wer.get(p)!, b = r.ziel === name ? null : bahn(t) ?? (t.stücke.length ? [hinten(t.spur, LEINE - 1.6), hinten(t.spur, LEINE + 1.6)] as const : null), rechts = alte(t, ...hinten(t.spur, LEINE), t.platz && t.phase !== 'stellt' ? t.platz.ry : richtung(t.spur, LEINE)), voll = t.stücke.some((q) => q.art !== 'neu' && q.fach >= 0);
  // Ist es weit, dann erst um das Holz herum und danach auf dem gewohnten Weg weiter.
  const fern = b && Math.hypot(ziel[0] - p.x, ziel[1] - p.z) >= 26 ? reise(p, ziel, 1.3, true) : null, [mx, mz] = hinten(t.spur, LEINE), ab = fern ? fern.teile[0]!.findIndex((q) => Math.hypot(q[0] - mx, q[1] - mz) > 9) : -1, zuerst = ab < 0 ? ziel : fern!.teile[0]![ab]!;
  if (b && !(fern && ab < 0)) {
    const [f, k] = b, l = Math.hypot(k[0] - f[0], k[1] - f[1]), vx = (k[0] - f[0]) / l, vz = (k[1] - f[1]) / l;
    // Vier Ecken, dazu vor dem Fuß und hinter dem Kopf, im Hof auch die Ecken der Schachtel
    const punkte: XZ[] = [[p.x, p.z], zuerst, ...([[f, -1], [k, 1]] as const).flatMap(([q, v]) => [-1.6, -1.2, 0, 1.2, 1.6].map((s): XZ => [q[0] + vx * v * (s ? 0.5 : 1.2) - vz * s, q[1] + vz * v * (s ? 0.5 : 1.2) + vx * s])), ...(Math.hypot(mx - SCHACHTEL.x, mz - SCHACHTEL.z) < 20 ? ECKEN : [])];
    // Wer schon nah daran steht, soll zuerst davon weg.
    const kosten = (q: XZ, o: XZ): number => { let eng = 0; for (let n = 1; n <= 10; n++) { const x = lerp(q[0], o[0], n / 10), z = lerp(q[1], o[1], n / 10); eng += Math.max(0, 0.9 - zurStrecke(x, z, f, k)) + (voll ? Math.max(0, 0.8 - zurStrecke(x, z, ...rechts)) : 0) + (inSchachtel(x, z) ? 1 : 0); } const d = Math.hypot(q[0] - o[0], q[1] - o[1]); return d + eng * d * 2 + (luft(q, o) < 0.3 ? 14 : 0); };
    const teuer = punkte.map(() => Infinity), von = punkte.map(() => 0), offen = new Set(punkte.keys());
    teuer[0] = 0;
    while (offen.size) {
      const n = [...offen].reduce((x, y) => (teuer[y]! < teuer[x]! ? y : x));
      offen.delete(n);
      if (n === 1) break;
      for (const m of offen) { const d = teuer[n]! + kosten(punkte[n]!, punkte[m]!); if (d < teuer[m]!) (teuer[m] = d), (von[m] = n); }
    }
    const pts: XZ[] = [];
    for (let n = 1; n; n = von[n]!) pts.unshift(punkte[n]!);
    lässt(w, r);
    if (fern) pts.push(...fern.teile[0]!.slice(ab + 1));
    r.reise = { teile: [pts, ...(fern?.teile.slice(1) ?? [])], k: 0, lauf: { pts, i: 0 }, tor: 0 };
    r.ziel = name;
  }
  return geht(w, p, name, ziel, dt, tempo);
}
/** Je weiter er es hat, desto flotter */
const flott = (p: Person, x: number, z: number): number => clamp(Math.hypot(p.x - x, p.z - z) / 5, 3, 8);
/** Zurück zu dem, was er vorher tat, genau so, wie es war */
function heim(w: World, p: Person, r: Rolle, dt: number): void {
  if (r.raus < Infinity) {
    // Draußen vor dem Tor ist er aus dem Blick und wieder dort, wo er war.
    if (w.time - r.raus < 0.6) return;
    Object.assign(p, r.vorher, { alpha: 0, fade: 2, speed: 0 });
    return void stand(w).wer.delete(p);
  }
  const { x, z, inside } = r.vorher, ort: XZ = r.tor ?? (inside && p.home ? p.home.door : [x, z]);
  p.note = 'geht zurück und hat noch Späne am Ärmel';
  if (!geht(w, p, 'heim', ort, dt, 3)) return;
  if (r.tor) return void Object.assign(p, { visible: false, fade: 2, speed: 0 }), void (r.raus = w.time);
  Object.assign(p, r.vorher, { speed: 0 });
  stand(w).wer.delete(p);
}

/* ----------------------------------------------------------------- Arbeit verteilen */
type Offen = { readonly i: number; readonly eilig: boolean };
function offen(w: World): Offen[] {
  const s = stand(w), vergeben = new Set(s.trupps.flatMap((t) => t.hölzer)), l = [...ersatz(w)].filter((e) => !vergeben.has(e.i)).map((e) => ({ i: e.i, eilig: e.stummel || e.platz !== 'holz' }));
  return s.trupps.length || l.some((e) => e.eilig) || w.time - s.ruhig > OHNE_EILE ? l : [];
}
/** So weit ist es ungefähr. Übers Gleis geht es nur an einer Stelle. */
const weit = (i: number, k: number): number => { const a = hölzer()[i]!, b = hölzer()[k]!; return holzDrüben(i) === holzDrüben(k) ? Math.hypot(a.x - b.x, a.z - b.z) : Math.hypot(a.x - NORD[0], a.z - NORD[1]) + Math.hypot(b.x - NORD[0], b.z - NORD[1]); };
const vomHof = (i: number): number => { const h = hölzer()[i]!, [x, z] = HOF[0]!; return holzDrüben(i) ? Math.hypot(h.x - NORD[0], h.z - NORD[1]) + Math.hypot(x - NORD[0], z - NORD[1]) : Math.hypot(h.x - x, h.z - z); };
/** Fasst zusammen, was beieinander steht: Erst fährt jeder Platz für sich, dann werden die Fahrten verbunden, die zusammen am meisten Weg sparen. */
function fahrten(l: readonly number[], viele: number): number[][] {
  const wo = new Map(l.map((i) => [i, [i]])), spart: (readonly [number, number, number])[] = [];
  l.forEach((i, n) => { for (const k of l.slice(n + 1)) spart.push([vomHof(i) + vomHof(k) - weit(i, k), i, k]); });
  for (const [, i, k] of spart.sort((a, b) => b[0] - a[0])) {
    const a = wo.get(i)!, b = wo.get(k)!;
    // Verbinden kann man nur an den Enden.
    if (a === b || a.length + b.length > viele || (a[0] !== i && a.at(-1) !== i) || (b[0] !== k && b.at(-1) !== k)) continue;
    const neu = [...(a.at(-1) === i ? a : [...a].reverse()), ...(b[0] === k ? b : [...b].reverse())];
    for (const q of neu) wo.set(q, neu);
  }
  return [...new Set(wo.values())];
}
/** Stummel zuerst, dann immer das nächste. Übers Gleis nur, wenn es sein muss. */
function sucht(w: World, viele: number): number[] {
  const l = offen(w), h = hölzer(), out: number[] = [];
  let [x, z] = HOF[0]!, da = false;
  const stummel = l.filter((e) => e.eilig).map((e) => e.i);
  if (stummel.length > viele) {
    // Die längste Fahrt zuerst, dann werden am Ende alle ungefähr zugleich fertig.
    const lang = (q: readonly number[]): number => q.reduce((d, i, n) => d + 30 + (n ? weit(i, q[n - 1]!) : vomHof(i)), vomHof(q.at(-1)!));
    const q = fahrten(stummel, viele).reduce((a, b) => (lang(b) > lang(a) ? b : a)), fahrt = vomHof(q[0]!) <= vomHof(q.at(-1)!) ? q : [...q].reverse();
    // Voll wird der Schlitten immer: mit dem, was am Weg liegt.
    const dazu = stummel.filter((i) => !fahrt.includes(i)).map((i) => [i, Math.min(...fahrt.map((k) => weit(i, k)))] as const).sort((a, b) => a[1] - b[1]).slice(0, viele - fahrt.length);
    for (const [i] of dazu) { const n = fahrt.reduce((a, k, m) => (weit(i, k) < weit(i, fahrt[a]!) ? m : a), 0); fahrt.splice(n + 1, 0, i); }
    return fahrt;
  }
  while (l.length && out.length < viele) {
    let best = 0, wert = Infinity;
    l.forEach((e, k) => { const q = h[e.i]!, d = Math.hypot(q.x - x, q.z - z) + (e.eilig ? 0 : 1000) + (holzDrüben(e.i) === da ? 0 : 200); if (d < wert) [best, wert] = [k, d]; });
    const { i } = l.splice(best, 1)[0]!;
    out.push(i);
    ({ x, z } = h[i]!);
    da = holzDrüben(i);
  }
  return out;
}
/** So viele Hölzer kommen auf eine Fuhre: Bei wenig Arbeit alle auf einmal, sonst teilen sich die Trupps die Arbeit. */
const fuhre = (alles: number, trupps: number): number => Math.min(alles < VIELE ? 5 : FUHRE, Math.ceil(alles / trupps));
const nächste = (w: World, t: Trupp): number => (t.eilig ? Math.min(FUHRE, Math.ceil(offen(w).length / stand(w).trupps.length)) : 5);
/** Im Hof, vor der nächsten Fuhre: Ist es inzwischen viel geworden, helfen alle zusammen. Unterwegs ändert sich daran nichts. */
function schautNach(w: World, t: Trupp): void {
  const s = stand(w);
  t.eilig ||= offen(w).length + s.trupps.reduce((a, q) => a + q.hölzer.length, 0) >= VIELE;
  if (t.eilig) t.groß = Math.max(t.groß, clamp(Math.floor((TRUPPS * LEUTE) / Math.max(1, s.trupps.length)), 3, LEUTE));
}
function verteilt(w: World): void {
  const s = stand(w), n = offen(w).length;
  if (!n || (!s.trupps.length && stürmt(w))) return;
  const alles = n + s.trupps.reduce((a, t) => a + t.hölzer.length, 0), sollen = alles < WENIG ? 1 : Math.min(TRUPPS, Math.ceil(alles / 3));
  if (s.trupps.length >= sollen) return;
  const frei = w.people.list.filter((p) => beiHand(w, p, alles >= VIELE));
  // Für den ersten Trupp wartet man auf die beiden vom Werk, aber nicht ewig. Und zu zweit fängt niemand an.
  if (frei.length < 3 || s.wer.size > (TRUPPS - 1) * LEUTE || (!s.trupps.length && alles < VIELE && w.time - s.ruhig < WARTET && ![GESELLE, LEHRLING].every((q) => frei.some((p) => p.name === q)))) return;
  const nr = HOF.findIndex((_, k) => !s.trupps.some((t) => t.nr === k)), leer: Punkt = { x: 0, y: 0, z: 0 };
  const t: Trupp = { nr, phase: 'sammelt', t: 0, leute: [], hölzer: [], stücke: [], spur: [...hof(nr)], schwenk: 0, dreht: 0, kran: KRAN, platz: null, klapp: 0, klammer: { ...leer }, von: leer, zu: false, quer: 0, fällt: 0, seile: [], tritte: [], wache: null, seite: 0, kipp: 0, kippte: 0, groß: LEUTE, panne: '', wippe: null, weit: 0, rollt: 0, schub: 0, kurbelt: false, einzeln: true, eilig: alles >= VIELE, lang: 1.4, vor: null, träger: [], k: 0, rast: 0, lädtAb: 0, halt: [] };
  // Reichen die Leute nicht für alle zu viert, sind es lieber drei Trupps zu dritt.
  t.groß = clamp(Math.floor((frei.length + s.trupps.reduce((a, q) => a + q.leute.length, 0)) / sollen), 3, LEUTE);
  t.hölzer = sucht(w, fuhre(alles, sollen));
  s.trupps.push(t);
  ergänzt(w, t);
}

/* ----------------------------------------------------------------- Das Gespann */
/** So liegt die Ladung: Die beiden Balken drehen sich auf dem Schlitten mit ihr. */
export const ladung = (t: Trupp): number => (t.platz && t.phase !== 'stellt' ? t.platz.ry : richtung(t.spur, LEINE) + t.schwenk);
/** Was im Wald gerade im Weg steht: je Trupp die Ladung der Länge nach und der Kran, dazu der Streifen der Wippe von den Leuten am Seil bis zum liegenden Kopf, und wo das Holz herübergetragen wird */
export const gespanne = (w: World): (readonly [XZ, XZ])[] => trupps(w).flatMap((t) => {
  const [x, z] = hinten(t.spur, LEINE), ry = ladung(t), a = Math.sin(ry) * SPITZE * 0.6, b = Math.cos(ry) * SPITZE * 0.6, k = hinten(t.spur, t.kran);
  const v = t.wippe, wippe = v ? ([[punkt(v, -3, 0), punkt(v, (SPITZE - FUSS) * hölzer()[v.i]!.hoch, 0)], [[x, z], punkt(v, WEG, 0)]] as const) : [];
  return [[[x - a, z - b], [x + a, z + b]], [k, k], ...wippe] as const;
});
/** Wo auf dem Holzschlitten ein Stück liegt: links die neuen, zu zweit oder zu dritt nebeneinander, rechts die alten. `an`: der gesuchte Punkt darauf */
function fach(t: Trupp, s: Stück, an: number): Punkt & { ry: number } {
  const nr = s.fach, [x, z] = hinten(t.spur, LEINE), h = hölzer()[s.i]!, vorn = ladung(t);
  let ry = vorn + Math.PI, quer = ALTE, y = 0.93, längs = 0, mitte = MITTE * h.hoch;
  if (s.art === 'neu') (quer = t.einzeln ? -0.22 : t.eilig ? -1.1 + (nr % 3) * 0.6 : -0.5 + (nr % 2) * 0.6), (y += Math.floor(nr / (t.eilig ? 3 : 2)) * 0.48);
  else {
    const davor = t.stücke.filter((q) => q.art !== 'neu' && q.fach >= 0 && q.fach < nr && !(q.ganz && q.art === 'wurzel')).sort((a, b) => a.fach - b.fach), mein = s.ganz && s.art === 'wurzel' ? t.stücke.find((q) => q.art === 'alt' && q.i === s.i)! : s;
    // Jedes liegt auf dem Balken oder auf dem, was unter ihm schon liegt. Ein Stummel liegt hinten, seine Wurzel vor ihm auf dem vorderen Balken; ist der Stummel zu lang dafür, liegt sie auf ihm.
    const liegen: { von: number; bis: number; y: number; dick: number }[] = [];
    let reste = 0;
    for (const q of [...davor, mein]) {
      const { hoch, s: breit } = hölzer()[q.i]!, dick = 0.23 * breit, halb = q.art === 'alt' ? ((KOPF * q.rest - (q.ganz ? FUSS : SCHNITT)) * hoch) / 2 : 0;
      if (q.art === 'alt') (längs = -0.78), (mitte = ((KOPF * q.rest + (q.ganz ? FUSS : SCHNITT)) * hoch) / 2), reste++;
      else (längs = liegen.some((o) => o.bis > 0.72 - WURZEL[0] * hoch) ? 0 : 0.72), (mitte = (SCHNITT * hoch) / 4);
      const [von, bis] = q.art === 'alt' ? [längs - halb, längs + halb] : [längs - WURZEL[0] * hoch, längs + WURZEL[1] * hoch];
      y = Math.max(0.66 + dick, ...liegen.filter((o) => o.bis > von && o.von < bis).map((o) => o.y + o.dick + dick));
      liegen.push({ von, bis, y, dick });
    }
    // Kopf an Fuß, dann stapeln sie sich dichter.
    if (mein.art === 'alt' && reste % 2 === 0) ry -= Math.PI;
  }
  const u = an * h.hoch - mitte;
  return { x: x - Math.cos(vorn) * quer + Math.sin(vorn) * längs + Math.sin(ry) * u, y: floorAt(x, z) + y + u * 0.08, z: z + Math.sin(vorn) * quer + Math.cos(vorn) * längs + Math.cos(ry) * u, ry };
}
/** So viele alte Stücke liegen schon oben. Ein ganzer Stummel zählt einmal. */
const oben = (t: Trupp): number => t.stücke.filter((q) => q.art !== 'neu' && q.fach >= 0 && !(q.ganz && q.art === 'wurzel')).length;
/** Alles, was auf dem Schlitten liegt, fährt mit. */
function liegt(t: Trupp): void {
  for (const s of t.stücke) if (s.fach >= 0) s.an = s.ganz ? SCHNITT : MITTE * (s.art === 'neu' ? 1 : 0.2), Object.assign(s, fach(t, s, s.an), { steil: 0.08 });
}
/** Dann gehen Zweite und Vierte voraus, und Erste und Dritte machen den Rest. */
const zuZweit = (t: Trupp): boolean => t.eilig && t.leute.length === LEUTE;
/** Das vorderste Holz steht schon. Jetzt wird nur noch geschaut und eingepackt. */
const steht = (t: Trupp): boolean => t.phase === 'prüft' || t.phase === 'faltet';
/** So lange dauert der Handgriff, der gerade dran ist. 0: Sie sind unterwegs. Ist viel zu tun, geht jeder flinker. */
export function dauer(t: Trupp): number {
  if (!(t.phase in DAUER)) return 0;
  const phase = t.phase as Handgriff;
  return DAUER[phase] * (phase === 'stampft' && t.halt.length ? 0.4 : !t.eilig ? 1 : phase === 'klappt' || phase === 'faltet' ? 0.4 : phase === 'falsch' ? 0.8 : FLINK) + ((phase === 'schwenkt' || phase === 'legtAlt') && t.platz?.oben ? (t.eilig ? 2.5 : 5) : 0) + (phase === 'legtAuf' || phase === 'hebtNeu' || phase === 'räumt' ? t.weit / 1.5 : phase === 'rollt' ? t.weit / 2.5 : 0);
}
/** Einer zieht vorn, zwei schieben hinten den Kran. */
function posten(t: Trupp, n: number): XZ {
  if (!n) return t.spur.at(-1)!;
  const [x, z] = hinten(t.spur, t.kran + 1.75), ry = richtung(t.spur, t.kran + 1.75), q = t.leute.length < 3 || zuZweit(t) ? 0 : n === 1 ? 0.4 : -0.4;
  return [x + Math.cos(ry) * q, z - Math.sin(ry) * q];
}
/** Das Gespann läuft genau in der Spur. Das Holz obenauf schwingt in den Kurven hinaus und dreht sich zwischen den Stämmen hindurch. */
function folgt(t: Trupp, dt: number): void {
  const [a] = t.leute, [lx, lz] = t.spur.at(-1)!, davor = richtung(t.spur, LEINE);
  // Das letzte Stück der Spur wächst mit ihm, sonst ruckte alles, was dranhängt.
  const [fx, fz] = t.spur.at(-2)!;
  if (Math.hypot(fx - lx, fz - lz) > 0.2) t.spur.push([a!.x, a!.z]);
  else t.spur[t.spur.length - 1] = [a!.x, a!.z];
  if (t.spur.length > 160) t.spur.splice(0, 40);
  t.rollt += Math.hypot(a!.x - lx, a!.z - lz);
  const ry = richtung(t.spur, LEINE), dreh = Math.atan2(Math.sin(ry - davor), Math.cos(ry - davor)), [x, z] = hinten(t.spur, LEINE), lieb = clamp(t.schwenk - dreh * 0.8, -0.6, 0.6);
  let ziel = lieb * 0.6, wert = -Infinity;
  if (t.stücke.length) for (let k = -7; k <= 7; k++) {
    const q = k * 0.12, vx = Math.sin(ry + q), vz = Math.cos(ry + q), v = Math.min(0.4, luft([x + vx * 3.6, z + vz * 3.6], [x - vx * 5.4, z - vz * 5.4])) * 4 - Math.abs(q) * 0.5 - Math.abs(q - lieb) * 0.5;
    if (v > wert) [ziel, wert] = [q, v];
  }
  const lag = davor + t.schwenk;
  if (t.phase === 'stellt') {
    // Auf dem letzten Stück dreht sich das Holz dorthin, wo es am Loch liegen soll.
    t.schwenk = damp(Math.atan2(Math.sin(t.schwenk - dreh), Math.cos(t.schwenk - dreh)), Math.atan2(Math.sin(t.platz!.ry - ry), Math.cos(t.platz!.ry - ry)), 2.5, dt);
    t.dreht = 0;
  } else {
  t.dreht += ((ziel - t.schwenk) * 22 - t.dreht * 6) * dt;
  // Beim Losfahren darf es noch so quer liegen, wie es am Loch lag. Und kehrt die Spur ganz eng um, dreht es sich danach in Ruhe hinterher.
  const mit = t.schwenk + t.dreht * dt - dreh * (Math.abs(dreh) > 0.3 ? 1 : 0.7), rund = Math.atan2(Math.sin(mit), Math.cos(mit)), quer = Math.max(0.9, Math.abs(t.schwenk), Math.abs(dreh) > 0.3 ? Math.abs(rund) : 0);
  t.schwenk = clamp(rund, -quer, quer);
  }
  // Schneller als so dreht sich nichts, das so lang ist.
  const um = ry + t.schwenk - lag, neu = lag + clamp(Math.atan2(Math.sin(um), Math.cos(um)), -DREHT * dt, DREHT * dt) - ry;
  t.schwenk = Math.atan2(Math.sin(neu), Math.cos(neu));
  t.leute.slice(1, 3).forEach((p, n) => {
    if (!n && zuZweit(t)) return;
    const [px, pz] = posten(t, n + 1), weit = Math.hypot(px - p.x, pz - p.z);
    p.speed = damp(p.speed, dt > 0 ? weit / dt : 0, 10, dt);
    if (weit > 0.004) zu(p, px, pz);
    [p.x, p.z] = [px, pz];
  });
  liegt(t);
}

/* ----------------------------------------------------------------- Am Kran */
const wo = (t: Trupp): { x: number; y: number; z: number } => { const [x, z] = hinten(t.spur, t.kran); return { x, y: floorAt(x, z), z }; };
/** So weit ist es vom Maul der Klammer bis zu ihrer Feder. Dort hängt sie am Seil. */
export const ARM = 1;
/** Mitte der Feder: Hängt die Klammer frei, ist sie über dem Maul. Hält sie ein Holz, kippt sie mit ihm, bis sie waagrecht daneben ist. */
export function feder(t: Trupp): Punkt {
  const q = Math.sin(t.kipp) * ARM;
  return { x: t.klammer.x + Math.sin(t.seite) * q, y: t.klammer.y + Math.cos(t.kipp) * ARM, z: t.klammer.z + Math.cos(t.seite) * q };
}
/** Spitze des Zollstocks: senkrecht über dem Seil, so hoch, wie er lang ist */
export function spitze(t: Trupp): Punkt {
  const k = wo(t), { x, z } = feder(t), d = Math.hypot(x - k.x, z - k.z), l = (t.platz?.glieder ?? 6) * GLIED;
  return { x, y: k.y + GELENK + Math.sqrt(Math.max(1, l * l - d * d)), z };
}
export const kranOrt = (t: Trupp): Punkt & { ry: number } => ({ ...wo(t), ry: richtung(t.spur, t.kran) });
/** Die Klammer fährt von dort, wo sie war, hierher: erst hoch, dann hinüber, dann hinunter. */
function fährt(t: Trupp, nach: Punkt, u: number, über = 0.9): void {
  t.kipp = lerp(t.kippte, 0, smooth(0.05, 0.4, u));
  const { von } = t, oben = Math.max(von.y, nach.y) + über, v = smooth(0.22, 0.78, u);
  Object.assign(t.klammer, { x: lerp(von.x, nach.x, v), z: lerp(von.z, nach.z, v), y: u < 0.5 ? lerp(von.y, oben, smooth(0, 0.4, u)) : lerp(oben, nach.y, smooth(0.6, 1, u)) });
}
/** Richtet ein Holz auf, das auf dem Schlitten liegt: Die Klammer geht senkrecht hoch, das untere Ende rutscht nach, vom Schlitten in den Schnee. `kurz`: vom Griff bis zu diesem Ende */
function richtet(s: Stück, kurz: number, boden: number, liegtY: number, u: number): void {
  s.steil = lerp(0.08, Math.PI / 2, smooth(0, 1, u));
  const weit = kurz * Math.cos(s.steil), auf = liegtY - boden - kurz * Math.sin(0.08);
  s.y = boden + auf * smooth(0.5, Math.min(kurz * 0.95, 2.4), weit) + kurz * Math.sin(s.steil);
}
/** Sie hält das Holz fest und kippt mit ihm. Die Wurzel packt sie von oben. */
const hält = (t: Trupp, s: Stück): void => { Object.assign(t.klammer, { x: s.x, y: s.y, z: s.z }); t.kipp = s.art === 'wurzel' ? 0 : s.steil; };

/* ----------------------------------------------------------------- Ein Schritt */
function wird(t: Trupp, phase: Phase): void {
  Object.assign(t, { phase, t: 0, schub: 0, k: 0 });
  t.von = { ...t.klammer };
  t.kippte = t.kipp;
}
/** Rechts liegen die alten Hölzer. Steht der Stummel links, hebt ihn der Kran hinüber, sonst müsste jemand durch das neue Holz. */
function drüben(t: Trupp, h: { readonly x: number; readonly z: number }): boolean {
  const [x, z] = hinten(t.spur, LEINE), ry = richtung(t.spur, LEINE);
  return (h.z - z) * Math.sin(ry) - (h.x - x) * Math.cos(ry) < 0.3;
}
/** Machen das die zwei, die vorausgehen? Dann braucht es keine Säge. */
const holenIhn = (w: World, t: Trupp, i: number): boolean => zuZweit(t) && (t.vor?.i === i || (!t.vor && lage(w, i).platz === 'holz' && lage(w, i).rest < HOCH));
/** Was nach diesem Handgriff kommt */
function danach(w: World, t: Trupp): Phase {
  const alt = t.stücke.some((s) => s.art === 'alt' && s.fach < 0 && s.i === t.hölzer[0]);
  switch (t.phase as Handgriff) {
    // Die beiden, die vorausgehen, holen den Stummel gerade von Hand heraus.
    case 'klappt': return holenIhn(w, t, t.hölzer[0]!) ? (t.panne === 'falsch' ? 'falsch' : 'packt') : lage(w, t.hölzer[0]!).platz !== 'holz' ? (t.panne === 'falsch' ? 'falsch' : t.stücke.some((s) => s.art === 'wurzel' && !s.ganz && s.fach < 0 && s.i === t.hölzer[0]) ? 'zieht' : 'packt') : lage(w, t.hölzer[0]!).rest >= (drüben(t, hölzer()[t.hölzer[0]!]!) ? 0.14 : HOCH) ? 'packtAlt' : 'sägt';
    case 'packtAlt': return 'sägt';
    case 'sägt': return alt && t.zu ? 'legtAlt' : 'fällt';
    case 'fällt': case 'legtAlt': return 'zieht';
    case 'zieht': return t.panne === 'falsch' ? 'falsch' : 'packt';
    case 'falsch': return 'packt';
    case 'packt': return 'richtet';
    case 'richtet': return 'schwenkt';
    case 'schwenkt': return 'senkt';
    case 'senkt': return t.panne === 'schief' ? 'schief' : 'stampft';
    case 'schief': return 'stampft';
    // Bei vielen schaut keiner lange. Das nächste wartet schon.
    case 'stampft': return t.wippe ? 'räumt' : t.halt.length ? 'klappt' : t.eilig ? 'faltet' : 'prüft';
    case 'prüft': return 'faltet';
    case 'faltet': case 'räumt': return 'spannt';
    case 'häuft': return 'rollt';
    case 'rollt': return 'legtAuf';
    case 'legtAuf': return 'hebtNeu';
    case 'hebtNeu': return 'springt';
    // Zu zweit sind sie zu leicht. Beim nächsten Mal nehmen sie mehr Anlauf.
    case 'springt': return t.panne === 'leicht' ? 'hängt' : 'wippt';
    case 'hängt': return 'wippt';
    case 'wippt': return 'gerade';
    case 'gerade': return 'stampft';
  }
}
const alle = (t: Trupp, pose: Pose, note: string, x: number, z: number): void => { for (const p of t.leute) (p.pose = pose), (p.note = note), (p.speed = 0), zu(p, x, z); };
function arbeitet(w: World, t: Trupp, dt: number, feuer: boolean): void {
  const s = stand(w), hier = t.leute.filter((p) => !einsatz(w).has(p));
  // Wen Löschke schon gerufen hat, der ist fort. Was an der Klammer hängt, schaffen die anderen auch ohne ihn.
  if (!hier.length || (hier.length < t.leute.length && !t.leute.some((p) => hältNoch(t, p)))) return;
  const [a, b, c, d] = hier as [Person, Person?, Person?, Person?], i = t.hölzer[0] ?? -1, h = hölzer()[i];
  t.kurbelt = false;
  if (t.wippe && t.phase !== 'stellt') return amWippe(w, t, t.wippe, dt, feuer);
  const paar = zuZweit(t) && b && d ? ([b, d] as const) : null;
  if (paar && t.phase !== 'sammelt' && t.phase !== 'lädt') vorarbeit(w, t, dt, paar, feuer);
  if (feuer && t.phase !== 'lädt' && !HÄNGT.has(t.phase) && !((s.wer.get(a)?.reise?.tor ?? 0) > 0)) return;
  switch (t.phase) {
    case 'sammelt': {
      const [x, z] = hinten(t.spur, LEINE), orte: XZ[] = [[LAGER[0] + 5.2, LAGER[1] + 0.4], [LAGER[0] - 7.4, LAGER[1] + 0.8], t.eilig ? [LAGER[0] + 5.8, LAGER[1] + 1.4] : [x - 6, z + 1.4], t.eilig ? [LAGER[0] - 8, LAGER[1] + 1.8] : [x + 2.4, z + 1.4]];
      if (!t.leute.map((p, n) => { p.note = 'ist unterwegs zum Werk. Ein Streichholz fehlt'; const da = geht(w, p, 'hof', orte[n]!, dt, flott(p, x, z)); if (da) (p.pose = 'schau'), zu(p, x, z); return da; }).slice(0, 2).every(Boolean)) return;
      if (!t.hölzer.length) t.hölzer = sucht(w, nächste(w, t));
      t.vor = null;
      t.träger = Array.from({ length: paar ? 2 : 1 }, () => ({ stück: null, t: 0, von: t.von, platz: -1 }));
      return wird(t, t.hölzer.length ? 'lädt' : 'heim');
    }
    case 'lädt': {
      // Je zwei tragen ein Holz nach dem anderen von der Schachtel auf den Schlitten.
      if (!t.k) t.einzeln = t.hölzer.length === 1;
      // Einer fasst am Fuß an, einer am Kopf. So steht keiner im Schlitten.
      const enden = (i: number, frei = 0): readonly [number, number] => { const { hoch } = hölzer()[i]!, g = lerp(Math.max(GROSS, hoch), hoch, frei); return [(MITTE - FUSS) * g + 0.4, -(SPITZE - MITTE) * g - 0.6]; };
      t.träger.forEach((q, nr) => {
        const zwei = nr ? [c ?? a, d ?? a] : [a, b ?? a];
        if (!q.stück) {
          if (feuer) return;
          // Wer schon wartet, ist vor den anderen dran.
          if (q.platz < 0 && t.k < t.hölzer.length) (q.platz = t.k++), (q.t = 0), s.reihe.push(q);
          if (q.platz < 0) return void zwei.forEach((p, n) => { const [x, z] = hinten(t.spur, LEINE); if (geht(w, p, 'fertig', [x + (n ? -8 : 6), z + 1.3], dt, 3.2)) p.pose = 'schau'; p.note = 'verschnauft. Aber nur kurz'; });
          const i = t.hölzer[t.hölzer.length - 1 - q.platz]!, von = bereit();
          // Wo der Trupp nicht mehr da ist, rücken die anderen auf.
          s.reihe = s.reihe.filter((o) => s.trupps.some((k) => k.phase === 'lädt' && k.träger.includes(o)));
          const vor = s.reihe.indexOf(q);
          const steht = zwei.map((p, n) => {
            p.note = 'holt ein neues Streichholz aus der großen Schachtel';
            const ort: XZ = [von.x + enden(i)[n]! + (n ? -1 : 1) * vor, von.z + (vor ? 0.3 : 0)], name = `lager${q.platz}/${vor}`, r = s.wer.get(p)!;
            // Zurück gehen sie weiter außen, da kommen ihnen die Nächsten entgegen.
            if (q.platz && !r.ziel.startsWith('lager') && p.z > von.z + 1.5) { lässt(w, r); const pts: XZ[] = [[p.x + (n ? -0.9 : 0.9), p.z - 0.6], [ort[0] + (n ? -0.9 : 0.9), ort[1] + 0.9], ort]; r.reise = { teile: [pts], k: 0, lauf: { pts, i: 0 }, tor: 0 }; r.ziel = name; }
            const da = geht(w, p, name, ort, dt, 3.2);
            if (da) (p.pose = 'arbeit'), zu(p, von.x, von.z);
            return da;
          }).every(Boolean);
          if (!steht || vor || (q.t += dt) < (t.eilig ? 0.2 : 0.4) || w.time < s.bereit) return;
          gibtHer(w);
          s.bereit = w.time + RUTSCHT + (t.eilig ? 0 : 0.5);
          w.emit('holztausch/rutscht', t.nr);
          q.stück = { art: 'neu', i, rest: 1, an: MITTE, ...von, ry: -Math.PI / 2, steil: 0, fach: -1 };
          t.stücke.push(q.stück);
          s.reihe.shift();
          q.von = von;
          q.t = 0;
          return;
        }
        const da = q.stück, ziel = fach(t, { ...da, fach: q.platz }, MITTE), lang = Math.hypot(ziel.x - q.von.x, ziel.z - q.von.z) / (t.eilig ? 3 : 1.5) + 1, u = Math.min(1, (q.t += dt) / lang), v = smooth(0.12, 0.88, u);
        Object.assign(da, { x: lerp(q.von.x, ziel.x, v), z: lerp(q.von.z, ziel.z, v), y: lerp(lerp(q.von.y, floorAt(da.x, da.z) + 0.82, smooth(0, 0.14, u)), ziel.y, smooth(0.7, 0.96, u)) });
        zwei.forEach((p, n) => { const px = da.x + enden(da.i, smooth(0.15, 0.4, u))[n]!, pz = da.z; p.speed = 1.4; const g = u < 0.14 ? 1 - Math.exp(-9 * dt) : 1; p.x += (px - p.x) * g; p.z += (pz - p.z) * g; p.pose = 'schieb'; zu(p, da.x, da.z); p.note = 'trägt ein neues Streichholz. Vorn heißt es links, hinten rechts'; });
        if (u < 1) return;
        da.fach = q.platz;
        Object.assign(q, { stück: null, platz: -1, t: 0 });
        w.emit('holztausch/legt', t.nr);
        for (const p of zwei) lässt(w, s.wer.get(p)!);
      });
      if (t.stücke.filter((q) => q.fach >= 0).length < t.hölzer.length) return;
      for (const p of t.leute) lässt(w, s.wer.get(p)!);
      return wird(t, 'spannt');
    }
    case 'spannt': {
      liegt(t);
      if (t.phase === 'spannt' && t.hölzer.length) { const noch = new Set([...ersatz(w)].map((e) => e.i)); t.hölzer = t.hölzer.filter((k) => noch.has(k)); }
      const da = t.leute.slice(0, 3).map((p, n) => { if (paar && n === 1) return true; p.note = n ? 'geht ans Gespann' : 'nimmt die Leine'; const [x, z] = posten(t, n), r = gehtUm(w, t, p, 'leine', [x, z], dt, 3.2); if (r) p.goal = richtung(t.spur, 1); return r; });
      if (d && !paar) vorweg(w, t, d, dt);
      if (!da.every(Boolean)) return;
      for (const p of paar ? [a, c!] : t.leute.slice(0, 3)) lässt(w, s.wer.get(p)!);
      t.platz = t.wache = null;
      return wird(t, t.hölzer.length ? 'fährt' : 'heim');
    }
    case 'stellt':
    case 'fährt':
    case 'heim': {
      const r = s.wer.get(a)!, fort = t.phase === 'heim', name = `${t.phase}${i}`, [hx, hz] = HOF[t.nr]!;
      if (r.ziel !== name) {
        lässt(w, r);
        // Heim geht es im Bogen, damit das Gespann wieder nach Osten steht.
        r.reise = t.phase === 'stellt' ? { teile: [[...t.platz!.pts]], k: 0, lauf: { pts: [...t.platz!.pts], i: 0 }, tor: 0 } : fort ? reise(a, [hx - 23, hz], 1.4, true) : reise(a, [h!.x, h!.z], 2.3, false);
        if (fort) (r.reise.teile.at(-1) as XZ[]).push([hx, hz]);
        // Geht es zurück, dann im Bogen und nicht am eigenen Holz entlang.
        const vomHof = t.phase === 'fährt' && Math.hypot(a.x - hx, a.z - hz) < 1.5;
        if (vomHof) {
          // Nebenan steht vielleicht noch ein beladener Schlitten. Darum erst vor, dann südlich um alle herum.
          const [ax, az] = NACH, süd = reise({ x: ax, z: az }, [h!.x, h!.z], 2.3, false), gleich = r.reise.teile[0]!.find((q) => Math.hypot(q[0] - a.x, q[1] - a.z) > 8);
          if (gleich && gleich[0] < hx + 3) (süd.teile[0] as XZ[]).unshift([hx + 4.6, hz], [hx + 6, hz + 1.6], [hx + 6, az - 1.5], [hx + 4.4, az], NACH), (r.reise = süd);
        }
        const [nx, nz] = r.reise.teile[0]!.find((q) => Math.hypot(q[0] - a.x, q[1] - a.z) > 1.5) ?? [a.x, a.z], ry = richtung(t.spur, 1.2), vx = Math.sin(ry), vz = Math.cos(ry), vor = (nx - a.x) * vx + (nz - a.z) * vz, quer = (nx - a.x) * vz - (nz - a.z) * vx;
        if (t.phase !== 'stellt' && !vomHof && vor < -Math.abs(quer) * 0.3) {
          // Gleich hier, sonst ein Stück weiter vorn; lieber zur Seite, auf der es weitergeht; notfalls enger oder weiter.
          const bogen = [0, 1.5, 3, 5, 7.5].flatMap((an) => [1, 0.75, 1.35].flatMap((r) => [quer < 0 ? -1 : 1, quer < 0 ? 1 : -1].map((q) => [...(an ? [[an / r, 0] as const] : []), [an / r + 1.6, 1.4] as const, [an / r + 0.6, 3] as const, [an / r - 2.4, 3.6] as const].map(([v, s]): XZ => [a.x + (vx * v + vz * s * q) * r, a.z + (vz * v - vx * s * q) * r]))))
            .find((l) => l.every((q, n) => begehbar(...q) && luft(n ? l[n - 1]! : q, q) > 0.5));
          if (bogen) { const [bx, bz] = bogen.at(-1)!, neu = fort ? reise({ x: bx, z: bz }, [hx - 23, hz], 1.4, true) : reise({ x: bx, z: bz }, [h!.x, h!.z], 2.3, false); if (fort) (neu.teile.at(-1) as XZ[]).push([hx, hz]); (neu.teile[0] as XZ[]).unshift(...bogen); r.reise = neu; }
        }
        r.ziel = name;
      }
      a.note = fort ? 'zieht alles heim. Leer fährt es viel braver' : t.hölzer.length > 1 ? 'zieht eine ganze Fuhre Streichhölzer in den Wald' : 'zieht ein neues Streichholz durch den Wald. Bitte ducken';
      // Im Hof ist es eng: immer nur ein Gespann.
      const [zx, zz] = HOF[1]!, imHof = Math.hypot(a.x - zx, a.z - zz) < 24;
      if (s.rangiert && (!s.trupps.includes(s.rangiert) || (s.rangiert === t && !imHof) || (s.rangiert.phase !== 'fährt' && s.rangiert.phase !== 'heim'))) s.rangiert = null;
      if (imHof && t.phase !== 'stellt' && !(s.rangiert ??= t, s.rangiert === t)) {
        for (const p of paar ? [a, c!] : [a, b, c]) if (p) (p.speed = 0), (p.pose = 'schau'), (p.note = 'lässt das andere Gespann vorbei');
        return;
      }
      // Neben dem Haufen steht der Schlitten kurz still, und das Alte hüpft herunter.
      if (fort && t.stücke.some((q) => q.art !== 'neu') && Math.abs(a.z - hz) < 1 && hinten(t.spur, LEINE)[0] > ALTHOLZ.x - 0.5) lädtAb(w, t);
      if (t.lädtAb > 0) {
        t.lädtAb -= dt;
        for (const p of paar ? [a, c!] : [a, b, c]) if (p) (p.speed = 0), (p.pose = p === a ? 'wink' : 'schau'), zu(p, ALTHOLZ.x, ALTHOLZ.z), (p.note = p === a ? 'zählt die alten Stummel ab. Hopp, hopp, vom Schlitten' : 'schaut den Stummeln nach. Heute noch werden sie Späne');
        return;
      }
      const voll = r.reise!.k === 1 && (schranke(w).closed || schranke(w).bar > 0.1) ? 5 : t.phase === 'stellt' ? (t.eilig ? 3.4 : 1.8) : (fort ? 3.8 : 3.2) * (t.eilig ? 1.7 : 1), da = reist(w, a, r.reise!, dt, voll, t.kran + 4);
      if (a.pose === 'geh') (a.pose = 'zieh'), (a.rush = false);
      if (t.platz) t.kran = damp(t.kran, t.platz.kran, 1.4, dt);
      folgt(t, dt);
      if (b && !paar) (b.pose = a.speed > 0.1 ? 'schieb' : 'steh'), (b.note = 'schiebt den Kran, mit Abstand zum roten Ende');
      if (c) (c.pose = a.speed > 0.1 ? 'schieb' : 'steh'), (c.note = 'schiebt den Kran. Er quietscht nur, wenn er gelobt wird');
      if (d && !paar) vorweg(w, t, d, dt);
      if (!da) return;
      if (t.phase !== 'stellt') lässt(w, r);
      if (t.phase === 'fährt') {
        const { platz, rest } = lage(w, i);
        // Kran und Wippe wechseln sich ab, wo beides geht. Die Wippe braucht mindestens drei Leute, Platz und einen Stummel, den man von Hand herausbekommt.
        const mit = !s.zuletzt && !t.eilig && t.leute.length > 2 && platz === 'holz' && rest < HOCH ? wippeFür(i, t.spur) : null;
        s.zuletzt = !!mit;
        t.wippe = mit?.wippe ?? null;
        const auch = t.eilig ? ringsum(w, t, i) : [];
        t.platz = mit?.platz ?? platzFür(i, t.spur, auch);
        t.lang = Math.max(1.4, ...[...t.stücke.filter((q) => q.art === 'alt'), ...(platz === 'holz' ? [{ i, rest }] : [])].map((q) => (KOPF * q.rest * hölzer()[q.i]!.hoch) / 2));
        // Vom selben Halt aus noch an die nächsten heran: Dann bleibt der Kran gleich stehen, so hoch, wie er für alle sein muss.
        if (auch.length) {
          const da = [...t.spur, ...t.platz.pts];
          t.halt = auch.flatMap((j) => { const q = vonHier(t.platz!, da, j); return q ? [{ i: j, platz: q }] : []; }).slice(0, Math.min(HALT, t.hölzer.length - t.hölzer.slice(1).filter((j) => angefasst(t, j)).length) - 1);
          const glieder = Math.max(t.platz.glieder, ...t.halt.map((q) => q.platz.glieder));
          t.platz = { ...t.platz, glieder };
          t.halt = t.halt.map((q) => ({ i: q.i, platz: { ...q.platz, glieder } }));
          const hier = t.halt.map((q) => q.i);
          tauschtEin(t, hier);
          // Was zuerst drankommt, liegt oben.
          for (const q of t.stücke) if (q.art === 'neu') q.fach = t.hölzer.length - 1 - t.hölzer.indexOf(q.i);
        }
        richtetEin(w, t, d);
        if (t.wippe) (t.panne = s.gewippt++ % 3 < 2 ? 'leicht' : ''), (t.wache = punkt(t.wippe, -4.2, -t.wippe.seite * 1.2));
        return wird(t, 'stellt');
      }
      if (t.phase === 'stellt') {
        const q = t.platz!.ry - richtung(t.spur, LEINE) - t.schwenk;
        if (Math.abs(Math.atan2(Math.sin(q), Math.cos(q))) > 0.03 || Math.abs(t.kran - t.platz!.kran) > 0.05) return;
        t.schwenk += Math.atan2(Math.sin(q), Math.cos(q));
        lässt(w, r);
        t.kran = t.platz!.kran;
        liegt(t);
        if (t.wippe) {
          const [x, z] = hinten(t.spur, LEINE), [lx, lz] = punkt(t.wippe, WEG + 2.5, 0);
          t.weit = Math.hypot(lx - x, lz - z);
          return wird(t, 'häuft');
        }
        const k = kranOrt(t), an = t.platz!.an, y = floorAt(...an);
        Object.assign(t.klammer, { x: lerp(k.x, an[0], 0.7), z: lerp(k.z, an[1], 0.7), y: y + 3.4 });
        t.seite = t.platz!.ry;
        return wird(t, 'klappt');
      }
      lädtAb(w, t);
      t.lädtAb = 0;
      t.stücke = [];
      t.spur = [...hof(t.nr)];
      t.kran = KRAN;
      t.hölzer = [];
      schautNach(w, t);
      t.hölzer = feuer ? [] : sucht(w, nächste(w, t));
      if (t.hölzer.length) return wird(t, 'sammelt');
      for (const p of t.leute) lässt(w, s.wer.get(p)!), (s.wer.get(p)!.fertig = true);
      s.trupps.splice(s.trupps.indexOf(t), 1);
      return;
    }
  }
  // Ist der Stummel schon los, braucht es am Kran nur noch zwei.
  if (paar && (steht(t) || t.vor?.i === i || lage(w, i).platz !== 'holz')) amHolz(w, t, dt, a, undefined, c, undefined, i);
  else amHolz(w, t, dt, a, b, c, d, i);
}
/** Was noch auf dem Schlitten liegt, kommt auf den Haufen. Ein neues Holz ist nur dabei, wenn es keiner mehr brauchte. */
function lädtAb(w: World, t: Trupp): void {
  t.lädtAb = wirftAb(w, t.stücke.filter((q) => q.art !== 'neu'), t.eilig);
  t.stücke = t.stücke.filter((q) => q.art === 'neu');
}
/** Was rings um dieses Holz auch noch fehlt, das Nächste zuerst: aus der eigenen Fuhre, oder was noch niemand vorhat */
function ringsum(w: World, t: Trupp, i: number): number[] {
  const l = hölzer(), h = l[i]!, fern = (j: number): number => Math.hypot(l[j]!.x - h.x, l[j]!.z - h.z);
  return [...t.hölzer.slice(1), ...offen(w).map((e) => e.i)].filter((j) => fern(j) < NEBENAN && holzDrüben(j) === holzDrüben(i)).sort((a, b) => fern(a) - fern(b)).slice(0, 9);
}
/** Das hier fassen die zwei, die vorausgehen, schon an. */
const angefasst = (t: Trupp, j: number): boolean => j === t.vor?.i || t.stücke.some((q) => q.i === j && q.art !== 'neu');
/** Diese kommen gleich nach dem ersten dran. Dafür ist wieder frei, was sonst keinen Platz in der Fuhre hätte: Die neuen Hölzer sind alle gleich. */
function tauschtEin(t: Trupp, hier: readonly number[]): void {
  const bleibt = t.hölzer.slice(1).filter((j) => !hier.includes(j)), { length } = t.hölzer;
  t.hölzer = [t.hölzer[0]!, ...hier, ...bleibt.filter((j) => angefasst(t, j)), ...bleibt.filter((j) => !angefasst(t, j))].slice(0, length);
  const frei = t.stücke.filter((q) => q.art === 'neu' && !t.hölzer.includes(q.i));
  for (const j of t.hölzer) if (!t.stücke.some((q) => q.art === 'neu' && q.i === j)) { const q = frei.pop(); if (q) q.i = j; }
}
/** Steht das Gespann oder kommt das nächste Holz am selben Halt dran: wo alle stehen, wohin der Rest fällt, und ob etwas schiefgeht */
function richtetEin(w: World, t: Trupp, d: Person | undefined): void {
  const s = stand(w), i = t.hölzer[0]!, h = hölzer()[i]!;
  // Liegt er erst richtig, weiß er auch, wo die Säge Platz hat.
  const um = (q: number, weit: number): XZ => [h.x + Math.sin(q) * weit, h.z + Math.cos(q) * weit], { an, ry, k } = t.platz!, vom = (weit: number): XZ => [an[0] + Math.sin(ry) * weit * h.hoch, an[1] + Math.cos(ry) * weit * h.hoch];
  const seits = ([x, z]: XZ): XZ => [x + Math.cos(ry) * links(t), z - Math.sin(ry) * links(t)], dort: [XZ, XZ] = [seits(vom(GRIFF - FUSS)), seits(vom(GRIFF - SPITZE - 0.3))];
  const rechts = alte(t, ...vom(GRIFF - MITTE), ry);
  // So weit ist es dort bis zum liegenden Holz, neu oder alt: Niemand steht mit dem Kopf darin.
  const amHolz = (p: XZ): number => Math.min(zurStrecke(...p, ...dort) - 1.15, zurStrecke(...p, ...rechts) - 0.8);
  const stelle = (q: number): number => Math.min(luft(um(q, -1.4), um(q, 1.4), i), Math.min(0, amHolz(um(q, 1.15)), amHolz(um(q, -1.15))) * 3 + 0.4);
  t.quer = Array.from({ length: 12 }, (_, k) => t.platz!.ry + Math.PI / 2 + (k * Math.PI) / 12).reduce((x, y) => (stelle(y) > stelle(x) + 0.15 ? y : x));
  t.fällt = Array.from({ length: 16 }, (_, k) => t.quer + Math.PI / 2 + (k * Math.PI) / 8).reduce((x, y) => { const f = (q: number): number => Math.min(0.6, luft([h.x, h.z], [h.x + Math.sin(q) * 3, h.z + Math.cos(q) * 3], i)); return f(y) > f(x) + 0.1 ? y : x; });
  const seile: XZ[] = [];
  for (const halb of [0, Math.PI]) {
    const gut = (q: number): number => { const p = um(q, 2.3); return Math.min(0, amHolz(p)) * 6 + Math.min(0, luft(p, p) - 0.35) * 6 - (begehbar(...p) ? 0 : 6) - (seile[0] && Math.hypot(seile[0][0] - p[0], seile[0][1] - p[1]) < 1.2 ? 6 : 0) - Math.abs(q - t.quer - halb) * 0.6; };
    seile.push(um(Array.from({ length: 21 }, (_, n) => t.quer + halb + (n - 10) * 0.2).reduce((x, y) => (gut(y) > gut(x) ? y : x)), 2.3));
  }
  t.seile = seile;
  t.tritte = [0, 2.2, 5.3].map((q) => {
    const gut = (x: number): number => Math.min(0, amHolz(um(x, 0.85))) * 8 - Math.abs(x - t.quer - q);
    return um(Array.from({ length: 13 }, (_, n) => t.quer + q + (n - 6) * 0.17).reduce((x, y) => (gut(y) > gut(x) ? y : x)), 0.85);
  });
  const zug = [t.spur.at(-1)!, ...t.platz!.pts], still = (p: XZ): number =>
    Math.min(0, amHolz(p) - 0.3) * 6 + Math.min(0, luft(p, p) - 0.35) * 6 - (begehbar(...p) ? 0 : 9) + Math.min(0, zurStrecke(...p, k, [h.x, h.z]) - 1.2) * 3 + Math.min(0, ...t.seile.map((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) - 1.3)) * 3
    + Math.min(0, ...zug.slice(1).map((q, n) => zurStrecke(...p, zug[n]!, q) - 1.2)) * 3 - (d ? Math.hypot(p[0] - d.x, p[1] - d.z) * 0.15 : 0);
  t.wache = Array.from({ length: 48 }, (_, n) => um((n * Math.PI) / 12, n < 24 ? 3.3 : 4.3)).reduce((x, y) => (still(y) > still(x) ? y : x));
  const nr = s.dran++;
  t.panne = t.eilig ? (nr % 12 === 5 ? 'falsch' : nr % 12 === 11 ? 'schief' : '') : nr % 4 === 1 ? 'falsch' : nr % 4 === 3 ? 'schief' : '';
}
/** Die Vierte geht voraus, besieht sich den Rest und weist nachher ein. */
function vorweg(w: World, t: Trupp, p: Person, dt: number): void {
  const h = hölzer()[t.hölzer[0] ?? -1];
  p.note = h ? 'geht voraus und will es genau wissen' : 'geht schon einmal vor und schreibt alles auf';
  // Hinter dem Loch, damit das Gespann davor Platz hat
  const [hx, hz] = h && jenseits(h.x, h.z) ? SÜD : HOF[t.nr]!, weit = h ? Math.hypot(h.x - hx, h.z - hz) : 1, dort: XZ | null = h ? [h.x + ((h.x - hx) / weit) * 3.4, h.z + ((h.z - hz) / weit) * 3.4] : null, frei = !!dort && begehbar(...dort) && jenseits(...dort) === jenseits(h!.x, h!.z);
  const ziel: XZ = frei ? dort! : h ? [h.x, h.z] : [HOF[t.nr]![0] - 3, HOF[t.nr]![1] + 2];
  if (!(h && t.wache ? gehtUm(w, t, p, `wache${t.hölzer[0]}`, t.wache, dt, 3.6) : geht(w, p, `vor${t.hölzer[0] ?? 'hof'}`, ziel, dt, 3.6, h && !frei ? 3.2 : 1.3, !h))) return;
  zu(p, h ? h.x : p.x + 1, h ? h.z : p.z);
  p.pose = 'schau';
  if (h) p.note = 'sieht sich den Rest an. Eindeutig zu kurz';
}
/** Weg für ein altes Stück vom Loch auf den Schlitten. Steht es links, geht es vorn um das neue Holz herum. */
function umDenSchlitten(t: Trupp, h: { readonly x: number; readonly z: number; readonly hoch: number }): XZ[] {
  const [x, z] = hinten(t.spur, LEINE), ry = t.platz!.ry, vx = Math.sin(ry), vz = Math.cos(ry), vorn = (MITTE - FUSS) * 1.3 + 1;
  if (!drüben(t, h)) return [[h.x, h.z]];
  return [[h.x, h.z], [x + vx * vorn + vz * 2, z + vz * vorn - vx * 2], [x + vx * vorn - vz * 2.1, z + vz * vorn + vx * 2.1]];
}
/** Zwei Stellen beim Loch, an denen das Gespann auf seinem letzten Stück nicht vorbeikommt */
function abseits(weg: readonly XZ[], h: { readonly x: number; readonly z: number }): XZ[] {
  const out: XZ[] = [];
  const wert = (q: XZ): number => (begehbar(...q) ? 0 : -9) + Math.min(2.4, ...weg.slice(1).map((o, n) => zurStrecke(...q, weg[n]!, o))) - 0.12 * Math.hypot(q[0] - h.x, q[1] - h.z) - (out[0] && Math.hypot(q[0] - out[0][0], q[1] - out[0][1]) < 1 ? 5 : 0);
  const orte = [2, 3, 4, 5, 6].flatMap((d) => Array.from({ length: 16 }, (_, k): XZ => [h.x + Math.sin((k * Math.PI) / 8) * d, h.z + Math.cos((k * Math.PI) / 8) * d]));
  for (let n = 0; n < 2; n++) out.push(orte.reduce((a, b) => (wert(b) > wert(a) ? b : a)));
  return out;
}
function vorarbeit(w: World, t: Trupp, dt: number, paar: readonly [Person, Person], feuer: boolean, seit?: number): void {
  let v = t.vor;
  if (feuer && v?.phase !== 'trägt') return;
  if (!v) {
    // Der nächste Stummel, den sie zu zweit schaffen. Angebrannte sind zu lang, dabei hilft der Kran.
    let i = -1;
    const kommen = steht(t) ? t.hölzer.slice(1) : t.hölzer;
    for (const k of kommen) {
      const l = lage(w, k);
      if (l.platz !== 'holz') continue;
      if (l.rest < HOCH) i = k;
      break;
    }
    if (i < 0) {
      const [hx, hz] = hinten(t.spur, 0), nach = kommen.find((k) => lage(w, k).platz === 'holz');
      // Beim Angebrannten hilft jeder am Kran. Sonst gehen sie schon einmal heim.
      if (nach !== undefined && t.phase !== 'fährt' && t.phase !== 'spannt' && t.phase !== 'stellt' && !steht(t) && nach === t.hölzer[0]) return;
      const q = nach === undefined ? null : hölzer()[nach]!;
      paar.forEach((p, n) => {
        const ort: XZ = q ? [q.x, q.z] : n ? [LAGER[0] - 8, LAGER[1] + 1.8] : [LAGER[0] - 7.4, LAGER[1] + 0.8];
        if (geht(w, p, q ? `mit${nach}` : 'hof', ort, dt, 3.2, q ? 3.4 + n : 1.3, !q)) (p.pose = 'schau'), zu(p, hx, hz);
        p.note = q ? 'geht schon einmal voraus' : 'hat Feierabend, bis der Schlitten kommt';
      });
      return;
    }
    const h = hölzer()[i]!, frei = (q: number): number => luft([h.x - Math.sin(q) * 1.4, h.z - Math.cos(q) * 1.4], [h.x + Math.sin(q) * 1.4, h.z + Math.cos(q) * 1.4], i), her = Math.atan2(h.x - paar[0].x, h.z - paar[0].z) + Math.PI / 2;
    v = t.vor = { i, phase: 'geht', t: 0, quer: seit ?? Array.from({ length: 12 }, (_, k) => her + (k * Math.PI) / 12).reduce((x, y) => (frei(y) > frei(x) + 0.15 ? y : x)), ab: 0, weg: [], abseits: [], wem: '', vorbei: false };
  }
  const { i, quer } = v, h = hölzer()[i]!, { hoch } = h, stelle = (n: number, weit: number): XZ => [h.x + Math.sin(quer) * weit * (n ? -1 : 1), h.z + Math.cos(quer) * weit * (n ? -1 : 1)];
  const teile = t.stücke.filter((q) => q.i === i && q.ganz), dran = (weit: number): boolean => paar.map((p, n) => { const da = gehtUm(w, t, p, `rest${i}/${weit}`, stelle(n, weit), dt, 3.2); if (da) (p.speed = 0), zu(p, h.x, h.z); return da; }).every(Boolean);
  // Oben und unten bleiben beisammen: Gemeint ist immer der Punkt, an dem sonst gesägt würde.
  const setzt = (steil: number, hopp = 0): void => { const r = (SCHNITT - FUSS) * hoch; for (const q of teile) Object.assign(q, { an: SCHNITT, x: h.x + Math.sin(quer) * Math.cos(steil) * r, z: h.z + Math.cos(quer) * Math.cos(steil) * r, y: h.y + FUSS * hoch + Math.sin(steil) * r + hopp, ry: quer, steil }); };
  switch (v.phase) {
    case 'geht': {
      for (const p of paar) p.note = 'geht schon zum nächsten Stummel voraus';
      if (!dran(0.95)) return;
      const { rest } = lage(w, i);
      sägtAb(w, i);
      for (const art of ['alt', 'wurzel'] as const) t.stücke.push({ art, i, rest: art === 'alt' ? rest : 0, an: SCHNITT, x: h.x, y: h.y + SCHNITT * hoch, z: h.z, ry: quer, steil: Math.PI / 2, fach: -1, ganz: true });
      Object.assign(v, { phase: 'rüttelt', t: 0 });
      return;
    }
    case 'rüttelt': {
      const vorher = v.t, u = (v.t += dt) / RÜTTELT;
      setzt(Math.PI / 2 - 0.13 * Math.sin(v.t * 5.5) * smooth(0, 0.7, u) * (1 - smooth(0.86, 0.94, u)), 0.4 * Math.sin(Math.PI * smooth(0.84, 1, u)));
      for (const p of paar) (p.pose = 'arbeit'), (p.note = u < 0.84 ? 'rüttelt am Stummel. Er wackelt schon wie ein Milchzahn' : 'hat ihn! Plopp');
      if (Math.floor(vorher / 1.1) !== Math.floor(v.t / 1.1)) w.emit('holztausch/ruckelt', i);
      if (vorher / RÜTTELT < 0.86 && u >= 0.86) w.emit('holztausch/plopp', i);
      if (u >= 1) Object.assign(v, { phase: 'wartet', t: 0 });
      return;
    }
    case 'wartet': {
      setzt(Math.PI / 2);
      for (const p of paar) (p.pose = 'arbeit'), (p.note = 'hält den Stummel fest. Sonst läuft er noch weg');
      const da = (t.hölzer[0] === i || t.halt.some((o) => o.i === i)) && t.platz && !['spannt', 'fährt', 'stellt'].includes(t.phase), [ax, az] = t.spur.at(-1)!;
      if (!da) {
        // Kommt das Gespann, treten sie zur Seite.
        const nah = t.hölzer[0] !== i ? '' : t.platz ? 'halt' : t.phase === 'fährt' && Math.hypot(ax - h.x, az - h.z) < 15 ? 'kommt' : '';
        if (nah) {
          // Erst dem Weg hierher ausweichen, dann dem letzten Stück am Loch vorbei.
          if (v.wem !== nah) (v.wem = nah), (v.abseits = abseits([...t.spur.slice(-10), ...(t.platz?.pts ?? stand(w).wer.get(t.leute[0]!)?.reise?.teile.at(-1) ?? [])], h));
          paar.forEach((p, n) => { if (gehtUm(w, t, p, `beiseite${i}${nah}`, v!.abseits[n]!, dt, 3.2)) (p.pose = 'schau'), (p.speed = 0), zu(p, h.x, h.z); });
        } else dran(0.95);
        return;
      }
      if (!paar.map((p, n) => gehtUm(w, t, p, `trägt${i}`, stelle(n, 0.8), dt, 2.8)).every(Boolean)) return;
      // Er kippt dorthin, wo beide Träger frei stehen.
      const neu = bahn(t), alt = alte(t, ...hinten(t.spur, LEINE), t.platz!.ry), kopf = (teile[0]!.rest * KOPF - SCHNITT) * hoch + 0.75, frei = (q: number, weit: number): number => { const x = h.x + Math.sin(q) * weit, z = h.z + Math.cos(q) * weit; return Math.min(1.2, neu ? zurStrecke(x, z, ...neu) : 9, zurStrecke(x, z, ...alt)); };
      const wert = (q: number): number => Math.min(frei(q, kopf), frei(q, (FUSS - SCHNITT) * hoch - 0.55)) + 0.15 * Math.abs(Math.cos(q - quer));
      Object.assign(v, { phase: 'trägt', t: 0, weg: umDenSchlitten(t, h), ab: Array.from({ length: 16 }, (_, k) => quer + (k * Math.PI) / 8).reduce((x, y) => (wert(y) > wert(x) + 0.02 ? y : x)) });
      return;
    }
    case 'trägt': {
      const [alt] = teile, f = fach(t, { ...alt!, fach: oben(t) }, SCHNITT), rechts = -1.1, neben: XZ[] = v.weg.length > 1 ? [[f.x + Math.cos(t.platz!.ry) * rechts, f.z - Math.sin(t.platz!.ry) * rechts]] : [], pts: XZ[] = [...v.weg, ...neben, [f.x, f.z]], l = pts.slice(1).map((q, n) => Math.hypot(q[0] - pts[n]![0], q[1] - pts[n]![1])), ganz = l.reduce((x, y) => x + y, 0), lang = ganz / 2.4 + 1, u = Math.min(1, (v.t += dt) / lang), m = smooth(0.1, 0.9, u);
      // Beide gehen auf demselben Weg, wie zwei Wagen auf einem Gleis. So schwenkt nichts über den Schlitten.
      const auf = (s: number): XZ => { let rest = Math.max(0, s), n = 0; while (n < l.length - 1 && rest > l[n]!) rest -= l[n++]!; const e = l[n] ? Math.min(1, rest / l[n]!) : 1; return [lerp(pts[n]![0], pts[n + 1]![0], e), lerp(pts[n]![1], pts[n + 1]![1], e)]; };
      const [x, z] = auf(m * ganz), dreht = (von: number, nach: number, e: number): number => von + Math.atan2(Math.sin(nach - von), Math.cos(nach - von)) * e;
      let ry = dreht(v.ab, f.ry, smooth(0.1, 0.75, u));
      if (neben.length) {
        // Der Kopf geht voran oder hinterher, je nachdem, wie er am Ende liegen soll.
        const voran = Math.cos(f.ry - t.platz!.ry) < 0 ? 1 : -1, s = m * ganz, [hx, hz] = auf(s + voran * 1.6), letzt = ganz - s - l.at(-1)!;
        ry = dreht(s < 0.2 ? v.ab : dreht(v.ab, Math.atan2(hx - x, hz - z), smooth(0.2, 1.8, s)), f.ry, 1 - smooth(0.2, 1.8, letzt));
      }
      const kopf = (alt!.rest * KOPF - SCHNITT) * hoch, boden = floorAt(x, z);
      for (const q of teile) Object.assign(q, { an: SCHNITT, x, z, y: lerp(lerp(h.y + SCHNITT * hoch, boden + 0.75, smooth(0, 0.16, u)), f.y, smooth(0.72, 0.95, u)), ry, steil: lerp(Math.PI / 2, 0.08, smooth(0, 0.2, u)) });
      v.vorbei = neben.length ? m * ganz > l[0]! + l[1]! + 1 : v.t > 2;
      // Einer an der Wurzel, einer am Kopf
      paar.forEach((p, k) => {
        const weit = (k === 1) === (Math.cos(v!.ab - quer) < 0) ? kopf + 0.75 : (FUSS - SCHNITT) * hoch - 0.55, px = x + Math.sin(ry) * weit, pz = z + Math.cos(ry) * weit, g = 1 - Math.exp(-(u < 0.2 ? 6 : 14) * dt), dx = (px - p.x) * g, dz = (pz - p.z) * g;
        p.speed = dt > 0 ? Math.min(2.4, Math.hypot(dx, dz) / dt) : 0;
        p.x += dx;
        p.z += dz;
        p.pose = 'schieb';
        p.note = 'trägt den Rest zum Schlitten. Daraus werden Zahnstocher';
        zu(p, x, z);
      });
      if (u < 1) return;
      const nr = oben(t);
      for (const q of teile) q.fach = nr;
      liegt(t);
      for (const p of paar) lässt(w, stand(w).wer.get(p)!);
      t.vor = null;
    }
  }
}
function amHolz(w: World, t: Trupp, dt: number, a: Person, b: Person | undefined, c: Person | undefined, d: Person | undefined, i: number): void {
  const h = hölzer()[i]!, { x, z, y, hoch } = h, platz = t.platz!, sq = Math.sin(t.quer), cq = Math.cos(t.quer), phase = t.phase as Handgriff, k = kranOrt(t), schnell = zuZweit(t) && !b, lang = dauer(t), vorher = t.t;
  const kurbler = c ?? b ?? a, helfer = [a, b].filter((p): p is Person => !!p && p !== kurbler), loch: Punkt = { x, y, z };
  /* Wer wo steht */
  const orte = (weit: number): boolean => schnell && phase === 'faltet' ? true : helfer.map((p, n) => { const q = n ? -1 : 1, da = gehtUm(w, t, p, `${i}/${weit}`, weit > 2 ? t.seile[n]! : [x + sq * weit * q, z + cq * weit * q], dt, 2.8); if (da) zu(p, x, z), (p.speed = 0); return da; }).every(Boolean);
  // An der Kurbel steht man auf der Seite, auf der das Holz nicht im Weg liegt.
  const holz = bahn(t), kurbelt = (q: XZ): number => (begehbar(...q) ? 0 : -9) + (holz ? Math.min(1.2, zurStrecke(...q, ...holz)) : 0);
  const neben = [1.6, -1.6, 2.3, -2.3].map((q) => k.ry + q).map((q): XZ => [k.x + Math.sin(q) * 0.95, k.z + Math.cos(q) * 0.95]).reduce((p, q) => (kurbelt(q) > kurbelt(p) + 0.1 ? q : p));
  const amKran = gehtUm(w, t, kurbler, `kurbel${i}`, neben, dt, 2.8);
  if (amKran) zu(kurbler, k.x, k.z), (kurbler.pose = 'schau'), (kurbler.speed = 0);
  if (d && d !== kurbler) { vorweg(w, t, d, dt); }
  const seile = phase !== 'packtAlt' && phase !== 'klappt' && phase !== 'sägt' && phase !== 'fällt' && phase !== 'zieht', da = orte(seile ? 2.3 : 1.15);
  if (schnell && phase === 'faltet') {
    // Der eine geht schon zur Leine, während die andere noch kurbelt.
    gehtUm(w, t, a, 'leine', posten(t, 0), dt, 3.2);
    a.note = 'nimmt die Leine';
  } else if (!da && !(schnell && phase === 'klappt')) return;
  if (!amKran) return;
  t.t += dt;
  // Erst muss der alte Stummel weg sein, und keiner darf mehr vor dem Loch stehen.
  if (phase === 'packt' && (t.vor?.i === i ? !t.vor.vorbei : lage(w, i).platz === 'holz')) t.t = Math.min(t.t, lang * 0.95);
  if (t.schub > 0) { const q = Math.min(t.schub, dt * 2.5); t.t += q; t.schub -= q; }
  const u = Math.min(1, t.t / lang), sagt = (note: string, kurbelt: string, pose: Pose = 'arbeit'): void => { for (const p of helfer) (p.pose = pose), (p.note = note); if (kurbelt) (kurbler.pose = 'kurbelt'), (kurbler.note = kurbelt), (t.kurbelt = true); };
  const last = t.stücke.find((q) => q.i === i && q.art === 'neu')!, alt = t.stücke.find((q) => q.i === i && q.art === 'alt' && !q.ganz), wurzel = t.stücke.find((q) => q.i === i && q.art === 'wurzel' && !q.ganz), hängt = GRIFF * hoch, fuß = (GRIFF + 0.35) * hoch;
  const winkt = (note: string): void => { if (d) (d.pose = 'einwink'), (d.note = note); };
  switch (phase) {
    case 'klappt':
      t.klapp = u;
      sagt('schaut dem Zollstock beim Wachsen zu', 'kurbelt. Der Zollstock klappt sich auf, Glied für Glied', 'schau');
      if (Math.floor(vorher / 0.6) !== Math.floor(t.t / 0.6)) w.emit('holztausch/klack', i);
      break;
    case 'packtAlt': {
      const an = Math.min(GRIFF, 5.6 * lage(w, i).rest);
      // Es steht noch: Sie kommt waagrecht von der Seite.
      const vor = 1.5 * (1 - smooth(0.72, 0.94, u));
      fährt(t, { x: x + Math.sin(t.seite) * vor, y: y + an * hoch, z: z + Math.cos(t.seite) * vor }, Math.min(1, u / 0.72), 1.2);
      t.kipp = lerp(t.kippte, Math.PI / 2, smooth(0.2, 0.6, u));
      sagt('wartet, bis die Klammer zupackt', 'lässt die Klammer herunter', 'schau');
      if (u === 1) t.zu = true;
      break;
    }
    case 'sägt': {
      a.pose = 'sägt';
      a.note = 'sägt. Der andere zieht, sagt er';
      if (helfer[1]) (helfer[1].pose = 'sägtmit'), (helfer[1].note = 'sägt. Der andere schiebt, sagt er');
      if (t.zu) kurbler.note = 'hält das alte Holz gut fest';
      if (Math.floor(vorher / 0.75) !== Math.floor(t.t / 0.75)) w.emit('holztausch/sägt', i);
      if (u < 1) break;
      const { rest } = lage(w, i);
      sägtAb(w, i);
      t.stücke.push({ art: 'alt', i, rest, an: SCHNITT, x, y: y + SCHNITT * hoch, z, ry: t.fällt, steil: Math.PI / 2, fach: -1 }, { art: 'wurzel', i, rest: 0, an: 0, x, y, z, ry: t.fällt, steil: Math.PI / 2, fach: -1 });
      w.emit('holztausch/ab', i);
      break;
    }
    case 'fällt':
      // Er wackelt noch einmal, dann kippt er in den Schnee.
      alt!.steil = Math.PI / 2 - 0.09 * Math.sin(u * 14) * (1 - smooth(0.2, 0.4, u)) - (Math.PI / 2 - 0.02) * smooth(0.4, 1, u) ** 2;
      alt!.y = y + lerp(SCHNITT * hoch, 0.2, smooth(0.6, 1, u));
      sagt('ruft: Baum fällt! Es ist ein kleiner Baum', '', 'schau');
      if (u === 1) w.emit('holztausch/plumps', i);
      break;
    case 'legtAlt': {
      const q = alt!, an = Math.min(GRIFF, 5.6 * q.rest);
      const ziel = fach(t, { ...q, fach: oben(t) }, an);
      if (q.an !== an) Object.assign(q, { an, y: y + an * hoch, ry: ziel.ry });
      const über = platz.oben ? hub(true, hoch) : 0.4, kurz = (an - SCHNITT) * hoch, boden = floorAt(ziel.x, ziel.z);
      const v = platz.oben ? smooth(0.16, 0.38, u) : smooth(0.12, 0.42, u), hebt = platz.oben ? smooth(0, 0.2, u) * (1 - smooth(0.32, 0.5, u)) : smooth(0, 0.12, u) * (1 - smooth(0.42, 0.5, u));
      if (u < 0.5) Object.assign(q, { x: lerp(x, ziel.x, v), z: lerp(z, ziel.z, v), y: lerp(y + an * hoch, boden + kurz, v) + über * hebt });
      else Object.assign(q, { x: ziel.x, z: ziel.z }), richtet(q, kurz, boden, ziel.y, 1 - smooth(0.5, 0.97, u));
      hält(t, q);
      sagt('führt das alte Holz am Seil', 'legt das alte Holz auf den Schlitten', 'schlauch');
      winkt('winkt es ein. Das Alte nach rechts');
      if (u === 1) (t.zu = false), (q.fach = oben(t)), liegt(t);
      break;
    }
    case 'zieht': {
      // Unten packt die Klammer die Wurzel. Erst rührt sich nichts, dann macht es plopp. Den kurzen Rest tragen die zwei selbst.
      const q = wurzel!, voll = oben(t), ziel = fach(t, { ...q, fach: voll + (alt && alt.fach < 0 ? 1 : 0) }, 0.3), griff = y + 0.3 * hoch;
      if (u < 0.3) fährt(t, { x, y: griff, z }, u / 0.3);
      else {
        t.zu = u < 0.88;
        const zerrt = u < 0.52 ? 0.035 * Math.abs(Math.sin(t.t * 9)) : 0, raus = smooth(0.52, 0.58, u), v = smooth(0.62, 0.84, u);
        Object.assign(q, { an: 0.3, x: lerp(x, ziel.x, v), z: lerp(z, ziel.z, v), y: lerp(griff, ziel.y, v) + zerrt + (raus - smooth(0.76, 0.87, u)) * 1.3 });
        if (t.zu) hält(t, q);
        else t.klammer.y = q.y + 1.3 * smooth(0.88, 1, u);
        // Losgelassen kippt sie um.
        q.steil = lerp(Math.PI / 2, 0.08, smooth(0.9, 1, u) ** 2);
        q.ry = t.fällt + Math.atan2(Math.sin(ziel.ry - t.fällt), Math.cos(ziel.ry - t.fällt)) * smooth(0.62, 0.84, u);
      }
      if (vorher / lang < 0.53 && u >= 0.53) w.emit('holztausch/plopp', i);
      if (alt && alt.fach < 0 && b && helfer.length > 1) {
        const f = fach(t, { ...alt, fach: voll }, SCHNITT), m = smooth(0.25, 0.8, u), l = (alt.rest * SPITZE - SCHNITT) * hoch * 0.8, sx = x, sz = z;
        const ry = t.fällt + Math.atan2(Math.sin(f.ry - t.fällt), Math.cos(f.ry - t.fällt)) * m;
        Object.assign(alt, { an: SCHNITT, x: lerp(sx, f.x, m), z: lerp(sz, f.z, m), y: lerp(y + 0.2, f.y, m) + 0.55 * Math.sin(Math.PI * smooth(0.12, 0.9, u)), ry, steil: 0.05 });
        helfer.forEach((p, n) => {
          const e = n ? l : 0, px = alt.x + Math.sin(ry) * e + Math.cos(ry) * 0.5, pz = alt.z + Math.cos(ry) * e - Math.sin(ry) * 0.5, g = 1 - Math.exp(-7 * dt), dx = (px - p.x) * g, dz = (pz - p.z) * g;
          p.speed = dt > 0 ? Math.hypot(dx, dz) / dt : 0;
          p.x += dx;
          p.z += dz;
          p.pose = p.speed > 0.25 ? 'schieb' : 'arbeit';
          p.note = 'trägt den Rest zum Schlitten. Daraus werden Zahnstocher';
          zu(p, alt.x + (Math.sin(ry) * l) / 2, alt.z + (Math.cos(ry) * l) / 2);
        });
      } else sagt('schaut, ob der Zahn wackelt', '', 'schau');
      (kurbler.pose = 'kurbelt'), (kurbler.note = u < 0.53 ? 'kurbelt. Die Wurzel sitzt fest wie ein Backenzahn' : 'hat ihn! Plopp'), (t.kurbelt = true);
      if (u === 1) {
        if (alt && alt.fach < 0) alt.fach = voll;
        q.fach = oben(t);
        liegt(t);
        for (const p of helfer) lässt(w, stand(w).wer.get(p)!);
      }
      break;
    }
    case 'falsch': {
      // Hoppla: am falschen Ende gepackt. Der Fuß geht hoch, der Kopf hängt unten. Alle schauen, dann noch einmal zurück.
      const an = FALSCH, f = last.fach, ziel = fach(t, f >= 0 ? last : { ...last, fach: t.k }, an), kurz = (SPITZE - an) * hoch;
      if (f >= 0) t.k = f;
      const boden = floorAt(ziel.x, ziel.z), auf = smooth(0.24, 0.52, u) * (1 - smooth(0.72, 0.97, u)) * 0.5;
      if (u < 0.24) fährt(t, ziel, u / 0.24);
      else {
        last.fach = u < 1 ? -1 : t.k;
        t.zu = u < 0.97;
        // Ein Stück nach links, damit der Kopf nicht in den alten Resten landet
        const fort = 0.5 * smooth(0, 0.12, auf);
        Object.assign(last, { an, x: ziel.x - Math.cos(ziel.ry) * fort, z: ziel.z + Math.sin(ziel.ry) * fort, ry: ziel.ry });
        // Dieselbe Bewegung, nur andersherum: Der Kopf bleibt unten.
        const p: Stück = { ...last, steil: 0 };
        richtet(p, kurz, boden, ziel.y + kurz * 0.16, auf);
        Object.assign(last, { y: auf ? p.y - kurz * 0.16 * (1 - smooth(0, 0.1, auf)) : ziel.y, steil: auf ? -p.steil + 0.16 * (1 - smooth(0, 0.1, auf)) : 0.08 });
        hält(t, last);
      }
      if (u > 0.5 && u < 0.74) { alle(t, 'verdutzt', 'sieht ihn auch: Der Kopf hängt unten', x, z); if (vorher / lang <= 0.5) w.emit('holztausch/huch', i); }
      else sagt('hält das Seil straff', u < 0.5 ? 'kurbelt das neue Holz hoch' : 'lässt es noch einmal herunter. Das andere Ende', 'schlauch');
      if (u === 1) liegt(t);
      break;
    }
    case 'packt':
      if (last.fach < 0) last.fach = t.k;
      fährt(t, fach(t, last, GRIFF), u);
      sagt('knotet das Seil fest', 'lässt die Klammer herunter', 'arbeit');
      if (u === 1) (t.zu = true), w.emit('holztausch/klemmt', i);
      break;
    case 'richtet': {
      if (last.fach >= 0) (t.von = fach(t, last, GRIFF)), (last.fach = -1);
      Object.assign(last, { an: GRIFF, x: t.von.x, z: t.von.z, ry: platz.ry + Math.PI });
      richtet(last, fuß, floorAt(t.von.x, t.von.z), t.von.y, u);
      hält(t, last);
      sagt('hält das Seil straff', 'kurbelt das neue Holz hoch', 'schlauch');
      winkt('winkt ein: hoch, hoch, noch höher');
      break;
    }
    case 'schwenkt': {
      // Liegen auf dem Weg alte Reste, geht es darüber hinweg.
      const reste = t.stücke.filter((q) => q.art !== 'neu' && q.fach >= 0), imWeg = platz.oben ? [] : reste.filter((q) => { const l = (q.art === 'alt' ? (SPITZE * q.rest) / 2 : 0.4) * hoch, m = (q.art === 'alt' ? SPITZE * q.rest : SCHNITT * 0.5) * 0.5 - q.an; const e = (f: number): XZ => [q.x + Math.sin(q.ry) * (m * hoch + f * l), q.z + Math.cos(q.ry) * (m * hoch + f * l)]; return [0, 0.25, 0.5, 0.75].some((f) => zurStrecke(lerp(t.von.x, x, f), lerp(t.von.z, z, f), e(-1), e(1)) < 1.1); });
      const über = Math.max(hub(platz.oben, hoch), ...imWeg.map((q) => q.y + 0.75 - y)), v = platz.oben ? smooth(0.36, 0.68, u) : smooth(0.2, 1, u), ziel = y + fuß + (platz.oben ? 0.5 : über);
      Object.assign(last, { x: lerp(t.von.x, x, v), z: lerp(t.von.z, z, v), steil: Math.PI / 2, y: platz.oben ? lerp(lerp(t.von.y, y + fuß + über, smooth(0, 0.34, u)), ziel, smooth(0.7, 1, u)) : lerp(t.von.y, ziel, smooth(0, 0.35, u)) });
      hält(t, last);
      sagt('führt es am Seil', platz.oben ? 'hebt es über alle Köpfe hinweg' : 'schwenkt es hinüber', 'schlauch');
      winkt('winkt ein: noch ein Stück, noch eins');
      break;
    }
    case 'senkt': {
      Object.assign(last, { x, z, y: lerp(t.von.y, loch.y + hängt, smooth(0, 1, u)), steil: Math.PI / 2 - (t.panne === 'schief' ? 0.13 * smooth(0.5, 1, u) : 0) });
      schräg(last, loch, hoch, t.panne === 'schief' ? smooth(0.5, 1, u) : 0);
      hält(t, last);
      sagt('zielt mit dem Seil auf das Loch', 'lässt es langsam herunter', 'schlauch');
      winkt('winkt ein: herunter, herunter, stopp');
      if (u === 1) w.emit('holztausch/sitzt', i);
      break;
    }
    case 'schief': {
      last.steil = Math.PI / 2 - 0.13 * (1 - smooth(0.68, 0.94, u)) + 0.03 * Math.sin(Math.PI * smooth(0.86, 1, u));
      schräg(last, loch, hoch, 1);
      hält(t, last);
      if (u < 0.66) alle(t, 'schief', 'legt den Kopf schief. So steht es gerade', x, z);
      else sagt('zieht es am Seil gerade', 'hält es fest', 'schlauch');
      break;
    }
    case 'stampft':
      if (u >= 0.3) t.zu = false;
      if (!t.zu) {
        const los = smooth(0.36, 0.62, u) * 1.5;
        Object.assign(t.klammer, { x: t.von.x + Math.sin(t.seite) * los, z: t.von.z + Math.cos(t.seite) * los, y: t.von.y + 1.2 * smooth(0.6, 1, u) });
        t.kipp = lerp(t.kippte, 0, smooth(0.6, 1, u));
      }
      for (const [n, p] of [...helfer, ...(d && d !== kurbler ? [d] : [])].entries()) {
        const [px, pz] = t.tritte[n]!, g = 1 - Math.exp(-4 * dt);
        p.x += (px - p.x) * g;
        p.z += (pz - p.z) * g;
        p.pose = Math.hypot(px - p.x, pz - p.z) > 0.35 ? 'geh' : 'stampft';
        p.speed = p.pose === 'geh' ? 2 : 0;
        p.note = 'stampft den Schnee fest. Das wärmt auch die Füße';
        zu(p, x, z);
      }
      if (Math.floor(vorher / 0.45) !== Math.floor(t.t / 0.45) && u > 0.25) w.emit('holztausch/stampft', i);
      if (u < 1) break;
      t.stücke.splice(t.stücke.indexOf(last), 1);
      stehtNeu(w, i);
      break;
    case 'prüft': {
      const p = d ?? a;
      sagt('hält die Luft an', '', 'schau');
      p.pose = u < 0.72 ? 'arbeit' : 'findet';
      p.mood = u < 0.72 ? 'ruhig' : 'froh';
      p.speed = 0;
      zu(p, x, z);
      p.note = u < 0.72 ? 'hält die Wasserwaage an' : p.name === LEHRLING ? 'nickt. Und misst nach: zu kurz' : 'nickt. Steht wie eine Eins';
      if (vorher / lang < 0.72 && u >= 0.72) w.emit('holztausch/gut', i);
      break;
    }
    case 'faltet':
      t.klapp = 1 - u;
      if (schnell) (kurbler.pose = 'kurbelt'), (kurbler.note = 'klappt den Zollstock wieder zusammen'), (t.kurbelt = true);
      else sagt('räumt auf', 'klappt den Zollstock wieder zusammen', 'arbeit');
      if (Math.floor(vorher / 0.6) !== Math.floor(t.t / 0.6)) w.emit('holztausch/klack', i);
      if (u === 1) t.hölzer.shift();
      break;
  }
  if (u < 1) return;
  for (const p of phase === 'fällt' || phase === 'stampft' || phase === 'zieht' ? [...helfer, ...(d ? [d] : [])] : []) lässt(w, stand(w).wer.get(p)!);
  if (phase === 'stampft' && t.halt.length) {
    t.hölzer.shift();
    t.platz = t.halt.shift()!.platz;
    richtetEin(w, t, d);
    t.phase = 'klappt';
  }
  const neu = danach(w, t);
  // Schief steht es nur einmal, und falsch herum hängt es auch nur einmal.
  if (phase === 'falsch' || phase === 'schief') t.panne = '';
  wird(t, neu);
}
/** Steht es schief, dann um den Fuß im Loch herum: Der Griff wandert mit. */
function schräg(s: Stück, loch: Punkt, hoch: number, wie: number): void {
  if (!wie) return;
  const g = GRIFF * hoch * Math.cos(s.steil);
  s.x = loch.x + Math.sin(s.ry) * g;
  s.z = loch.z + Math.cos(s.ry) * g;
}

/* ----------------------------------------------------------------- An der Wippe */
/** Auf eigenem Weg um Brett und Holz herum. true: Er ist dort. */
function läuft(w: World, p: Person, name: string, pts: readonly XZ[], dt: number, tempo: number): boolean {
  const r = stand(w).wer.get(p)!;
  if (r.ziel !== name) lässt(w, r), (r.reise = { teile: [[...pts]], k: 0, lauf: { pts: [...pts], i: 0 }, tor: 0 }), (r.ziel = name);
  return reist(w, p, r.reise!, dt, tempo);
}
/** So hoch reicht jemand mit gestreckten Armen. */
const REICHT = 1.1;
/** Wo gerade alles ist, was zur Wippe gehört */
export function zeug(t: Trupp): Zeug {
  const v = t.wippe, fort = verstaut(t.spur), u = clamp(t.t / (dauer(t) || 1));
  if (!v || t.phase === 'stellt') return { ...fort, haufen: [0, 0] };
  const oben = gerollt(v, t.spur, 1), raus = lässtHoch(v, 1), weg = Math.hypot(raus.x - aufgelegt(v, v.unten).x, raus.z - aufgelegt(v, v.unten).z) / Math.cos(v.unten);
  switch (t.phase) {
    case 'häuft': return { ...fort, haufen: [u, u] };
    case 'rollt': return { brett: fort.brett, rolle: gerollt(v, t.spur, smooth(0.04, 1, u)), haufen: [1, 1] };
    case 'legtAuf': return { brett: { ...getragen(v, t.spur, Math.min(1, u / 0.76)), klapp: smooth(0.78, 0.98, u) }, rolle: oben, haufen: [1, 1] };
    case 'hängt': return { brett: aufgelegt(v, v.unten + wackelt(t)), rolle: oben, haufen: [1, 1] };
    case 'wippt': return { brett: aufgelegt(v, Math.min(v.auf, wippt(v, u))), rolle: oben, haufen: [1, 1] };
    case 'gerade': return { brett: aufgelegt(v, v.auf), rolle: oben, haufen: [1, 1] };
    case 'stampft': return { brett: lässtHoch(v, smooth(0.1, 0.85, u)), rolle: oben, haufen: [1, 1] };
    case 'räumt': return { brett: u < 0.22 ? { ...raus, klapp: 1 - smooth(0.02, 0.2, u) } : getragen(v, t.spur, 1 - smooth(0.22, 0.94, u), weg), rolle: gerollt(v, t.spur, 1 - smooth(0.5, 0.96, u)), haufen: [1 - smooth(0.52, 0.72, u), 1 - smooth(0.24, 0.48, u)] };
    default: return { brett: aufgelegt(v, v.unten), rolle: oben, haufen: [1, 1] };
  }
}
/** Zappeln die beiden, wackelt das Brett ein wenig. Mehr nicht. */
const wackelt = (t: Trupp): number => 0.012 * Math.abs(Math.sin(t.t * 4.2)) * smooth(0, 0.4, t.t) * (1 - smooth(0.9, 1, t.t / dauer(t)));
/** Das neue Holz liegt auf dem Brett und ist so geneigt. Der Fuß ist dabei immer über dem Loch. */
function neigt(s: Stück, v: Wippe, w: number): void {
  const h = hölzer()[v.i]!;
  Object.assign(s, { an: FUSS, x: h.x, y: fußBei(v, w), z: h.z, ry: v.dir, steil: w });
}
/** Zwei bauen Haufen, Rolle und Brett auf und legen das Holz darauf, während die anderen zwei den Stummel herausholen. Dann springen die einen ans kurze Ende, und die anderen ziehen es am Seil gerade. */
function amWippe(w: World, t: Trupp, v: Wippe, dt: number, feuer: boolean): void {
  // Der Stummel steckt noch, oder die zwei tragen ihn gerade. Steht das neue Holz, ist hier wieder eines.
  const [a, b, c, d] = t.leute as [Person, Person?, Person?, Person?], i = v.i, h = hölzer()[i]!, phase = t.phase as Handgriff, lang = dauer(t), vorher = t.t, last = t.stücke.find((q) => q.i === i && q.art === 'neu')!, noch = !!t.vor || (!!last && lage(w, i).platz === 'holz'), { seite } = v;
  if (noch) vorarbeit(w, t, dt, [b ?? a, d ?? c ?? a], feuer, v.dir + Math.PI / 2);
  if (feuer && !hängtWas(t)) return;
  // Zu dritt hilft die Dritte erst beim Stummel und dann beim Bauen.
  const bauen = (noch && !d ? [a] : [a, c]).filter((p): p is Person => !!p), seiler = noch ? [] : c ? [b!, d].filter((p): p is Person => !!p) : [];
  if (!bauen.length) return;
  const zweiter = c ?? b ?? a, tut = (p: Person, pose: Pose, note: string, [x, z]: XZ): void => { Object.assign(p, { pose, note, speed: 0 }); zu(p, x, z); }, at = (e: number, q: number): XZ => punkt(v, e, q);
  /** Trägt etwas und bleibt dabei daran */
  const trägt = (p: Person, x: number, z: number, pose: Pose, note: string, [bx, bz]: XZ): void => {
    const g = 1 - Math.exp(-(t.t < 0.5 ? 7 : 16) * dt), dx = (x - p.x) * g, dz = (z - p.z) * g;
    p.speed = dt > 0 ? Math.min(2.4, Math.hypot(dx, dz) / dt) : 0;
    p.x += dx;
    p.z += dz;
    (p.pose = pose), (p.note = note);
    zu(p, bx, bz);
  };
  const takt = (s: number): boolean => Math.floor(vorher / s) !== Math.floor(t.t / s);
  // Zwei gehen an die Seile, sobald sie vom Stummel zurück sind, und halten sie straff, bis es steht.
  const amSeil = phase === 'stampft' || phase === 'räumt' || seiler.map((p, n) => { const da = gehtUm(w, t, p, `seil${i}`, v.seile[n]!, dt, 3.2); if (da) tut(p, 'schau', 'wartet auf seinen Einsatz', [h.x, h.z]); return da; }).every(Boolean);
  let bereit = true;
  switch (phase) {
    case 'häuft': bereit = bauen.map((p, n) => gehtUm(w, t, p, `haufen${i}`, at(WEG + (n ? STÜTZE : 0), seite * 1.05), dt, 3)).every(Boolean); break;
    case 'rollt': { const r = zeug(t).rolle, hin = neben(t, v); bereit = t.t > 0 || gehtUm(w, t, a, `rolle${i}`, [r.x + Math.cos(r.ry) * hin * 0.95, r.z - Math.sin(r.ry) * hin * 0.95], dt, 3); break; }
    case 'legtAuf': {
      // Über dem Loch darf niemand mehr stehen.
      if (noch && !(d && t.vor?.vorbei)) return bauen.forEach((p) => tut(p, 'schau', 'wartet, bis das Loch frei ist', [h.x, h.z]));
      const { x, z, ry } = zeug(t).brett;
      bereit = t.t > 0 || bauen.map((p, n) => gehtUm(w, t, p, `brett${i}`, [x + Math.sin(ry) * (n ? 1.2 : -1.2) + hinzu(v, x, z)[0], z + Math.cos(ry) * (n ? 1.2 : -1.2) + hinzu(v, x, z)[1]], dt, 3)).every(Boolean);
      break;
    }
    case 'hebtNeu': {
      if (noch) return;
      if (t.t > 0) break;
      if (last.fach >= 0) t.k = last.fach;
      const f = fach(t, last, FUSS), g = trägerAn(v, { ...f, steil: 0.08 }, 0);
      bereit = amSeil && [a, zweiter].map((p, n) => gehtUm(w, t, p, `holz${i}`, g[n]!, dt, 3)).every(Boolean);
      break;
    }
    case 'räumt': {
      if (t.t > 0) break;
      const { x, z, ry } = zeug(t).brett, c = Math.cos(v.unten), [rx, rz] = [Math.cos(v.dir) * seite * 0.62, -Math.sin(v.dir) * seite * 0.62], ende = (e: number): XZ => [x + Math.sin(ry) * e * c + rx, z + Math.cos(ry) * e * c + rz], um = at(-0.2, seite * 1.35);
      bereit = [läuft(w, a, `weg${i}`, [at(-1.4, -seite * 0.6), at(-1.4, seite * 0.6), um, ende(-0.7)], dt, 3), zweiter === a || läuft(w, zweiter, `weg${i}`, [um, ende(3.4)], dt, 3)].every(Boolean);
      break;
    }
    case 'springt': {
      if (t.t > 0) break;
      const e = WEG - 1.72, um: XZ[] = [at(-0.5, seite * 1.35), at(-1.5, seite * 0.5), at(-1.5, -seite * 0.5), at(e, -seite * GRIFFE)];
      bereit = [läuft(w, a, `stange${i}`, um, dt, 3), läuft(w, zweiter, `stange${i}`, [at(3, seite * 1.35), at(-0.3, seite * 1.35), at(e, seite * GRIFFE)], dt, 3.6)].every(Boolean) && amSeil;
      for (const p of [a, zweiter]) if (stand(w).wer.get(p)!.reise!.lauf.i >= stand(w).wer.get(p)!.reise!.lauf.pts.length) tut(p, 'schau', 'nimmt Maß', at(3, 0));
      break;
    }
  }
  if (!bereit) return;
  // Was in Schwung ist, lässt sich nicht antreiben.
  t.t += dt;
  if (t.schub > 0 && phase !== 'wippt' && phase !== 'springt') { const q = Math.min(t.schub, dt * 2.5); t.t += q; t.schub -= q; }
  const u = Math.min(1, t.t / lang), z = zeug(t);
  if (phase === 'gerade' || phase === 'wippt' || phase === 'hängt' || phase === 'springt') seiler.forEach((p) => tut(p, 'schlauch', phase === 'gerade' ? 'zieht es am Seil gerade' : 'hält das Seil straff', [h.x, h.z]));
  /** Die beiden an der Stange: Sie hängen daran, bis ihre Füße den Boden erreichen. */
  const anStange = (pose: Pose, note: string, hoch = 1): void => {
    const s = stange(z.brett);
    [a, zweiter].forEach((p, n) => {
      const q = (n ? 1 : -1) * seite * GRIFFE, x = s.x + Math.cos(v.dir) * q - Math.sin(v.dir) * 0.12, y = s.z - Math.sin(v.dir) * q - Math.cos(v.dir) * 0.12, g = 1 - Math.exp(-14 * dt);
      p.x += (x - p.x) * g;
      p.z += (y - p.z) * g;
      p.lift = Math.max(0, s.y - REICHT * p.size - floorAt(p.x, p.z)) * hoch;
      p.speed = 0;
      p.goal = v.dir;
      p.pose = p.lift > 0.02 || hoch < 1 ? pose : 'hältunten';
      p.note = note;
    });
  };
  switch (phase) {
    case 'häuft':
      bauen.forEach((p, n) => { p.hold = 'schaufel'; tut(p, 'arbeit', n ? 'schaufelt einen zweiten Haufen. Der erste war so schön' : 'schaufelt einen Schneehaufen. Rein beruflich', at(WEG + (n ? STÜTZE : 0), 0)); });
      if (takt(1.1)) w.emit('holztausch/schaufelt', i);
      if (u === 1) for (const p of bauen) p.hold = '';
      break;
    case 'rollt': {
      const { rolle: r } = z, hin = neben(t, v), m = smooth(0.12, 0.45, u), weit = 0.8;
      trägt(a, r.x - Math.sin(r.ry) * weit * m + Math.cos(r.ry) * hin * 0.95 * (1 - m), r.z - Math.cos(r.ry) * weit * m - Math.sin(r.ry) * hin * 0.95 * (1 - m), 'schieb', 'rollt die Garnrolle heran. Das Garn war schon alle', [r.x, r.z]);
      if (bauen[1]) tut(bauen[1], 'stampft', 'klopft den Haufen fest', at(WEG + STÜTZE, 0));
      if (takt(0.9)) w.emit('holztausch/rollt', i);
      break;
    }
    case 'legtAuf': case 'räumt': {
      const { x, z: bz, ry, klapp } = z.brett, auf = phase === 'legtAuf', m = auf ? smooth(0.2, 0.6, u) : 1 - smooth(0.4, 0.8, u), [lx, lz] = hinzu(v, x, bz), [rx, rz] = [Math.cos(v.dir) * seite * 0.62, -Math.sin(v.dir) * seite * 0.62];
      [a, zweiter].forEach((p, n) => { const e = n ? lerp(1.2, 3.4, klapp) : -1.2 + (auf ? 0 : 0.5 * m); trägt(p, x + Math.sin(ry) * e + lerp(lx, rx, m), bz + Math.cos(ry) * e + lerp(lz, rz, m), z.brett.y > floorAt(x, bz) + 0.7 ? 'stemmt' : 'schieb', auf ? 'trägt die Wippe. Ausprobiert wird sie erst nachher' : 'räumt die Wippe weg. Einmal noch? Nein', [x + Math.sin(ry) * e, bz + Math.cos(ry) * e]); });
      if (auf) {
        if (vorher / lang < 0.76 && u >= 0.76) w.emit('holztausch/klemmt', i);
        if (u === 1) w.emit('holztausch/klack', i);
        break;
      }
      // Zu dritt stampft derselbe erst den einen Haufen platt. Den anderen walzt die Rolle nieder, wenn sie herunterkommt.
      const [r1, r2 = u < 0.46 ? r1 : undefined] = seiler, r = z.rolle;
      if (r1 && r1 !== r2) {
        // Er fasst erst an, wenn das Brett fort ist.
        const m = smooth(0.5, 0.75, u), hin = neben(t, v), dort: XZ = [r.x + Math.sin(r.ry) * 0.8 * (1 - smooth(0.7, 0.95, u)) + Math.cos(r.ry) * 0.95 * smooth(0.7, 0.95, u) * hin, r.z + Math.cos(r.ry) * 0.8 * (1 - smooth(0.7, 0.95, u)) - Math.sin(r.ry) * 0.95 * smooth(0.7, 0.95, u) * hin];
        if (m > 0) trägt(r1, lerp(r1.x, dort[0], m), lerp(r1.z, dort[1], m), 'schieb', 'rollt die Garnrolle zurück', [r.x, r.z]);
        else tut(r1, 'schau', 'sieht nach, ob es gerade steht', [h.x, h.z]);
      }
      if (r2) {
        const da = läuft(w, r2, `platt${i}`, [at(1.2, -seite * 1.3), at(WEG + STÜTZE, -seite * 0.9)], dt, 3);
        if (da) tut(r2, 'stampft', 'stampft die Haufen platt. Ordnung muss sein', at(WEG + STÜTZE, 0));
      }
      if (vorher / lang < 0.2 && u >= 0.2) w.emit('holztausch/klack', i);
      if (u === 1) (t.wippe = null), t.hölzer.shift();
      break;
    }
    case 'hebtNeu': {
      if (last.fach >= 0) t.von = { ...fach(t, { ...last, fach: t.k }, FUSS) };
      last.fach = -1;
      const start = { ...fach(t, { ...last, fach: t.k }, FUSS), steil: 0.08 }, q = hinüber(v, start, u);
      Object.assign(last, { an: FUSS, ...q });
      const g = trägerAn(v, q, u);
      [a, zweiter].forEach((p, n) => trägt(p, ...g[n]!, n ? 'schieb' : 'stemmt', n ? 'trägt das rote Ende. Ganz vorsichtig' : 'stemmt das neue Holz auf die Wippe', [g[n]![0] + (q.x - g[n]![0]) * 0.001 - Math.cos(q.ry) * seite, g[n]![1] + Math.sin(q.ry) * seite]));
      if (u === 1) neigt(last, v, v.unten), w.emit('holztausch/klemmt', i);
      break;
    }
    case 'springt':
      [a, zweiter].forEach((p) => tut(p, 'springt', 'springt an die Stange. Eins, zwei und', at(6, 0)));
      anStange('springt', 'springt an die Stange. Eins, zwei und', smooth(0.45, 1, u));
      break;
    case 'hängt':
      neigt(last, v, v.unten + wackelt(t));
      anStange('zappelt', u < 0.45 ? 'zappelt. Die Wippe wippt nicht' : 'zappelt. Zu zweit sind sie zu leicht');
      if (takt(1.5)) w.emit('holztausch/ruckelt', i);
      if (vorher / lang < 0.62 && u >= 0.62) w.emit('holztausch/piept', i);
      break;
    case 'wippt': {
      const n = wippt(v, u);
      neigt(last, v, n);
      anStange('zappelt', 'saust abwärts');
      if (vorher === 0) w.emit('holztausch/ruck', i);
      if (wippt(v, vorher / lang) < v.auf && n >= v.auf) w.emit('holztausch/plumps', i);
      if (u === 1) w.emit('holztausch/sitzt', i);
      break;
    }
    case 'gerade':
      neigt(last, v, lerp(v.sitzt, Math.PI / 2, smooth(0.06, 1, u)));
      anStange('hältunten', 'hält das Brett unten und tut, als wäre das leicht');
      break;
    case 'stampft': {
      neigt(last, v, Math.PI / 2);
      const s = stange(z.brett).y - h.y;
      [a, zweiter].forEach((p) => { p.lift = 0; tut(p, s < 0.45 ? 'hältunten' : s < 1.25 ? 'stemmt' : 'schau', 'lässt die Wippe langsam hoch', at(6, 0)); });
      seiler.forEach((p, n) => { const da = läuft(w, p, `tritt${i}`, [at(-0.82, (n ? 1 : -1) * 0.42)], dt, 3); if (da) tut(p, 'stampft', 'stampft den Schnee fest. Das wärmt auch die Füße', [h.x, h.z]); });
      if (takt(0.45) && u > 0.35) w.emit('holztausch/stampft', i);
      if (u < 1) break;
      t.stücke.splice(t.stücke.indexOf(last), 1);
      stehtNeu(w, i);
      break;
    }
  }
  if (u < 1) return;
  for (const p of t.leute) if (!noch || bauen.includes(p)) lässt(w, stand(w).wer.get(p)!);
  const neu = danach(w, t);
  if (phase === 'gerade') t.panne = '';
  wird(t, neu);
}
/** Vom Schlitten aus gesehen die Seite zum Loch hin: Dort stehen sie, solange etwas noch unter dem Holz liegt. */
function hinzu(v: Wippe, x: number, z: number): XZ {
  const [mx, mz] = punkt(v, WEG, 0), s = Math.cos(v.dir), c = -Math.sin(v.dir), e = Math.sign((mx - x) * s + (mz - z) * c) || -v.seite;
  return [s * e * 0.85, c * e * 0.85];
}
/** Rollt die Rolle, geht er auf dieser Seite neben ihr, wo am Schlitten nichts im Weg ist: 1 oder -1 */
function neben(t: Trupp, v: Wippe): number {
  const { x, z, ry } = verstaut(t.spur).rolle, [mx, mz] = punkt(v, WEG, 0), links = Math.sign((mx - x) * Math.cos(ry) - (mz - z) * Math.sin(ry)) || 1;
  // Sie rollt nach hinten los, da ist links rechts.
  return -links;
}
/** Wo die zwei das neue Holz fassen: der eine hinter dem Fuß, der andere beim Kopf, beide auf der Seite zum Schlitten. Der eine geht beim Tragen weiter nach hinten, dort liegt es tief genug. */
function trägerAn(v: Wippe, q: { readonly x: number; readonly z: number; readonly ry: number; readonly steil: number }, u: number): readonly [XZ, XZ] {
  const g = hölzer()[v.i]!.hoch, neben = 0.42 + 0.2 * smooth(0.3, 0.7, u), ort = (e: number): XZ => [q.x + Math.sin(q.ry) * e * g + Math.cos(q.ry) * v.seite * neben, q.z + Math.cos(q.ry) * e * g - Math.sin(q.ry) * v.seite * neben];
  return [ort(lerp(1.75, 3.1, smooth(0.1, 0.5, u))), ort(lerp(5.4, 6.2, smooth(0.1, 0.5, u)))];
}

/* ----------------------------------------------------------------- Welt */
/** Ob gerade etwas brennt oder noch glimmt */
const brennt = (w: World): boolean => { for (const [, l] of brände(w)) if (l.stufe === 3 || l.funke) return true; return false; };
/** Wer neue Hölzer bringt und aufstellt, für die Kamera */
export const bauszenen = (w: World): Szene[] => trupps(w).flatMap((t) => t.leute.map((wer): Szene => {
  const baut = t.phase in DAUER, holz = t.hölzer[0] ?? -1;
  return { wer, tat: baut ? 'baut' : 'bringt', mittel: null, mit: t.leute.filter((o) => o !== wer && Math.hypot(o.x - wer.x, o.z - wer.z) < 9), holz, spannend: t.phase === 'senkt' || t.phase === 'wippt' ? 0.9 : baut ? 0.6 : t.phase === 'fährt' ? 0.5 : 0.3, seit: w.time - t.t };
}));
/** Solange das Brett am stehenden Holz vorbei nach oben geht, lässt es auch keiner los. Was noch niemand angefasst hat, bleibt dagegen liegen. */
const hängtWas = (t: Trupp): boolean => (HÄNGT.has(t.phase) && !(t.t === 0 && (t.phase === 'legtAuf' || t.phase === 'hebtNeu' || t.phase === 'räumt'))) || (!!t.wippe && t.phase === 'stampft');
/** Hat er gerade etwas in der Hand oder an der Klammer? Das legt er noch ab, auch wenn es brennt. */
function hältNoch(t: Trupp, p: Person): boolean {
  const n = t.leute.indexOf(p);
  return hängtWas(t) || (t.vor?.phase === 'trägt' && (n % 2 === 1 || (!!t.wippe && n === 2 && t.leute.length === 3))) || (t.phase === 'lädt' && !!t.träger[n >> 1]?.stück);
}
function schritt(w: World, dt: number): void {
  const s = stand(w), feuer = (s.feuer = brennt(w)), f = fertigung(w);
  // Am Topf hängt das Holz an der Klammer und wartet, solange einer der beiden löscht.
  if (f.phase !== 'ruht' && w.people.list.some((p) => (p.name === GESELLE || p.name === LEHRLING) && einsatz(w).has(p))) (f.seit += dt), (f.beginn += dt);
  f.pause = feuer || s.trupps.length > 0;
  for (const [p, r] of s.wer) if (!einsatz(w).has(p) && (p.script !== r.script || (!p.visible && r.raus === Infinity) || p.scene || p.aboard || p.follow)) {
    // Eine Geschichte oder ein neuer Tagesabschnitt hat ihn geholt.
    lässt(w, r);
    if (r.trupp.wippe) Object.assign(p, { lift: 0, hold: '' });
    s.wer.delete(p);
    r.trupp.leute = r.trupp.leute.filter((q) => q !== p);
  }
  // Brennt es, lassen die beiden an der Stange los und fangen nachher von vorn an.
  if (feuer) for (const t of s.trupps) if (t.phase === 'hängt' || t.phase === 'springt') (t.phase = 'springt'), (t.t = 0);
  for (const [p, r] of s.wer) if (p.lift > 0 && (r.fertig || !(r.trupp.phase === 'hängt' || r.trupp.phase === 'wippt' || (r.trupp.phase === 'springt' && r.trupp.t > 0)))) p.lift = Math.max(0, p.lift - 4 * dt);
  if (feuer) s.ruhig = w.time;
  else if (w.time - s.ruhig > VERSCHNAUFT && w.time - s.verteilt > 0.5) {
    s.verteilt = w.time;
    verteilt(w);
    for (const t of s.trupps) if (t.phase === 'sammelt') schautNach(w, t);
    for (const t of s.trupps) if (t.leute.length < (t.eilig ? t.groß : 3)) ergänzt(w, t);
  }
  // Was ein Trupp sich vorgenommen hat, lässt sich nicht noch einmal anzünden.
  for (const i of s.trupps.flatMap((t) => t.hölzer)) { const l = lage(w, i); if (!l.stufe && !l.funke) naht(w, i); }
  for (const t of [...s.trupps]) if (!feuer || t.leute.some((p) => hältNoch(t, p))) arbeitet(w, t, dt, feuer);
}
/** Hängt bei ihm gerade ein Holz an der Klammer, oder steht er auf dem Gleis? Dann macht er das erst fertig, auch wenn es brennt, und niemand ruft ihn weg. Vom Werk ruft man Erna nie weg. */
export function gebunden(w: World, p: Person): boolean {
  if (amWerk(p)) return true;
  const r = stand(w).wer.get(p);
  return !!r && !r.fertig && (hältNoch(r.trupp, p) || (r.reise?.tor ?? 0) > 0);
}
/** Aus `People.step`, vor dem Löschen. true: Er löscht in diesem Schritt nicht, er ist gebunden. */
export function trägtHolz(w: World, p: Person, dt: number): boolean {
  const s = stand(w);
  if (s.zeit !== w.time) (s.zeit = w.time), schritt(w, dt), altholzTakt(w);
  return !einsatz(w).has(p) && gebunden(w, p);
}
/** Aus `People.step`, je Person und Schritt. true: Er gehört gerade zu einem Trupp, sein eigener Ablauf wartet. */
export function tauschtMit(w: World, p: Person, dt: number): boolean {
  const s = stand(w), r = s.wer.get(p);
  if (!r) return false;
  if (r.fertig) return heim(w, p, r, dt), s.wer.has(p);
  if (!s.feuer || hältNoch(r.trupp, p)) return true;
  if ((r.reise?.tor ?? 0) > 0) arbeitet(w, r.trupp, p === r.trupp.leute[0] ? dt : 0, true);
  else Object.assign(p, { speed: 0, rush: false, pose: 'schau', note: 'lässt alles stehen. Erst wird gelöscht', hold: '' }), lässt(w, r);
  return true;
}
/** Tipp auf das Holz, den Kran oder die Leute daran: Dann geht es leichter, und eine Panne ist schneller vorbei. */
export function hilftHeben(w: World, at: { readonly x: number; readonly z: number }): string | null {
  for (const t of stand(w).trupps) {
    const i = t.hölzer[0] ?? -1, h = hölzer()[i];
    if (!h || !(t.phase in DAUER)) continue;
    const k = t.wippe ? { x: punkt(t.wippe, WEG, 0)[0], z: punkt(t.wippe, WEG, 0)[1] } : kranOrt(t);
    // Es hängt schräg über dem Schnee: Gemeint ist auch, wer unten oder oben hintippt.
    const holz = t.stücke.some((q) => { const g = (u: number): XZ => { const e = (u - q.an) * h.hoch * Math.cos(q.steil); return [q.x + Math.sin(q.ry) * e, q.z + Math.cos(q.ry) * e]; }; return q.i === i && q.art === 'neu' && q.fach < 0 && zurStrecke(at.x, at.z, g(FUSS), g(SPITZE)) < 1.6; });
    if (!holz && Math.min(Math.hypot(at.x - h.x, at.z - h.z), Math.hypot(at.x - t.klammer.x, at.z - t.klammer.z)) > 2.6 && Math.hypot(at.x - k.x, at.z - k.z) > 2) continue;
    t.schub = Math.min(3, t.schub + 1.5);
    w.emit('holztausch/ruck', i);
    return t.phase === 'falsch' ? 'Kopf hoch! Andersherum hält es besser.' : t.phase === 'schief' ? 'Ein kleiner Schubs, schon steht es gerade.' : t.phase === 'hängt' ? 'Zu leicht! Aber da kommt schon Verstärkung.' : 'Hau ruck! Mit dir geht es gleich viel leichter.';
  }
  return null;
}

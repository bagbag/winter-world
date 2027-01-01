import type { Spot } from '../contract.ts';
import type { XZ } from '../core/path.ts';
import { perWorld } from '../core/per-world.ts';
import { WACHE } from '../regions/streichholzwald/feuerwache/plan.ts';
import { GLOCKE, HAKEN, NAME, glocke } from '../regions/streichholzwald/feuerwache/life.ts';
import { floorAt } from '../world/layout.ts';
import { hölzer } from '../world/wald.ts';
import { bauszenen, gebunden } from './holztausch.ts';
import { eimerkette, type Eimerbild, type Eimerkette } from './loeschen/eimerkette.ts';
import { eistee, type Eistee, type Teebild } from './loeschen/eistee.ts';
import { abgestellt, schneeladung, type Schneebild, type Schneeladung } from './loeschen/schneeladung.ts';
import { amPlatz, pumpe, type Pumpbild, type Pumpe } from './loeschen/pumpe.ts';
import { SITZT, WIEDER_LUFT, fährtLos, löscherSeit, sein } from './loeschen/kerzenloescher.ts';
import { lichterketten, type Lichterketten } from './loeschen/lichterketten.ts';
import type { Bühne, Mittel } from './loeschen/mittel.ts';
import { schlauch, type Schlauch, type Schlauchbild } from './loeschen/schlauch.ts';
import { eilt, holzNord, imNorden, laufen, siehtSichUm, tor, vonFern, wegZu, zelle, type Lauf } from './loeschen/wege.ts';
import type { Person } from './people.ts';
import { HÜPFER, WURF, alle, alleVorbei, bemützt, beschildert, brände, duckt, herz, holt, lage, meldet, naht, schneeplatz, stummel, stülpt, trifft, wartet, type Lage } from './streichholz.ts';
import type { World } from './world.ts';

/**
 * Brandwart Löschke und seine Nachbarn. Ein Trupp hat einen Chef und löscht eines nach dem anderen, immer das nächste, das kein anderer Trupp hat:
 * erst mit Schneebällen, unter denen sich die Flamme wegduckt, dann mit einem Mittel aus `loeschen/`. Den müden Funken holt der Chef in seine Laterne,
 * und das Holz bekommt eine Mütze oder, wenn nur ein Stummel blieb, ein Schildchen. Ob die Flamme kleiner wird, entscheidet sie selbst
 * (`streichholz.ts`). Solange ruhen die eigenen Abläufe aller Beteiligten und wissen von nichts; danach steht jeder wieder genau da, wo er war.
 * Es gibt nur diesen einen Ablauf, ob eines brennt oder der ganze Wald. Je mehr brennt, desto mehr Trupps sind unterwegs, sonst ändert sich nichts.
 */
const LAUF = 6.2, HEIM = 5;
/** So lange wartet der Chef auf sein Mittel. Danach müssen Schneebälle reichen. */
const GEDULD = 18;
/** Für je so viele Feuer kommt ein Trupp, im Abstand von so vielen Sekunden, und zusammen sind es höchstens so viele Leute: Man soll sehen, wer was tut. */
const FEUER = 4, NACHSCHUB = 1.4, LEUTE = 20;
/** Brennen mehr als so viele, läutet Löschke erst so lange die Feuerglocke. */
const VIELE = 6, LÄUTET = 14;
/** So lange sitzt ein müder Funke im Schnee. Ist bis dahin niemand zu ihm unterwegs, geht er allein schlafen. */
const BLEIBT = 8;

/* ------------------------------------------------------------------- Der Einsatz */

type Phase = 'schnuppert' | 'eimer' | 'läuft' | 'wacht' | 'zielt' | 'wirft' | 'ärgert' | 'mittel' | 'funke' | 'holt' | 'mütze' | 'schild' | 'hilft' | 'erschrickt' | 'eilt' | 'läutet' | 'kommt' | 'jubelt' | 'heim' | 'geht';
export type Vorher = Pick<Person, 'x' | 'z' | 'goal' | 'pose' | 'rush' | 'mood' | 'note' | 'hold' | 'visible' | 'inside' | 'awake' | 'within' | 'lift'>;
type Einsatz = Lauf & {
  /** Wie er war, bevor es rauchte */
  readonly vorher: Vorher;
  readonly script: Person['script'];
  phase: Phase; seit: number; ziel: number; geschafft: number; würfe: number; geworfen: boolean;
  /** Er führt einen Trupp an. */ chef: boolean;
  /** Mit wem er löscht, null: noch allein oder auf dem Heimweg */ trupp: Trupp | null;
  /** Was er mitgebracht hat, stellt er auf dem Heimweg hier wieder ab. */ über: readonly XZ[] | null;
  /** Er lag schon im Bett. */ readonly bett: boolean;
  /** Durch dieses Tor kommt und geht er, null: Er war schon im Wald. */ tor: XZ | null;
};
/** Womit gelöscht wird, reihum: Beim nächsten Feuer kommt sicher etwas anderes. */
const MITTEL: readonly (() => Löschmittel)[] = [schlauch, eistee, schneeladung, eimerkette, pumpe];
type Kerzenlöscher = Mittel & { readonly art: 'löscher' };
type Löschmittel = Schlauch | Eistee | Schneeladung | Eimerkette | Pumpe | Kerzenlöscher;
/** An das eine Holz neben der Wache kommt der große Kerzenlöscher auf dem Turm heran. Dort braucht es niemanden sonst: Der Chef winkt hinauf. */
const kerzenlöscher = (): Kerzenlöscher => ({
  art: 'löscher', helfer: 1, mindestens: 0, beginnt: () => {}, bereit: () => true, panne: () => false, tipp: () => null, packtEin: () => {},
  chef(w, { ziel, chef: e }) {
    if (löscherSeit(w) === Infinity) fährtLos(w, WINKT), w.emit('löscher-los', ziel);
    const t = löscherSeit(w);
    Object.assign(e, { pose: t < 0.6 ? 'wink' : 'schau', mood: 'staunt', note: 'hält die Luft an. Der große Kerzenlöscher!' });
    if (t < 0.6) hin(e, WACHE[0], WACHE[2]);
    else hin(e, hölzer()[ziel]!.x, hölzer()[ziel]!.z);
    if (t >= SITZT && t < WIEDER_LUFT) stülpt(w, ziel, WIEDER_LUFT - t), w.emit('löscher-sitzt', ziel);
  },
  nachbar(w, { ziel, leute }, n) { Object.assign(leute[n]!, { speed: 0, rush: false, pose: 'schau', mood: 'staunt', note: 'schaut hinauf. Der große Kerzenlöscher!' }); hin(leute[n]!, hölzer()[ziel]!.x, hölzer()[ziel]!.z); },
});
/** So lange winkt er, bis der losfährt. */
const WINKT = 1.6;
/** `fragt`: wer noch gefragt wird, `gerufen`: seit wann das Mittel unterwegs ist, `versucht`: so viele Mittel kamen schon nicht zustande */
type Trupp = { readonly chef: Person; leute: Person[]; fragt: Person[]; readonly mittel: Löschmittel; gerufen: number; readonly versucht: number };
type Stand = {
  readonly wer: Map<Person, Einsatz>; readonly ketten: Lichterketten; /** Wann frühestens der nächste Trupp gerufen wird */ ruf: number; /** Für dieses Feuer hat er schon geläutet. */ geläutet: boolean; /** Irgendwo ist eine Flamme, und welche zuletzt */ brennt: boolean; zuletzt: number;
  /** Alle, die arbeiten, und was von fertigen Trupps noch eingepackt wird */ trupps: Trupp[]; packt: Löschmittel[]; /** So sind die Mittel an der Reihe. Was dran war, stellt sich hinten an. */ reihe: readonly (() => Löschmittel)[];
  /** Was noch in der Luft ist und trifft */ bälle: { readonly um: number; readonly ziel: number }[];
};
const stand = perWorld('löschke', (): Stand => ({ wer: new Map(), ketten: lichterketten(), ruf: 0, geläutet: false, brennt: false, zuletzt: 0, trupps: [], packt: [], reihe: MITTEL, bälle: [] }));
export const löschende: (w: World) => Stand = stand;
/** Beim nächsten Feuer ist dieses Mittel dran. Für Prüfungen */
export const alsNächstes = (w: World, art: Löschmittel['art']): void => { const n = MITTEL.findIndex((m) => m().art === art); stand(w).reihe = [...MITTEL.slice(n), ...MITTEL.slice(0, n)]; };
/** Wer gerade löscht, für die Kamera und für Prüfungen */
export const einsatz = (w: World): ReadonlyMap<Person, { readonly phase: Phase; readonly ziel: number; /** Sein Weg, zuletzt der Platz, an dem er stehen bleibt */ readonly pts: readonly XZ[] }> => stand(w).wer;

function wechselt(w: World, f: Einsatz, phase: Phase, pts: XZ[] = []): void {
  Object.assign(f, { phase, seit: w.time, pts, i: 0, geworfen: false });
}
/** Merkt sich, wie er war, und holt ihn vor die Tür, auch aus dem Bett. Mit `Object.assign` ist danach alles wieder wie vorher. */
export function holtHeraus(e: Person): Vorher {
  const { x, z, goal, pose, rush, mood, note, hold, visible, inside, awake, within, lift } = e;
  if ((inside || within) && e.home) {
    [e.x, e.z] = e.home.door;
    Object.assign(e, { visible: true, inside: false, within: '', awake: true, goal: e.home.ry, heading: e.home.ry, alpha: 0, fade: 4 });
  }
  e.greet = 0;
  e.lift = 0;
  return { x, z, goal, pose, rush, mood, note, hold, visible, inside, awake, within, lift };
}
function beginnt(w: World, e: Person, phase: Phase): Einsatz {
  const bett = e.inside && (!e.awake || nachts(w)), f: Einsatz = { chef: false, bett, vorher: holtHeraus(e), script: e.script, phase, seit: w.time, pts: [], i: 0, ziel: -1, geschafft: 0, würfe: 0, geworfen: false, trupp: null, über: null, tor: null };
  stand(w).wer.set(e, f);
  return f;
}
const zumHolz = (e: Person, i: number): XZ[] => { const h = hölzer()[i]!; return wegZu(e.x, e.z, [h.x, h.z], 2.6); };
/** Wirft drei Schneebälle auf den Kopf dieses Holzes. `vorbei`: Sie fliegen weiter. Rückgabe: Sekunden, bis sie da sind */
function wirft(w: World, e: Person, i: number, vorbei = false): number {
  const k = herz(w, i), t = 0.45 + Math.hypot(k.x - e.x, k.z - e.z) / 30, y = floorAt(e.x, e.z) + 0.9;
  for (const n of [-1, 0, 1]) w.people.fliegt({ x: e.x + n * 0.15, y: y + n * 0.1, z: e.z }, { x: k.x + n * 0.2, y: k.y + n * 0.2, z: k.z }, t, null, vorbei ? Infinity : t);
  return t;
}
/** Gelöscht und noch zu gebrauchen, und der Funke ist schon allein schlafen gegangen: Jetzt fehlt nur die Mütze. */
const ohneMütze = (l: Lage): boolean => l.aus < Infinity && l.geholt < Infinity && l.stufe === 0 && l.platz === 'holz' && l.mütze === null && l.stups === null && !stummel(l);
/** Was für diesen Chef als Nächstes dran ist: erst was brennt, dann wo ein Funke wartet oder noch die Mütze fehlt, sonst was glüht, und davon das Nächste auf seiner Seite vom Gleis. Was ein anderer Trupp schon hat, nicht. */
function nächstes(w: World, e: Person): number {
  // Gefragt wird in jedem Schritt, und fast immer brennt nichts.
  let best = -1, wert = Infinity, stufe = 2, vergeben: number[] | undefined, nord: boolean | undefined;
  for (const [i, q] of brände(w)) {
    const s = q.stufe === 3 ? 4 : wartet(q) || ohneMütze(q) ? 3 : q.mütze === null ? q.stufe : 0;
    if (s < stufe || (vergeben ??= ziele(w, e)).includes(i)) continue;
    const h = hölzer()[i]!, d = Math.hypot(h.x - e.x, h.z - e.z) + (holzNord(i) === (nord ??= imNorden(e.x, e.z)) ? 0 : 300);
    if (s > stufe || d < wert) [best, wert, stufe] = [i, d, s];
  }
  return best;
}
/** Was andere Chefs gerade vorhaben */
const ziele = (w: World, ohne: Person | null): number[] => [...stand(w).wer].filter(([o, f]) => f.chef && o !== ohne && f.phase !== 'heim').map(([, f]) => f.ziel);
const raucht = (w: World): number => { for (const [i, l] of brände(w)) if (l.stufe === 1) return i; return -1; };

/** Fährt an derselben Stelle fort, an der er war. */
function heim(w: World, e: Person, f: Einsatz, dt: number): boolean {
  if (f.phase === 'geht') {
    // Draußen vor dem Tor ist er aus dem Blick und wieder dort, wo er war.
    e.speed = 0;
    if (w.time - f.seit < 0.6) return true;
    Object.assign(e, f.vorher, { alpha: 0, fade: 2 });
    stand(w).wer.delete(e);
    return false;
  }
  if (f.phase !== 'heim') {
    const { x, z, inside, within } = f.vorher, [zx, zz] = f.tor ?? ((inside || within) && e.home ? e.home.door : [x, z]);
    const erst = f.über ? [...wegZu(e.x, e.z, f.über[0]!, 1.3), ...f.über] : [], [vx, vz] = erst.at(-1) ?? [e.x, e.z];
    if (f.tor) wechselt(w, f, 'heim', [...erst, ...wegZu(vx, vz, f.tor, 2)]);
    else wechselt(w, f, 'heim', [...erst, ...(Math.hypot(vx - zx, vz - zz) > 0.05 ? wegZu(vx, vz, [zx, zz], 1.3) : []), [zx, zz]]);
    if (f.tor && !f.über && e.hold !== 'eimer' && e.hold !== 'tritt') e.hold = '';
    e.note = f.geschafft ? 'zählt unterwegs die Mützen' : stand(w).brennt ? 'packt schnell ein. Da brennt ja noch mehr!' : 'geht zurück. Falscher Alarm';
    e.mood = 'froh';
  }
  if (!laufen(e, f, dt, Math.max(HEIM, eilt(f) * 0.8))) return true;
  if (f.tor) return wechselt(w, f, 'geht'), (e.visible = false), true;
  Object.assign(e, f.vorher, { speed: 0 });
  stand(w).wer.delete(e);
  return false;
}

export const nachts = (w: World): boolean => w.hour > 22 || w.hour < 6;
/** Nachts löschen sie leise, damit die anderen weiterschlafen: So laut sind Glocke, Rufe, Löschen und Jubel dann. */
export const leise = (w: World): number => (nachts(w) ? 0.4 : 1);
/** Nachts geht es schneller. */
const bühne = (w: World, f: Einsatz, q: Trupp): Bühne => ({ ziel: f.ziel, kurz: nachts(w), chef: q.chef, leute: q.leute });
/** Wer zu einem Mittel gehört, hält bei keinem anderen den Schlauch. */
const EIGENES = (): readonly string[] => MITTEL.flatMap((m) => { const { wer, zuerst } = m(); return [...(wer ? [wer] : []), ...(zuerst ?? [])]; });
/** Wer drinnen am Tresen steht, kommt heraus, wenn man gerade ihn braucht. */
const drinnen = (e: Person): boolean => !e.visible && !!e.within && !!e.home && zuFuß({ ...e, within: '', inside: true });
/** Wer auf einem niedrigen Podest wartet, steigt herunter. Mitten in der Arbeit dort bleibt er. */
const amPodest = (e: Person): boolean => e.lift > 0 && e.lift < 0.6 && e.pose !== 'arbeit' && zuFuß({ ...e, lift: 0 });
/** Ob der, dem das Mittel gehört, gerade kommen kann */
const kommt = (e: Person): boolean => zuFuß(e) || drinnen(e) || amPodest(e);
/** Von hier läuft er los: aus dem Haus durch die Tür. */
const tür = (e: Person): XZ => (e.inside || e.within ? e.home!.door : [e.x, e.z]);
/** Er löscht noch nicht mit, und seine Hände sind frei. */
const zuHaben = (w: World, o: Person): boolean => { const f = stand(w).wer.get(o); return (!f || (f.phase === 'heim' && !f.über)) && !gebunden(w, o); };
/** So viele löschen gerade. Wer heimgeht, zählt nicht mehr. */
const dabei = (w: World): number => { let n = 0; for (const f of stand(w).wer.values()) if (f.phase !== 'heim' && f.phase !== 'geht') n++; return n; };
/** Wie viele noch dazukommen dürfen. Wen ein Trupp noch braucht, für den ist der Platz schon vergeben: Sonst stünden lauter Chefs ohne Helfer da. */
function plätze(w: World): number {
  const s = stand(w);
  let n = LEUTE - dabei(w);
  for (const f of s.wer.values()) if (f.chef && !f.trupp && f.phase !== 'heim') n--;
  for (const q of s.trupps) if (q.fragt.length) n -= Math.max(0, q.mittel.mindestens - q.leute.length);
  return n;
}
/** Ob es für einen Trupp mit dem Mittel reicht, das vorn in der Reihe steht. Sonst nähmen kleine Trupps den großen Mitteln immer den Platz weg. `eigene`: Die hier werden dafür frei. */
const reicht = (w: World, eigene = 0): boolean => plätze(w) + eigene > stand(w).reihe.map((m) => m()).find((m) => !(m.weit && nachts(w)))!.mindestens;
/** Von weiter her käme jemand zu spät: Dann ist einer durchs Tor schneller da. */
const WALDWEG = 110;
/** Stellt einen Trupp zusammen, mit dem Mittel, das dran ist. Ist es gerade nicht zu haben, kommt das nächste. Gefragt werden die Nächsten zuerst; wer mitfährt oder in einer Geschichte steckt, bleibt dort. */
function ruft(w: World, e: Person, f: Einsatz, versucht = 0): Trupp {
  const s = stand(w), h = hölzer()[f.ziel]!, nord = imNorden(e.x, e.z), eigenes = EIGENES(), weit = (o: Person): number => Math.hypot(o.x - e.x, o.z - e.z), frei = (o: Person): boolean => o !== e && zuHaben(w, o) && imWald(o) && imNorden(o.x, o.z) === nord;
  const stellt = (mittel: Löschmittel, fragt: Person[], n: number): Trupp => { const q: Trupp = { chef: e, leute: [], fragt, mittel, gerufen: w.time, versucht: n }; s.trupps.push(q); mittel.beginnt(w, bühne(w, f, q)); return q; };
  if (f.ziel === sein() && lage(w, f.ziel).rest === 1 && löscherSeit(w) === Infinity) return stellt(kerzenlöscher(), [], MITTEL.length);
  // Seinen einen Platz hat er schon, weil er noch keinen Trupp hat.
  const übrig = plätze(w) + 1;
  /** Wen er dafür fragt. null: Es geht hier gerade nicht. */
  const wen = (mittel: Löschmittel): Person[] | null => {
    const { wer, zuerst = [] } = mittel, rang = (o: Person): number => (zuerst.includes(o.name) ? zuerst.indexOf(o.name) : zuerst.length);
    const fragt = w.people.list.filter((o) => frei(o) && (wer ? o.name === wer && kommt(o) : o.name !== NAME && (zuerst.includes(o.name) || !eigenes.includes(o.name)) && o.circle.region === 'streichholzwald' && zuFuß(o))).sort((a, b) => rang(a) - rang(b) || weit(a) - weit(b));
    if (mittel.weit) {
      // Erst wer in der Nähe ist, dann so viele von draußen, dass auch noch jemand ausfallen darf, zuletzt wer am anderen Ende des Waldes ist.
      const groß = fragt.filter((o) => o.kind === 'mensch' && !o.pet && !o.carry), nah = (o: Person): boolean => Math.hypot(o.x - h.x, o.z - h.z) < WALDWEG;
      fragt.splice(0, Infinity, ...groß.filter(nah), ...vonFern(w, (o) => o.kind === 'mensch' && !o.carry && !eigenes.includes(o.name) && zuFuß(o) && zuHaben(w, o)).slice(0, 14), ...groß.filter((o) => !nah(o)));
    } else if (!wer) fragt.push(...vonFern(w, (o) => !o.carry && !eigenes.includes(o.name) && zuFuß(o) && zuHaben(w, o)).slice(0, 6));
    const erster = fragt[0];
    return erster && mittel.geht?.(w, f.ziel, imWald(erster) ? tür(erster) : tor(h, 0)) !== false ? fragt : null;
  };
  const nimmt = (neu: () => Löschmittel, mittel: Löschmittel, fragt: Person[]): Trupp => { s.reihe = [...s.reihe.filter((m) => m !== neu), neu]; return stellt(mittel, fragt, versucht); };
  for (const neu of versucht < MITTEL.length - 1 ? s.reihe : []) {
    const mittel = neu();
    // So viele holt er nachts nicht aus dem Bett, und wofür kein Platz mehr ist oder was ein anderer Trupp hat, das lässt er. Was nicht geht, bleibt vorn in der Reihe.
    const fragt = (mittel.weit && nachts(w)) || mittel.mindestens > übrig || (mittel.einzig && [...s.trupps.map((q) => q.mittel), ...s.packt].some((m) => m.art === mittel.art)) ? null : wen(mittel);
    if (fragt) return nimmt(neu, mittel, fragt);
  }
  // Der Schlauch geht fast überall: Er kommt, wenn alles andere nicht geht. Jenseits vom Gleis reicht nicht einmal er hin, dann hilft nur Schnee.
  const letztes = schlauch();
  return nimmt(schlauch, letztes, wen(letztes) ?? []);
}
/** Dieser Trupp ist fertig: Das Mittel wird eingepackt, und alle außer dem Chef gehen heim. */
function löstAuf(w: World, q: Trupp): void {
  const s = stand(w);
  q.mittel.packtEin(w, q.leute);
  s.packt.push(q.mittel);
  for (const e of q.leute) { const f = s.wer.get(e); if (f) f.über = q.mittel.zurück?.(w, e) ?? null; }
  s.trupps = s.trupps.filter((o) => o !== q);
  for (const f of s.wer.values()) if (f.trupp === q) f.trupp = null;
}
/** Fragt einen je Schritt, sonst stockte das Bild. */
function sammelt(w: World, q: Trupp, i: number): void {
  const s = stand(w), h = hölzer()[i]!;
  if (q.leute.length >= (nachts(w) ? q.mittel.mindestens : q.mittel.helfer)) return void (q.fragt = []);
  if (dabei(w) >= LEUTE || (q.leute.length >= q.mittel.mindestens && plätze(w) <= 0)) return;
  const o = q.fragt.shift();
  if (!o || !zuHaben(w, o) || !(q.mittel.wer ? kommt(o) : zuFuß(o))) return;
  if (!imWald(o)) {
    // Eben war er noch daheim, gleich kommt er durchs Tor.
    const f = beginnt(w, o, 'kommt');
    f.tor = tor(h, q.leute.length);
    f.trupp = q;
    o.hold = '';
    o.visible = false;
    return void q.leute.push(o);
  }
  const [x, z] = tür(o), [gx, gz] = wegZu(x, z, [h.x, h.z], 5).at(-1) ?? [x, z];
  // Wer hinter einem Zaun oder auf einem Podest steht, kommt nicht heraus.
  if (Math.hypot(gx - h.x, gz - h.z) > 9 && Math.hypot(gx - x, gz - z) < 12) return;
  const f = s.wer.get(o) ?? beginnt(w, o, 'hilft');
  wechselt(w, f, 'hilft');
  f.über = null;
  f.trupp = q;
  o.hold = '';
  q.leute.push(o);
}
/** Alle machen dasselbe Gesicht, während der Funke müde wird und das Holz seine Mütze bekommt. */
function schautZu(w: World, e: Person, i: number, jubelt: boolean): void {
  const h = hölzer()[i]!;
  e.speed = 0;
  e.rush = false;
  e.pose = jubelt ? 'jubel' : 'schau';
  e.mood = jubelt ? 'lacht' : 'froh';
  e.note = jubelt ? 'jubelt. Geschafft!' : 'ist ganz leise. Sie schläft gleich ein';
  // Zum Jubeln drehen sie sich um, zu dem, der zuschaut.
  if (jubelt) hin(e, w.viewer.x, w.viewer.z);
  else hin(e, h.x, h.z);
}
/** Neben der Stelle für das Schildchen, auf der Seite, von der man zuschaut */
function davor(w: World, h: { readonly x: number; readonly z: number }): XZ {
  const a = Math.atan2(w.viewer.x - h.x, w.viewer.z - h.z) + 0.6;
  return [h.x + Math.sin(a) * 2, h.z + Math.cos(a) * 2];
}
/** Der Chef eines Trupps */
function einzeln(w: World, e: Person, f: Einsatz, dt: number): boolean {
  const s = stand(w), t = w.time - f.seit, los = (): void => {
    f.ziel = nächstes(w, e);
    if (f.ziel < 0) return;
    e.note = 'rennt los. Endlich ein Feuer!';
    e.mood = 'staunt';
    if (e.name === NAME && e.hold !== 'eimer' && !f.geschafft && Math.hypot(e.x - HAKEN.at[0], e.z - HAKEN.at[1]) < 14) wechselt(w, f, 'eimer', [...wegZu(e.x, e.z, HAKEN.via![0]!, 1.2), ...HAKEN.via!, HAKEN.at]);
    else wechselt(w, f, 'läuft', zumHolz(e, f.ziel));
    // Beim nächsten Feuer kommt ein anderes Mittel dran.
    if (f.trupp) löstAuf(w, f.trupp);
  };
  if (f.phase === 'heim' && !f.über && reicht(w) && nächstes(w, e) >= 0) return los(), true;
  if (f.phase === 'schnuppert') {
    if (f.bett && t < WACHT_AUF) return Object.assign(e, { speed: 0, pose: 'schau', mood: 'müde', note: 'gähnt. Wer zündelt denn um diese Zeit?' }), true;
    if (nächstes(w, e) >= 0) return los(), true;
    const i = raucht(w);
    if (i < 0) return heim(w, e, f, dt);
    hin(e, hölzer()[i]!.x, hölzer()[i]!.z);
    e.pose = 'schau';
    e.note = 'schnuppert. Riecht es hier nach Rauch?';
    return true;
  }
  switch (f.phase) {
    case 'erschrickt':
      Object.assign(e, { speed: 0, pose: 'schreck', mood: 'staunt', note: 'erschrickt. So viele auf einmal!' });
      if (t > 1.3) wechselt(w, f, 'eilt', [...wegZu(e.x, e.z, GLOCKE.via![0]!, 1.2), ...GLOCKE.via!, GLOCKE.at]);
      return true;
    case 'eilt':
      e.note = 'rennt zur Feuerglocke';
      if (laufen(e, f, dt, eilt(f))) wechselt(w, f, 'läutet'), Object.assign(glocke(w), { von: w.time, bis: Infinity });
      return true;
    case 'läutet':
      hin(e, ...GLOCKE.face as [number, number]);
      e.pose = 'arbeit';
      e.note = 'läutet. Diesmal ist es keine Übung!';
      if (t < LÄUTET) return true;
      glocke(w).bis = w.time;
      los();
      return f.ziel >= 0 || heim(w, e, f, dt);
  }
  if (f.phase === 'heim' || f.ziel < 0) return heim(w, e, f, dt);
  const l = lage(w, f.ziel), h = hölzer()[f.ziel]!;
  if (l.stufe === 3) f.trupp ??= ruft(w, e, f);
  if (l.stufe === 3 || l.mütze !== null || wartet(l)) naht(w, f.ziel);
  // Ist niemand gekommen, versucht er es mit dem nächsten Mittel.
  if (l.stufe === 3 && f.trupp && !f.trupp.fragt.length && f.trupp.leute.length < f.trupp.mittel.mindestens && f.trupp.versucht < MITTEL.length - 1) { const { versucht } = f.trupp; löstAuf(w, f.trupp); f.trupp = ruft(w, e, f, versucht + 1); }
  const q = f.trupp;
  if (q) q.leute = q.leute.filter((o) => s.wer.get(o)?.trupp === q);
  if (q?.fragt.length && l.stufe === 3) sammelt(w, q, f.ziel);
  // Kommt kein Mittel, müssen Schneebälle reichen.
  const m = q && (q.leute.length >= q.mittel.mindestens || q.fragt.length) && (q.mittel.bereit() || w.time - q.gerufen < (q.mittel.geduld ?? GEDULD)) ? q.mittel : null, bereit = !!m?.bereit();
  switch (f.phase) {
    case 'eimer':
      if (laufen(e, f, dt, LAUF)) e.hold = 'eimer', wechselt(w, f, 'läuft', [HAKEN.via![1]!, HAKEN.via![0]!, ...wegZu(...HAKEN.via![0]!, [h.x, h.z], 2.6)]);
      return true;
    case 'läuft': case 'wacht': {
      const dran = l.stufe < 3 ? nächstes(w, e) : f.ziel;
      // Von selbst verpufft oder abgebrannt, und anderswo brennt es noch
      if (dran !== f.ziel && (!(wartet(l) || ohneMütze(l)) || lage(w, dran).stufe === 3)) return dran >= 0 ? (los(), true) : l.aus < Infinity ? (wechselt(w, f, 'jubelt'), true) : heim(w, e, f, dt);
      if (f.phase === 'läuft' && !laufen(e, f, dt, eilt(f))) return true;
      hin(e, h.x, h.z);
      e.hold = '';
      if (wartet(l)) wechselt(w, f, 'funke');
      else if (ohneMütze(l)) wechselt(w, f, 'mütze');
      else if (l.stufe === 3) wechselt(w, f, 'zielt');
      else {
        e.pose = 'schau';
        e.note = 'passt auf, ob es wirklich brennt';
        if (f.phase === 'läuft') wechselt(w, f, 'wacht');
        // Glut allein streut er mit Schnee zu.
        else if (t > 3 && l.seit > 8) wechselt(w, f, 'wirft');
      }
      return true;
    }
    case 'zielt':
      hin(e, h.x, h.z);
      e.pose = 'schau';
      e.mood = 'staunt';
      e.note = 'zielt genau. Es brennt wirklich!';
      if (wartet(l)) wechselt(w, f, 'funke');
      else if (bereit) wechselt(w, f, 'mittel');
      else if (t > 0.9 && l.seit > 3.2 && !(m && nachts(w))) wechselt(w, f, 'wirft');
      return true;
    case 'wirft':
      e.pose = 'wirf';
      e.note = 'löscht. Pffft!';
      if (!f.geworfen && t > 0.42) {
        f.geworfen = true;
        // Unter seinen Bällen duckt sie sich weg. Kommt sonst keine Hilfe, trifft er zweimal von dreien.
        const vorbei = l.stufe === 3 && !l.winzig && (!!m || f.würfe++ % 3 === 0), um = w.time + wirft(w, e, f.ziel, vorbei);
        if (vorbei) duckt(w, f.ziel, um);
        else s.bälle.push({ um, ziel: f.ziel });
      }
      if (t > 1.2) wechselt(w, f, wartet(l) ? 'funke' : l.duckt < 1 ? 'ärgert' : 'zielt');
      return true;
    case 'ärgert':
      e.pose = 'verdutzt';
      e.note = 'staunt. Sie hat sich geduckt!';
      if (t > 1.7 || bereit || wartet(l)) wechselt(w, f, 'zielt');
      return true;
    case 'mittel':
      if (wartet(l) || !m) wechselt(w, f, wartet(l) ? 'funke' : 'zielt');
      else m.chef(w, bühne(w, f, q!), dt);
      return true;
    case 'funke': {
      // Sie gähnt noch. Er kommt mit der Laterne näher.
      const p = schneeplatz(f.ziel);
      if (!f.geworfen) f.geworfen = true, (f.pts = wegZu(e.x, e.z, [p.x, p.z], 1.6)), (f.i = 0);
      e.hold = 'laterne';
      e.mood = 'froh';
      if (laufen(e, f, dt, 2.4)) schautZu(w, e, f.ziel, false), l.schnee > 0 && hin(e, p.x, p.z);
      e.note = l.wer === 'kind' ? 'staunt. Wer hat denn da so gut gezielt?' : 'hält ihr die Laterne hin. Schlaf gut!';
      if (f.i >= f.pts.length && l.schnee > HÜPFER + 0.3 && t > (f.bett ? 2.8 : nachts(w) ? 1.4 : 2.6)) {
        // Sitzt er jenseits vom Gleis, geht er allein schlafen.
        if (Math.hypot(e.x - p.x, e.z - p.z) > 6) s.ketten.schickt(w, f.ziel);
        else holt(w, f.ziel, laterne(e));
        if (!wartet(lage(w, f.ziel))) wechselt(w, f, 'holt');
      }
      return true;
    }
    case 'holt':
      if (t > 1.4) stummel(l) ? wechselt(w, f, 'schild', wegZu(e.x, e.z, davor(w, h), 0.5)) : wechselt(w, f, 'mütze');
      return true;
    case 'schild':
      e.hold = '';
      e.note = 'steckt ein Schildchen dazu: Neues kommt!';
      // Er geht dorthin, wo man es sieht. Ist da kein Hinkommen, steckt er es hier.
      if (f.i < f.pts.length && t < 6) {
        if (laufen(e, f, dt, 3.4)) f.seit = w.time;
        return true;
      }
      hin(e, h.x, h.z);
      e.pose = 'beugt';
      if (!f.geworfen && t > 0.9) f.geworfen = true, beschildert(w, f.ziel, Math.atan2(w.viewer.x - h.x, w.viewer.z - h.z));
      if (t > 1.8 && f.geworfen) (e.hold = 'laterne'), wechselt(w, f, 'jubelt');
      return true;
    case 'mütze':
      e.hold = '';
      e.pose = 'wirf';
      e.note = 'setzt ihm eine Mütze auf. Vorsicht ist Vorsicht';
      if (!f.geworfen && t > 0.35) f.geworfen = true, bemützt(w, f.ziel, hand(e)), w.emit('holz-mütze', f.ziel);
      if (t > 0.5 + WURF) (e.hold = 'laterne'), wechselt(w, f, 'jubelt');
      return true;
    case 'jubelt': {
      const weiter = nächstes(w, e) >= 0 && reicht(w, 1 + (q?.leute.length ?? 0));
      schautZu(w, e, f.ziel, true);
      if (t < (weiter ? 0.8 : 2.6)) return true;
      f.geschafft++;
      return weiter ? (los(), true) : heim(w, e, f, dt);
    }
    default:
      return heim(w, e, f, dt);
  }
}
/** Ein Nachbar tut, was das Mittel von ihm will, und jubelt mit. */
function hilft(w: World, e: Person, f: Einsatz, dt: number): boolean {
  const q = f.trupp, c = q && stand(w).wer.get(q.chef), n = q?.leute.indexOf(e) ?? -1;
  if (f.phase !== 'hilft' || !q || !c || n < 0) return heim(w, e, f, dt);
  f.geschafft = c.geschafft;
  if (lage(w, c.ziel).stufe === 3) q.mittel.nachbar(w, bühne(w, c, q), n, dt);
  else schautZu(w, e, c.ziel, c.phase === 'jubelt'), (e.hold = '');
  return true;
}
/** Ein Tipp hierhin löst, was gerade klemmt. Was dann zu sagen ist, sonst null */
export function löstPanne(w: World, at: Spot): string | null {
  for (const q of stand(w).trupps) { const sagt = q.mittel.tipp(w, at); if (sagt) return sagt; }
  return null;
}
/** Wo an diesem Holz ein Gerät steht oder stehen wird und wer daran arbeitet, zuerst seine Mitte, dann der Chef */
export const aufbau = (w: World, holz: number): readonly XZ[] => stand(w).trupps.find((q) => stand(w).wer.get(q.chef)?.ziel === holz)?.mittel.aufbau?.() ?? [];
/** Alle Mittel einer Art, die draußen sind, jedes mit dem Trupp, der es gerade braucht */
function* draußen<A extends Löschmittel['art']>(w: World, art: A): Generator<readonly [Extract<Löschmittel, { art: A }>, Bühne | null]> {
  const { trupps, packt, wer } = stand(w), ist = (m: Löschmittel): m is Extract<Löschmittel, { art: A }> => m.art === art;
  for (const q of trupps) { const c = wer.get(q.chef); if (ist(q.mittel)) yield [q.mittel, c ? bühne(w, c, q) : null]; }
  for (const m of packt) if (ist(m)) yield [m, null];
}
/** Was von allen Schläuchen zu sehen ist */
export const schläuche = (w: World): Schlauchbild[] => [...[...draußen(w, 'schlauch')].map(([m, b]) => m.bild(w, b)), ...[...draußen(w, 'pumpe')].map(([m, b]) => m.rohr(w, b))].filter((b) => b !== null);
/** Was von Kühls Eistee zu sehen ist */
export const eistees = (w: World): Teebild[] => [...draußen(w, 'eistee')].map(([m, b]) => m.bild(w, b)).filter((b) => b !== null);
/** Was von Haspels Schneeladung zu sehen ist. */
export const schneeladungen = (w: World): Schneebild[] => [...draußen(w, 'schnee')].map(([m, b]) => m.bild(w, b)).filter((b) => b !== null);
/** Haspels Schlitten, solange er am Kran steht. null: Er ist unterwegs. */
export const schlittenAmKran = (w: World): Schneebild | null => abgestellt(w);
/** Was von den Eimerketten zu sehen ist */
export const eimerketten = (w: World): Eimerbild[] => [...draußen(w, 'eimer')].map(([m, b]) => m.bild(w, b)).filter((b) => b !== null);
/** Was von Spritzenwagen im Einsatz zu sehen ist */
export const pumpen = (w: World): Pumpbild[] => [...draußen(w, 'pumpe')].map(([m, b]) => m.bild(w, b)).filter((b) => b !== null);
/** Der Spritzenwagen, solange er an der Wache steht. null: Er ist unterwegs. */
export const wagenAnDerWache = (w: World): Pumpbild | null => amPlatz(w);
/** Einmal je Schritt: was fliegt, was von selbst geschieht, ob noch ein Trupp kommt, und welcher fertig ist oder seinen Chef verloren hat */
function läuft(w: World, dt: number): void {
  const s = stand(w);
  meldet(w, dt);
  if (s.bälle.length) s.bälle = s.bälle.filter((b) => w.time < b.um || (trifft(w, b.ziel, 'leute', 0.34), false));
  if (s.packt.length) s.packt = s.packt.filter((m) => m.art !== 'löscher' && m.bild(w, null));
  abgestellt(w);
  amPlatz(w);
  s.ketten.schritt(w);
  for (const q of s.trupps) { const c = s.wer.get(q.chef); if (!c || c.phase === 'heim') löstAuf(w, q); }
  const feuer: number[] = [], vergeben = new Set(ziele(w, null));
  let bald = false, müde = -1;
  for (const [i, l] of brände(w)) {
    if (l.stufe === 3) feuer.push(i);
    else if (l.seit < 0 && !hölzer()[i]!.mütze) bald = true;
    if (müde < 0 && wartet(l) && l.schnee > BLEIBT && !vergeben.has(i)) müde = i;
  }
  if (müde >= 0) s.ketten.schickt(w, müde);
  if (!feuer.length && !bald) {
    if (s.brennt && s.geläutet) w.emit('holz-geschafft', s.zuletzt);
    s.brennt = s.geläutet = false;
    if (alle(w) !== null && !dabei(w)) alleVorbei(w);
    return;
  }
  if (!s.brennt) s.brennt = true, s.ketten.weckt();
  s.zuletzt = feuer[0] ?? s.zuletzt;
  holtTrupp(w, feuer, vergeben);
}
/** Brennt mehr, als die Trupps schaffen, kommt noch einer: auf die Seite vom Gleis, auf der es am nötigsten ist, aus dem Wald oder durch ein Tor. */
function holtTrupp(w: World, feuer: readonly number[], vergeben: ReadonlySet<number>): void {
  const s = stand(w), chefs = [...s.wer].filter(([, f]) => f.chef && f.phase !== 'heim'), l = hölzer();
  if (!chefs.length || w.time < s.ruf || chefs.length >= Math.ceil(feuer.length / FEUER) || !reicht(w)) return;
  s.ruf = w.time + NACHSCHUB;
  const nötig = (nord: boolean): number => feuer.filter((i) => holzNord(i) === nord).length / (chefs.filter(([o]) => imNorden(o.x, o.z) === nord).length + 0.5), nord = nötig(true) > nötig(false);
  const ziel = feuer.find((i) => !vergeben.has(i) && holzNord(i) === nord);
  if (ziel === undefined) return;
  const h = l[ziel]!, eigenes = EIGENES(), kann = (o: Person): boolean => o.name !== NAME && !eigenes.includes(o.name) && o.kind !== 'kind' && !o.pet && zuFuß(o) && zuHaben(w, o), weit = (o: Person): number => Math.hypot(o.x - h.x, o.z - h.z);
  const nah = w.people.list.filter((o) => imWald(o) && imNorden(o.x, o.z) === nord && o.circle.region === 'streichholzwald' && kann(o)).sort((a, b) => weit(a) - weit(b))[0], e = nah ?? vonFern(w, kann)[0];
  if (!e) return;
  const f = s.wer.get(e) ?? beginnt(w, e, 'schnuppert');
  wechselt(w, f, nah ? 'schnuppert' : 'kommt');
  f.chef = true;
  f.über = null;
  e.hold = '';
  if (!nah) (f.tor = tor(h, chefs.length)), (e.visible = false);
}

/** Die müden Funken, die gerade allein schlafen gehen, und wie viele schon in ihren Laternen liegen */
export const funkenzug = (w: World): Lichterketten => stand(w).ketten;
/** Alle Streichhölzer waren an, keines brennt mehr, und die Ersten jubeln. */
export const geschafft = (w: World): boolean => alle(w) !== null && !stand(w).brennt && [...stand(w).wer.values()].some((f) => f.phase === 'jubelt');

export type Tat = 'läutet' | 'rennt' | 'löscht' | 'mittel' | 'panne' | 'rückschlag' | 'holt' | 'mützt' | 'jubelt' | 'bringt' | 'baut';
/** Was einer der Beteiligten gerade tut, für die Kamera. Eine je Person. */
export type Szene = {
  readonly wer: Person; readonly tat: Tat; /** Womit: ein Mittel, sonst null */ readonly mittel: Löschmittel['art'] | null;
  /** Wer sonst dazugehört und im Bild sein soll */ readonly mit: readonly Person[]; /** Das Holz, um das es geht, sonst -1 */ readonly holz: number;
  /** 0 ruhig … 1 das muss man sehen */ readonly spannend: number; /** Seit wann, Weltzeit */ readonly seit: number;
};
const TATEN: Partial<Record<Phase, readonly [Tat, number]>> = { erschrickt: ['rennt', 0.7], eilt: ['rennt', 0.6], läutet: ['läutet', 0.8], eimer: ['rennt', 0.4], läuft: ['rennt', 0.4], wacht: ['löscht', 0.2], zielt: ['löscht', 0.5], wirft: ['löscht', 0.6], ärgert: ['rückschlag', 0.8], funke: ['holt', 0.6], holt: ['holt', 0.6], mütze: ['mützt', 0.5], schild: ['mützt', 0.3], jubelt: ['jubelt', 0.7] };
/** Alle, die gerade löschen oder neue Hölzer aufstellen, ob eines brannte oder alle */
export function szenen(w: World): Szene[] {
  const { wer } = stand(w), aus: Szene[] = [];
  for (const [e, f] of wer) {
    const q = f.trupp, c = q ? wer.get(q.chef) : f;
    if (!c || !e.visible || f.phase === 'heim' || f.phase === 'geht') continue;
    const m = q?.mittel, l = c.ziel >= 0 ? lage(w, c.ziel) : null, amWerk = !!m && l?.stufe === 3 && (f.phase === 'mittel' || (f.phase === 'hilft' && c.phase === 'mittel'));
    const [tat, spannend] = l?.stufe === 3 && l.lodert < 1.5 ? ['rückschlag', 0.95] as const : amWerk ? (m.panne() ? ['panne', 1] as const : ['mittel', 0.85] as const) : f.phase === 'hilft' && l?.stufe === 3 ? ['rennt', 0.5] as const : TATEN[f.phase === 'hilft' ? c.phase : f.phase] ?? ['rennt', 0.3] as const;
    const seit = tat === 'rückschlag' && l && l.lodert < 1.5 ? w.time - l.lodert : (f.phase === 'hilft' ? c : f).seit;
    aus.push({ wer: e, tat, mittel: m && (amWerk || f.phase === 'hilft') ? m.art : null, mit: q ? [q.chef, ...q.leute].filter((o) => o !== e && o.visible && Math.hypot(o.x - e.x, o.z - e.z) < 9) : [], holz: c.ziel, spannend, seit });
  }
  return [...aus, ...bauszenen(w)];
}

/** Aus dem Bett geholt: Er löscht im Nachthemd. */
export const geweckt = (w: World, e: object): boolean => stand(w).wer.get(e as Person)?.bett ?? false;
/** So lange gähnt Löschke erst einmal vor seiner Tür. */
const WACHT_AUF = 2.4;
/** Sekunden, seit ein Geweckter gähnt: Löschke vor der Tür, und wenn die Flamme gähnt, steckt sie erst ihn an und dann den Nachbarn. Sonst negativ oder unendlich */
export function gähntMüde(w: World, e: object): number {
  const f = stand(w).wer.get(e as Person);
  if (!f?.bett) return Infinity;
  if (f.phase === 'schnuppert') return w.time - f.seit;
  const chef = f.phase === 'funke' || f.phase === 'holt', c = chef ? f : f.phase === 'hilft' && f.trupp ? stand(w).wer.get(f.trupp.chef) : null;
  return c ? lage(w, c.ziel).aus - (chef ? 1.1 : 2) : Infinity;
}

/** Er ist zu Fuß und hat gerade nichts vor, das man nicht unterbrechen kann. Ohne eigenen Ablauf, wie die Paketboten, führt ihn schon jemand anderes. */
export const zuFuß = (e: Person): boolean => e.kind !== 'fuchs' && !!e.script && !e.scene && !e.follow && !e.mate && !e.lift && !e.aloft && !e.aboard && !e.within && !e.day?.call?.bleibt?.()
  && (e.inside ? !!e.home : e.visible && (e.pose === 'geh' || e.pose === 'steh' || e.pose === 'schau' || e.pose === 'arbeit' || e.pose === 'plauder' || e.pose === 'wink'));
/** Wo er die Laterne hält */
const laterne = (e: Person): Spot => ({ x: e.x + Math.sin(e.goal) * 0.24 - Math.cos(e.goal) * 0.17, y: floorAt(e.x, e.z) + 0.55, z: e.z + Math.cos(e.goal) * 0.24 + Math.sin(e.goal) * 0.17 });
const hand = (e: Person): Spot => ({ x: e.x, y: floorAt(e.x, e.z) + 1, z: e.z });
const hin = (e: Person, x: number, z: number): void => void (e.goal = Math.atan2(x - e.x, z - e.z));
const imWald = (e: Person): boolean => zelle(e.x, e.z) >= 0;

/** true: Der eigene Ablauf von `e` ruht in diesem Schritt. `s`: `löschende(w)` */
export function löschtMit(w: World, s: Stand, e: Person, dt: number): boolean {
  const chef = e.name === NAME;

  if (chef) läuft(w, dt);
  let f = s.wer.get(e);
  if (f && (f.script !== e.script || (!e.visible && f.phase !== 'kommt' && f.phase !== 'geht'))) {
    // Ein neuer Tagesabschnitt hat ihn schon anderswo hingestellt.
    if (f.phase === 'läutet') glocke(w).bis = w.time;
    e.rush = false;
    // Er fängt womöglich gleich neu an, dann fände sein alter Trupp bei ihm kein Ziel.
    if (f.chef && f.trupp) löstAuf(w, f.trupp);
    if (!e.visible && !e.inside && !f.vorher.inside) e.visible = f.vorher.visible;
    s.wer.delete(e);
    f = undefined;
  }
  // Nach einer guten Viertelminute kennt er den ganzen Wald, eilt es, in wenigen Sekunden.
  if (chef) siehtSichUm(f ? 150 : 60);
  // Eben war er noch daheim, jetzt kommt er durchs Tor.
  if (f?.phase === 'kommt') {
    if (!e.visible && w.time - f.seit > 0.6) [e.x, e.z] = f.tor!, Object.assign(e, { visible: true, inside: false, alpha: 0, fade: 2, speed: 0 }), wechselt(w, f, f.chef ? 'schnuppert' : 'hilft');
    return true;
  }
  if (!chef) return f ? (f.chef ? einzeln : hilft)(w, e, f, dt) : false;
  if (!f) {
    const brennt = nächstes(w, e) >= 0;
    if (!brennt && (e.inside || raucht(w) < 0)) return false;
    if (!zuFuß(e) || !imWald(e) || !reicht(w) || glocke(w).bis === Infinity) return false;
    f = beginnt(w, e, 'schnuppert');
    f.chef = true;
  }
  // Womit er gerade löscht, das macht er erst fertig.
  if (!s.geläutet && f.phase !== 'heim' && f.phase !== 'mittel' && [...brände(w)].filter(([, l]) => l.stufe === 3).length > VIELE) {
    s.geläutet = true;
    f.trupp && löstAuf(w, f.trupp);
    // Läutet er gerade ohnehin, lässt er erst das Seil los.
    glocke(w).bis = Math.min(glocke(w).bis, w.time);
    wechselt(w, f, 'erschrickt');
    e.hold = '';
  }
  return einzeln(w, e, f, dt);
}

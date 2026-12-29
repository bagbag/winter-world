import type { Spot } from '../../contract.ts';
import { clamp } from '../../core/math.ts';
import type { XZ } from '../../core/path.ts';
import { NAME } from '../../regions/streichholzwald/feuerwache/life.ts';
import { WACHE } from '../../regions/streichholzwald/feuerwache/plan.ts';
import { floorAt } from '../../world/layout.ts';
import { ring } from '../../world/table/network.ts';
import { hölzer } from '../../world/wald.ts';
import type { Person } from '../people.ts';
import { alle, bemützt, beschildert, brände, duckt, hebtAuf, herz, holt, holtLuft, lage, naht, stummel, stülpt, trifft, wartet, type Lage } from '../streichholz.ts';
import type { World } from '../world.ts';
import { DAHEIM, SITZT, WIEDER_LUFT, fährtLos, löscherSeit, sein } from './kerzenloescher.ts';
import { lichterketten, type Lichterketten } from './lichterketten.ts';
import type { Bühne } from './mittel.ts';
import { schlauch, type Schlauch, type Schlauchbild } from './schlauch.ts';
import { begehbar, eilt, laufen, wegZu, zelle, type Lauf } from './wege.ts';

/**
 * Brennen viele auf einmal, reicht ein Trupp nicht. Dann läutet Löschke, und aus dem Wald und durch die drei Tore kommen immer mehr Nachbarn, je mehr
 * es brennt. Jede Kolonne nimmt sich eine Gruppe von Hölzern vor, die beieinander stehen, die nächste zuerst, die noch zu retten ist. Erst wenn
 * keine Flamme mehr brennt, werden die Mützen verteilt. Von den müden Funken nehmen sie mit, was neben ihnen wartet; die anderen gehen selbst
 * schlafen (`lichterketten.ts`). Den letzten holen sie alle zusammen. Brannte der ganze Wald, ist das eine Flamme, an die niemand herankommt:
 * Um sie versammeln sich alle, und der große Kerzenlöscher vom Turm macht sie aus (`kerzenloescher.ts`).
 */
/** Ab so vielen Flammen */
export const VIELE = 6;
/** Für je so viele Flammen kommt eine Kolonne. Mehr als fünf mit zusammen zwanzig Leuten werden es nie: Man soll sehen, wer was tut. Einige haben einen Schlauch. */
const FLAMMEN = 7, KOLONNEN = 5, SCHLÄUCHE = 4, KÖPFE = 4;
/** So lange dauert es vom ersten Feuer, bis jemand kommt, und so lange zwischen zwei Kolonnen. */
const VORLAUF = 9, NACHSCHUB = 1.4;
/** So weit reicht eine Gruppe um ihre Mitte, und so viele sind es höchstens: beim Löschen und beim Einsammeln */
const UMKREIS = { flammen: 7.5, funken: 16 } as const, GRUPPE = { flammen: 9, funken: 30 } as const;
/** So oft wirft einer, und so viel Kraft nimmt ihr das. */
const WURFTAKT = 1, WUCHT = 0.4;
/** Abstand zweier Funken, die in die Laterne hüpfen, und zweier Mützen */
const HOPP = 0.1, MÜTZT = 0.08;
/** Wo die Straßen in den Wald kommen. Das Gleis teilt ihn: Zwei führen in den Norden, eines in den Süden. */
const TORE = { nord: [[-117.6, -5], [-187.9, -76]], süd: [[-234.9, 76]] } as const satisfies Record<string, readonly XZ[]>;
/** So lange winkt der Erste, bis der Kerzenlöscher losfährt. */
const RUFT = 1.6;
/** So viele stehen am Ende um das letzte Holz. */
const FEIERN = 4, PLÄTZE = 50;

type Akt = 'sucht' | 'löscht' | 'holt' | 'mützt' | 'freut' | 'schluss';
type Wurf = { ab: number; los: boolean; n: number };
type Kolonne = {
  /** Der Erste führt an. */ leute: Person[]; readonly nord: boolean; akt: Akt; seit: number; gruppe: number[]; ziel: number; offen: number[]; nr: number;
  läufe: Map<Person, Lauf | null>; würfe: Map<Person, Wurf>; mittel: Schlauch | null; da: boolean;
};
/** Wen man holen darf, und was mit ihm geschieht */
export type Leute = { /** Löschke läutet noch und führt gleich selbst eine Kolonne an. */ readonly chefKommt: boolean; readonly frei: (e: Person) => boolean; readonly ruft: (e: Person, tor: XZ | null) => void; readonly entlässt: (e: Person) => void };
/** `spritzt`: mit einem Schlauch, aus dem Wasser kommt; `rest`: So viele hat die Kolonne hier noch vor sich. */
export type Szene = { readonly chef: Person; /** Wer beim Chef steht */ readonly neben: Person | null; readonly holz: number; readonly spritzt: boolean; readonly löscht: boolean; readonly rest: number };
export type Großbrand = {
  /** Es brennt so viel, dass alle kommen, bis zum letzten Jubel; `brennt`: Noch sind Flammen da. */ readonly läuft: () => boolean; readonly brennt: () => boolean;
  /** Welches Holz zuletzt drankommt, sobald nur noch das übrig ist, und ob sie schon jubeln */ readonly letztes: () => { readonly holz: number; readonly jubelt: boolean } | null;
  /** Wer gerade löscht oder einsammelt, und bei welchem Holz */ readonly szenen: () => readonly Szene[];
  readonly schritt: (w: World, l: Leute) => void; readonly tut: (w: World, e: Person, dt: number) => boolean; readonly führt: (w: World, e: Person) => void;
  readonly verlässt: (w: World, e: Person) => void; readonly bilder: (w: World) => (Schlauchbild | null)[];
  readonly ketten: Lichterketten;
};

/** Liegt das innerhalb der Gleisrunde? */
const imRing = (x: number, z: number): boolean => {
  const { xs, zs, n } = ring;
  let drin = false;
  for (let i = 0, k = n - 1; i < n; k = i++) if (zs[i]! > z !== zs[k]! > z && x < ((xs[k]! - xs[i]!) * (z - zs[i]!)) / (zs[k]! - zs[i]!) + xs[i]!) drin = !drin;
  return drin;
};
const INNEN = imRing(...TORE.nord[1]);
/** Nördlich vom Gleis? Hinüber kommt im Wald niemand. */
const imNorden = (x: number, z: number): boolean => imRing(x, z) === INNEN;
/** Wer aus den Orten ringsum kommen kann, die Nächsten zuerst. Von überall nur ein paar, und niemand, den man gerade ansieht. */
export const vonFern = (w: World, frei: (e: Person) => boolean): Person[] => {
  const [gx, gz] = TORE.nord[0];
  return w.people.list.filter((e) => e.kind !== 'kind' && !e.pet && zelle(e.x, e.z) < 0 && e.id % 3 && (e.inside || Math.hypot(e.x - w.viewer.x, e.z - w.viewer.z) > 60) && frei(e)).sort((a, b) => Math.hypot(a.x - gx, a.z - gz) - Math.hypot(b.x - gx, b.z - gz));
};
/** Platz Nummer `n` nebeneinander in einem Tor */
const imTor = ([x, z]: XZ, nord: boolean, n: number): XZ => [x + (nord ? 0 : n * 1.1), z + (nord ? n * 1.1 : 0)];
/** Durch welches Tor man zu diesem Holz kommt, als Nummer `n` */
export const tor = ({ x, z }: { readonly x: number; readonly z: number }, n: number): XZ => {
  const nord = imNorden(x, z), weit = (t: XZ): number => Math.hypot(t[0] - x, t[1] - z);
  return imTor([...(nord ? TORE.nord : TORE.süd)].sort((a, b) => weit(a) - weit(b))[0]!, nord, (n % 3) - 1);
};
/** Wo er die Laterne hält */
export const laterne = (e: Person): Spot => ({ x: e.x + Math.sin(e.goal) * 0.24 - Math.cos(e.goal) * 0.17, y: floorAt(e.x, e.z) + 0.55, z: e.z + Math.cos(e.goal) * 0.24 + Math.sin(e.goal) * 0.17 });
export const hand = (e: Person): Spot => ({ x: e.x, y: floorAt(e.x, e.z) + 1, z: e.z });
export const hin = (e: Person, x: number, z: number): void => void (e.goal = Math.atan2(x - e.x, z - e.z));

export function großbrand(): Großbrand {
  let an = false, lodert = false, seit = 0, ruf = 0, kolonnen: Kolonne[] = [], letzt = -1, stur = -1, jubelt = false, seiten: boolean[] | null = null, dran = 0, zähler = 0;
  /** Wege, die noch gesucht werden: einer je Schritt, sonst stockte das Bild */
  let wege: (() => void)[] = [];
  /** Schläuche, die zurück in den Turm schnurren; Bälle in der Luft; wer nicht herauskam oder schon da war */
  let packt: Schlauch[] = [], bälle: { readonly um: number; readonly ziel: number }[] = [], bleibt = new Set<Person>(), heim: Person[] = [];
  const ketten = lichterketten();
  /** Stummel, an denen schon jemand mit einem Schildchen war, und alles, wohin gerade niemand kommen kann: Darauf wartet der Jubel nicht. */
  const besucht = new Set<number>();
  /** Wer am Ende auf welchem Platz im Halbkreis steht */
  const platz = new Map<Person, number>(), versperrt = new Set<number>();
  const seite = (i: number): boolean => (seiten ??= hölzer().map((h) => imNorden(h.x, h.z)))[i]!;
  const wird = (w: World, k: Kolonne, akt: Akt): void => { k.akt = akt; k.seit = w.time; k.nr = 0; k.würfe.clear(); };
  const bühne = (k: Kolonne): Bühne => ({ ziel: k.ziel, kurz: true, chef: k.leute[0]!, leute: k.leute.slice(1, 2) });
  const brennt = (w: World, i: number): boolean => lage(w, i).stufe === 3;
  /** Hier fehlt noch etwas: die Mütze, oder am Stummel ein Schildchen in der Nähe. Der Funke darf schon fort sein. */
  const offen = (i: number, q: Lage): boolean => !q.stufe && q.mütze === null && q.platz === 'holz' && (q.funke || q.geholt < Infinity) && !besucht.has(i);

  function gründet(w: World, nord: boolean, leute: Person[]): Kolonne {
    const k: Kolonne = { leute, nord, akt: 'sucht', seit: w.time, gruppe: [], ziel: -1, offen: [], nr: 0, läufe: new Map(), würfe: new Map(), mittel: !nord && kolonnen.filter((q) => q.mittel).length < SCHLÄUCHE ? schlauch() : null, da: false };
    kolonnen.push(k);
    return k;
  }
  /** Schickt alle einer Kolonne nebeneinander bis auf `nah` an diese Stelle. */
  function schickt(w: World, k: Kolonne, zu: XZ, nah: number): void {
    k.läufe.clear();
    const chef = k.leute[0]!, [lx, lz] = [chef.x, chef.z];
    k.leute.forEach((e, n) => {
      k.läufe.set(e, null);
      // Wer beim Ersten steht, läuft ihm nach.
      if (n && Math.hypot(e.x - lx, e.z - lz) < 5) return;
      wege.push(() => {
        if (!k.leute.includes(e)) return;
        const pts = wegZu(e.x, e.z, zu, nah), [x, z] = pts.at(-1) ?? [e.x, e.z];
        if (n && k.leute.length > 1 && Math.hypot(x - zu[0], z - zu[1]) > 14 && Math.hypot(x - e.x, z - e.z) < 12) return bleibt.add(e), void heim.push(e);
        k.läufe.set(e, { pts, i: 0 });
        if (n) return;
        const a = Math.atan2(zu[0] - x, zu[1] - z);
        k.leute.forEach((o, m) => {
          if (!m || !k.läufe.has(o) || k.läufe.get(o) || Math.hypot(o.x - lx, o.z - lz) >= 5) return;
          const s = (m % 2 ? 1 : -1) * Math.ceil(m / 2) * 1.25, p: XZ = [x + Math.cos(a) * s, z - Math.sin(a) * s];
          k.läufe.set(o, { pts: [...pts.slice(0, -1), begehbar(...p) ? p : [x - Math.sin(a) * m, z - Math.cos(a) * m]], i: 0 });
        });
      });
    });
  }
  /** Die nächste Gruppe von `liste`, die noch keiner hat. Was fast schon verloren ist, kommt zuletzt. */
  function sucht(w: World, k: Kolonne, liste: readonly number[], art: 'flammen' | 'funken'): number[] {
    const l = hölzer(), vergeben = new Set(kolonnen.flatMap((q) => (q === k ? [] : q.offen))), e = k.leute[0]!, frei = liste.filter((i) => seite(i) === k.nord && !vergeben.has(i));
    let best = -1, wert = Infinity;
    for (const i of frei) { const q = lage(w, i), v = Math.hypot(l[i]!.x - e.x, l[i]!.z - e.z) + (q.stufe === 3 && q.rest < 0.5 ? 60 : 0); if (v < wert) [best, wert] = [i, v]; }
    if (best < 0) return [];
    const m = l[best]!;
    return frei.filter((i) => Math.hypot(l[i]!.x - m.x, l[i]!.z - m.z) < UMKREIS[art]).sort((a, b) => Math.hypot(l[a]!.x - m.x, l[a]!.z - m.z) - Math.hypot(l[b]!.x - m.x, l[b]!.z - m.z)).slice(0, GRUPPE[art]);
  }
  function legtAb(w: World, k: Kolonne): void {
    if (!k.mittel) return;
    k.mittel.packtEin(w, k.leute);
    packt.push(k.mittel);
    k.mittel = null;
  }
  function verteilt(w: World, k: Kolonne, flammen: readonly number[], arbeit: readonly number[]): void {
    const g = sucht(w, k, flammen, 'flammen'), h = hölzer();
    if (g.length) {
      Object.assign(k, { gruppe: g, offen: [...g], ziel: g[0]! });
      wird(w, k, 'löscht');
      schickt(w, k, [h[g[0]!]!.x, h[g[0]!]!.z], 3.6);
      if (k.leute.length > 1) k.mittel?.beginnt(w, bühne(k));
      return;
    }
    // Solange irgendwo noch eine brennt oder gleich brennt, wartet hier keiner auf Mützen.
    const f = sucht(w, k, arbeit, 'funken');
    if (!f.length) return;
    if (!flammen.length) legtAb(w, k);
    Object.assign(k, { gruppe: f, offen: [...f], ziel: f[0]! });
    wird(w, k, 'holt');
    schickt(w, k, [h[f[0]!]!.x, h[f[0]!]!.z], 2.6);
  }
  /** Der erste freie Platz, zu dem er hinkommt: Die Kolonnen wechseln, und keiner soll auf dem eines anderen stehen. */
  function stelltSich(k: Kolonne, e: Person, h: { readonly x: number; readonly z: number }): void {
    const belegt = new Set(kolonnen.flatMap((o) => o.leute.filter((q) => q !== e).map((q) => platz.get(q)))), rund = FEIERN * KÖPFE + 1;
    const wo = (n: number): XZ => {
      const a = 0.6 + (n ? ((n * 5) % rund / (rund - 1) - 0.5) * 3.6 : 0), r = n ? 3.6 + (n % 2) * 0.9 + 1.2 * Math.floor(n / rund) : 2.2;
      return [h.x + Math.sin(a) * r, h.z + Math.cos(a) * r];
    };
    let n = 0;
    while (n < PLÄTZE && (belegt.has(n) || versperrt.has(n) || !begehbar(...wo(n)))) n++;
    platz.set(e, n);
    k.läufe.set(e, null);
    wege.push(() => {
      if (!k.leute.includes(e) || k.akt !== 'schluss') return;
      const p = wo(n), pts = wegZu(e.x, e.z, p, 0.8), [x, z] = pts.at(-1) ?? [e.x, e.z];
      // Der Weg endet in der Mitte einer Zelle, das letzte Stück geht er genau auf seinen Platz.
      if (Math.hypot(x - p[0], z - p[1]) < 0.8) k.läufe.set(e, { pts: [...pts, p], i: 0 });
      else if (n < PLÄTZE) versperrt.add(n), stelltSich(k, e, h);
      else k.läufe.set(e, { pts, i: 0 });
    });
  }
  /** Im Halbkreis vor dem letzten Holz, damit jeder etwas sieht und keiner im anderen steht */
  function versammelt(w: World, k: Kolonne): void {
    const h = hölzer()[letzt]!;
    legtAb(w, k);
    Object.assign(k, { gruppe: [letzt], offen: [], ziel: letzt });
    wird(w, k, 'schluss');
    k.läufe.clear();
    k.leute.forEach((e) => stelltSich(k, e, h));
  }
  /** Holt drei, die Zeit haben: zuerst aus dem Wald, dann aus den Orten ringsum. */
  function holtLeute(w: World, l: Leute, nord: boolean, zahl: number): Person[] {
    const da = w.people.list.filter((e) => e.name !== NAME && e.kind !== 'kind' && !e.pet && !bleibt.has(e) && l.frei(e));
    const hier = da.filter((e) => zelle(e.x, e.z) >= 0 && imNorden(e.x, e.z) === nord), fern = vonFern(w, (e) => da.includes(e));
    const wer = [...hier.slice(0, zahl), ...fern].slice(0, zahl), tore = nord ? TORE.nord : TORE.süd, ein = tore[zähler++ % tore.length]!;
    wer.forEach((e, n) => (bleibt.add(e), l.ruft(e, hier.includes(e) ? null : imTor(ein, nord, n - 1))));
    return wer;
  }
  function schluss(w: World): void {
    for (const k of kolonnen) legtAb(w, k), heim.push(...k.leute);
    [an, kolonnen, letzt, stur, jubelt, wege, bleibt] = [false, [], -1, -1, false, [], new Set()];
    besucht.clear();
    platz.clear();
    versperrt.clear();
  }

  /** Er wirft im Takt auf das, was am nächsten ist. Ab und zu duckt sich eine. */
  function wirft(w: World, k: Kolonne, e: Person): void {
    const t = w.time, n = k.leute.indexOf(e), v = k.würfe.get(e) ?? { ab: t + n * 0.3, los: false, n: n * 2 }, ziele = k.gruppe.filter((i) => brennt(w, i) && !(i === k.ziel && k.mittel?.bereit()));
    k.würfe.set(e, v);
    const i = ziele[n % Math.max(1, ziele.length)] ?? k.ziel, h = hölzer()[i]!;
    hin(e, h.x, h.z);
    // Der Letzte leuchtet den anderen.
    e.hold = n && n === k.leute.length - 1 ? 'laterne' : '';
    e.note = 'löscht. Pffft!';
    e.mood = 'froh';
    e.pose = t >= v.ab && ziele.length ? 'wirf' : 'schau';
    if (!ziele.length) return;
    if (!v.los && t > v.ab + 0.4) {
      v.los = true;
      const q = herz(w, i), d = 0.4 + Math.hypot(q.x - e.x, q.z - e.z) / 30, y = floorAt(e.x, e.z) + 0.9, vorbei = v.n++ % 4 === 1 && !lage(w, i).winzig;
      for (const s of [-1, 1]) w.people.fliegt({ x: e.x + s * 0.12, y, z: e.z }, { x: q.x + s * 0.15, y: q.y + s * 0.1, z: q.z }, d, null, vorbei ? Infinity : d);
      if (vorbei) duckt(w, i, t + d);
      else bälle.push({ um: t + d, ziel: i });
    }
    if (t > v.ab + WURFTAKT) Object.assign(v, { ab: t, los: false });
  }
  const alleDa = (): boolean => kolonnen.every((o) => o.akt === 'schluss' && [...o.läufe.values()].every((f) => f && f.i >= f.pts.length));
  /** Zu dieser Flamme kommt keiner hinauf. Sind alle da, winkt der Erste zum Turm, sie holt noch einmal tief Luft, und dann schauen alle zu. */
  function staunt(w: World, k: Kolonne, e: Person, erster: boolean, t: number): void {
    const kommt = löscherSeit(w) < Infinity;
    Object.assign(e, { pose: 'schau', mood: kommt ? 'staunt' : 'froh', note: kommt ? 'hält die Luft an. Der große Kerzenlöscher!' : 'schaut hinauf. Die da oben will nicht ins Bett' });
    if (!erster) return;
    if (!kommt && !ketten.unterwegs() && ((alleDa() && t > 1.5) || t > 25)) fährtLos(w, RUFT), holtLuft(w, letzt), w.emit('löscher-los', letzt);
    if (löscherSeit(w) < 0.6) e.pose = 'wink', hin(e, WACHE[0], WACHE[2]);
  }
  const freut = (w: World, e: Person): void => { e.pose = e.id % 2 ? 'jubel' : 'wink'; e.mood = 'lacht'; e.note = 'jubelt. Geschafft!'; hin(e, w.viewer.x, w.viewer.z); };

  return {
    läuft: () => an,
    brennt: () => an && lodert,
    letztes: () => (letzt >= 0 && an && kolonnen.some((k) => k.akt === 'schluss') ? { holz: letzt, jubelt } : null),
    szenen: () => kolonnen.filter((k) => (k.akt === 'löscht' || k.akt === 'holt' || k.akt === 'mützt') && k.gruppe.length > 0 && k.leute.length > 1 && k.läufe.get(k.leute[0]!)?.i === k.läufe.get(k.leute[0]!)?.pts.length).map((k) => ({ chef: k.leute[0]!, neben: k.leute.find((e) => e !== k.leute[0] && Math.hypot(e.x - k.leute[0]!.x, e.z - k.leute[0]!.z) < 2.5) ?? null, holz: k.akt === 'löscht' && k.mittel?.bereit() ? k.ziel : (k.offen[0] ?? k.gruppe[0]!), rest: k.offen.length, löscht: k.akt === 'löscht', spritzt: k.akt === 'löscht' && !!k.mittel?.bereit() })),
    bilder: (w) => [...kolonnen.map((k) => {
      const b = k.mittel?.bild(w, k.akt === 'löscht' && k.ziel >= 0 && k.leute.length > 1 ? bühne(k) : null) ?? null;
      // Hier hält schon der Letzte die Laterne.
      return b && k.leute.length > 2 ? { ...b, leuchte: null } : b;
    }), ...packt.map((m) => m.bild(w, null))],
    ketten,
    führt(w, e) {
      if (!an) return;
      const k = gründet(w, false, [e]);
      kolonnen = [k, ...kolonnen.filter((q) => q !== k)];
    },
    verlässt(_, e) { for (const k of kolonnen) k.leute = k.leute.filter((o) => o !== e), k.läufe.delete(e); },
    schritt(w, l) {
      if (bälle.length) bälle = bälle.filter((b) => w.time < b.um || (trifft(w, b.ziel, 'leute', WUCHT), false));
      if (packt.length) packt = packt.filter((m) => m.bild(w, null));
      // Einer nach dem anderen geht heim.
      const geht = heim.shift();
      if (geht) { for (const k of kolonnen) k.leute = k.leute.filter((o) => o !== geht), k.läufe.delete(geht); l.entlässt(geht); }
      // Diese eine löscht nur er. Ging sie doch anders aus, ist sie ein Funke wie jeder.
      if (stur >= 0) { hebtAuf(w, stur); if (löscherSeit(w) >= SITZT && löscherSeit(w) < DAHEIM) stülpt(w, stur), w.emit('löscher-sitzt', stur); if (lage(w, stur).stufe !== 3 && lage(w, stur).seit >= 0) stur = -1; }
      const flammen: number[] = [], funken: number[] = [], arbeit: number[] = [];
      let bald = 0;
      for (const [i, q] of brände(w)) {
        if (i === stur) continue;
        if (q.stufe === 3) flammen.push(i); else if (wartet(q)) funken.push(i); else if (q.seit < 0 && !hölzer()[i]!.mütze) bald++;
        if (i !== letzt && offen(i, q)) arbeit.push(i);
      }
      const zahl = flammen.length + bald;
      lodert = zahl > 0;
      if (!an) { if (flammen.length <= VIELE) return; [an, seit, ruf] = [true, w.time, w.time + VORLAUF]; ketten.weckt(); if (alle(w) !== null && lage(w, sein()).rest === 1 && (lage(w, sein()).stufe === 3 || lage(w, sein()).seit < 0) && !hölzer()[sein()]!.mütze) stur = sein(); }
      ketten.rüstet();
      ketten.schritt(w);
      for (const k of kolonnen) { k.offen = k.offen.filter((i) => brennt(w, i) || (k.akt !== 'löscht' && offen(i, lage(w, i)))); if (k.akt === 'löscht') for (const i of k.offen) naht(w, i); }
      if (letzt >= 0) naht(w, letzt);
      wege.shift()?.();
      // Ist auf einer Seite niemand mehr, der Mützen verteilt, kommen noch einmal welche.
      const ohne = !zahl && [true, false].find((s) => (arbeit.some((i) => seite(i) === s) || (letzt >= 0 && seite(letzt) === s)) && !kolonnen.some((k) => k.nord === s)) !== undefined;
      // Nachschub auf die Seite, auf der je Kolonne am meisten brennt
      if (w.time > ruf && (zahl || ohne)) {
        ruf = w.time + NACHSCHUB;
        // Erst wird ergänzt, was noch zu wenige sind.
        const klein = kolonnen.find((k) => k.leute.length < KÖPFE && (k.akt === 'sucht' || k.akt === 'löscht'));
        const n = flammen.filter(seite).length, soll = clamp(Math.ceil(zahl / FLAMMEN), 2, KOLONNEN), nk = kolonnen.filter((k) => k.nord).length, nord = ohne ? !nk : n / (nk + 0.5) > (flammen.length - n) / (kolonnen.length - nk + 0.5);
        const mehr = klein ? holtLeute(w, l, klein.nord, KÖPFE - klein.leute.length) : [];
        klein?.leute.push(...mehr);
        // Jetzt ist einer da, der den Schlauch holt.
        if (klein && mehr.length === klein.leute.length - 1 && klein.akt === 'löscht') klein.mittel?.beginnt(w, bühne(klein));
        if (!mehr.length && kolonnen.length + Number(l.chefKommt) < (ohne ? KOLONNEN : soll)) { const wer = holtLeute(w, l, nord, KÖPFE); if (wer.length) gründet(w, nord, wer); else if (ohne) for (const i of arbeit) if (seite(i) === nord) besucht.add(i); }
      }
      kolonnen = kolonnen.filter((k) => k.leute.length > 0 || (legtAb(w, k), false));
      // Das letzte: Es steht frei am Weg zur Wache, jeder sieht es.
      if (!zahl && letzt < 0 && stur >= 0) letzt = stur;
      if (!zahl && letzt < 0 && funken.length) { const vorn = (i: number): number => Math.hypot(hölzer()[i]!.x + 252.5, hölzer()[i]!.z + 19.3) + (kolonnen.some((k) => k.nord === seite(i)) ? 0 : 1e3); letzt = funken.reduce((a, b) => (vorn(b) < vorn(a) ? b : a)); for (const k of kolonnen) if (k.akt !== 'schluss') k.gruppe = k.gruppe.filter((i) => i !== letzt), (k.offen = k.offen.filter((i) => i !== letzt)); }
      if (zahl) letzt = -1, jubelt = false;
      else if (letzt >= 0) ketten.plant(w, funken.filter((i) => i !== letzt), seite);
      const k = kolonnen[dran++ % Math.max(1, kolonnen.length)];
      if (k && k.leute.every((e) => zelle(e.x, e.z) >= 0) && (k.akt === 'sucht' || (k.akt === 'schluss' && zahl > 0))) {
        k.akt = 'sucht';
        verteilt(w, k, flammen, arbeit);
        // Nichts mehr zu tun: Die Nächsten kommen zum letzten Holz, die anderen gehen heim.
        if (k.akt === 'sucht' && !bald && !flammen.some((i) => seite(i) === k.nord)) {
          if (letzt >= 0 && !zahl && seite(letzt) === k.nord && (kolonnen.indexOf(k) === 0 || kolonnen.filter((q) => q.akt === 'schluss').length < FEIERN - 1)) versammelt(w, k);
          else if (kolonnen.indexOf(k) || !(funken.length || stur >= 0) || (letzt >= 0 && seite(letzt) !== k.nord)) for (const e of k.leute) if (!heim.includes(e)) heim.push(e);
        }
      }
      if (!zahl && stur < 0 && !funken.length && !arbeit.length && !ketten.unterwegs() && kolonnen.every((q) => q.akt === 'sucht' || (q.akt === 'schluss' && jubelt && w.time - q.seit > 7)) && w.time - seit > 3) schluss(w);
    },
    tut(w, e, dt) {
      const k = kolonnen.find((q) => q.leute.includes(e));
      if (!k) return false;
      // Wer später dazukommt, läuft der Kolonne nach.
      if (k.akt === 'löscht' && !k.läufe.has(e)) {
        const h = hölzer()[k.gruppe[0]!]!;
        k.läufe.set(e, null);
        wege.push(() => void k.läufe.set(e, { pts: wegZu(e.x, e.z, [h.x, h.z], 4.5), i: 0 }));
      }
      const n = k.leute.indexOf(e), t = w.time - k.seit, lauf = k.läufe.get(e), chef = k.leute[0]!;
      const steht = (tempo: number): boolean => (lauf ? laufen(e, lauf, dt, Math.max(tempo, eilt(lauf))) : ((e.speed = 0), (e.pose = 'schau'), !k.läufe.has(e)));
      switch (k.akt) {
        case 'sucht':
          Object.assign(e, { speed: 0, rush: false, pose: 'schau', note: 'schaut sich um. Wo brennt es noch?' });
          return true;
        case 'löscht': {
          if (!n && !k.offen.length) return wird(w, k, 'sucht'), true;
          const m = k.leute.length > 1 ? k.mittel : null;
          // Das nächste Holz, das der Strahl von hier aus erreicht. Den Rest schaffen die Schneebälle.
          if (!n && m?.bereit() && !brennt(w, k.ziel)) for (const i of k.offen) if (m.schwenkt(w, chef, i)) { k.ziel = i; break; }
          if (m && n === 1 && (k.ziel < 0 || brennt(w, k.ziel) || !m.bereit())) return m.nachbar(w, bühne(k), 0, dt), true;
          if (m?.bereit() && !n && brennt(w, k.ziel)) return m.chef(w, bühne(k), dt), true;
          e.note = 'hilft löschen';
          if (steht(7)) wirft(w, k, e);
          return true;
        }
        case 'holt': {
          e.note = 'ist ganz leise. Sie schläft gleich ein';
          e.hold = n ? '' : 'laterne';
          if (!steht(7)) return true;
          const h = hölzer()[k.gruppe[Math.min(k.nr, k.gruppe.length - 1)] ?? letzt];
          if (h) hin(e, h.x, h.z);
          e.pose = 'schau';
          e.mood = 'froh';
          if (n) return true;
          // Einer nach dem anderen hüpft in die Laterne.
          if (!k.gruppe.some((i) => wartet(lage(w, i)))) k.da = false, wird(w, k, 'mützt');
          else if (!k.da) k.da = true, (k.seit = w.time);
          else if (k.nr < k.gruppe.length) { if (t > 0.5 + k.nr * HOPP) { const i = k.gruppe[k.nr++]!; if (wartet(lage(w, i))) holt(w, i, laterne(e)); } } else if (t > 0.5 + k.nr * HOPP) k.da = false, wird(w, k, 'mützt');
          return true;
        }
        case 'mützt': {
          if (k.mittel) legtAb(w, k);
          e.hold = n ? '' : 'laterne';
          e.pose = n || k.leute.length < 2 ? 'wirf' : 'schau';
          e.note = n || k.leute.length < 2 ? 'setzt ihm eine Mütze auf. Vorsicht ist Vorsicht' : 'steckt ein Schildchen dazu: Neues kommt!';
          const i = k.gruppe[k.nr];
          if (i !== undefined && t > 0.3 + k.nr * MÜTZT && (k.nr % Math.max(1, k.leute.length - 1)) + 1 === (k.leute.length > 1 ? n : 1)) {
            k.nr++;
            const q = lage(w, i), h = hölzer()[i]!;
            hin(e, h.x, h.z);
            if (q.mütze === null && !q.stufe && q.geholt < Infinity) if (!stummel(q)) bemützt(w, i, hand(e)), w.emit('holz-mütze', i); else if (Math.hypot(h.x - chef.x, h.z - chef.z) < 4.5 && !k.gruppe.some((o) => lage(w, o).schild < Infinity)) beschildert(w, i, Math.atan2(w.viewer.x - h.x, w.viewer.z - h.z));
            if (stummel(q)) besucht.add(i);
          } else if (!n && k.leute.length < 2 && i !== undefined && t > 0.3 + k.nr * MÜTZT) besucht.add(i), k.nr++;
          if (!n && k.nr >= k.gruppe.length && t > 0.5 + k.nr * MÜTZT) wird(w, k, 'freut');
          return true;
        }
        case 'freut':
          freut(w, e);
          if (!n && t > 0.4) k.offen = [], wird(w, k, 'sucht');
          return true;
        case 'schluss': {
          const h = hölzer()[letzt], q = lage(w, letzt), erster = k === kolonnen.find((o) => o.akt === 'schluss') && !n;
          e.hold = erster && !(q.mütze !== null) ? 'laterne' : '';
          if (!h || !steht(7)) return true;
          if (jubelt) return freut(w, e), true;
          hin(e, h.x, h.z);
          if (q.stufe === 3 || löscherSeit(w) < WIEDER_LUFT) return staunt(w, k, e, erster, t), true;
          Object.assign(e, { pose: 'schau', mood: 'froh', note: erster ? 'hält ihr die Laterne hin. Schlaf gut!' : 'ist ganz leise. Sie schläft gleich ein' });
          if (!erster) return true;
          // Er wartet, bis alle da sind.
          if (wartet(q)) { if (!ketten.unterwegs() && ((alleDa() && t > 1.5) || t > 25)) holt(w, letzt, laterne(e)); }
          else if (q.geholt > 1.5 && q.mütze === null && q.schild === Infinity) stummel(q) ? beschildert(w, letzt, Math.atan2(w.viewer.x - h.x, w.viewer.z - h.z)) : (bemützt(w, letzt, hand(e)), w.emit('holz-mütze', letzt));
          else if ((q.mütze ?? -1) >= 0 || (q.schild > 0.6 && q.schild < Infinity)) { jubelt = true; for (const o of kolonnen) o.seit = w.time; w.emit('holz-geschafft', letzt); }
          else if (q.mütze !== null && q.mütze < 0) e.pose = 'wirf';
          return true;
        }
      }
    },
  };
}

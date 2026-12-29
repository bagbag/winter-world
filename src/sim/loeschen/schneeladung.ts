import type { Spot } from '../../contract.ts';
import { clamp, lerp, smooth } from '../../core/math.ts';
import { perWorld } from '../../core/per-world.ts';
import type { XZ } from '../../core/path.ts';
import { floorAt } from '../../world/layout.ts';
import { hölzer } from '../../world/wald.ts';
import type { Person } from '../people.ts';
import { lage, trifft } from '../streichholz.ts';
import type { World } from '../world.ts';
import { obenFrei } from './luftraum.ts';
import type { Bühne, Mittel } from './mittel.ts';
import { verdeckt } from './sicht.ts';
import { begehbar, eilt, laufen, wegZu, type Lauf } from './wege.ts';

/**
 * Schneeladung. Kranführerin Haspel zieht einen Schlitten voll Schnee heran, darauf ihr größter Kochlöffel. Über ein Rundholz gelegt wird er zur
 * Wippe: Der Chef schaufelt vorn auf, sie springt hinten drauf, und die Ladung fliegt im hohen Bogen auf die Flamme. Die schaut als Schneemann
 * wieder heraus und ist sehr stolz, bis ihr die Nase juckt. Was sie herunterniest, landet auf Haspel. Die zweite Ladung sitzt, und ein Klecks
 * obendrauf deckt sie zu.
 */
export const HASPEL = 'Kranführerin Haspel';
/** Abstände vom Holz: die Mulde des Löffels, das Rundholz, das Stielende, und wo Haspel zum Sprung ansetzt */
const MULDE = 1.95, HOLZ = 3.05, ENDE = 4.45, ANLAUF = 5.35;
/** So weit neben dem Löffel stehen der Chef und der Schlitten, beide auf der Seite, die man nicht vor sich hat. */
const DANEBEN = 0.85, SCHLITTEN = 1.3;
/** Der Löffel liegt so hoch auf dem Rundholz, und so weit reicht er nach vorn und nach hinten. */
export const LÖFFEL = { hoch: 0.5, vorn: HOLZ - MULDE, hinten: ENDE - HOLZ } as const;
/** Neigung des Löffels: vorn unten mit der Ladung, und hinten unten nach dem Sprung */
const UNTEN = -0.37;
export const OBEN = 0.32;
const DAUER = { legt: 1.5, lädt: 1.7, springt: 0.62, still: 1.3, schneemann: 5.5, juckt: 1.8, zugeschneit: 4, schüttelt: 0.8, holtaus: 0.7 } as const;
/** So lange fliegt die Ladung hinauf, so lange der Klecks, und so lange fällt der geniesten Schnee auf Haspel. */
export const FLIEGT = 1.8, KLECKST = 1.6, FÄLLT = 1.1;
/** So viel näher tritt sie heran, um den Klecks von Hand loszuschicken. */
const NÄHER = 0.65;
/** Hier neben dem Kran steht der Schlitten, wenn er nicht gebraucht wird. An seinem Seil steht man bei `AM_SEIL`, davor liegt die Stufe zum Podest. */
const ABSTELLPLATZ = { x: -237.45, z: -33.6, ry: Math.PI / 2 } as const, AM_SEIL: XZ = [-236.2, -33.6], STUFE: XZ = [-236.1, -32.5];
/** So zieht sie ihn zwischen Schild und Podest heraus, und von Westen her wieder an seinen Platz. */
const HERAUS: readonly XZ[] = [[-235.95, -32], [-236.1, -29]], HEREIN: readonly XZ[] = [[-240.9, -31.4], [-240.2, -33.3], [-239, -33.6], AM_SEIL];
/** Ist der Weg über den Schlitten zum Feuer länger, kommt lieber jemand anderes. */
const WEIT = 170;
/** So lang ist das Seil. */
const SEIL = 1.25;

type Akt = 'holt' | 'legt' | 'lädt' | 'springt' | 'fliegt' | 'still' | 'schneemann' | 'juckt' | 'niest' | 'zugeschneit' | 'schüttelt' | 'holtaus' | 'kleckst';
type Aufbau = { readonly mulde: XZ; readonly mitte: XZ; readonly ende: XZ; readonly anlauf: XZ; readonly chef: XZ; readonly schlitten: XZ; readonly dreh: number };

/** Was man von der Schneeladung sieht */
export type Schneebild = {
  readonly haspel: Person; /** -1: Der Schlitten steht nur da. */ readonly holz: number;
  /** Der Schlitten, null: Ihn hat gerade jemand anderes; `voll`: so viel Schnee liegt noch darauf; `da` 0…1: Er kommt und geht mit ihr. `seil`: Sie zieht ihn. */ readonly schlitten: { readonly x: number; readonly z: number; readonly ry: number; readonly voll: number; readonly da: number; readonly seil: boolean } | null;
  /** Wo der Löffel liegt, wohin er zeigt, und wie weit er vom Schlitten schon dort ist, 0…1 */ readonly mitte: XZ; readonly dreh: number; readonly liegt: number; readonly kipp: number;
  /** Eine Schippe auf dem Weg vom Schlitten in die Mulde, 0…1 */ readonly schippe: number | null;
  /** So viel Schnee liegt in der Mulde: 1 ist eine ganze Ladung, 0,3 ein Klecks */ readonly geladen: number;
  /** Eine Ladung in der Luft, 0…1 auf ihrem Weg */ readonly flug: { readonly u: number; readonly groß: number } | null;
  /** Der Schnee auf der Flamme: wie viel, 0…1, und ob er ihr noch über den Augen sitzt */ readonly haube: number; readonly zu: number;
  /** Seit wann die letzte Ladung oben ist */ readonly gelandet: number;
  /** So sehr juckt ihr die Nase, 0…1, und seit wann sie geniest hat */ readonly juckt: number; readonly geniest: number | null;
  /** Haspel steckt im Schnee, 0…1; seit wann sie ihn abschüttelt */ readonly hülle: number; readonly schüttelt: number | null;
};
/** Es gibt nur diesen einen Schlitten. `bei`: wer ihn gerade hat, sonst steht er. `leer`: So viele Ladungen fehlen. `da`: seit wann er hier steht */
type Fuhre = { x: number; z: number; ry: number; seil: boolean; zuletzt: number; leer: number; bei: Schneeladung | null; da: number; haspel: Person | null | undefined };
const fuhre = perWorld('schneefuhre', (): Fuhre => ({ ...ABSTELLPLATZ, seil: false, zuletzt: 0, leer: 0, bei: null, da: -Infinity, haspel: undefined }));
/** Der Schlitten an seinem Platz neben dem Kran. null: Er ist unterwegs. */
export function abgestellt(w: World): Schneebild | null {
  const f = fuhre(w), dt = Math.min(1, Math.max(0, w.time - f.zuletzt));
  if (f.bei) return null;
  if (f.haspel === undefined) f.haspel = w.people.list.find((p) => p.name === HASPEL) ?? null;
  if (!f.haspel) return null;
  // Dort schaufelt der Winter ihn wieder voll, und er rückt noch gerade.
  const k = 1 - Math.exp(-4 * dt);
  Object.assign(f, { zuletzt: w.time, leer: Math.max(0, f.leer - dt / 40), x: lerp(f.x, ABSTELLPLATZ.x, k), z: lerp(f.z, ABSTELLPLATZ.z, k), ry: f.ry + Math.atan2(Math.sin(ABSTELLPLATZ.ry - f.ry), Math.cos(ABSTELLPLATZ.ry - f.ry)) * k });
  return { ...LEER, haspel: f.haspel, holz: -1, mitte: [f.x, f.z], dreh: f.ry, schlitten: { x: f.x, z: f.z, ry: f.ry, voll: schnee(f.leer), da: smooth(0, 0.5, w.time - f.da), seil: false } };
}
const schnee = (leer: number): number => 1 - 0.3 * Math.min(2.4, leer);

export type Schneeladung = Mittel & { readonly art: 'schnee'; readonly bild: (w: World, b: Bühne | null) => Schneebild | null };

const zu = (e: Person, [x, z]: XZ): void => void (e.goal = Math.atan2(x - e.x, z - e.z));

/** Wo alles hinkommt: seitlich im Bild, mit freiem Himmel darüber. null: Hier ist kein Platz. */
function platz(w: World, i: number): Aufbau | null {
  const h = hölzer()[i]!, blick = Math.atan2(w.viewer.x - h.x, w.viewer.z - h.z);
  let best: Aufbau | null = null, wert = Infinity;
  for (let n = 0; n < 32; n++) {
    const a = (n / 32) * Math.PI * 2, v = Math.abs(Math.abs(Math.atan2(Math.sin(a - blick), Math.cos(a - blick))) - 1.3);
    if (v >= wert) continue;
    // Quer dazu, weg vom Zuschauer
    const s = Math.sin(blick - a) > 0 ? -1 : 1, bei = (r: number, q = 0): XZ => [h.x + Math.sin(a) * r + Math.cos(a) * q * s, h.z + Math.cos(a) * r - Math.sin(a) * q * s];
    const q: Aufbau = { mulde: bei(MULDE), mitte: bei(HOLZ), ende: bei(ENDE), anlauf: bei(ANLAUF), chef: bei(MULDE, DANEBEN), schlitten: bei(HOLZ, SCHLITTEN), dreh: a + Math.PI };
    const alle = [q.mulde, q.mitte, q.ende, q.anlauf, q.chef, q.schlitten], y = floorAt(...q.mitte);
    if (alle.some((p) => !begehbar(...p) || Math.abs(floorAt(...p) - y) > 0.32) || !obenFrei(w, q.mulde, i) || !obenFrei(w, q.anlauf, i)) continue;
    // Lieber etwas schräger als hinter Stämmen
    const sicht = v + 0.5 * (Math.min(2, verdeckt(w, ...q.mitte)) + Math.min(2, verdeckt(w, ...q.anlauf)));
    if (sicht < wert) [best, wert] = [q, sicht];
  }
  return best;
}
/** Der Löffel nach dem Sprung: Er schlägt hinten auf, wippt nach und bleibt so liegen, bis wieder geladen wird. */
const schnellt = (t: number): number => (t < 0 ? UNTEN : lerp(UNTEN, OBEN, smooth(0, 0.11, t)) - 0.12 * Math.exp(-t * 5) * Math.sin(t * 22) * smooth(0.1, 0.2, t));
/** So hoch ist das Stielende bei dieser Neigung. */
const stiel = (kipp: number): number => LÖFFEL.hoch - LÖFFEL.hinten * Math.sin(kipp) + 0.04;
/** Solange nichts geschieht */
const LEER = { liegt: 0, schippe: null, kipp: UNTEN, geladen: 0, flug: null, haube: 0, zu: 0, gelandet: Infinity, juckt: 0, geniest: null, hülle: 0, schüttelt: null } as const;
/** Dann trifft sie auf das Stielende. */
const TRIFFT = 0.5;

export function schneeladung(): Schneeladung {
  let akt: Akt = 'holt', seit = 0, holz = -1, auf: Aufbau | null = null, läufe = new Map<Person, Lauf>(), haspel: Person | null = null, da = false;
  /** Ladungen, die schon oben sind, und ob der Schneemann schon da war */
  let oben = 0, war = false;
  /** Der Schnee auf der Flamme und auf Haspel: seit wann */
  let haube = Infinity, gelandet = -Infinity, geniest = -Infinity, frei = -Infinity, los = -Infinity, ein = Infinity, fort = Infinity;
  /** Zum Seil, wo der Schlitten auch steht, und mit ihm zum Feuer */
  const holtAb = (f: Fuhre, x: number, z: number, ziel: XZ): XZ[] => {
    const daheim = Math.hypot(f.x - ABSTELLPLATZ.x, f.z - ABSTELLPLATZ.z) < 0.6, seil: XZ = daheim ? AM_SEIL : [f.x + Math.sin(f.ry) * SEIL, f.z + Math.cos(f.ry) * SEIL], raus = daheim ? HERAUS : [];
    return [...(daheim && Math.hypot(x - STUFE[0], z - STUFE[1]) < 3.5 ? [STUFE] : wegZu(x, z, seil, 1.4)), seil, ...raus, ...wegZu(...(raus.at(-1) ?? seil), ziel, 0.9), ziel];
  };
  const stelltAb = (w: World, f: Fuhre): void => void Object.assign(f, { bei: null, seil: false, zuletzt: w.time });

  const wird = (w: World, a: Akt): void => {
    [akt, seit] = [a, w.time];
    if (a !== 'holt' && a !== 'still' && a !== 'springt' && a !== 'fliegt') w.emit(`schnee-${a}`, holz);
  };
  const geht = (e: Person, ort: XZ, dt: number, tempo: number): boolean => {
    let l = läufe.get(e);
    if (!l) läufe.set(e, (l = { pts: Math.hypot(e.x - ort[0], e.z - ort[1]) < 1.4 ? [ort] : [...wegZu(e.x, e.z, ort, 0.9), ort], i: 0 }));
    return laufen(e, l, dt, tempo || eilt(l) * 1.1);
  };
  /** Ein paar Schritte zwischen Anlauf und Stielende. true: Sie steht. */
  const tritt = (e: Person, q: Aufbau, wieNah: number, dt: number): boolean => {
    const x = lerp(q.anlauf[0], q.ende[0], wieNah) - e.x, z = lerp(q.anlauf[1], q.ende[1], wieNah) - e.z, d = Math.hypot(x, z), v = Math.min(d, 1.5 * dt);
    if (d < 0.02) return (e.speed = 0), true;
    e.x += (x / d) * v;
    e.z += (z / d) * v;
    e.speed = v / dt;
    e.pose = 'geh';
    zu(e, wieNah ? q.mitte : [2 * e.x - q.mitte[0], 2 * e.z - q.mitte[1]]);
    return false;
  };
  /** Der Schlitten folgt am Seil und holt weich auf. Steht sie still, bleibt auch er stehen. */
  const folgt = (w: World, e: Person): void => {
    const spur = fuhre(w);
    const dx = e.x - spur.x, dz = e.z - spur.z, d = Math.hypot(dx, dz), dt = Math.min(1 / 30, w.time - spur.zuletzt), zug = Math.min((d - SEIL) * (1 - Math.exp(-20 * dt)), (e.speed * 1.5 + 1) * dt);
    spur.zuletzt = w.time;
    if (zug > 0) (spur.x += (dx / d) * zug), (spur.z += (dz / d) * zug);
    if (d > 0.3) { const um = Math.atan2(dx, dz) - spur.ry; spur.ry += clamp(Math.atan2(Math.sin(um), Math.cos(um)) * 9, -6, 6) * dt; }
  };

  const ich: Schneeladung = {
    art: 'schnee', wer: HASPEL, helfer: 1, mindestens: 1,
    geht(w, i, von) {
      const q = platz(w, i)?.anlauf;
      if (!q) return false;
      // Der letzte Punkt ist das Ziel selbst: Kommt der Weg davor nicht nah heran, führt keiner hin.
      const pts = holtAb(fuhre(w), ...von, q), [x, z] = pts.at(-2)!;
      return Math.hypot(x - q[0], z - q[1]) < 1.4 && pts.reduce((l, p, n) => l + Math.hypot(p[0] - (pts[n - 1] ?? von)[0], p[1] - (pts[n - 1] ?? von)[1]), 0) < WEIT;
    },
    beginnt(w, { ziel }) {
      [holz, auf, läufe, da, haspel, oben, war, haube, gelandet, geniest, frei, los, ein, fort] = [ziel, platz(w, ziel), new Map(), false, null, 0, false, Infinity, -Infinity, -Infinity, -Infinity, -Infinity, Infinity, Infinity];
      wird(w, 'holt');
    },
    bereit: () => da,
    chef(w, { ziel, kurz, chef: e }, dt) {
      const t = w.time - seit, l = lage(w, ziel), q = auf!, h = hölzer()[ziel]!, steht = geht(e, q.chef, dt, 3.4);
      e.mood = 'froh';
      if (steht) {
        zu(e, akt === 'lädt' ? (t < 0.75 ? q.schlitten : q.mulde) : akt === 'niest' || akt === 'zugeschneit' || akt === 'schüttelt' ? q.anlauf : [h.x, h.z]);
        e.pose = akt === 'lädt' ? 'arbeit' : akt === 'fliegt' || akt === 'kleckst' || akt === 'schneemann' || akt === 'juckt' ? 'hochschau' : 'schau';
        e.hold = akt === 'legt' || akt === 'lädt' ? 'schaufel' : '';
      }
      switch (akt) {
        case 'holt': return;
        case 'legt':
          e.note = 'staunt. Womit isst die denn Suppe?';
          if (t > DAUER.legt && steht) wird(w, 'lädt');
          return;
        case 'lädt':
          e.note = oben ? 'schaufelt nach. Diesmal eine große Portion!' : 'schaufelt Schnee auf den Löffel';
          if (t > DAUER.lädt && steht) wird(w, 'springt');
          return;
        case 'springt':
          e.note = 'ruft: Und hopp!';
          if (t > TRIFFT && los < seit) (los = w.time), w.emit('schnee-hopp', ziel);
          if (t > DAUER.springt) wird(w, 'fliegt');
          return;
        case 'fliegt':
          e.mood = 'staunt';
          e.note = 'schaut der Ladung nach';
          if (w.time - los < FLIEGT) return;
          oben++;
          fuhre(w).leer++;
          if (haube === Infinity) haube = w.time;
          gelandet = w.time;
          geniest = -Infinity;
          w.emit('schnee-plumps', ziel);
          trifft(w, ziel, 'leute', 2);
          return wird(w, 'still');
        case 'still': {
          e.note = 'lauscht. Ganz still. Ist sie aus?';
          // Solange sie sich müde stellt, rührt sich nichts. Danach gehen zwei Augen auf.
          if (l.stelltSich || t < (kurz ? 0.5 : DAUER.still)) return;
          if (!kurz && !war) return (war = true), wird(w, 'schneemann');
          return wird(w, l.winzig ? 'holtaus' : 'lädt');
        }
        case 'schneemann':
          e.mood = 'lacht';
          e.note = 'lacht. Sie ist ein Schneemann!';
          if (t > DAUER.schneemann) wird(w, 'juckt');
          return;
        case 'juckt':
          e.mood = 'staunt';
          e.note = 'ahnt etwas. Ha… ha…';
          if (t > DAUER.juckt) wird(w, 'niest'), (geniest = w.time), (haube = Infinity);
          return;
        case 'niest':
          e.mood = 'staunt';
          e.note = 'ruft: Gesundheit!';
          if (t > FÄLLT) wird(w, 'zugeschneit');
          return;
        case 'zugeschneit':
          e.mood = 'lacht';
          e.note = 'lacht. Jetzt ist Haspel der Schneemann!';
          if (t > DAUER.zugeschneit) wird(w, 'schüttelt'), (frei = w.time);
          return;
        case 'schüttelt':
          e.mood = 'lacht';
          e.note = 'geht einen Schritt zur Seite';
          if (t > DAUER.schüttelt) wird(w, 'lädt');
          return;
        case 'holtaus':
          e.note = 'legt noch einen Klecks auf den Löffel';
          if (t > DAUER.holtaus) wird(w, 'kleckst'), (los = w.time);
          return;
        case 'kleckst':
          e.note = 'schaut dem Klecks nach';
          if (t < KLECKST) return;
          w.emit('schnee-klecks', ziel);
          trifft(w, ziel, 'leute', 1);
          // Ist sie inzwischen wieder gewachsen, gibt es noch eine Portion.
          return wird(w, 'still');
      }
    },
    nachbar(w, { ziel, leute }, _, dt) {
      const e = leute[0]!, t = w.time - seit, q = auf, spur = fuhre(w);
      if (!q) return;
      if (haspel !== e) {
        haspel = e;
        // War sie damit noch auf dem Heimweg, dreht sie einfach um.
        spur.seil = !!spur.bei && Math.hypot(e.x - spur.x, e.z - spur.z) < 2.5;
        spur.bei = ich;
        if (!spur.seil) läufe.set(e, { pts: holtAb(spur, e.x, e.z, q.anlauf), i: 0 });
      }
      e.mood = 'froh';
      if (akt === 'holt') {
        spur.seil ||= Math.hypot(e.x - spur.x - Math.sin(spur.ry) * SEIL, e.z - spur.z - Math.cos(spur.ry) * SEIL) < 0.35;
        e.hold = spur.seil ? 'zugseil' : '';
        e.note = spur.seil ? 'bringt eine Fuhre Schnee. Und Besteck!' : 'holt ihren Schlitten. Und Besteck!';
        const angekommen = geht(e, q.anlauf, dt, 0);
        if (spur.seil) folgt(w, e);
        if (!angekommen) return;
        zu(e, q.mitte);
        da = true;
        return wird(w, 'legt');
      }
      const h = hölzer()[ziel]!, springt = akt === 'springt' || (akt === 'fliegt' && w.time - los < 0.9);
      e.hold = '';
      e.speed = 0;
      e.rush = false;
      zu(e, akt === 'legt' ? q.mitte : [h.x, h.z]);
      if (springt) {
        // Anlauf nehmen, hoch in die Luft, mit beiden Füßen aufs Stielende, und danach wieder herunter
        const s = akt === 'springt' ? t : w.time - seit + DAUER.springt, u = clamp((s - 0.16) / (TRIFFT - 0.16)), nach = akt === 'springt' && los < seit ? 0 : w.time - los, ab = akt === 'fliegt' ? smooth(0.45, 0.85, nach) : 0, v = u * (1 - ab);
        [e.x, e.z] = [lerp(q.anlauf[0], q.ende[0], v), lerp(q.anlauf[1], q.ende[1], v)];
        const auftritt = stiel(UNTEN), y = u < 1 ? auftritt * u + 4 * u * (1 - u) * 0.85 : stiel(schnellt(nach)) * (1 - ab);
        e.lift = Math.max(0, y);
        e.y = floorAt(e.x, e.z) + e.lift;
        e.pose = 'springt';
        e.note = 'springt. Und hopp!';
        return;
      }
      e.lift = 0;
      const anSatz = akt !== 'legt' && akt !== 'holtaus' && akt !== 'kleckst';
      if (anSatz && !tritt(e, q, 0, dt)) return;
      if (anSatz) zu(e, [h.x, h.z]);
      switch (akt) {
        case 'legt':
          e.note = 'legt den Löffel über ein Rundholz';
          if (tritt(e, q, NÄHER, dt)) e.pose = 'greift';
          return;
        case 'lädt': e.pose = 'schau'; e.note = 'macht sich bereit und reibt sich die Hände'; return;
        case 'fliegt': e.pose = 'hochschau'; e.mood = 'staunt'; e.note = 'zielt mit dem Daumen. Passt!'; return;
        case 'still': e.pose = 'jubel'; e.mood = 'lacht'; e.note = 'jubelt. Volltreffer!'; return;
        case 'schneemann': e.pose = 'hochschau'; e.mood = 'staunt'; e.note = 'staunt. So war das nicht gedacht'; return;
        case 'juckt': e.pose = 'hochschau'; e.mood = 'staunt'; e.note = 'schaut nach oben. Oh nein'; return;
        case 'niest': e.pose = t < 0.35 ? 'hochschau' : 'schreck'; e.mood = 'staunt'; e.note = 'schaut nach oben. Oh nein'; return;
        case 'zugeschneit': e.pose = 'eingeschneit'; e.mood = 'staunt'; e.note = 'ist jetzt selbst ein Schneemann'; return;
        case 'schüttelt': e.pose = 'schüttelt'; e.note = 'schüttelt sich. Brrr!'; return;
        case 'holtaus': case 'kleckst':
          // Mit den Händen aufs Stielende, das reicht für einen Klecks.
          if (tritt(e, q, NÄHER, dt)) zu(e, q.mitte), (e.pose = akt === 'holtaus' ? 'greift' : t < 0.8 ? 'drückt' : 'hochschau');
          e.note = 'gibt noch einen Klecks dazu. Wie Sahne!';
      }
    },
    tipp(w, at) {
      if (!auf || Math.hypot(at.x - auf.mitte[0], at.z - auf.mitte[1]) > 3) return null;
      if (akt === 'schneemann' || akt === 'juckt') return wird(w, 'lädt'), 'Nachschlag! Noch ein Löffel Schnee!';
      if (akt === 'zugeschneit') return wird(w, 'schüttelt'), (frei = w.time), 'Brrr! Einmal kräftig schütteln!';
      return null;
    },
    packtEin(w, leute) {
      const f = fuhre(w);
      ein = w.time;
      if (f.bei !== ich || !haspel) return;
      // Hatte sie ihn noch gar nicht, bleibt er stehen.
      if (akt === 'holt' && !f.seil) return stelltAb(w, f);
      if (!leute.includes(haspel)) return;
      haspel.lift = 0;
      haspel.hold = 'zugseil';
    },
    zurück: (w) => (fuhre(w).bei === ich ? HEREIN : null),
    bild(w, b) {
      const e = haspel, t = w.time - seit, q = auf;
      if (!e || !q) return null;
      const f = fuhre(w), hat = f.bei === ich;
      const nichts = { ...LEER, haspel: e, holz, mitte: q.mitte, dreh: q.dreh };
      const l = lage(w, holz);
      // Ist sie müde, taut der Schnee auf ihr, und die Haube rutscht davon.
      const haubt = haube === Infinity ? 0 : smooth(0, 0.12, w.time - haube) * (l.stufe === 3 ? 1 - smooth(0, 1.5, w.time - ein) : 1 - smooth(1.2, 3.4, l.aus));
      if (!b || akt === 'holt') {
        // Auf dem Weg hin und zurück liegt alles auf dem Schlitten.
        if (hat && ein < Infinity) {
          if (e.visible && e.hold === 'zugseil') {
            folgt(w, e);
            if (Math.hypot(e.x - AM_SEIL[0], e.z - AM_SEIL[1]) < 0.3) (e.hold = ''), stelltAb(w, f);
          } else {
            // Ihr Tag ging anderswo weiter. Er taucht unter und steht dann wieder am Kran.
            fort = Math.min(fort, w.time);
            if (w.time - fort > 0.5) Object.assign(f, ABSTELLPLATZ, { da: w.time }), stelltAb(w, f);
          }
        }
        const schlitten = f.bei !== ich ? null : { x: f.x, z: f.z, ry: f.ry, voll: schnee(f.leer), da: 1 - smooth(0, 0.5, w.time - fort), seil: e.hold === 'zugseil' };
        return schlitten || haubt > 0 ? { ...nichts, haube: haubt, liegt: b || ein === Infinity ? 0 : 1 - smooth(0, 0.5, w.time - ein), kipp: lerp(los > -Infinity ? OBEN : UNTEN, UNTEN, smooth(0, 0.4, w.time - ein)), schlitten } : null;
      }
      const vorn = l.stufe === 3, nach = w.time - los, liegt = akt === 'legt' ? smooth(0.1, DAUER.legt, t) : 1;
      // Der Schlitten rutscht neben den Löffel.
      const x = lerp(f.x, q.schlitten[0], liegt), z = lerp(f.z, q.schlitten[1], liegt);
      if (hat && liegt >= 1) [f.x, f.z] = q.schlitten;
      const lädt = akt === 'lädt' ? 0.5 * (smooth(0.75, 0.85, t) + smooth(1.4, 1.5, t)) : 0, klecks = akt === 'holtaus' ? 0.3 * smooth(0, 0.4, t) : 0;
      const geworfen = akt === 'springt' || akt === 'fliegt', unterwegs = geworfen && los >= seit - DAUER.springt && nach < FLIEGT;
      const kipp = akt === 'legt' ? UNTEN : akt === 'lädt' ? lerp(oben ? OBEN : UNTEN, UNTEN, smooth(0, 0.4, t)) : akt === 'springt' && los < seit ? UNTEN : akt === 'holtaus' ? lerp(OBEN, UNTEN, smooth(0, 0.3, t)) : akt === 'kleckst' || (akt === 'still' && los > gelandet) ? lerp(lerp(UNTEN, 0.08, smooth(0, 0.12, nach)), OBEN, smooth(0.35, 0.8, nach)) : los > -Infinity ? schnellt(nach) : UNTEN;
      return {
        ...nichts, liegt, kipp,
        schlitten: hat ? { x, z, ry: f.ry, voll: schnee(f.leer + (lädt ? lädt : geworfen ? 1 : 0)), da: 1, seil: false } : null,
        schippe: akt !== 'lädt' ? null : t > 0.45 && t < 0.8 ? (t - 0.45) / 0.35 : t > 1.1 && t < 1.45 ? (t - 1.1) / 0.35 : null,
        geladen: geworfen && !unterwegs && los < seit ? 1 : akt === 'springt' && t <= TRIFFT ? 1 : lädt || klecks,
        flug: !vorn ? null : unterwegs ? { u: nach / FLIEGT, groß: 1 } : akt === 'kleckst' ? { u: t / KLECKST, groß: 0.3 } : null,
        haube: haubt, gelandet: w.time - gelandet,
        // Beim zweiten Mal schaut sie bald wieder heraus, beim ersten erst, wenn der Schneemann erwacht.
        zu: !vorn || haube === Infinity ? 0 : akt === 'still' ? smooth(0, 0.12, w.time - gelandet) * (war || b.kurz ? 1 - smooth(0.8, 1.15, w.time - gelandet) : 1) : akt === 'schneemann' ? 1 - smooth(0, 0.35, t) : 0,
        juckt: vorn && akt === 'juckt' ? smooth(0, 0.3, t) : 0, geniest: w.time - geniest < 6 ? w.time - geniest : null,
        hülle: akt === 'zugeschneit' ? smooth(0, 0.12, t) : akt === 'schüttelt' ? 1 - smooth(0.25, 0.6, t) : 0, schüttelt: w.time - frei < 1.6 ? w.time - frei : null,
      };
    },
  };
  return ich;
}
/** Damit das Bild und die Rechnung dasselbe meinen: wo die Mulde bei dieser Neigung ist */
export function mulde([x, z]: XZ, dreh: number, kipp: number): Spot {
  const r = LÖFFEL.vorn * Math.cos(kipp);
  return { x: x + Math.sin(dreh) * r, y: floorAt(x, z) + LÖFFEL.hoch + LÖFFEL.vorn * Math.sin(kipp) + 0.1, z: z + Math.cos(dreh) * r };
}

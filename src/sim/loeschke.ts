import { damp } from '../core/math.ts';
import type { XZ } from '../core/path.ts';
import { perWorld } from '../core/per-world.ts';
import { GLOCKE, HAKEN, NAME, glocke } from '../regions/streichholzwald/feuerwache/life.ts';
import { floorAt, houses, inRect } from '../world/layout.ts';
import { ring } from '../world/table/network.ts';
import { hölzer, landWald } from '../world/wald.ts';
import { built } from './meet.ts';
import type { Person } from './people.ts';
import { ALLE, WURF, alle, ausUm, bemützt, brände, kopf, lage, letztes, löscht } from './streichholz.ts';
import type { World } from './world.ts';

/**
 * Brandwart Löschke und seine Helfer. Er löscht eines nach dem anderen, in der Reihenfolge, in der sie zu brennen anfingen, mit Schneebällen
 * aus dem Eimer, und setzt jedem eine Mütze auf. Solange ruht sein eigener Ablauf und weiß von nichts; danach steht er wieder genau da, wo er war.
 */
const LAUF = 6.2, RENNT = 12, HEIM = 5;
/** Nach so vielen hintereinander muss er kurz verschnaufen. */
const PUSTE = 4;
/** So lange darf eine Flamme mindestens leuchten. Wer sie anzündet, will sie auch sehen. */
const LEUCHTET = 5;
/** So viele helfen, wenn alle brennen. */
const HELFER = 9;

/* ------------------------------------------------------------------- Wege durch den Wald */

const ZELLE = 1.25, X0 = -382, Z0 = -78, SPALTEN = Math.ceil(266 / ZELLE), REIHEN = Math.ceil(156 / ZELLE);
const zelle = (x: number, z: number): number => {
  const a = Math.floor((x - X0) / ZELLE), b = Math.floor((z - Z0) / ZELLE);
  return a < 0 || b < 0 || a >= SPALTEN || b >= REIHEN ? -1 : b * SPALTEN + a;
};
const mitte = (i: number): XZ => [X0 + ((i % SPALTEN) + 0.5) * ZELLE, Z0 + (Math.floor(i / SPALTEN) + 0.5) * ZELLE];
/** 0 noch nicht gefragt, 1 versperrt, 2 frei. Gefragt wird nur, wohin wirklich jemand läuft. */
let art: Uint8Array | null = null;
function frei(i: number): boolean {
  if (!art) {
    art = new Uint8Array(SPALTEN * REIHEN);
    for (const t of landWald()) { const k = zelle(t.x, t.z); if (k >= 0) art[k] = 1; }
  }
  if (art[i]) return art[i] === 2;
  const [x, z] = mitte(i);
  // Übers Gleis läuft niemand. Was dahinter brennt, löscht er mit einem weiten Wurf.
  const zu = built(x, z, 0.4) || houses.some((h) => inRect(h, x, z, 0.5)) || ring.nearest(x, z).d < 2.2
    || Math.abs(floorAt(x + 0.6, z) - floorAt(x - 0.6, z)) > 1.1 || Math.abs(floorAt(x, z + 0.6) - floorAt(x, z - 0.6)) > 1.1;
  art[i] = zu ? 1 : 2;
  return !zu;
}
/** Während es läutet, sieht er sich den Wald Stück für Stück an. Sonst stockte das Bild, wenn alle auf einmal loslaufen. */
let gesehen = 0;
function siehtSichUm(): void {
  for (let n = 0; n < 150 && gesehen < SPALTEN * REIHEN; n++) frei(gesehen++);
}
const RUNDUM = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;
/** So viele Zellen sieht er sich höchstens an. */
const SUCHT = 3000;
/** Weg von hier bis auf `nah` an ein Ziel, sonst so nah heran, wie es geht */
export function wegZu(x: number, z: number, [zx, zz]: XZ, nah: number): XZ[] {
  const von = zelle(x, z);
  if (von < 0) return [];
  const rest = (i: number): number => { const [a, b] = mitte(i); return Math.hypot(a - zx, b - zz); };
  const her = new Map<number, number>([[von, -1]]), lang = new Map<number, number>([[von, 0]]), fertig = new Set<number>();
  // Fächer nach Weg plus Luftlinie: Der kürzeste Weg wird zuerst zu Ende gesucht.
  const f0 = rest(von), fächer: number[][] = [[von]];
  let best = von, nächst = f0;
  suche: for (let f = 0; f < fächer.length; f++) for (const i of fächer[f] ?? []) {
    if (fertig.has(i)) continue;
    fertig.add(i);
    const r = rest(i), d = lang.get(i)!;
    if (r < nächst) [nächst, best] = [r, i];
    if (r < nah || fertig.size > SUCHT) break suche;
    for (const [a, b] of RUNDUM) {
      const s = (i % SPALTEN) + a, n = i + b * SPALTEN + a;
      if (s < 0 || s >= SPALTEN || n < 0 || n >= SPALTEN * REIHEN || fertig.has(n) || !frei(n)) continue;
      if (a && b && (!frei(i + a) || !frei(i + b * SPALTEN))) continue;
      const l = d + (a && b ? 1.4142 : 1) * ZELLE;
      if (l >= (lang.get(n) ?? Infinity) - 1e-6) continue;
      lang.set(n, l);
      her.set(n, i);
      (fächer[Math.max(f, Math.floor((l + rest(n) - f0) / ZELLE) + 1)] ??= []).push(n);
    }
  }
  const pts: XZ[] = [];
  for (let k = best; k !== von; k = her.get(k)!) pts.push(mitte(k));
  return pts.reverse();
}

/* ------------------------------------------------------------------- Der Einsatz */

type Phase = 'schnuppert' | 'eimer' | 'läuft' | 'wacht' | 'wirft' | 'mütze' | 'verschnauft' | 'erschrickt' | 'eilt' | 'läutet' | 'sucht' | 'jubelt' | 'heim';
type Einsatz = {
  /** Wie er war, bevor es rauchte */
  readonly vorher: Pick<Person, 'x' | 'z' | 'goal' | 'pose' | 'rush' | 'mood' | 'note' | 'hold' | 'visible' | 'inside' | 'awake'>;
  readonly script: Person['script'];
  phase: Phase; seit: number; pts: XZ[]; i: number; ziel: number; geschafft: number; geworfen: boolean; /** Wann sein Wurf ankommt */ trifft: number;
  /** Er löscht mit allen zusammen, nicht mehr der Reihe nach */ alle: boolean;
};
const stand = perWorld('löschke', () => ({ wer: new Map<Person, Einsatz>(), helfer: [] as Person[], lief: false, zischt: 0 }));
/** Wer gerade löscht. Für Prüfungen */
export const einsatz = (w: World): ReadonlyMap<Person, { readonly phase: Phase; readonly ziel: number }> => stand(w).wer;

const laufen = (e: Person, f: Einsatz, dt: number, tempo: number): boolean => {
  let rest = (e.speed = damp(e.speed, tempo, 8, dt)) * dt;
  for (; f.i < f.pts.length; f.i++) {
    const [zx, zz] = f.pts[f.i]!, dx = zx - e.x, dz = zz - e.z, d = Math.hypot(dx, dz);
    if (d > 1e-3) e.goal = Math.atan2(dx, dz);
    if (d > rest) {
      e.x += (dx / d) * rest;
      e.z += (dz / d) * rest;
      e.pose = 'geh';
      e.rush = tempo > 2;
      return false;
    }
    e.x = zx;
    e.z = zz;
    rest -= d;
  }
  e.speed = 0;
  e.rush = false;
  return true;
};
/** Je weiter es ist, desto schneller rennt er: Niemand soll lange auf ihn warten. */
const eilt = (f: Einsatz): number => Math.min(RENNT, Math.max(LAUF, ((f.pts.length - f.i) * ZELLE) / 5));
function wechselt(w: World, f: Einsatz, phase: Phase, pts: XZ[] = []): void {
  Object.assign(f, { phase, seit: w.time, pts, i: 0, geworfen: false, trifft: Infinity });
}
function beginnt(w: World, e: Person, phase: Phase): Einsatz {
  const { x, z, goal, pose, rush, mood, note, hold, visible, inside, awake } = e;
  const f: Einsatz = { vorher: { x, z, goal, pose, rush, mood, note, hold, visible, inside, awake }, script: e.script, phase, seit: w.time, pts: [], i: 0, ziel: -1, geschafft: 0, geworfen: false, trifft: Infinity, alle: false };
  if (inside && e.home) {
    // Auch aus dem Bett: Es brennt!
    [e.x, e.z] = e.home.door;
    Object.assign(e, { visible: true, inside: false, awake: true, goal: e.home.ry, heading: e.home.ry, alpha: 0, fade: 4 });
  }
  e.greet = 0;
  stand(w).wer.set(e, f);
  return f;
}
const hin = (e: Person, x: number, z: number): void => void (e.goal = Math.atan2(x - e.x, z - e.z));
const zumHolz = (e: Person, i: number): XZ[] => { const h = hölzer()[i]!; return wegZu(e.x, e.z, [h.x, h.z], 2.6); };
/** Wirft drei Schneebälle auf den Kopf dieses Holzes. Rückgabe: Sekunden, bis sie da sind */
function wirft(w: World, e: Person, i: number): number {
  const k = kopf(hölzer()[i]!), t = 0.45 + Math.hypot(k.x - e.x, k.z - e.z) / 30, y = floorAt(e.x, e.z) + 0.9;
  for (const n of [-1, 0, 1]) w.people.fliegt({ x: e.x + n * 0.15, y: y + n * 0.1, z: e.z }, { x: k.x + n * 0.2, y: k.y + n * 0.25, z: k.z }, t);
  return t;
}
/** Im Halbkreis vor dem letzten Holz, damit jeder etwas sieht und keiner im anderen steht */
function rundum(e: Person, i: number, n: number): XZ[] {
  const h = hölzer()[i]!, a = 0.6 + ((n * 4) % (HELFER + 1) / HELFER - 0.5) * 3;
  return wegZu(e.x, e.z, [h.x + Math.sin(a) * 3.4, h.z + Math.cos(a) * 3.4], 1);
}
const hand = (e: Person): { x: number; y: number; z: number } => ({ x: e.x, y: floorAt(e.x, e.z) + 1, z: e.z });

/** Was als Nächstes dran ist: zuerst was am längsten brennt, sonst was glüht. */
function nächstes(w: World): number {
  let best = -1, wann = Infinity, stufe = 2;
  for (const [i, l] of brände(w)) {
    if (l.stufe < 2 || l.mütze !== null) continue;
    const z = w.time - l.seit;
    if (l.stufe > stufe || (l.stufe === stufe && z < wann)) [best, wann, stufe] = [i, z, l.stufe];
  }
  return best;
}
const raucht = (w: World): number => { for (const [i, l] of brände(w)) if (l.stufe === 1) return i; return -1; };

/** Fährt an derselben Stelle fort, an der er war. */
function heim(w: World, e: Person, f: Einsatz, dt: number): boolean {
  if (f.phase !== 'heim') {
    const { x, z, inside } = f.vorher, [zx, zz] = inside && e.home ? e.home.door : [x, z];
    wechselt(w, f, 'heim', [...(Math.hypot(e.x - zx, e.z - zz) > 0.05 ? wegZu(e.x, e.z, [zx, zz], 1.3) : []), [zx, zz]]);
    e.note = f.geschafft ? 'zählt unterwegs die Mützen' : 'geht zurück. Falscher Alarm';
    e.mood = 'froh';
  }
  if (!laufen(e, f, dt, HEIM)) return true;
  Object.assign(e, f.vorher, { speed: 0 });
  stand(w).wer.delete(e);
  return false;
}

function einzeln(w: World, e: Person, f: Einsatz, dt: number): boolean {
  const t = w.time - f.seit, l = f.ziel < 0 ? null : lage(w, f.ziel), los = (): void => {
    f.ziel = nächstes(w);
    e.note = f.ziel < 0 ? e.note : 'rennt los. Endlich ein Feuer!';
    e.mood = 'staunt';
    const holt = f.ziel >= 0 && e.hold !== 'eimer' && Math.hypot(e.x - HAKEN.at[0], e.z - HAKEN.at[1]) < 14;
    if (f.ziel < 0) return;
    if (holt) wechselt(w, f, 'eimer', [...wegZu(e.x, e.z, HAKEN.via![0]!, 1.2), ...HAKEN.via!, HAKEN.at]);
    else e.hold = 'eimer', wechselt(w, f, 'läuft', zumHolz(e, f.ziel));
  };
  switch (f.phase) {
    case 'schnuppert': {
      if (nächstes(w) >= 0) return los(), true;
      const i = raucht(w);
      if (i < 0) return heim(w, e, f, dt);
      const h = hölzer()[i]!;
      hin(e, h.x, h.z);
      e.pose = 'schau';
      e.note = 'schnuppert. Riecht es hier nach Rauch?';
      return true;
    }
    case 'eimer':
      if (laufen(e, f, dt, LAUF)) e.hold = 'eimer', wechselt(w, f, 'läuft', [HAKEN.via![1]!, HAKEN.via![0]!, ...wegZu(...HAKEN.via![0]!, [hölzer()[f.ziel]!.x, hölzer()[f.ziel]!.z], 2.6)]);
      return true;
    case 'läuft': case 'wacht': {
      const dran = nächstes(w), brennt = l!.stufe === 3, half = l!.aus < Infinity && l!.mütze === null;
      // Von selbst abgekühlt, oder inzwischen brennt schon ein anderes
      if (!brennt && !half && dran !== f.ziel) return dran >= 0 ? (los(), true) : heim(w, e, f, dt);
      if (f.phase === 'läuft' && !laufen(e, f, dt, eilt(f))) return true;
      const h = hölzer()[f.ziel]!;
      hin(e, h.x, h.z);
      if (brennt && l!.seit < LEUCHTET - 1) {
        e.pose = 'schreck';
        e.note = 'zielt genau. Es brennt wirklich!';
      } else if (brennt || half) wechselt(w, f, brennt ? 'wirft' : 'mütze');
      else {
        if (f.phase === 'läuft') wechselt(w, f, 'wacht');
        e.pose = 'schau';
        e.note = 'passt auf, ob es wirklich brennt';
      }
      return true;
    }
    case 'wirft': case 'mütze': {
      e.pose = 'wirf';
      e.note = f.phase === 'wirft' ? 'löscht. Pffft!' : 'setzt ihm eine Mütze auf. Vorsicht ist Vorsicht';
      if (!f.geworfen && t > 0.35) {
        f.geworfen = true;
        if (f.phase === 'mütze') bemützt(w, f.ziel, hand(e)), w.emit('holz-mütze', f.ziel);
        else f.trifft = w.time + wirft(w, e, f.ziel);
      }
      if (w.time >= f.trifft) f.trifft = Infinity, löscht(w, f.ziel);
      if (f.phase === 'wirft') return l!.stufe !== 3 && t > 0.9 && wechselt(w, f, 'mütze'), true;
      if (t < 0.4 + WURF) return true;
      f.geschafft++;
      if (f.geschafft % PUSTE === 0 && nächstes(w) >= 0) return wechselt(w, f, 'verschnauft'), true;
      return nächstes(w) >= 0 ? (los(), true) : heim(w, e, f, dt);
    }
    case 'verschnauft':
      e.pose = 'seufz';
      e.note = 'muss kurz verschnaufen. So viel war hier noch nie los';
      if (t > 1.8) los();
      return true;
    case 'heim': {
      if (nächstes(w) >= 0) return los(), true;
      return heim(w, e, f, dt);
    }
    default:
      return heim(w, e, f, dt);
  }
}

/** Alle brennen: Löschke läutet, dann rennen alle der Welle nach. */
function gemeinsam(w: World, e: Person, f: Einsatz, dt: number, da: number): boolean {
  const t = w.time - f.seit, chef = e.name === NAME, l = letztes();
  switch (f.phase) {
    case 'erschrickt':
      e.pose = 'schreck';
      e.note = 'erschrickt. So viele auf einmal!';
      if (t > 1.3) wechselt(w, f, 'eilt', [...wegZu(e.x, e.z, GLOCKE.via![0]!, 1.2), ...GLOCKE.via!, GLOCKE.at]);
      return true;
    case 'eilt':
      e.note = 'rennt zur Feuerglocke';
      if (!laufen(e, f, dt, eilt(f))) return true;
      wechselt(w, f, 'läutet');
      Object.assign(glocke(w), { von: w.time, bis: Infinity });
      return true;
    case 'läutet':
      hin(e, ...GLOCKE.face as [number, number]);
      e.pose = 'arbeit';
      e.note = 'läutet. Diesmal ist es keine Übung!';
      if (da < ALLE.zurück + 3) return true;
      glocke(w).bis = w.time;
      break;
    case 'läuft':
      e.note = 'hilft löschen';
      if (!laufen(e, f, dt, eilt(f))) return true;
      hin(e, hölzer()[f.ziel]!.x, hölzer()[f.ziel]!.z);
      e.pose = 'schau';
      // Er trifft genau dann, wenn die Welle hier ankommt.
      if (w.time < ausUm(w, f.ziel) - 0.9) return true;
      return wechselt(w, f, 'wirft'), true;
    case 'wirft':
      e.pose = 'wirf';
      if (!f.geworfen && t > 0.3) f.geworfen = true, wirft(w, e, f.ziel);
      if (t < 1.1) return true;
      f.geschafft++;
      break;
    case 'jubelt':
      if (f.pts.length && !laufen(e, f, dt, eilt(f))) return true;
      hin(e, hölzer()[l]!.x, hölzer()[l]!.z);
      // Eines raucht noch. Das bekommt seine Mütze zuletzt.
      if (chef && da > ALLE.ende - 7) {
        e.pose = da < ALLE.ende - 5.5 ? 'wirf' : 'wink';
        e.note = da < ALLE.ende - 5.5 ? 'setzt dem letzten eine Mütze auf' : 'jubelt. Alle aus!';
        if (da > ALLE.ende - 5.5) e.hold = '';
        if (!f.geworfen) f.geworfen = true, bemützt(w, l, hand(e)), w.emit('holz-mütze', l);
      } else {
        // Mit dem Eimer in der Hand jubelt es sich schlecht.
        if (da > ALLE.ende - 5.5) e.hold = '';
        e.pose = da > ALLE.ende - 5.5 ? (e.id % 2 ? 'applaudiert' : 'wink') : 'schau';
        e.note = chef ? 'zählt nach. Eines raucht noch' : 'jubelt. Alle aus!';
      }
      e.mood = 'lacht';
      // Zum Jubeln drehen sie sich um, zu dem, der zuschaut.
      if (da > ALLE.ende - 5.5) e.goal = 0.9;
      return true;
  }
  // Das nächste: nah genug, dass er rechtzeitig dort ist, und noch von keinem übernommen
  e.hold = 'eimer';
  const alleZiele = new Set([...stand(w).wer.values()].map((o) => o.ziel));
  let best = -1, wert = Infinity;
  hölzer().forEach((h, i) => {
    const bis = ausUm(w, i) - w.time, d = Math.hypot(h.x - e.x, h.z - e.z);
    if (bis < 1.6 + d / 7 || bis > 14 || i === l || alleZiele.has(i) || h.mütze) return;
    const v = d + bis * 2;
    if (v < wert) [best, wert] = [i, v];
  });
  f.ziel = best;
  if (best >= 0) wechselt(w, f, 'läuft', zumHolz(e, best));
  else if (da > ALLE.zurück + ALLE.her - 8) wechselt(w, f, 'jubelt', rundum(e, l, [...stand(w).wer.keys()].indexOf(e)));
  else e.pose = 'schau', e.note = 'staunt über die vielen Lichter', (f.phase = 'sucht');
  return true;
}

const zuFuß = (e: Person): boolean => e.kind !== 'fuchs' && !e.scene && !e.follow && !e.mate && !e.lift && !e.aloft && !e.aboard && !e.within
  && (e.inside ? !!e.home : e.visible && (e.pose === 'geh' || e.pose === 'steh' || e.pose === 'schau' || e.pose === 'arbeit' || e.pose === 'plauder' || e.pose === 'wink'));
/** Der Reihe nach kommen sie angelaufen, die Nächsten zuerst. */
const imWald = (e: Person): boolean => zelle(e.x, e.z) >= 0;

/** Wer hinter einem Zaun oder auf einem Podest steht, bleibt dort. */
function kommtRaus(e: Person): boolean {
  const [x, z] = e.inside ? e.home!.door : [e.x, e.z], [gx, gz] = wegZu(x, z, HAKEN.via![0]!, 2).at(-1) ?? [x, z];
  return Math.hypot(gx - x, gz - z) > 6 || Math.hypot(gx - HAKEN.via![0]![0], gz - HAKEN.via![0]![1]) < 3;
}

/** true: Der eigene Ablauf von `e` ruht in diesem Schritt. */
export function löschtMit(w: World, e: Person, dt: number): boolean {
  const s = stand(w), da = alle(w), chef = e.name === NAME;
  if (da < 0) s.lief = false;
  else if (!s.lief) {
    s.lief = true;
    s.helfer = w.people.list.filter((o) => o.name !== NAME && imWald(o) && zuFuß(o)).sort((a, b) => Math.hypot(a.x - GLOCKE.at[0], a.z - GLOCKE.at[1]) - Math.hypot(b.x - GLOCKE.at[0], b.z - GLOCKE.at[1])).slice(0, HELFER);
  }
  let f = s.wer.get(e);
  if (f && (f.script !== e.script || !e.visible)) {
    // Ein neuer Tagesabschnitt hat ihn schon anderswo hingestellt.
    if (f.phase === 'läutet') glocke(w).bis = w.time;
    e.rush = false;
    s.wer.delete(e);
    f = undefined;
  }
  if (da >= 0) {
    if (chef) siehtSichUm();
    if (chef && Math.floor(w.time / 0.6) !== s.zischt) {
      s.zischt = Math.floor(w.time / 0.6);
      const i = hölzer().findIndex((_, k) => Math.abs(ausUm(w, k) - w.time) < 0.4);
      if (i >= 0) w.emit('holz-aus', i);
    }
    const n = s.helfer.indexOf(e);
    // Wer gerade mitfährt oder in einer Geschichte steckt, bleibt dort. Die Welle kommt auch ohne ihn aus.
    if (!f && (!zuFuß(e) || (!chef && (n < 0 || da < 15 + n * 0.7 || da > 60)))) return false;
    if (!f && !chef && !kommtRaus(e)) return void s.helfer.splice(n, 1), false;
    if (!f?.alle) {
      // Läutet er gerade ohnehin, lässt er erst das Seil los.
      glocke(w).bis = chef ? Math.min(glocke(w).bis, w.time) : glocke(w).bis;
      f ??= beginnt(w, e, 'sucht');
      f.alle = true;
      if (chef) wechselt(w, f, 'erschrickt'), (e.hold = ''), (e.mood = 'staunt');
    }
    return gemeinsam(w, e, f, dt, da);
  }
  if (!chef) return f ? heim(w, e, f, dt) : false;
  if (!f) {
    const brennt = nächstes(w) >= 0;
    if (!brennt && (e.inside || raucht(w) < 0)) return false;
    if (!zuFuß(e) || glocke(w).bis === Infinity) return false;
    f = beginnt(w, e, 'schnuppert');
  }
  return einzeln(w, e, f, dt);
}

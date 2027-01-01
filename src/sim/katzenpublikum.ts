import { damp } from '../core/math.ts';
import { pose, type XZ } from '../core/path.ts';
import { perWorld } from '../core/per-world.ts';
import { BAHN, BEBT, NASE, RUMPF, stelle } from '../regions/klemmenau/katzenwarte/tischgang.ts';
import { TEICH, ZIRKEL } from '../regions/vorlaeufig/land/lage.ts';
import { floorAt, houses, inRect } from '../world/layout.ts';
import { lanes } from '../world/lanes.ts';
import { ring } from '../world/table/network.ts';
import { DAHINTER, VORAUS, gang, zeitBei } from './katzengang.ts';
import { built } from './meet.ts';
import type { Person } from './people.ts';
import type { World } from './world.ts';

/**
 * Die Leute beim Spaziergang der Katze: Der Boden bebt, die Neugierigen laufen herbei, sie rennen vor ihr zur Seite, staunen,
 * winken und gehen zurück an genau die Stelle, an der sie waren. Solange ruht ihr eigener Ablauf und weiß von nichts.
 */
/** Wer ihr so nah wäre, geht zur Seite, bis so weit von der Mitte ihrer Bahn. */
const ENG = 6.4, SEITE = 8.5;
const LAUF = 6.2, TRAB = 3.4;
/** So viele kommen herbeigelaufen, und so weit läuft dafür niemand. */
const VIELE = 9, WEIT = 95;
/** So viele trauen sich bis vor ihre Nase, und so weit kommen sie dafür. */
const MUTIG = 4, WEITER = 130;
/** So lange vor ihr rennen sie los. */
const KNAPP = 3;

/* ------------------------------------------------------------------- Wege über freies Land */

const ZELLE = 1.25, X0 = 194, Z0 = 4, SPALTEN = Math.ceil((377 - X0) / ZELLE), REIHEN = Math.ceil((237 - Z0) / ZELLE);
const mitte = (i: number): XZ => [X0 + ((i % SPALTEN) + 0.5) * ZELLE, Z0 + (Math.floor(i / SPALTEN) + 0.5) * ZELLE];
const zelle = (x: number, z: number): number => {
  const a = Math.floor((x - X0) / ZELLE), b = Math.floor((z - Z0) / ZELLE);
  return a < 0 || b < 0 || a >= SPALTEN || b >= REIHEN ? -1 : b * SPALTEN + a;
};
/** 0 noch nicht gefragt, 1 versperrt, 2 begehbar, 3 auch zum Stehenbleiben. Gefragt wird nur, wohin wirklich jemand läuft. */
const art = new Uint8Array(SPALTEN * REIHEN);
const straßen = lanes.filter((l) => l.land);
function gelände(i: number): number {
  if (art[i]) return art[i]!;
  const [x, z] = mitte(i), kreis = Math.abs(Math.hypot(x - ZIRKEL.x, z - ZIRKEL.z) - ZIRKEL.r);
  // Übers Gleis läuft niemand. Auch nicht an der Schranke: Die gehört jetzt dem Zug, der wartet.
  const zu = built(x, z, 0.6) || houses.some((h) => inRect(h, x, z, 0.6)) || ring.nearest(x, z).d < 2.2 || Math.hypot(x - TEICH.x, z - TEICH.z) < TEICH.r + 1
    || Math.abs(floorAt(x + 0.6, z) - floorAt(x - 0.6, z)) > 0.55 || Math.abs(floorAt(x, z + 0.6) - floorAt(x, z - 0.6)) > 0.55;
  return (art[i] = zu ? 1 : kreis < 1.6 || ring.nearest(x, z).d < 3.4 || straßen.some((l) => l.path.nearest(x, z).d < 2) ? 2 : 3);
}
/** Kürzester Weg von hier zu einer Zelle, an der `da` gilt. `d` ist der Weg bis dorthin. null: keiner in Reichweite */
function weg(x: number, z: number, weit: number, da: (x: number, z: number, d: number) => boolean): XZ[] | null {
  const von = zelle(x, z);
  if (von < 0) return null;
  const her = new Map<number, number>([[von, -1]]), lang = new Map<number, number>([[von, 0]]);
  // Nach Entfernung sortierte Fächer reichen, jeder Schritt ist eine oder anderthalb Zellen lang.
  const fächer: number[][] = [[von]];
  for (let f = 0; f < fächer.length; f++) for (const i of fächer[f] ?? []) {
    const d = lang.get(i)!;
    if (Math.floor(d / ZELLE) !== f) continue;
    const [cx, cz] = mitte(i);
    if (gelände(i) === 3 && da(cx, cz, d)) {
      const pts: XZ[] = [];
      for (let k = i; k !== -1; k = her.get(k)!) pts.push(mitte(k));
      return pts.reverse().slice(1);
    }
    for (const [a, b] of RUNDUM) {
      const n = i + b * SPALTEN + a, s = (i % SPALTEN) + a;
      if (s < 0 || s >= SPALTEN || n < 0 || n >= art.length || gelände(n) === 1) continue;
      if (a && b && (gelände(i + a) === 1 || gelände(i + b * SPALTEN) === 1)) continue;
      const l = d + (a && b ? 1.4142 : 1) * ZELLE;
      if (l > weit || l >= (lang.get(n) ?? Infinity) - 1e-6) continue;
      lang.set(n, l);
      her.set(n, i);
      (fächer[Math.floor(l / ZELLE)] ??= []).push(n);
    }
  }
  return null;
}
const RUNDUM = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;

/* ------------------------------------------------------------------- Der Ablauf */

type Phase = 'hin' | 'wartet' | 'weg' | 'staunt' | 'heim';
type Zuschauer = {
  /** Wie er war, bevor sie kam */
  readonly vorher: Pick<Person, 'x' | 'z' | 'goal' | 'pose' | 'rush' | 'mood' | 'note'>;
  readonly script: Person['script'];
  phase: Phase; pts: XZ[]; i: number;
  /** Alles, was er gelaufen ist: Genauso kommt er zurück. */
  spur: XZ[];
  /** Sekunden ihres Auftritts: Dann rennt er los, und dann ist sie vorbei. */
  los: number; fort: number;
};
type Stand = { readonly wer: Map<Person, Zuschauer>; mutig: readonly Person[]; /** Wer noch gefragt wird, und wie viele schon kommen */ frage: Person[]; kommen: number; lief: boolean };
const stand = perWorld<Stand>('katzenpublikum', () => ({ wer: new Map(), mutig: [], frage: [], kommen: 0, lief: false }));
export const publikum: (w: World) => Stand = stand;
export const zuschauer = (w: World): ReadonlyMap<Person, { readonly phase: Phase }> => stand(w).wer;

/** Wer sitzt, fährt oder oben steht, bleibt dort und schaut nur. */
const zuFuß = (e: Person): boolean => e.visible && !e.lift && !e.aloft && !e.aboard && !e.within && !e.inside && e.kind !== 'fuchs'
  && (e.pose === 'geh' || e.pose === 'steh' || e.pose === 'schau' || e.pose === 'wink' || e.pose === 'plauder' || e.pose === 'arbeit' || e.pose === 'klatscht');
/** Wer reist, zu zweit geht oder gerade spricht, lässt sich nicht weglocken. */
const frei = (w: World, e: Person): boolean => zuFuß(e) && !e.scene && !e.mate && !e.follow && e.hold !== 'koffer' && !w.people.list.some((o) => o.mate === e || o.follow === e) && ring.nearest(e.x, e.z).d > 4;

const p = pose();
const laufen = (e: Person, f: Zuschauer, dt: number, tempo: number): boolean => {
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
const zurSeite = (e: Person): XZ[] => {
  // Zuerst dort hinaus, wo es am kürzesten ist, und nicht alle an denselben Fleck.
  const weit = SEITE + (e.id % 5) * 0.7;
  return weg(e.x, e.z, 60, (x, z) => BAHN.nearest(x, z).d > weit) ?? [];
};
function beginne(e: Person, phase: Phase, pts: XZ[], bei: number): Zuschauer {
  const f: Zuschauer = {
    vorher: { x: e.x, z: e.z, goal: e.goal, pose: e.pose, rush: e.rush, mood: e.mood, note: e.note }, script: e.script, phase, pts, i: 0, spur: [...pts],
    los: zeitBei(bei - VORAUS) - KNAPP + (e.id % 4) * 0.2, fort: zeitBei(bei + RUMPF + DAHINTER),
  };
  e.mood = 'staunt';
  e.greet = 0;
  return f;
}

/** true: Der eigene Ablauf von `e` ruht in diesem Schritt. `s`: `publikum(w)` */
export function weichtAus(w: World, s: Stand, e: Person, dt: number): boolean {
  const t = gang(w);
  if (t < 0 && !s.wer.size) {
    s.lief = false;
    return false;
  }
  if (t >= 0 && !s.lief) {
    // Beim ersten Beben schauen die Nächsten zuerst auf. Gefragt wird einer je Schritt, dann ruckelt nichts.
    const nah = (o: Person): number => BAHN.nearest(o.x, o.z).d;
    s.lief = true;
    s.kommen = 0;
    s.frage = w.power.out ? [] : w.people.list.filter((o) => o.x > X0 && o.z > Z0 && frei(w, o) && nah(o) < WEIT).sort((a, b) => nah(b) - nah(a));
    const zurNase = (o: Person): number => Math.hypot(o.x - NASE[0], o.z - NASE[1]);
    s.mutig = [...s.frage].sort((a, b) => zurNase(a) - zurNase(b)).slice(0, MUTIG);
  }
  let f = s.wer.get(e);
  if (f && (f.script !== e.script || !e.visible || Math.hypot(e.x - f.vorher.x, e.z - f.vorher.z) > 160)) {
    // Ein neuer Tagesabschnitt hat ihn schon anderswo hingestellt.
    e.rush = false;
    s.wer.delete(e);
    return false;
  }
  if (!f) {
    if (t < 0) return false;
    if (t > 0.6 && s.frage.at(-1) === e) {
      s.frage.pop();
      if (s.kommen < VIELE && frei(w, e)) {
        const hin = (vorn: boolean): XZ[] | null => weg(e.x, e.z, vorn ? WEITER : WEIT, (x, z, d) => {
          if (vorn && Math.hypot(x - NASE[0], z - NASE[1]) > 6) return false;
          const n = BAHN.nearest(x, z);
          // Vor der Nase, nicht daneben: Dann laufen sie erst, wenn sie weitergeht.
          if (vorn && n.s < BAHN.nearest(...NASE).s - 1) return false;
          return n.d < 1.2 + (e.id % 4) * 0.9 && t + d / LAUF + 1.6 + KNAPP < zeitBei(n.s - VORAUS) && ![...s.wer.values()].some((o) => { const q = o.pts.at(-1); return q && Math.hypot(q[0] - x, q[1] - z) < 1.6; });
        });
        const pts = (s.mutig.includes(e) && hin(true)) || hin(false);
        if (pts?.length) {
          s.kommen++;
          s.wer.set(e, (f = beginne(e, 'hin', pts, BAHN.nearest(...pts.at(-1)!).s)));
          e.note = 'schaut nach, wer da so stampft';
        }
      }
    } else if (s.frage.length && !s.frage.at(-1)!.visible) s.frage.pop();
    if (!f) {
      if (e.x < X0 || e.z < Z0 || !zuFuß(e)) return false;
      const n = BAHN.nearest(e.x, e.z), fort = zeitBei(n.s + RUMPF + DAHINTER);
      if (n.d > ENG || t < zeitBei(n.s - VORAUS) - KNAPP || t > fort) return false;
      s.wer.set(e, (f = beginne(e, 'weg', zurSeite(e), n.s)));
      e.note = 'macht der Katze Platz';
    }
  }
  // Ihr Auftritt ist vorbei oder wurde abgebrochen.
  if (f.phase !== 'heim' && (t < 0 || t > f.fort + 3.4 + (e.id % 3) * 0.5)) {
    f.phase = 'heim';
    f.pts = [...f.spur.slice(0, Math.max(0, f.spur.length - (f.pts.length - f.i))).reverse(), [f.vorher.x, f.vorher.z]];
    f.i = 0;
    e.note = 'erzählt es gleich allen';
    e.mood = 'lacht';
  }
  if (f.phase === 'hin' || f.phase === 'wartet') {
    if (t > f.los) {
      f.spur.length -= f.pts.length - f.i;
      f.pts = zurSeite(e);
      f.spur.push(...f.pts);
      f.i = 0;
      f.phase = 'weg';
      e.note = 'macht der Katze Platz';
    } else if (f.phase === 'hin' && laufen(e, f, dt, LAUF)) f.phase = 'wartet';
  }
  if (f.phase === 'weg' && laufen(e, f, dt, LAUF)) f.phase = 'staunt';
  if (f.phase === 'heim' && laufen(e, f, dt, f.pts.length > 10 ? TRAB : e.pace)) {
    const { goal, pose, rush, mood, note } = f.vorher;
    Object.assign(e, { goal, pose, rush, mood, note, speed: 0 });
    s.wer.delete(e);
    return false;
  }
  if (f.phase === 'wartet' || f.phase === 'staunt') {
    BAHN.at(stelle(t) - (t > f.fort - 2 ? RUMPF : 0), p);
    e.goal = Math.atan2(p.x - e.x, p.z - e.z);
    // Erst einmal schauen, dann winken sie zu ihr hinauf und ihr nach.
    const winkt = f.phase === 'staunt' && t > f.los + 4;
    e.pose = winkt ? 'wink' : 'schau';
    if (winkt) e.mood = 'lacht';
  }
  return true;
}

/** Wer in der Nähe steht oder sitzt, winkt ihr nach. */
const NAH = 40;
export function winktNach(w: World, vorher: number, t: number): void {
  if (Math.floor(vorher) === Math.floor(t) || t < BEBT) return;
  BAHN.at(stelle(t) - RUMPF, p);
  for (const e of w.people.list) if (e.visible && e.gruss <= 0 && Math.hypot(e.x - p.x, e.z - p.z) < NAH && (e.id * 7 + Math.floor(t)) % 5 === 0) e.gruss = 2.6;
}

import type { Spot } from '../../contract.ts';
import { clamp, damp, lerp, smooth } from '../../core/math.ts';
import type { XZ } from '../../core/path.ts';
import { perWorld } from '../../core/per-world.ts';
import { SPRITZENWAGEN } from '../../regions/streichholzwald/feuerwache/plan.ts';
import { GESELLE, LEHRLING } from '../../regions/streichholzwald/saegewerk/fertigung.ts';
import { floorAt } from '../../world/layout.ts';
import { hölzer } from '../../world/wald.ts';
import type { Person } from '../people.ts';
import { hebt, lage, spitze, trifft } from '../streichholz.ts';
import type { World } from '../world.ts';
import { bahnFrei } from './bahn.ts';
import { gespanne } from '../holztausch.ts';
import { zurStrecke } from '../holzplatz.ts';
import { fasst, folgt, gespann, heimwärts, holtAb, lang, stelltAb, steht, übernimmt, type Gespann, type Stellplatz } from './gespann.ts';
import { obenFrei } from './luftraum.ts';
import type { Bühne, Mittel } from './mittel.ts';
import type { Schlauchbild } from './schlauch.ts';
import { verdeckt } from './sicht.ts';
import { begehbar, eilt, laufen, wegZu, type Lauf } from './wege.ts';

/**
 * Die Handpumpe: ein alter Spritzenwagen mit einem Wippbalken, zwei Leute an jedem Ende. Erst drücken beide Seiten zugleich, und es tröpfelt nur.
 * Dann wippen sie im Wechsel, jeder Stoß ein Schwall Wasser: je schneller, desto höher steigt er. Als er endlich trifft, hebt er die Flamme vom Holz.
 * Sie reitet jauchzend auf der Fontäne, und am Balken zappelt im selben Takt der Leichteste in der Luft. Geht allen die Puste aus, plumpst sie nass
 * zurück und ist nur noch ein Flämmchen.
 */
/** Halbe Länge des Balkens, wie hoch er sich dreht, und so weit neben der Mitte greift jemand zu */
export const BALKEN = { lang: 1.2, hoch: 0.82, quer: 0.29, griff: 0.13 } as const;
/** So weit hinter dem Griff steht man, so weit steht das Rohr vor dem Holz, und so weit der Wagen vom Rohr weg. */
const DAHINTER = 0.36, ROHR = 4.4, WAGEN = 2.5;
const PLATZ: Stellplatz = {
  ...SPRITZENWAGEN, seil: BALKEN.lang + DAHINTER, griff: [SPRITZENWAGEN.x + BALKEN.lang + DAHINTER, SPRITZENWAGEN.z], heraus: [[SPRITZENWAGEN.x + 3.4, SPRITZENWAGEN.z - 0.4]],
  herein: [[SPRITZENWAGEN.x - 4.4, SPRITZENWAGEN.z - 1.5], [SPRITZENWAGEN.x - 2.6, SPRITZENWAGEN.z - 0.3], [SPRITZENWAGEN.x - 1, SPRITZENWAGEN.z], [SPRITZENWAGEN.x + BALKEN.lang + DAHINTER, SPRITZENWAGEN.z]],
};
const LEUTE = 4, WEIT = 170;
const DAUER = { baut: 1.1, klemmt: 4.6, huch: 0.8, fontäne: 6.6, plumpst: 1.5 } as const;
/** So schnell kommen sie von selbst in Schwung, so viel bringt ein Tipp, und weiter treibt sie nur, wer tippt. */
const FINDET = 0.075, TIPP = 0.14, VON_SELBST = 0.66;
/** Von so wenig bis so viel Schwung steigt der Strahl vom Fuß des Holzes bis zu ihr hinauf. */
const STEIGT = [0.2, 0.52] as const;
/** Solange der Balken so langsam ist, kommt nichts: zwischen zwei Stößen */
const PAUSE = 0.42;

type Akt = 'holt' | 'baut' | 'klemmt' | 'pumpt' | 'freut' | 'huch' | 'fontäne' | 'plumpst';
/** Wer an welchem Griff steht: `ende` 1 vorn am Seil, −1 hinten; `seite` links oder rechts */
export type Pumper = { readonly wer: Person; readonly ende: 1 | -1; readonly seite: 1 | -1; /** So sehr hat er den Balken in der Hand, 0…1 */ readonly fasst: number };
/** Was man vom Spritzenwagen sieht */
export type Pumpbild = {
  /** Das Holz, an dem er steht, −1: Er wartet an der Wache. */ readonly holz: number;
  readonly wagen: { readonly x: number; readonly z: number; readonly ry: number; readonly da: number; /** So voll ist er, 0…1 */ readonly voll: number; /** Er steht fest: 1, unterwegs folgt er dem Boden: 0 */ readonly fest: number };
  /** Wer ihn zieht */ readonly zieht: Person | null;
  /** Neigung des Balkens: über 0 ist er vorn oben */ readonly kipp: number; readonly pumper: readonly Pumper[];
  /** Sie drücken alle zugleich, und nichts geht. */ readonly klemmt: boolean;
  /** So hoch trägt das Wasser die Flamme, 0: gar nicht */ readonly trägt: number;
};
export type Pumpe = Mittel & { readonly art: 'pumpe'; readonly bild: (w: World, b: Bühne | null) => Pumpbild | null; /** Das Rohr des Chefs und was herauskommt */ readonly rohr: (w: World, b: Bühne | null) => Schlauchbild | null };

const wagen = perWorld('spritzenwagen', (): Gespann & { leer: number } => ({ ...gespann(PLATZ), leer: 0 }));
/** Der Wagen an seinem Platz vor der Wache. null: Er ist unterwegs. */
export function amPlatz(w: World): Pumpbild | null {
  const f = wagen(w);
  if (f.bei) return null;
  // Dort füllt ihn jemand wieder auf.
  f.leer = Math.max(0, f.leer - steht(w, PLATZ, f) / 40);
  return { holz: -1, wagen: { x: f.x, z: f.z, ry: f.ry, da: smooth(0, 0.5, w.time - f.da), voll: 1 - f.leer, fest: 0 }, zieht: null, kipp: 0.2, pumper: [], klemmt: false, trägt: 0 };
}

/** Wo alles hinkommt: der Chef mit dem Rohr, die Mitte des Wagens und wohin sein Seil zeigt */
type Aufbau = { readonly chef: XZ; readonly mitte: XZ; readonly ry: number };
/** Von der Mitte des Wagens aus: `vor` in Richtung Seil, `quer` nach links */
const amWagen = ([x, z]: XZ, ry: number, vor: number, quer = 0): XZ => [x + Math.sin(ry) * vor + Math.cos(ry) * quer, z + Math.cos(ry) * vor - Math.sin(ry) * quer];
const ORTE = [[1, 1], [-1, 1], [1, -1], [-1, -1]] as const;
const stellen = (q: Aufbau): XZ[] => ORTE.map(([ende, seite]) => amWagen(q.mitte, q.ry, ende * (BALKEN.lang + DAHINTER), seite * BALKEN.quer));
/** Seitlich im Bild, den Balken quer vor dem, der zuschaut, und eben genug. null: Hier ist kein Platz. */
function platz(w: World, i: number, von: XZ): Aufbau | null {
  const h = hölzer()[i]!, blick = Math.atan2(w.viewer.x - h.x, w.viewer.z - h.z), imWeg = gespanne(w);
  const frei = (p: XZ): boolean => begehbar(...p) && imWeg.every((g) => zurStrecke(...p, ...g) > 1.5);
  let best: Aufbau | null = null, wert = Infinity;
  // Die besten Winkel zuerst: So ist meist nach wenigen Schluss.
  for (let n = 0; n < 32; n++) {
    const a = blick + (n % 2 ? -1 : 1) * (1.1 + (n & 2 ? -1 : 1) * Math.floor(n / 4) * 0.2), v = Math.abs(Math.abs(Math.atan2(Math.sin(a - blick), Math.cos(a - blick))) - 1.1), chef: XZ = [h.x + Math.sin(a) * ROHR, h.z + Math.cos(a) * ROHR];
    if (v >= wert) continue;
    if (!frei(chef) || !obenFrei(w, chef, i, 0.4) || !bahnFrei(w, ...chef, i)) continue;
    // Am liebsten steht der Wagen vor dem Chef, sonst schräg daneben oder hinter ihm.
    const s = Math.sign(Math.sin(a - blick));
    for (const [r, umweg] of [[blick + s * 0.35, 0], [blick + s * 1.2, 0.2], [blick - s * 0.5, 0.2], [a, 0.1], [a + 0.5, 0.15], [a - 0.5, 0.15]] as const) {
      if (v + umweg >= wert) continue;
      const mitte: XZ = [chef[0] + Math.sin(r) * WAGEN, chef[1] + Math.cos(r) * WAGEN], achse = blick + Math.PI / 2;
      // Das Seil zeigt weg von dort, wo er herkommt: So muss niemand wenden.
      const ry = Math.sin(achse) * (mitte[0] - von[0]) + Math.cos(achse) * (mitte[1] - von[1]) > 0 ? achse : achse + Math.PI, q: Aufbau = { chef, mitte, ry }, y = floorAt(...mitte), orte = stellen(q);
      if (orte.some((p) => Math.hypot(p[0] - chef[0], p[1] - chef[1]) < 0.9 || Math.hypot(p[0] - h.x, p[1] - h.z) < 1.6)) continue;
      if ([mitte, amWagen(mitte, ry, 0.9), amWagen(mitte, ry, -0.9), ...orte].some((p) => !frei(p) || Math.abs(floorAt(...p) - y) > 0.3)) continue;
      const sicht = v + umweg + 0.7 * [mitte, orte[0]!, orte[1]!].reduce((n, p) => n + Math.min(2, verdeckt(w, ...p)), 0) + 0.3 * Math.min(2, verdeckt(w, ...chef));
      if (sicht < wert) [best, wert] = [q, sicht];
    }
  }
  return best;
}
const zu = (e: Person, x: number, z: number): void => void (e.goal = Math.atan2(x - e.x, z - e.z));
/** Wie weit der Balken ausschlägt, und wie viele rad je Sekunde: ein Stoß dauert eine halbe Runde. */
const weite = (schwung: number): number => lerp(0.17, 0.36, schwung), eile = (schwung: number): number => lerp(3.4, 9.2, schwung);
/** So hoch ist der Griff an diesem Ende. */
export const griffhöhe = (kipp: number, ende: number): number => BALKEN.hoch + ende * BALKEN.lang * Math.sin(kipp);

export function pumpe(): Pumpe {
  let akt: Akt = 'holt', seit = 0, holz = -1, auf: Aufbau | null = null, läufe = new Map<Person, Lauf>(), zieher: Person | null = null, da = false, ein = Infinity;
  /** Wo sie im Takt gerade sind, wie sehr sie in Schwung sind, wann zuletzt ein Tipp half, der wievielte Stoß es ist, und welcher schon getroffen hat */
  let takt = 0, schwung = 0, half = -1, stoß = 0, traf = -1;
  /** Ihr Müdestellen und die Fontäne waren schon. */
  let huchte = false, ritt = false, hoch = 0, vorher = 0.2;
  /** Ab wann alle nach dem Balken greifen */
  let griff = 0;
  /** Wo der Wagen stand, als sie ankamen */
  let kam = { x: 0, z: 0, ry: 0 };
  /** Der Leichteste von ihnen: Den hebt der Balken vom Boden. */
  let leicht: Person | null = null;
  /** Der Platz, den `geht` eben gefunden hat */
  let fand: { readonly ziel: number; readonly um: number; readonly auf: Aufbau | null } | null = null;
  const sucht = (w: World, ziel: number): Aufbau | null => {
    if (fand?.ziel !== ziel || fand.um !== w.time) fand = { ziel, um: w.time, auf: platz(w, ziel, [wagen(w).x, wagen(w).z]) };
    return fand.auf;
  };
  /** Wer schon am Balken steht, und seit wann */
  const steht = new Map<Person, number>();

  const wird = (w: World, a: Akt): void => {
    vorher = kipp(w);
    // Erst wenn der Wagen steht, und nach dem Jubeln von Neuem
    if (a === 'baut' || akt === 'huch') griff = w.time + (a === 'baut' ? 0.75 : 0);
    [akt, seit] = [a, w.time];
    if (a !== 'holt' && a !== 'pumpt') w.emit(`pumpe-${a}`, holz);
  };
  const geht = (e: Person, ort: XZ, dt: number, tempo: number): boolean => {
    let l = läufe.get(e);
    if (!l) läufe.set(e, (l = { pts: Math.hypot(e.x - ort[0], e.z - ort[1]) < 1.4 ? [ort] : [...wegZu(e.x, e.z, ort, 0.9), ort], i: 0 }));
    return laufen(e, l, dt, tempo || eilt(l) * 1.1);
  };
  const wippt = (): boolean => akt === 'pumpt' || akt === 'fontäne';
  const kipp = (w: World): number => {
    const t = w.time - seit;
    // Von dort, wo er eben war: Er springt nie.
    return lerp(vorher, soll(t), smooth(0, 0.35, t));
  };
  const soll = (t: number): number => {
    // Drücken alle zugleich, zittert er nur. Danach federt er in die Ruhe aus.
    if (akt === 'klemmt') return 0.025 * Math.sin(t * 31) * smooth(0, 0.3, t);
    return wippt() ? weite(schwung) * Math.sin(takt) : 0.2;
  };
  /** Jetzt kommt Wasser. */
  const stößt = (): boolean => wippt() && Math.abs(Math.cos(takt)) > PAUSE;
  /** Wie weit unter ihr der Strahl aufs Holz trifft */
  const tief = (w: World): number => { const k = spitze(w, holz); return akt === 'fontäne' ? 0.1 : (1 - smooth(...STEIGT, schwung)) * Math.max(0, k.y - hölzer()[holz]!.y - 0.7); };

  const ich: Pumpe = {
    art: 'pumpe', zuerst: [GESELLE, LEHRLING], weit: true, einzig: true, geduld: 32, helfer: LEUTE, mindestens: LEUTE,
    geht(w, i, von) {
      const f = wagen(w), q = sucht(w, i);
      if (!q) return false;
      const ziel = amWagen(q.mitte, q.ry, PLATZ.seil), pts = holtAb(PLATZ, f, ...von, ziel), [x, z] = pts.at(-2)!;
      return Math.hypot(x - ziel[0], z - ziel[1]) < 1.6 && lang(pts, von) < WEIT;
    },
    beginnt(w, { ziel }) {
      [holz, auf, läufe, da, zieher, ein, takt, schwung, half, stoß, traf, huchte, ritt, hoch, akt] = [ziel, sucht(w, ziel), new Map(), false, null, Infinity, 0, 0, -1, 0, -1, false, false, 0, 'holt'];
      steht.clear();
      wird(w, 'holt');
    },
    aufbau: () => (auf ? [auf.mitte, auf.chef, ...stellen(auf)] : []),
    bereit: () => da,
    chef(w, { ziel, kurz, chef: e, leute }, dt) {
      const t = w.time - seit, l = lage(w, ziel), k = spitze(w, ziel), q = auf!, imRohr = geht(e, q.chef, dt, 3.4);
      e.mood = 'froh';
      if (imRohr) (e.pose = akt === 'freut' ? 'jubel' : akt === 'huch' ? 'schreck' : 'schlauch'), zu(e, k.x, k.z);
      // Fehlt einer am Balken, wird gewartet: Allein pumpt keiner.
      const alle = leute.length === LEUTE && leute.every((p) => steht.has(p));
      if (wippt() && alle) {
        const vor = Math.floor(takt / Math.PI + 0.5);
        takt += eile(schwung) * dt;
        const nun = Math.floor(takt / Math.PI + 0.5);
        if (nun !== vor) stoß++, (wagen(w).leer = Math.min(0.8, wagen(w).leer + 0.018)), w.emit(schwung > 0.62 ? 'pumpe-schnell' : 'pumpe-stoß', ziel);
        const satt = akt === 'fontäne' ? 0.8 : VON_SELBST;
        schwung = clamp(schwung < satt ? Math.min(satt, schwung + (akt === 'fontäne' ? 0.25 : huchte ? 0.3 : FINDET) * dt) : schwung - 0.09 * (schwung - satt > 0.02 ? 1 : 0) * dt);
      }
      switch (akt) {
        case 'holt': return;
        case 'baut':
          e.note = 'nimmt das Rohr. Alle Mann an den Balken!';
          if (t < DAUER.baut || !imRohr || !alle) return;
          schwung = kurz ? 0.5 : 0.12;
          return wird(w, kurz ? 'pumpt' : 'klemmt');
        case 'klemmt':
          e.mood = 'staunt';
          e.note = 'ruft: Abwechselnd! Ab-wech-selnd!';
          if (t > DAUER.klemmt) wird(w, 'pumpt');
          return;
        case 'pumpt': {
          e.note = tief(w) > 0.3 ? 'ruft: Schneller! Es reicht noch nicht bis oben' : 'löscht. Pffft! Pffft!';
          if (l.stelltSich) return (schwung = 0.35), wird(w, 'freut');
          if (!kurz && !ritt && (huchte || l.winzig) && schwung > 0.6 && tief(w) < 0.05) return (ritt = true), wird(w, 'fontäne');
          // Jeder Stoß trifft einmal, mitten darin: Dann ist sein Wasser oben.
          if (alle && imRohr && traf !== stoß && stößt() && Math.abs(Math.sin(takt)) < 0.5 && tief(w) < 0.3 && t > 0.5) (traf = stoß), trifft(w, ziel, 'leute', 0.13 + 0.06 * schwung);
          return;
        }
        case 'freut':
          e.mood = 'lacht';
          e.note = 'freut sich. Alle Mann, gut gemacht!';
          if (!l.stelltSich) (huchte = true), wird(w, 'huch');
          return;
        case 'huch':
          e.mood = 'staunt';
          e.note = 'erschrickt. Da ist sie wieder!';
          if (t > DAUER.huch) (schwung = 0.45), wird(w, 'pumpt');
          return;
        case 'fontäne': {
          e.mood = 'lacht';
          e.note = 'staunt. Sie reitet auf dem Wasser!';
          // Jeder Stoß wirft sie ein Stück höher, dazwischen sinkt sie.
          const soll = smooth(0, 0.8, t) * (0.4 + 1.25 * schwung + 0.45 * Math.abs(Math.cos(takt)) * schwung);
          hoch = damp(hoch, soll, 9, dt);
          hebt(w, ziel, hoch);
          if (t > DAUER.fontäne || l.stelltSich) (schwung = 0.3), wird(w, 'plumpst');
          return;
        }
        case 'plumpst': {
          e.mood = 'staunt';
          e.note = 'schaut nach. Wo ist sie denn hin?';
          const war = hoch;
          hoch = Math.max(0, hoch - (2 + t * 16) * dt);
          if (hoch > 0) return hebt(w, ziel, hoch);
          // Pitschnass ist sie wieder unten.
          if (war > 0) w.emit('pumpe-platsch', ziel), trifft(w, ziel, 'leute', 2);
          if (t > DAUER.plumpst && !l.stelltSich) (schwung = 0.55), wird(w, 'pumpt');
        }
      }
    },
    nachbar(w, { ziel, leute }, n, dt) {
      const e = leute[n]!, t = w.time - seit, q = auf, f = wagen(w), k = spitze(w, ziel);
      if (!q) return;
      const [ende, seite] = ORTE[n % 4]!, ort = amWagen(q.mitte, q.ry, ende * (BALKEN.lang + DAHINTER), seite * BALKEN.quer);
      e.mood = 'froh';
      if (n === 0 && zieher !== e) {
        // Fällt der Erste aus, übernimmt der Nächste den Wagen, wo er gerade steht.
        zieher = e;
        if (!da && !übernimmt(PLATZ, f, ich, e)) läufe.set(e, { pts: holtAb(PLATZ, f, e.x, e.z, amWagen(q.mitte, q.ry, PLATZ.seil)), i: 0 });
        else läufe.delete(e);
      }
      if (akt === 'holt') {
        if (n === 0) {
          e.hold = fasst(PLATZ, f, e) ? 'zugseil' : '';
          e.note = f.seil ? 'zieht den alten Spritzenwagen. Platz da!' : 'holt den alten Spritzenwagen';
          const angekommen = geht(e, amWagen(q.mitte, q.ry, PLATZ.seil), dt, 0);
          if (f.seil) folgt(w, PLATZ, f, e);
          if (!angekommen) return;
          zu(e, k.x, k.z);
          e.pose = 'schau';
          // Losgelegt wird, wenn alle da sind.
          if (leute.length < LEUTE || leute.some((p) => p !== e && !steht.has(p))) return void (e.note = 'wartet auf die anderen');
          steht.clear();
          läufe.clear();
          kam = { x: f.x, z: f.z, ry: f.ry };
          da = true;
          leicht = leute.reduce((a, p) => (p.size < a.size ? p : a));
          return wird(w, 'baut');
        }
        // Bis er da ist, stehen sie neben seinem Platz, nicht darauf.
        e.note = 'kommt zum Pumpen und krempelt die Ärmel hoch';
        const s = Math.sin(q.ry - Math.atan2(k.x - q.mitte[0], k.z - q.mitte[1])) > 0 ? 1 : -1, weg = (r: number): XZ => amWagen(q.mitte, q.ry, (n - 2) * 1.1, s * r), wo = begehbar(...weg(1.7)) ? weg(1.7) : ort;
        if (geht(e, wo, dt, 0)) steht.set(e, w.time), zu(e, k.x, k.z), (e.pose = 'schau');
        return;
      }
      e.hold = '';
      if (!geht(e, ort, dt, 2.6)) return void (e.note = 'stellt sich an den Balken');
      if (!steht.has(e)) steht.set(e, w.time);
      e.speed = 0;
      e.rush = false;
      e.lift = 0;
      e.pose = 'arbeit';
      zu(e, ...q.mitte);
      switch (akt) {
        case 'baut': e.note = 'spuckt in die Hände'; return;
        case 'klemmt': e.mood = 'staunt'; e.note = 'drückt. Die anderen drücken auch. Nichts geht'; return;
        case 'pumpt': case 'fontäne': {
          // Hinauf zieht der Balken jeden auf die Zehen, den Leichtesten hebt er vom Boden.
          const oben = griffhöhe(kipp(w), ende), zappelt = e === leicht;
          e.lift = zappelt ? smooth(0.86, 1.24, oben) * (akt === 'fontäne' ? 0.42 : 0.2) : 0;
          e.y = floorAt(e.x, e.z) + e.lift;
          if (e.lift > 0.05) e.pose = 'springt';
          e.mood = zappelt && akt === 'fontäne' ? 'lacht' : 'froh';
          e.note = akt === 'fontäne' ? (zappelt ? 'hängt am Balken und zappelt. Hui!' : 'pumpt, was das Zeug hält') : schwung > 0.6 ? 'pumpt immer schneller. Hau ruck!' : 'pumpt im Takt. Eins, und zwei';
          return;
        }
        case 'freut': e.pose = 'jubel'; e.mood = 'lacht'; e.note = 'jubelt. Aus!'; return;
        case 'huch': e.pose = 'schreck'; e.mood = 'staunt'; e.note = 'erschrickt. Schnell, zurück an den Balken!'; return;
        case 'plumpst': e.note = 'ist ganz aus der Puste'; if (t < 0.2) e.mood = 'staunt';
      }
    },
    panne: () => akt === 'klemmt' || akt === 'huch' || akt === 'fontäne' || akt === 'plumpst',
    tipp(w, at) {
      const nah = auf && Math.min(Math.hypot(at.x - auf.mitte[0], at.z - auf.mitte[1]) - 0.6, Math.hypot(at.x - auf.chef[0], at.z - auf.chef[1])) < 1.8;
      if (!nah) return null;
      if (akt === 'klemmt') return (schwung = 0.25), wird(w, 'pumpt'), 'Hau ruck! Immer abwechselnd!';
      if (!wippt()) return null;
      // Einmal je Stoß hilft es. Öfter schadet nichts.
      if (half !== stoß) (half = stoß), (schwung = Math.min(1, schwung + TIPP));
      return akt === 'fontäne' ? 'Hui! Höher, noch höher!' : stoß % 2 ? 'Und eins!' : 'Und zwei!';
    },
    packtEin(w, leute) {
      const f = wagen(w);
      ein = w.time;
      for (const e of leute) e.lift = 0;
      if (f.bei !== ich || !zieher) return;
      // Hatte er ihn noch gar nicht, bleibt er stehen.
      if (akt === 'holt' && !f.seil) return stelltAb(w, f);
      if (leute.includes(zieher)) zieher.hold = 'zugseil';
    },
    zurück: (w, e) => (e === zieher && wagen(w).bei === ich ? PLATZ.herein : null),
    bild(w, b) {
      const f = wagen(w), q = auf, e = zieher;
      if (!e || !q || f.bei !== ich) return null;
      let sicht = 1, fest = 0;
      if (ein < Infinity) sicht = heimwärts(w, PLATZ, f, e), (fest = 1 - smooth(0, 0.6, w.time - ein));
      else if (akt !== 'holt') {
        // Die letzten Handbreit rücken sie ihn zurecht.
        fest = akt === 'baut' ? smooth(0, 0.8, w.time - seit) : 1;
        const um = Math.atan2(Math.sin(q.ry - kam.ry), Math.cos(q.ry - kam.ry));
        Object.assign(f, { x: lerp(kam.x, q.mitte[0], fest), z: lerp(kam.z, q.mitte[1], fest), ry: kam.ry + um * fest, zuletzt: w.time });
      }
      const amBalken = b && akt !== 'holt' && akt !== 'freut' && akt !== 'huch' && lage(w, holz).stufe === 3;
      return {
        holz, wagen: { x: f.x, z: f.z, ry: f.ry, da: sicht, voll: 1 - f.leer, fest }, zieht: e.hold === 'zugseil' ? e : null, kipp: ein < Infinity || !b ? 0.2 : kipp(w), klemmt: !!amBalken && akt === 'klemmt', trägt: b && akt === 'fontäne' ? lage(w, holz).gehoben : 0,
        pumper: amBalken ? b.leute.slice(0, 4).flatMap((wer, n) => { const s = steht.get(wer); return s === undefined ? [] : [{ wer, ende: ORTE[n]![0], seite: ORTE[n]![1], fasst: smooth(0, 0.35, w.time - Math.max(s, griff)) }]; }) : [],
      };
    },
    rohr(w, b) {
      const q = auf, fort = w.time - ein;
      if (!q || akt === 'holt' || fort > 0.8) return null;
      const vorn = !!b && lage(w, holz).stufe === 3, [x, z] = q.mitte, l = Math.hypot(q.chef[0] - x, q.chef[1] - z), n = Math.ceil(l / 0.5);
      // Er liegt in einem lockeren Bogen vom Wagen bis hinter den Chef.
      const pts = Array.from({ length: n + 1 }, (_, i): XZ => { const u = i / n, s = Math.sin(u * Math.PI * 1.6) * 0.32; return [lerp(x, q.chef[0], u) + ((q.chef[1] - z) / l) * s, lerp(z, q.chef[1], u) - ((q.chef[0] - x) / l) * s]; });
      return { pts, da: (akt === 'baut' ? smooth(0.1, 0.7, w.time - seit) : 1) * (fort > 0 ? 1 - smooth(0, 0.8, fort) : 1), beule: null, staut: 0, hände: vorn && Math.hypot(b.chef.x - q.chef[0], b.chef.z - q.chef[1]) < 0.1 ? [b.chef] : [], holz, neben: { x: 0, y: -tief(w), z: 0 }, gezielt: vorn && akt !== 'baut', strahlt: vorn && stößt(), trifft: true, tropft: vorn && akt === 'klemmt', leuchte: null, stoß };
    },
  };
  return ich;
}
/** Die Mitte des Griffs an diesem Ende, und wo die Hand Nummer −1 oder 1 von dem liegt, der dort steht */
export function hand({ x, z, ry }: { readonly x: number; readonly z: number; readonly ry: number }, kipp: number, ende: number, seite: number, links: number): Spot {
  // Wer hinten steht, schaut nach vorn, wer vorn steht, nach hinten: Links ist für beide verschieden.
  const [hx, hz] = amWagen([x, z], ry, ende * BALKEN.lang * Math.cos(kipp), seite * BALKEN.quer - ende * links * BALKEN.griff);
  return { x: hx, y: floorAt(x, z) + griffhöhe(kipp, ende), z: hz };
}

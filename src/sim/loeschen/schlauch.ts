import type { Spot } from '../../contract.ts';
import { damp, smooth } from '../../core/math.ts';
import type { XZ } from '../../core/path.ts';
import { WACHE } from '../../regions/streichholzwald/feuerwache/plan.ts';
import { hölzer } from '../../world/wald.ts';
import type { Person } from '../people.ts';
import { duckt, lage, spitze, trifft } from '../streichholz.ts';
import type { World } from '../world.ts';
import type { Bühne, Mittel } from './mittel.ts';
import { bahnFrei, standplätze } from './bahn.ts';
import { eilt, imNorden, laufen, wegZu, type Lauf } from './wege.ts';

/**
 * Der Feuerwehrschlauch. Ein Nachbar zieht ihn vom Turm der Wache durch den ganzen Wald, der Chef hält die Spritze, der Nachbar hält ihn fest. Dann
 * läuft das Wasser als dicke Beule durch den Schlauch, bis zu dem, der darauf steht: Vorn kommt nur ein Tropfen. Springt er herunter, reißt der
 * Strahl beide herum. Die Flamme stellt sich müde, lodert wieder auf und taucht unter dem Strahl durch, bis sie wirklich müde ist.
 */
/** Hier kommt er aus dem Turm, und hier nimmt man ihn. */
const ANSCHLUSS: XZ = [WACHE[0] + 3.3, WACHE[2] + 2.3], HOLT: XZ = [WACHE[0] + 3.95, WACHE[2] + 2.4];
/** So weit vor dem Holz stehen sie, und so weit hinter der Spritze hält der Zweite und steht der Dritte. */
const VORM_HOLZ = 4.6, ZWEITER = 1.1, DRITTER = 2.9;
/** Abstand der Punkte, und mehr werden es nicht: Dann fängt er wieder am Turm an. */
const GLIED = 0.6;
export const GLIEDER = 520;
const DAUER = { greift: 2.5, marsch: 1.7, klemmt: 6.5, platzt: 0.45, wild: 2.8, huch: 1.2 } as const;
/** So lange braucht er zurück in den Turm. */
const SCHNURRT = 1.6;
/** Alle so viele Sekunden nimmt ihr der Strahl so viel Kraft. */
const TAKT = 0.35, WUCHT = 0.13;

type Akt = 'liegt' | 'greift' | 'marsch' | 'klemmt' | 'platzt' | 'wild' | 'strahl' | 'freut' | 'huch';

/** Was man vom Schlauch sieht */
export type Schlauchbild = {
  /** Wo er liegt, und wie viel davon noch draußen ist, 0…1 */ readonly pts: readonly XZ[]; readonly da: number;
  /** Wie weit die Beule ist, als Anteil der Länge, sonst null; `staut`: so lange kommt sie schon nicht weiter */ readonly beule: number | null; readonly staut: number;
  /** Wer ihn hält, von hinten nach vorn. Der Letzte hat die Spritze. */ readonly hände: readonly Person[];
  /** Auf den Kopf dieses Holzes zielt er, und so weit daneben geht es gerade; `gezielt`: Jemand hält die Spritze schon darauf. */ readonly holz: number; readonly neben: Spot; readonly gezielt: boolean;
  /** Was herauskommt, und ob es die Flamme trifft */ readonly strahlt: boolean; readonly trifft: boolean; readonly tropft: boolean;
  /** Sind sie nur zu zweit, haben beide die Hände voll: Dann steht ihre Laterne hier auf dem Boden. */ readonly leuchte: XZ | null;
  /** Er kommt in Stößen, und das ist der wievielte; ohne Zahl fließt er. */ readonly stoß?: number;
};
export type Schlauch = Mittel & {
  readonly art: 'schlauch';
  /** Schwenkt ohne einen Schritt hinüber zu diesem Holz, wenn die Bahn von `e` aus frei ist. */ readonly schwenkt: (w: World, e: Person, ziel: number) => boolean;
  readonly bild: (w: World, b: Bühne | null) => Schlauchbild | null;
};

const zu = (e: Person, q: { readonly x: number; readonly z: number }): void => void (e.goal = Math.atan2(q.x - e.x, q.z - e.z));
/** Der Strahl reißt sie im Kreis: wie sehr gerade */
const reißt = (t: number): number => smooth(0, 0.4, t) * (1 - smooth(DAUER.wild - 0.7, DAUER.wild, t));

/** Einen Schritt neben ihm, wo man ihn sieht und nicht darüber stolpert */
const daneben = (e: Person): XZ => [e.x + Math.cos(e.goal) * 0.9 - Math.sin(e.goal) * 0.5, e.z - Math.sin(e.goal) * 0.9 - Math.cos(e.goal) * 0.5];

export function schlauch(): Schlauch {
  /** Wo er liegt, vom Turm bis zu dem, der ihn zieht */
  let pts: XZ[] = [];
  /** Vor welchem Holz, und wo sie dort stehen werden */
  let holz = -1, steht: XZ = HOLT;
  let akt: Akt = 'liegt', seit = 0, läufe = new Map<Person, Lauf>(), platz = new Map<Person, XZ>();
  /** Der Erste hat ihn in der Hand; er ist am Feuer; es ist Wasser drin. */
  let gefasst = false, da = false, voll = false;
  /** Wer darauf steht und an welchem Punkt */
  let steher: Person | null = null, fuß = 0;
  /** So weit neben die Wurzel der Flamme geht der Strahl, wann er zuletzt Kraft nahm, wie oft sie schon getaucht ist, und seit wann der Schlauch zurückschnurrt */
  let neben: Spot = { x: 0, y: 0, z: 0 }, stich = 0, taucht = 0, ein = Infinity;
  /** Wann der Strahl zuletzt zu einem anderen Holz schwenkte */
  let schwenk = -Infinity;

  const wird = (w: World, a: Akt): void => {
    [akt, seit, stich, taucht] = [a, w.time, 0, 0];
    if (a === 'platzt') voll = true;
    if (a === 'marsch' || a === 'platzt' || a === 'strahl') w.emit(`schlauch-${a}`, holz);
  };
  /** Punkt des Schlauchs, `weit` hinter der Spritze */
  const hinten = (weit: number): number => Math.max(0, pts.length - 1 - Math.round(weit / GLIED));
  /** Geht zu seinem Platz am Schlauch. true: Er ist dort. */
  const stellt = (e: Person, i: number, dt: number): boolean => {
    const ort = pts[i]!;
    if (platz.get(e) !== ort) platz.set(e, ort), läufe.set(e, { pts: [ort], i: 0 });
    return laufen(e, läufe.get(e)!, dt, 3.4);
  };
  const folgt = (q: Spot, flink: number, dt: number): void => void (neben = { x: damp(neben.x, q.x, flink, dt), y: damp(neben.y, q.y, flink, dt), z: damp(neben.z, q.z, flink, dt) });
  const imZiel = (): boolean => Math.hypot(neben.x, neben.y, neben.z) < 0.22;
  const gerissen = (e: Person, a: number, q: number, k: Spot): void => {
    const [x, z] = platz.get(e) ?? [e.x, e.z];
    e.x = x + Math.sin(a * 1.3) * q;
    e.z = z + Math.cos(a * 1.1) * q;
    zu(e, { x: k.x + neben.x, z: k.z + neben.z });
  };
  /** Dorthin, wo die Bahn zur Flamme frei ist. Ist da kein Hinkommen, so nah heran, wie es geht. */
  const wegVor = (w: World, [vx, vz]: XZ): XZ[] => {
    for (const q of standplätze(w, { x: vx, z: vz }, holz, VORM_HOLZ).slice(0, 3)) { const l = wegZu(vx, vz, q, 0.9), [x, z] = l.at(-1) ?? [vx, vz]; if (Math.hypot(x - q[0], z - q[1]) < 1.3) return bahnFrei(w, x, z, holz) ? l : [...l, q]; }
    const h = hölzer()[holz]!;
    return wegZu(vx, vz, [h.x, h.z], VORM_HOLZ);
  };
  /** Bis er liegt: Der Erste holt ihn, der andere will nur zusehen. */
  const zieht = (w: World, e: Person, n: number, h: { readonly x: number; readonly z: number }, dt: number): void => {
    let l = läufe.get(e);
    if (n === 0 && !gefasst) {
      e.note = 'holt den Schlauch';
      if (!l) läufe.set(e, (l = { pts: [...wegZu(e.x, e.z, HOLT, 1.4), HOLT], i: 0 }));
      if (!laufen(e, l, dt, eilt(l) * 1.15)) return;
      gefasst = true;
      pts = [ANSCHLUSS, HOLT];
      läufe.delete(e);
      return;
    }
    if (!l) läufe.set(e, (l = { pts: n ? wegZu(e.x, e.z, [h.x, h.z], VORM_HOLZ + 1.5) : [...wegZu(e.x, e.z, steht, 0.9), steht], i: 0 }));
    e.note = n ? 'will das Feuer sehen' : 'zieht den Schlauch durch den ganzen Wald';
    const angekommen = laufen(e, l, dt, eilt(l) * (n ? 1 : 1.15));
    if (angekommen) zu(e, h), (e.pose = 'schau');
    if (n) return;
    const [x, z] = pts.at(-1)!;
    if (!da && (angekommen || Math.hypot(e.x - x, e.z - z) > GLIED)) pts.push([e.x, e.z]);
    da ||= angekommen;
  };

  return {
    art: 'schlauch', helfer: 2, mindestens: 1,
    // Wer jenseits vom Gleis ist, kommt nicht zum Turm.
    geht: (_w, _i, von) => !imNorden(...von),
    beginnt(w, { ziel }) {
      holz = ziel;
      // Liegt er schon draußen, wird er einfach länger.
      if (ein < Infinity || pts.length > GLIEDER - 160) [pts, gefasst, voll] = [[], false, false];
      [da, ein, läufe, platz, steher] = [false, Infinity, new Map(), new Map(), null];
      // Wohin, steht gleich fest: Dann sucht sich auch die Kamera schon den richtigen Platz.
      steht = wegVor(w, gefasst ? pts.at(-1)! : HOLT).at(-1) ?? HOLT;
      wird(w, 'liegt');
    },
    aufbau() {
      const h = hölzer()[holz]!, [x, z] = steht, l = Math.hypot(x - h.x, z - h.z) || 1, hinter = (weit: number): XZ => (da ? pts[hinten(weit)]! : [x + ((x - h.x) / l) * weit, z + ((z - h.z) / l) * weit]);
      return [steht, steht, hinter(ZWEITER)];
    },
    bereit: () => da,
    schwenkt(w, e, ziel) {
      const a = spitze(w, holz), b = spitze(w, ziel);
      if (akt !== 'strahl' || Math.hypot(b.x - e.x, b.z - e.z) > 11 || !bahnFrei(w, e.x, e.z, ziel)) return false;
      [holz, stich, schwenk, neben] = [ziel, 0, w.time, { x: a.x + neben.x - b.x, y: a.y + neben.y - b.y, z: a.z + neben.z - b.z }];
      return true;
    },
    chef(w, { ziel, kurz, chef: e, leute }, dt) {
      const t = w.time - seit, l = lage(w, ziel), k = spitze(w, ziel);
      e.mood = 'froh';
      if (akt !== 'liegt' && akt !== 'greift') e.pose = 'schlauch', zu(e, k);
      switch (akt) {
        case 'liegt':
          return wird(w, 'greift');
        case 'greift': {
          e.note = 'greift nach der Spritze';
          const steht = stellt(e, pts.length - 1, dt);
          if (steht) zu(e, k), (e.pose = 'schlauch');
          if (!(steht && t > 0.6 && leute.every((p) => platz.has(p) && p.speed === 0)) && t < DAUER.greift) return;
          steher = kurz ? null : (leute[1] ?? leute[0] ?? null);
          fuß = hinten(leute[1] ? DRITTER : ZWEITER);
          neben = { x: 0, y: 0, z: 0 };
          return wird(w, voll ? 'strahl' : 'marsch');
        }
        case 'marsch':
          e.note = 'ruft: Wasser marsch!';
          if (t > DAUER.marsch) wird(w, steher ? 'klemmt' : 'platzt');
          return;
        case 'klemmt':
          e.mood = 'staunt';
          e.note = 'schaut in die Spritze. Nur ein Tropfen!';
          if (t > DAUER.klemmt) wird(w, 'platzt');
          return;
        case 'platzt':
          if (t > DAUER.platzt) wird(w, kurz ? 'strahl' : 'wild');
          return;
        case 'wild': {
          // Unterwegs fegt er über den, der eben noch darauf stand.
          const a = t * 3.6, q = reißt(t), nass = leute[1] && t > 0.6 && t < 1.6 ? leute[1] : null;
          folgt(nass ? { x: nass.x - k.x, y: nass.y + 0.8 - k.y, z: nass.z - k.z } : { x: Math.sin(a) * 5 * q, y: Math.sin(a * 1.7) * 2.5 * q - 1.5 * q, z: Math.cos(a) * 5 * q }, 7, dt);
          gerissen(e, a, 0.45 * q, k);
          e.note = 'hält den Schlauch fest. Oder der Schlauch hält ihn';
          if (t > DAUER.wild) wird(w, 'strahl');
          return;
        }
        case 'strahl': {
          e.note = 'löscht. Pffft!';
          if (l.stelltSich) return wird(w, 'freut');
          // Sie taucht drunter durch, und der Strahl geht deutlich darüber weg.
          if (!kurz && !l.winzig && taucht < 3 && t > 0.5 + taucht * 1.9) taucht++, duckt(w, ziel, w.time + 0.12);
          const weg = l.duckt > -0.12 && l.duckt < 0.7;
          folgt({ x: 0, y: weg ? 2.6 : 0, z: 0 }, weg ? 9 : w.time - schwenk < 1.4 ? 3.2 : 14, dt);
          // Was eben noch danebenging, ist noch unterwegs.
          if (!stich || !imZiel()) stich = w.time + 0.3;
          // Das letzte Flämmchen darf man erst noch sehen.
          if (imZiel() && w.time - stich > (l.winzig ? 0.9 : TAKT)) stich = w.time, trifft(w, ziel, 'leute', WUCHT);
          return;
        }
        case 'freut':
          e.mood = 'lacht';
          e.note = 'freut sich. Das war ja leicht!';
          if (!l.stelltSich) wird(w, 'huch');
          return;
        case 'huch':
          e.pose = 'schreck';
          e.mood = 'staunt';
          e.note = 'erschrickt. Da ist sie wieder!';
          if (t > DAUER.huch) wird(w, 'strahl');
      }
    },
    nachbar(w, { ziel, leute }, n, dt) {
      const e = leute[n]!, h = hölzer()[ziel]!, t = w.time - seit;
      e.mood = 'froh';
      if (akt === 'liegt') return zieht(w, e, n, h, dt);
      if (!stellt(e, hinten(n ? DRITTER : ZWEITER), dt)) return;
      zu(e, h);
      if (n === 0) {
        e.pose = akt === 'huch' ? 'schreck' : 'schlauch';
        e.note = 'hält den Schlauch';
        if (akt === 'wild') gerissen(e, t * 3.6 - 0.8, 0.35 * reißt(t), spitze(w, ziel));
      } else {
        // Kaum ist er herunter, bekommt er den ganzen Strahl ab.
        const nass = (akt === 'wild' && t > 0.8) || (akt === 'strahl' && !taucht && t < 0.5);
        e.pose = nass ? 'hinfall' : akt === 'huch' ? 'schreck' : akt === 'freut' ? 'jubel' : 'schau';
        e.note = nass ? 'ist nass bis auf die Socken' : 'feuert alle an';
        // Er hat die Hände frei und leuchtet den anderen.
        e.hold = nass ? '' : 'laterne';
        if (nass) e.mood = 'lacht';
      }
      if (akt === 'freut') e.mood = 'lacht';
      if (akt === 'huch') e.mood = 'staunt';
      if (e !== steher) return;
      if (akt === 'marsch' || akt === 'klemmt') e.pose = 'schau', (e.note = 'staunt über die Flamme und steht auf dem Schlauch');
      if (akt === 'platzt') e.pose = 'schreck', (e.mood = 'staunt'), (e.note = 'hoppla, runter vom Schlauch');
    },
    panne: () => akt === 'klemmt' || akt === 'platzt' || akt === 'wild' || akt === 'huch',
    tipp(w, at) {
      const e = steher;
      // Großzügig: Wer die Beule, den Schlauch oder einen von ihnen antippt, meint das.
      if (akt !== 'klemmt' || !e || !(Math.hypot(at.x - e.x, at.z - e.z) < 4 || pts.slice(-24).some(([x, z]) => Math.hypot(at.x - x, at.z - z) < 1.8))) return null;
      wird(w, 'platzt');
      return 'Hoppla! Runter vom Schlauch!';
    },
    packtEin(w) {
      wird(w, 'liegt');
      ein = w.time;
    },
    bild(w, b) {
      const t = w.time - seit, fort = w.time - ein;
      if (pts.length < 2 || fort > SCHNURRT) return null;
      // Ist sie müde, legt er die Spritze hin und holt die Laterne.
      const vorn = b && akt !== 'liegt' && akt !== 'greift' && lage(w, b.ziel).stufe === 3, anteil = steher ? fuß / (pts.length - 1) : 1;
      const beule = !vorn ? null : akt === 'marsch' ? anteil * Math.min(1, t / DAUER.marsch) : akt === 'klemmt' ? anteil : akt === 'platzt' && steher ? anteil + (1 - anteil) * (t / DAUER.platzt) : null;
      return { pts, da: fort > 0 ? 1 - smooth(0, SCHNURRT, fort) : 1, beule, staut: vorn && akt === 'klemmt' ? t : 0, hände: b ? [...b.leute.slice(0, 1), ...(vorn ? [b.chef] : [])]  : [], holz, neben, gezielt: !!vorn, strahlt: !!vorn && (akt === 'wild' || akt === 'strahl'), trifft: akt === 'strahl' && imZiel(), tropft: !!vorn && akt === 'klemmt', leuchte: vorn && b.leute.length === 1 ? daneben(b.chef) : null };
    },
  };
}

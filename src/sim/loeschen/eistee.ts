import type { Spot } from '../../contract.ts';
import { clamp, damp, smooth } from '../../core/math.ts';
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
 * Eistee. Wirtin Kühl kommt mit ihrem größten Krug gerannt und behandelt die Flamme wie einen Gast: Sie zieht den Strohhalm aus, bis er hinaufreicht,
 * und die Flamme trinkt. Davon wird sie nicht kleiner, nur der Krug leerer, bis sie Schluckauf bekommt. Dann pustet Kühl in den zweiten Strohhalm,
 * und der Tee schießt oben heraus, ihr auf den Fuß. Der Chef hält den Halm fest. Zuletzt ist nur noch ein Eiswürfel da, und der bleibt stecken.
 */
export const KÜHL = 'Wirtin Kühl';
/** So weit vor dem Holz steht der Krug, und so weit von seiner Mitte stehen die beiden: der Chef zum Holz hin, Kühl dahinter. */
const VORM_HOLZ = 2.3, CHEF = 0.66, WIRTIN = 0.72;
/** So weit neben der Mitte des Holzes knickt der Halm, und so hoch über der Mitte des Kopfs */
export const KNICK = { neben: 1.35, hoch: 0.98 } as const;
const DAUER = { stellt: 0.7, streckt: 1.6, nippt: 7, hicks: 1.8, luft: 0.7, huch: 1.2, leer: 0.7, klemmt: 3 } as const;
/** So lange steigt der Tee bis oben, so lange der Eiswürfel bis zum Knick, und so lange fliegt er vom Halm auf ihren Fuß. */
const STEIGT = 0.45, KLETTERT = 0.8, PLOPPT = 0.4;
/** Alle so viele Sekunden nimmt ihr der Tee so viel Kraft. */
const TAKT = 0.35, WUCHT = 0.14;
/** So viel vom Krug trinkt sie, so viel je Sekunde geht beim Pusten hinauf, und so viel bleibt immer am Boden stehen. */
const TRINKT = 0.4, FLIESST = 0.11, REST = 0.07;

type Akt = 'holt' | 'stellt' | 'streckt' | 'nippt' | 'hicks' | 'luft' | 'pustet' | 'freut' | 'huch' | 'leer' | 'klemmt' | 'ploppt';
type Aufbau = { readonly krug: XZ; readonly chef: XZ; readonly wirtin: XZ };

/** Was man vom Eistee sieht */
export type Teebild = {
  readonly wirtin: Person; /** Er steht hier. null: Sie hat ihn im Arm. */ readonly ort: XZ | null; /** So weit ist er auf dem Weg vom Arm auf den Boden, 0…1 */ readonly steht: number;
  readonly voll: number; readonly holz: number; /** So lang ist der Halm gezogen, 0…1 */ readonly halm: number;
  /** Wie hoch der Tee darin steht, und wo der Eiswürfel steckt, beides als Anteil der Länge */ readonly tee: number; readonly würfel: number | null;
  /** Sie pustet, und es blubbert; oben kommt etwas heraus; es trifft */ readonly pustet: boolean; readonly strahlt: boolean; readonly trifft: boolean;
  /** Die Flamme trinkt; seit wann sie Schluckauf hat, sonst null */ readonly trinkt: boolean; readonly hicks: number | null;
  /** Seit der Eiswürfel aus dem Halm geflogen ist, sonst null; bei `PLOPPT` ist er auf ihrem Fuß. */ readonly flog: number | null;
};
export { PLOPPT };
export type Eistee = Mittel & { readonly art: 'eistee'; readonly bild: (w: World, b: Bühne | null) => Teebild | null };

const zu = (e: Person, [x, z]: XZ): void => void (e.goal = Math.atan2(x - e.x, z - e.z));

/** Wo alles hinkommt: seitlich im Bild, damit man Holz, Krug und beide nebeneinander sieht. null: Hier ist kein Platz. */
function platz(w: World, i: number): Aufbau | null {
  const h = hölzer()[i]!, blick = Math.atan2(w.viewer.x - h.x, w.viewer.z - h.z);
  let best: Aufbau | null = null, wert = Infinity;
  for (let n = 0; n < 32; n++) {
    const a = (n / 32) * Math.PI * 2, bei = (r: number): XZ => [h.x + Math.sin(a) * r, h.z + Math.cos(a) * r], q: Aufbau = { krug: bei(VORM_HOLZ), chef: bei(VORM_HOLZ - CHEF), wirtin: bei(VORM_HOLZ + WIRTIN) };
    const v = Math.abs(Math.abs(Math.atan2(Math.sin(a - blick), Math.cos(a - blick))) - 1.25), y = floorAt(...q.krug);
    if (v >= wert || !begehbar(...q.krug) || !begehbar(...q.wirtin) || Math.abs(floorAt(...q.wirtin) - y) > 0.3 || Math.abs(floorAt(...q.chef) - y) > 0.3 || !obenFrei(w, q.krug, i, KNICK.neben)) continue;
    // Lieber etwas schräger als hinter Stämmen
    const sicht = v + 0.5 * (Math.min(2, verdeckt(w, ...q.krug)) + Math.min(2, verdeckt(w, ...q.wirtin)));
    if (sicht < wert) [best, wert] = [q, sicht];
  }
  return best;
}

export function eistee(): Eistee {
  let akt: Akt = 'holt', seit = 0, holz = -1, auf: Aufbau | null = null, läufe = new Map<Person, Lauf>();
  let wirtin: Person | null = null, da = false, voll = 1, trank = 0, stich = 0, flog = -Infinity, ein = Infinity, halm = 0, geschluckt = -Infinity;

  const wird = (w: World, a: Akt): void => {
    [akt, seit, stich] = [a, w.time, 0];
    if (a === 'stellt' || a === 'streckt' || a === 'nippt' || a === 'hicks' || a === 'pustet' || a === 'leer' || a === 'ploppt') w.emit(`tee-${a}`, holz);
  };
  const geht = (e: Person, ort: XZ, dt: number, tempo: number): boolean => {
    let l = läufe.get(e);
    if (!l) läufe.set(e, (l = { pts: Math.hypot(e.x - ort[0], e.z - ort[1]) < 1.4 ? [ort] : [...wegZu(e.x, e.z, ort, 0.9), ort], i: 0 }));
    return laufen(e, l, dt, tempo || eilt(l) * 1.1);
  };
  /** So weit ist die Säule im Halm, seit sie pustet */
  const steigt = (t: number): number => clamp(t / STEIGT);

  return {
    art: 'eistee', wer: KÜHL, helfer: 1, mindestens: 1,
    geht(w, i, von) {
      const q = platz(w, i)?.wirtin;
      if (!q) return false;
      const [x, z] = wegZu(...von, q, 0.9).at(-1) ?? von;
      return Math.hypot(x - q[0], z - q[1]) < 1.4;
    },
    beginnt(w, { ziel }) {
      [holz, auf, läufe, da, voll, trank, halm, wirtin, ein] = [ziel, platz(w, ziel), new Map(), false, 1, 0, 0, null, Infinity];
      wird(w, 'holt');
    },
    aufbau: () => (auf ? [auf.krug, auf.chef, auf.wirtin] : []),
    bereit: () => da,
    chef(w, { ziel, kurz, chef: e }, dt) {
      const t = w.time - seit, l = lage(w, ziel), q = auf!;
      const steht = geht(e, q.chef, dt, 3.4);
      e.mood = 'froh';
      if (steht) zu(e, q.krug), (e.pose = halm > 0.3 ? 'halm' : 'schau');
      // Das Kind wirft mit: Dann ist sie vielleicht schon müde, bevor der Tee kommt.
      if (akt === 'nippt' || akt === 'hicks' || akt === 'luft' || akt === 'pustet') {
        if (l.stelltSich) return wird(w, 'freut');
        if (l.winzig && !kurz) return wird(w, 'leer');
      }
      switch (akt) {
        case 'holt': return;
        case 'stellt':
          e.note = 'staunt. Das ist doch kein Gast!';
          if (t > DAUER.stellt) wird(w, 'streckt');
          return;
        case 'streckt':
          e.note = 'staunt. Das ist doch kein Gast!';
          halm = smooth(0, DAUER.streckt, t);
          if (t > DAUER.streckt && steht) wird(w, kurz ? 'luft' : 'nippt');
          return;
        case 'nippt': {
          e.mood = 'staunt';
          e.note = 'hält den Strohhalm. Sie trinkt einfach aus!';
          const mehr = Math.min(TRINKT, (Math.max(0, t - STEIGT) / (DAUER.nippt - STEIGT)) * TRINKT);
          voll -= mehr - trank;
          trank = mehr;
          if (t > DAUER.nippt) wird(w, 'hicks'), (geschluckt = w.time);
          return;
        }
        case 'hicks':
          e.mood = 'lacht';
          e.note = 'lacht. Sie hat Schluckauf!';
          if (t > DAUER.hicks) wird(w, 'luft');
          return;
        case 'luft':
          e.note = 'hält den Strohhalm ganz fest';
          if (t > DAUER.luft) wird(w, 'pustet');
          return;
        case 'pustet': {
          e.note = 'hält den Strohhalm fest. Pffft!';
          voll = Math.max(REST, voll - FLIESST * dt);
          // Bis der erste Tee oben herauskommt und unten ankommt.
          if (!stich) stich = seit + STEIGT + 0.6;
          if (w.time - stich > (l.winzig ? 0.9 : TAKT)) stich = w.time, trifft(w, ziel, 'leute', WUCHT);
          return;
        }
        case 'freut':
          e.mood = 'lacht';
          e.note = 'freut sich. Das war ja leicht!';
          if (!l.stelltSich) wird(w, 'huch');
          return;
        case 'huch':
          e.mood = 'staunt';
          e.note = 'erschrickt. Da ist sie wieder!';
          if (t > DAUER.huch) wird(w, 'pustet');
          return;
        case 'leer':
          e.mood = 'staunt';
          e.note = 'schaut in den Krug. Nur noch ein Eiswürfel!';
          voll = damp(voll, REST, 6, dt);
          if (t > DAUER.leer) wird(w, 'klemmt');
          return;
        case 'klemmt':
          e.mood = 'staunt';
          e.note = 'rüttelt am Strohhalm. Der Eiswürfel steckt fest!';
          if (t > DAUER.klemmt) wird(w, 'ploppt'), (flog = w.time);
          return;
        case 'ploppt':
          e.note = 'ruft: Plopp!';
          if (!stich && t > PLOPPT) stich = w.time, trifft(w, ziel, 'leute', 1);
          // Ist sie inzwischen wieder gewachsen, pustet Kühl noch einmal.
          if (t > PLOPPT + 0.5) wird(w, 'pustet');
      }
    },
    nachbar(w, { ziel, leute }, _, dt) {
      const e = leute[0]!, t = w.time - seit;
      wirtin = e;
      if (!auf) return;
      e.mood = 'froh';
      if (akt === 'holt') {
        e.hold = 'krug';
        e.note = 'bringt Eistee. Ein neuer Gast!';
        if (!geht(e, auf.wirtin, dt, 0)) return;
        zu(e, auf.krug);
        da = true;
        return wird(w, 'stellt');
      }
      zu(e, auf.krug);
      e.hold = '';
      e.speed = 0;
      e.rush = false;
      const l = lage(w, ziel);
      switch (akt) {
        case 'stellt': e.pose = 'stellt'; e.note = 'stellt den Krug hin. Vorsicht, kalt'; return;
        case 'streckt': e.pose = 'hochschau'; e.note = 'zieht den Strohhalm aus. Und noch ein Stück'; return;
        case 'nippt': e.pose = 'hochschau'; e.note = 'fragt, ob es schmeckt'; return;
        case 'hicks': e.pose = 'hochschau'; e.mood = 'staunt'; e.note = 'sagt: Zum Wohl!'; return;
        case 'luft': case 'pustet': case 'klemmt': case 'ploppt': e.pose = akt === 'luft' ? 'holtluft' : 'pustet'; e.note = akt === 'luft' ? 'holt ganz tief Luft' : akt === 'klemmt' ? 'pustet. Da steckt doch etwas!' : 'pustet in den Krug, dass es blubbert'; return;
        case 'freut': e.pose = 'schau'; e.mood = 'lacht'; e.note = 'freut sich. Ein zufriedener Gast'; return;
        case 'huch': e.pose = 'verdutzt'; e.mood = 'staunt'; e.note = t > 0.6 && l.stufe === 3 ? 'staunt. Noch einen Eistee?' : 'erschrickt. Da ist sie wieder!'; return;
        case 'leer': e.pose = 'schau'; e.mood = 'staunt'; e.note = 'schaut in den Krug. Leer!';
      }
    },
    panne: () => akt === 'nippt' || akt === 'hicks' || akt === 'huch' || akt === 'leer' || akt === 'klemmt' || akt === 'ploppt',
    tipp(w, at) {
      if ((akt !== 'nippt' && akt !== 'hicks' && akt !== 'klemmt') || !auf || Math.hypot(at.x - auf.krug[0], at.z - auf.krug[1]) > 2) return null;
      if (akt === 'klemmt') return wird(w, 'ploppt'), (flog = w.time), 'Plopp! Der Eiswürfel ist frei!';
      wird(w, 'luft');
      return 'Backen dick, und pusten!';
    },
    packtEin(w) {
      ein = w.time;
      if (wirtin?.visible && akt !== 'holt') wirtin.hold = 'krug';
    },
    bild(w, b) {
      const e = wirtin, t = w.time - seit, fort = w.time - ein;
      if (!e?.visible) return null;
      const fest = { wirtin: e, voll, holz, tee: 0, würfel: null, pustet: false, strahlt: false, trifft: false, trinkt: false, hicks: null, flog: w.time - flog < 30 ? w.time - flog : null };
      if (!b || akt === 'holt') {
        // Erst nimmt sie ihn hoch, dann läuft sie damit heim.
        const hebt = fort >= 0 && fort < 0.5 && auf;
        return e.hold === 'krug' ? { ...fest, ort: hebt ? hebt.krug : null, steht: hebt ? 1 - smooth(0, 0.5, fort) : 0, halm: 0 } : null;
      }
      // Ist sie müde, schiebt sich der Halm wieder zusammen.
      const l = lage(w, holz), vorn = l.stufe === 3, lang = vorn ? halm : halm * (1 - smooth(0.6, 1.8, l.aus)), pustet = vorn && (akt === 'pustet' || akt === 'klemmt' || (akt === 'ploppt' && t < 0.3)), strahlt = vorn && akt === 'pustet' && t > STEIGT;
      const tee = !vorn ? 0 : akt === 'nippt' || akt === 'pustet' ? steigt(t) : akt === 'hicks' ? 1 - 0.6 * steigt(t) : akt === 'luft' ? 0.4 : 0;
      const würfel = !vorn ? null : akt === 'klemmt' ? KNICKT * smooth(0, KLETTERT, t) : null;
      return { ...fest, ort: auf!.krug, steht: akt === 'stellt' ? smooth(0, 0.6, t) : 1, halm: lang, tee, würfel, pustet, strahlt, trifft: strahlt && t > STEIGT + 0.35, trinkt: vorn && akt === 'nippt', hicks: vorn && w.time - geschluckt < 4 ? w.time - geschluckt : null };
    },
  };
}
/** An dieser Stelle knickt der Halm, als Anteil seiner Länge. */
export const KNICKT = 0.84;
/** Damit das Ziel im Bild und in der Rechnung dasselbe ist: wo der Halm knickt, wenn der Kopf bei `k` ist und der Krug bei `krug` */
export function knick(k: Spot, [x, z]: XZ, s: number): Spot {
  const l = Math.hypot(k.x - x, k.z - z) || 1;
  return { x: k.x + ((x - k.x) / l) * KNICK.neben, y: k.y + KNICK.hoch * s, z: k.z + ((z - k.z) / l) * KNICK.neben };
}

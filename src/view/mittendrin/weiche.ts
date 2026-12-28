import { NEIGUNG, STELLHEBEL, frei, hebel, richtung } from '../../sim/weiche.ts';
import type { Train } from '../../sim/rail.ts';
import type { World } from '../../sim/world.ts';
import { clamp } from '../../core/math.ts';
import { pose } from '../../core/path.ts';
import { RAILS } from '../../world/layout.ts';
import type { Eye, Source } from '../cabin/types.ts';
import type { Folk } from '../folk/folk.ts';
import { schau, type Bühne } from './quelle.ts';

/*
 * Weiche stellen: Man steht hinter dem Zaun im Zwickel, der große Hebel dicht vor einem. Jeder Zug kommt auf einen zu und biegt dann nach links zum See oder nach rechts zur Stadt ab.
 * Hat man gestellt, fährt man ein Stück mit dem nächsten Zug mit, sieht ihn am See oder an der Stadt ankommen und steht dann wieder am Hebel.
 * Gestellt wird dieselbe Weiche wie überall (`ding:weiche-bahnhof`), Regeln in sim/weiche.ts.
 */
const QUER = { weg: 2.55, auge: 1.3 } as const, HOCHKANT = { weg: 3.2, auge: 1.45 } as const;
/** So weit weg soll ein Zug, der nicht mehr hält, noch sein, wenn man ankommt: Zeit zum Stellen, aber kein langes Warten. Danach wird nicht weiter gesucht. */
const NAH = 42, FERN = 75, HÖCHSTENS = 100;
/** Mitfahren, nachdem man gestellt hat. Kamera rechts vom Gleis: Abstand, Höhe, hinter der Zugspitze */
const NEBENHER = { neben: 4.6, hoch: 2.5, hinten: 7 } as const, /** Vorher stünde die Tanne an der Weiche davor. */ AB = 9.5, AB_HOCH = 12.5, NEBENHER_HOCH = { neben: 5.2, hoch: 3, hinten: 9 } as const;
/** Wo er ankommt: Weg hinter der Weiche. Man steht rechts vom Gleis und sieht über den Zug hinweg, wohin es ging. */
const ANKUNFT = { lake: { s: 48, neben: 7.5, hoch: 4.2 }, town: { s: 51, neben: 5.5, hoch: 3.6 } } as const;
/** Sekunden: Schleier zu, mitfahren, ankommen */
const ZU = 0.45, MIT = 4.2, DORT = 4;
/** So weit ist der Zug vor der Ankunft noch weg, wenn der Schleier aufgeht. */
const VORHER = 5;
const GABEL = RAILS.front.at(RAILS.front.len, pose());

export function anDerWeiche(b: Bühne): Source {
  const wärterin: Folk = { x: STELLHEBEL.x + 0.35, y: 0, z: STELLHEBEL.z - 1.35, heading: 0, phase: 0.4, size: 0.86, coat: 0.6, hat: 0.02, name: 'Weichenwärterin', kind: 'mensch', pose: 'steh', hold: '', carry: false, alpha: 1 };
  let da = -1, los = -1, dreh = 0, zuletzt = -1, freut = false, gestellt = false;
  let mit: { readonly id: number; teil: 'los' | 'neben' | 'dort'; seit: number } | null = null;
  return (w, out) => {
    if (da < 0) da = w.time;
    const { weg, auge } = b.hoch() ? HOCHKANT : QUER, x = STELLHEBEL.x + weg, z = STELLHEBEL.z, t = w.time;
    out.look = { side: 1.1, up: 0.4, down: 0.35 };
    out.after = { x: GABEL.x + 4, y: 1, z: GABEL.z, yaw: Math.PI / 2, pitch: 0.3, dist: 22 };
    // Käme lange keiner, läuft die Welt hinter dem Schleier vor, bis bald einer kommt.
    if (los < 0) {
      if ((frei(w) && w.rail.trains.some(kommtBald)) || t - da > HÖCHSTENS) los = t;
      else b.eile(() => frei(w) && w.rail.trains.some(kommtBald));
    }
    const { lage, seit } = hebel(w), zug = naht(w), p = zug && w.rail.point(zug, 0.8, pose()), dt = zuletzt < 0 ? 0 : clamp(t - zuletzt, 0, 0.1);
    zuletzt = t;
    // Der Blick geht ein Stück mit, wenn der Zug abbiegt.
    const soll = p && zug.edge !== 'front' && !b.calm() ? clamp(Math.atan2(p.z - z, x - p.x), -0.42, 0.42) : 0;
    dreh += (soll - dreh) * (1 - Math.exp(-2.2 * dt));
    schau(out, x, auge, z, x - Math.cos(dreh) * 9, auge - (b.hoch() ? 1.5 : 0.85), z + Math.sin(dreh) * 9);
    out.veil = los < 0 ? 1 : 0;

    const vorbei = !!zug && zug.edge !== 'front';
    // Sie zeigt, wohin es geht, und jubelt mit, wenn der Zug abbiegt. Von ihr aus gesehen liegt der See rechts.
    Object.assign(wärterin, { pose: vorbei ? 'jubel' : seit < 2.6 ? (lage < 0 ? 'handrechts' : 'handlinks') : zug ? 'wink' : (t - da) % 9 < 2.4 ? 'wink' : 'steh', mood: vorbei || seit < 2.6 ? 'lacht' : 'froh', heading: vorbei || seit < 2.6 || !zug ? Math.PI / 2 : -Math.PI / 2 + 0.6 });
    if (vorbei && !freut) b.stimme(wärterin, 'staunen');
    freut = vorbei;
    b.leute([wärterin]);
    if (zug) b.winkt(zug.id);
    if (gestellt && zug && zug.edge !== 'front' && zug.s > 12) [mit, gestellt] = [{ id: zug.id, teil: 'los', seit: t }, false];
    if (mit) {
      if (reise(w, out, mit)) return out;
      mit = null;
      dreh = 0;
    }

    out.rat = 'Wohin fährt der Zug? Tipp auf den Hebel.';
    // Auf die rote Stange, wie sie gerade steht
    out.ziel = { x: STELLHEBEL.x, y: 0.22 + Math.cos(lage * NEIGUNG) * 0.8, z: z - Math.sin(lage * NEIGUNG) * 0.8 };
    if (los >= 0) out.tipp = ({ von, hin }) => {
      // Wer deutlich auf eines der Bilder tippt, meint dieses. Sonst geht der Hebel auf die andere Seite.
      const z0 = von[2] + (hin[2] / -hin[0]) * (von[0] - STELLHEBEL.x), seite = Math.abs(z0 - z) > 0.3 && Math.abs(z0 - z) < 1 ? (z0 > z ? 'see' : 'stadt') : null, jetzt = richtung(w);
      const a = b.bitte({ kind: 'berühren', thing: 'ding:weiche-bahnhof', position: seite && seite !== jetzt ? seite : jetzt === 'see' ? 'stadt' : 'see' });
      if (a.ok) {
        gestellt = true;
        b.klang('weiche-vogel', { x: STELLHEBEL.x, y: 1, z });
        b.stimme(wärterin, 'gruß');
      }
      return a;
    };
    return out;
  };
  /** Mit dem Zug mit und wieder zurück; false: Man steht wieder am Hebel. */
  function reise(w: World, out: Eye, m: NonNullable<typeof mit>): boolean {
    const zug = w.rail.trains[m.id], u = w.time - m.seit;
    if (!zug || zug.edge === 'front') return false;
    const nach = zug.edge, weiter = (teil: typeof m.teil): void => void Object.assign(m, { teil, seit: w.time });
    if (m.teil === 'los') {
      out.veil = 1;
      if (u < ZU) return true;
      // Bei ruhiger Bewegung fährt nichts mit, dann geht es gleich zur Ankunft.
      weiter(b.calm() ? 'dort' : 'neben');
    }
    const o = pose(), k = w.rail.point(zug, 2.5, pose()), an = ANKUNFT[nach];
    if (m.teil === 'neben') {
      const { neben, hoch, hinten } = b.hoch() ? NEBENHER_HOCH : NEBENHER;
      RAILS[nach].at(Math.max(b.hoch() ? AB_HOCH : AB, zug.s - hinten), o, neben);
      schau(out, o.x, hoch, o.z, k.x, 1, k.z);
      out.veil = u > MIT ? 1 : 0;
      if (u > MIT + ZU) weiter('dort');
    } else {
      RAILS[nach].at(an.s, o, an.neben);
      const da = zug.s >= an.s - VORHER;
      // Der Blick geht mit dem Zug mit, bei ruhiger Bewegung nicht.
      const mitte = RAILS[nach].at(an.s + (b.calm() ? 0 : clamp(zug.s - an.s - 4, -4, 14)), pose());
      if (!da) {
        b.eile(() => zug.s >= an.s - VORHER || zug.edge !== nach);
        m.seit = w.time;
      }
      schau(out, o.x, an.hoch, o.z, mitte.x, 1.2, mitte.z);
      out.veil = !da || w.time - m.seit > DORT ? 1 : 0;
      if (w.time - m.seit > DORT + ZU) return false;
    }
    b.winkt(m.id);
    out.look = { side: 1.1, up: 0.4, down: 0.35 };
    if (!out.veil) {
      out.rat = nach === 'lake' ? 'Zum See! Tipp, dann pfeift er.' : 'In die Stadt! Tipp, dann pfeift er.';
      out.ziel = { x: k.x, y: 1.3, z: k.z };
      out.tipp = () => b.bitte({ kind: 'grüßen', who: `fahrzeug:zug-${m.id}` });
    }
    return true;
  }
}
/** Er steht abfahrbereit im Bahnhof oder rollt schon durch. */
const kommtBald = (t: Train): boolean => {
  const weg = RAILS.front.len - t.s;
  return t.edge === 'front' && ((t.stop === 'bahnhof' && t.state === 'abfahrbereit') || (t.kind === 'güter' && t.state === 'fährt' && weg > NAH && weg < FERN));
};
/** Der Zug, den man gerade kommen oder abbiegen sieht */
function naht(w: World) {
  return w.rail.trains.find((t) => (t.edge === 'front' ? RAILS.front.len - t.s < 34 : t.s - t.len < 8));
}

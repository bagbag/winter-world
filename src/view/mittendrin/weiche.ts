import { NEIGUNG, STELLHEBEL, frei, hebel, richtung } from '../../sim/weiche.ts';
import type { Train } from '../../sim/rail.ts';
import type { World } from '../../sim/world.ts';
import { clamp } from '../../core/math.ts';
import { pose } from '../../core/path.ts';
import { RAILS } from '../../world/layout.ts';
import type { Source } from '../cabin/types.ts';
import type { Folk } from '../folk/folk.ts';
import { schau, type Bühne } from './quelle.ts';

/*
 * Weiche stellen: Man steht hinter dem Zaun im Zwickel, der große Hebel dicht vor einem. Jeder Zug kommt auf einen zu und biegt dann nach links zum See oder nach rechts zur Stadt ab.
 * Gestellt wird dieselbe Weiche wie überall (`ding:weiche-bahnhof`), Regeln in sim/weiche.ts.
 */
const QUER = { weg: 2.55, auge: 1.3 } as const, HOCHKANT = { weg: 3.2, auge: 1.45 } as const;
/** So weit weg soll ein Zug, der nicht mehr hält, noch sein, wenn man ankommt: Zeit zum Stellen, aber kein langes Warten. Danach wird nicht weiter gesucht. */
const NAH = 42, FERN = 75, HÖCHSTENS = 100;
const GABEL = RAILS.front.at(RAILS.front.len, pose());

export function anDerWeiche(b: Bühne): Source {
  const wärterin: Folk = { x: STELLHEBEL.x + 0.35, y: 0, z: STELLHEBEL.z - 1.35, heading: 0, phase: 0.4, size: 0.86, coat: 0.6, hat: 0.02, name: 'Weichenwärterin', kind: 'mensch', pose: 'steh', hold: '', carry: false, alpha: 1 };
  let da = -1, los = -1, dreh = 0, zuletzt = -1, freut = false;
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

    out.rat = 'Wohin fährt der Zug? Tipp auf den Hebel.';
    // Auf die rote Stange, wie sie gerade steht
    out.ziel = { x: STELLHEBEL.x, y: 0.22 + Math.cos(lage * NEIGUNG) * 0.8, z: z - Math.sin(lage * NEIGUNG) * 0.8 };
    if (los >= 0) out.tipp = ({ von, hin }) => {
      // Wer deutlich auf eines der Bilder tippt, meint dieses. Sonst geht der Hebel auf die andere Seite.
      const z0 = von[2] + (hin[2] / -hin[0]) * (von[0] - STELLHEBEL.x), seite = Math.abs(z0 - z) > 0.3 && Math.abs(z0 - z) < 1 ? (z0 > z ? 'see' : 'stadt') : null, jetzt = richtung(w);
      const a = b.bitte({ kind: 'berühren', thing: 'ding:weiche-bahnhof', position: seite && seite !== jetzt ? seite : jetzt === 'see' ? 'stadt' : 'see' });
      if (a.ok) {
        b.klang('weiche-vogel', { x: STELLHEBEL.x, y: 1, z });
        b.stimme(wärterin, 'gruß');
      }
      return a;
    };
    return out;
  };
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

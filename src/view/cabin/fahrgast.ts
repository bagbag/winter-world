import { clamp } from '../../core/math.ts';
import { pose } from '../../core/path.ts';
import type { VehicleId } from '../../contract.ts';
import type { Train } from '../../sim/rail.ts';
import type { Vehicle } from '../../sim/traffic.ts';
import type { World } from '../../sim/world.ts';
import { heightAt } from '../../world/layout.ts';
import { schau, type Bühne } from '../mittendrin/quelle.ts';
import type { Eye } from './types.ts';

/*
 * Mitfahren in Zug und Postbus, vom Einsteigen bis zum Abschied: Unterwegs pfeift der Zug auf einen Tipp. Hat er seine Runde gedreht, steht man am Bahnhof
 * auf dem Bahnsteig, und er fährt pfeifend weiter. Am letzten Halt des Busses steht man davor, und er hupt zum Abschied.
 */
/** So weit fährt man mindestens, dann ist der nächste Halt am Bahnhof der letzte. Eine Runde ist je nach Weiche 490 bis 620 lang, meist steigt man unterwegs ein. */
const RUNDE = 250;
/** Sekunden: Schleier zu, zusehen, und wann es zum Abschied pfeift */
const ZU = 0.45, SCHAUT = { zug: 9.5, bus: 6.5 }, RUFT = 0.9;
/** Bahnsteig: Augen über dem Boden, neben dem Gleis, vor der Zugspitze */
const STEIG = { y: 1.3, neben: -2.9, vor: 3.5 } as const;
/** Vor dem Bus auf dem Gehweg, zur Not gegenüber: voraus, nach rechts */
const GEHWEG = [[10, 3], [8.5, 3.6], [6.5, 3.6], [8, -4.6]] as const;
/** Wer so nah am Zug steht, winkt mit. */
const NAH = 16, WINKEN = 3.5;

const wer = (t: Train): VehicleId => `fahrzeug:zug-${t.id}`;
const halt = (t: Train): boolean => t.stop === 'bahnhof' || t.stop === 'güterhalle';

type Ort = { readonly x: number; readonly y: number; readonly z: number };
/** Rückgabe wie bei jedem Platz: null heißt aussteigen. `id`: Züge kennt das Bild unter ihrem Namen. `sitz` fragt nach dem Blick aus dem Fahrzeug. */
export function fahrgäste(b: Bühne): (w: World, id: string, out: Eye, sitz: () => Eye | null) => Eye | null {
  let wo = '', zuletzt = -1, weg = 0, ende = -1, ruft = false, steht: Ort | null = null;
  return (w, id, out, sitz) => {
    // Neu eingestiegen: ein anderes Fahrzeug, oder eine Weile saß niemand darin.
    if (id !== wo || !(w.time >= zuletzt && w.time - zuletzt < 1)) [wo, weg, ende, ruft, steht] = [id, 0, -1, false, null];
    const dt = zuletzt < 0 ? 0 : clamp(w.time - zuletzt, 0, 1);
    zuletzt = w.time;
    const zug = w.rail.trains.find((t) => t.name === id), bus = w.traffic.cars.find((c) => c.kind === 'bus' && `fahrzeug:auto-${c.id}` === id);
    if (ende >= 0 && w.time - ende > ZU) return zug ? amBahnsteig(w, zug, out) : bus ? vorDemBus(w, bus, out) : null;
    const e = sitz();
    if (ende >= 0) return Object.assign(e ?? out, { veil: 1 });
    if (zug && e) {
      weg += zug.v * dt;
      if (weg > RUNDE && halt(zug) && zug.state === 'abfahrbereit') ende = w.time;
      e.rat = 'Tipp, dann pfeift der Zug.';
      e.tipp = () => {
        const a = b.bitte({ kind: 'grüßen', who: wer(zug) });
        if (!a.ok) return a;
        let da = 0;
        for (const p of w.people.list) {
          if (Math.hypot(p.x - e.x, p.z - e.z) > NAH || !w.people.winkt(p, WINKEN)) continue;
          p.blick = { x: e.x, z: e.z, von: w.time, bis: w.time + WINKEN };
          // Es zählt nur, wen man vom Platz aus sieht und wer einem nicht den Rücken zukehrt.
          const hin = Math.atan2(p.x - e.x, p.z - e.z), dreht = p.pose === 'steh' || p.pose === 'schau';
          if (Math.cos(hin - e.heading) > 0.6 && (dreht || Math.cos(p.heading - hin) < 0)) da++;
        }
        return da ? { ...a, text: 'Der Zug pfeift, und draußen winken sie.' } : a;
      };
    }
    // Nach der Runde macht der Bus Pause: Der Sitz sagt null. Wer mitgefahren ist, bekommt noch den Abschied.
    if (bus) {
      if (e) weg += bus.v * dt;
      else if (weg > 0) return (ende = w.time), Object.assign(out, { veil: 1 });
    }
    return e;
  };
  function gruß(id: VehicleId, u: number): void {
    if (ruft || u < RUFT) return;
    ruft = true;
    b.bitte({ kind: 'grüßen', who: id });
  }
  function amBahnsteig(w: World, t: Train, out: Eye): Eye | null {
    const u = w.time - ende - ZU;
    if (u > SCHAUT.zug) return null;
    const lok = w.rail.point(t, 1.5, pose());
    if (!steht) {
      const o = w.rail.point(t, -STEIG.vor, pose());
      // Rechts vom Gleis liegt +z in Fahrtrichtung +x, der Bahnsteig links.
      steht = { x: o.x - o.dz * STEIG.neben, y: STEIG.y, z: o.z + o.dx * STEIG.neben };
    }
    gruß(wer(t), u);
    b.winkt(t.id);
    schau(out, steht.x, steht.y, steht.z, lok.x, 1.3, lok.z);
    out.after = { x: steht.x, y: 1, z: 46, yaw: 0.25, pitch: 0.7, dist: 25, still: true };
    return Object.assign(out, { veil: 0, abschied: true, seated: false, look: { side: 1.6, up: 0.5, down: 0.3 } });
  }
  function vorDemBus(w: World, c: Vehicle, out: Eye): Eye | null {
    const u = w.time - ende - ZU;
    if (u > SCHAUT.bus) return null;
    const o = w.traffic.pose(c, pose());
    if (!steht) {
      const orte = GEHWEG.map(([vor, rechts]) => {
        const x = o.x + o.dx * vor - o.dz * rechts, z = o.z + o.dz * vor + o.dx * rechts;
        return { x, y: heightAt(x, z) + 1.25, z };
      });
      steht = orte.find((q) => b.sieht(q, { x: o.x, y: q.y, z: o.z })) ?? orte[0]!;
    }
    gruß(wo as VehicleId, u);
    schau(out, steht.x, steht.y, steht.z, o.x + o.dx * 1.2, steht.y - 0.25, o.z + o.dz * 1.2);
    out.after = { x: o.x, y: heightAt(o.x, o.z) + 1, z: o.z, yaw: out.heading + Math.PI, pitch: 0.4, dist: 18, still: true };
    return Object.assign(out, { veil: 0, abschied: true, seated: false, look: { side: 1.6, up: 0.5, down: 0.3 } });
  }
}

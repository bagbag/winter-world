import { clamp, smooth } from '../core/math.ts';
import { pose } from '../core/path.ts';
import { versteckspiel } from '../sim/versteck.ts';
import { AUFTRITTE } from '../regions/klemmenau/katzenwarte/auftritte.ts';
import { Events } from '../sim/events.ts';
import type { RailCar } from '../sim/rail.ts';
import type { World } from '../sim/world.ts';
import { HALF_X, LAKE, RUIN, TREE, crossingDefs, heightAt, houses, river, stalls, trafos } from '../world/layout.ts';
import { inSpan } from '../world/table/network.ts';
import type { SoundSource } from './kinds.ts';
import { schauspiele } from './schauspiele.ts';

const o = pose();
/** 0…1 aus der Zahl sichtbarer Leute im Umkreis. Teurer Blick über alle, darum höchstens zweimal je Sekunde. */
export function crowdLevel(x: number, z: number, r: number, full: number): (w: World) => number {
  let at = -9, v = 0;
  return (w) => {
    if (Math.abs(w.time - at) > 0.5) {
      at = w.time;
      let n = 0;
      for (const p of w.people.list) if (p.visible && p.kind !== 'fuchs' && (p.x - x) ** 2 + (p.z - z) ** 2 < r * r) n++;
      v = clamp((n - 2) / full);
    }
    return v;
  };
}
/** Offene Stunden mit weichem Rand */
export const hours = (a: number, b: number) => (w: World): number => (a < b ? smooth(a - 0.1, a + 0.1, w.hour) * (1 - smooth(b - 0.1, b + 0.1, w.hour)) : Math.max(smooth(a - 0.1, a + 0.1, w.hour), 1 - smooth(b - 0.1, b + 0.1, w.hour)));

const POWERED: Partial<Record<RailCar['kind'], string>> = { dampflok: 'dampflok', elok: 'elok', triebwagen: 'diesellok' };
/** Alles, was die Stadt von sich aus hören lässt. Regionen melden ihre Quellen selbst an. */
export function townSources(w: World): SoundSource[] {
  const list: SoundSource[] = [];
  const add = (...s: SoundSource[]) => list.push(...s);

  w.rail.trains.forEach((t, i) => {
    const at = (car: number, y: number): SoundSource['at'] => (q, out) => {
      const tr = q.rail.trains[i];
      if (!tr) return;
      q.rail.carPose(tr, car, o);
      out.x = o.x;
      out.y = y;
      out.z = o.z;
      // Im Tunnel steht der Berg über dem Gleis
      out.muffle = smooth(3, 7, heightAt(o.x, o.z));
    };
    const drive = (q: World) => q.rail.trains[i]?.v ?? 0;
    const kind = POWERED[t.cars[0]!.kind] ?? 'elok';
    add({ id: `zug${i}/lok`, kind, at: at(0, 1.6), near: 11, reach: 105, drive, train: i, gain: 1 });
    add({ id: `zug${i}/räder`, kind: 'fahrwerk', at: at(t.cars.length >> 1, 0.4), near: 10, reach: 82, drive, train: i, level: (q) => (drive(q) > 0.05 ? 1 : 0.02) });
  });
  const q = { ...pose(), dy: 0 };
  w.ring.trains.forEach(({ v }, i) => {
    const at = (car: number, y: number): SoundSource['at'] => ({ ring }, out) => {
      const t = ring.trains[i];
      if (!t) return;
      t.line.carPose(t.v, car, q);
      out.x = q.x;
      out.y = q.y + y;
      out.z = q.z;
      out.muffle = inSpan(q.x, q.z)?.kind === 'tunnel' ? 1 : smooth(3, 7, heightAt(q.x, q.z) - q.y);
    };
    const drive = ({ ring }: World) => ring.trains[i]?.v.v ?? 0;
    add({ id: `ring${i}/lok`, kind: 'elok', at: at(0, 1.6), near: 11, reach: 105, drive, gain: 1 });
    add({ id: `ring${i}/räder`, kind: 'fahrwerk', at: at(v.cars.length >> 1, 0.4), near: 10, reach: 82, drive, cars: v.cars, level: (s) => (drive(s) > 0.05 ? 1 : 0.02) });
  });
  w.traffic.cars.forEach((c, i) => {
    add({
      id: `auto${i}`, kind: c.kind === 'räumer' ? 'schneepflug' : 'auto', near: 6, reach: c.kind === 'räumer' ? 62 : 38, seed: i, gain: c.kind === 'räumer' ? 1 : 0.75,
      at: (q, out) => {
        const v = q.traffic.cars[i];
        if (!v) return;
        q.traffic.pose(v, o);
        out.x = o.x;
        out.y = o.y + 0.7;
        out.z = o.z;
      },
      level: (q) => (q.traffic.cars[i]?.parked === false ? 1 : 0), drive: (q) => q.traffic.cars[i]?.v ?? 0,
    });
  });
  crossingDefs.forEach((c, i) => add({ id: `übergang${i}`, kind: 'bahnübergang', at: [c.x + 2.5, 2, c.z + 2.5], near: 8, reach: 62, level: (q) => (q.rail.crossings[i]?.closed ? 1 : 0) }));

  const market = crowdLevel(TREE[0], TREE[1], 16, 20);
  add({ id: 'markt/menge', kind: 'menge', at: [TREE[0], 1.4, TREE[1]], near: 14, reach: 78, level: market, drive: (q) => (q.hour > 10 && q.hour < 21.6 ? 1 : 0) });
  const grill = stalls.find((s) => s.kind === 'Bratwurst');
  if (grill) add({ id: 'markt/bratwurst', kind: 'bratfett', at: [grill.x, 1.2, grill.z], near: 5, reach: 26, level: hours(10, 21.3) });
  add({ id: 'bahnsteig/menge', kind: 'halle', at: [-12, 1.4, 44], near: 9, reach: 45, gain: 0.6, level: crowdLevel(-12, 44, 14, 12) });
  for (const h of houses) {
    if (h.role === 'gasthof') add({ id: 'gasthof', kind: 'menge', at: (_, out) => Object.assign(out, { x: h.x, y: h.y + 1.5, z: h.z, muffle: 0.55 }), near: 6, reach: 30, gain: 0.7, level: hours(17, 0.6) });
    if (h.role === 'schule') add({ id: 'schule', kind: 'stimmen', at: (_, out) => Object.assign(out, { x: h.x, y: h.y + 1.5, z: h.z, muffle: 0.4 }), near: 5, reach: 26, level: hours(8.2, 12.8), drive: () => 1, seed: 5 });
  }

  add(
    { id: 'werkstatt', kind: 'werkstatt', at: [-80, -3, 72], near: 15, reach: 78, drive: (q) => q.parcels.beltSpeed },
    { id: 'werkstatt/elfen', kind: 'stimmen', at: [-78, -2, 72], near: 11, reach: 48, drive: () => 1, seed: 2 },
    { id: 'ruine/feuer', kind: 'feuer', at: [RUIN.x, RUIN.y + 1, RUIN.z], near: 6, reach: 42 },
    { id: 'wald/west', kind: 'wald', at: [-84, 5, -10], near: 24, reach: 70, seed: 3 },
    { id: 'wald/nord', kind: 'wald', at: [-60, 4, -52], near: 18, reach: 55, seed: 8 },
    { id: 'gärten', kind: 'wald', at: [-6, 2, 71], near: 10, reach: 40, seed: 11, gain: 0.7, level: (q) => q.daylight },
    { id: 'berg/wind', kind: 'wald', at: [84, 38, -44], near: 14, reach: 60, seed: 14, gain: 0.9 },
    { id: 'seilbahn/tal', kind: 'seilbahn', at: [58, 3, 0.4], near: 6, reach: 36, quarter: 4 },
    { id: 'skilift', kind: 'seilbahn', at: [101.5, 2, -1], near: 6, reach: 38, quarter: 4, level: hours(8.2, 16.6) },
    { id: 'see/tief', kind: 'wal', at: (_, out) => Object.assign(out, { x: LAKE.x, y: -4, z: LAKE.z, muffle: 0.3 }), near: 20, reach: 105, level: (q) => q.events.deep },
    { id: 'ballon', kind: 'ballon', near: 9, reach: 74, at: (q, out) => void Object.assign(out, Events.balloon(q.hour)), level: (q) => Events.balloon(q.hour).on },
    { id: 'schlitten', kind: 'schlitten', near: 22, reach: 190, level: (q) => (q.events.t.schlitten! >= 0 ? 1 : 0), at: (q, out) => void Object.assign(out, Events.sleigh(Math.max(0, q.events.t.schlitten!) / Events.duration('schlitten'))) },
    { id: 'katze', kind: 'katze', at: [HALF_X + 13, 10, 19], near: 42, reach: 360, level: (q) => (q.events.t.katze! >= 0 ? 1 : 0) },
    { id: 'katze/auftritt', kind: 'katzengang', near: 42, reach: 420, level: (q) => (q.events.auftritt || versteckspiel(q)?.fund ? 1 : 0), at: (q, out) => {
      const a = q.events.auftritt;
      if (versteckspiel(q)) [out.x, out.y, out.z] = [HALF_X + 4, 12, 19];
      if (a) [out.x, out.y, out.z] = AUFTRITTE[a.was].kopf(a.t);
    } },
  );
  add(...schauspiele);
  // Der Fluss ist lang: Er klingt an drei Stellen
  [0.12, 0.5, 0.88].forEach((u, i) => {
    river.at(river.len * u, o);
    add({ id: `fluss${i}`, kind: 'wasser', at: [o.x, -0.5, o.z], near: 6, reach: 32, seed: i });
  });
  trafos.forEach((t) => add({ id: `trafo${t.q}`, kind: 'trafo', at: [t.x, 1, t.z], near: 3, reach: 17, quarter: t.q }));
  return list;
}

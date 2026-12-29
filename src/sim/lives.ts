/** Setzt die Bewohner einer Region in die Welt: Türen, Angebote, Figuren, Reparatur. Unbekannte Namen brechen mit Meldung ab. */
import { makeRng } from '../core/math.ts';
import type { DistrictId, Life, NodeName, RegionLife, RegionPlan, Repair, Ruf } from '../regions/contract.ts';
import { full, quarterOf } from '../world/compose.ts';
import { doorNode, houses, poi, walk, type House } from '../world/layout.ts';
import type { People, Person } from './people.ts';
import { HOME, hub, type Call, type Circle, type PlanStep } from './visit.ts';

/** So lange dauert eine Reparatur in Sekunden. */
const FIX = 6;

export function addLife(P: People, plan: RegionPlan | undefined, life: RegionLife): void {
  const { key } = life, V = P.visits, districts = Object.entries(life.districts) as [DistrictId, Life][];
  if (plan?.key !== key) throw new Error(`${key}: hat Bewohner, steht aber nicht in all-plans.ts`);
  const seed = [...key].reduce((s, c) => (s * 31 + c.charCodeAt(0)) >>> 0, 7);
  const circle: Circle = { region: key, self: makeRng(seed), visit: makeRng(seed + 1), meet: makeRng(seed + 2) };
  const house = (owner: string, k: string): House => {
    const h = houses.find((q) => q.key === `${key}/${k}`);
    if (!h) throw new Error(`${owner}: Haus „${k}“ gibt es in der Region nicht`);
    return h;
  };
  const node = (owner: string, name: NodeName): NodeName => {
    const id = [full(owner, name), full(key, name)].find((n) => poi[n] !== undefined);
    if (id === undefined) throw new Error(`${owner}: Wegpunkt „${name}“ gibt es weder hier noch bei der Region`);
    return id;
  };

  for (const [owner, l] of districts) {
    if (!plan.districts[owner]) throw new Error(`${owner}: dieses Areal gibt es in ${key} nicht`);
    for (const o of l.offers ?? []) {
      if (!o.id.startsWith(`${owner}:`)) throw new Error(`Angebot ${o.id}: Die Kennung beginnt mit „${owner}:“`);
      const door = o.inside === undefined ? null : house(owner, o.inside);
      if (door && !V.doors.has(door.key)) V.door(door.key, doorNode[door.id]!, door.door, door.ry, door);
      V.add({ ...o, node: [o.node].flat().map((n) => node(owner, n)), ...(door && { inside: door.key }) });
    }
  }

  let fixer: Person | null = null;
  // Erst jetzt, weil Pläne auch Angebote der Nachbarareale nennen
  for (const [owner, l] of districts)
    for (const q of l.people ?? []) {
      if (P.list.some((p) => p.name === q.name)) throw new Error(`${owner}: ${q.name} gibt es schon`);
      const home = house(owner, q.home);
      const reach = (n: number, what: string): void => {
        if (P.distance(doorNode[home.id]!, n) === Infinity) throw new Error(`${q.name}: kein Weg von „${home.name}“ zu ${what}`);
      };
      const day = q.day.map((s): PlanStep => {
        if ('at' in s) {
          if (s.at === HOME) return s;
          const at = node(owner, s.at);
          reach(poi[at]!, at);
          return { ...s, at };
        }
        if (typeof s.visit === 'string') {
          const r = V.rooms.get(s.visit);
          if (!r) throw new Error(`${q.name}: Angebot ${s.visit} gibt es nicht`);
          for (const n of r.nodes) reach(n, s.visit);
        }
        return s;
      });
      const p = P.add(q.name, q.coat, { circle, home, kind: q.kind ?? 'mensch', ...(q.hat !== undefined && { hat: q.hat }) });
      let call: Call | null = null;
      if (q.ruf) {
        if (life.repair?.who === q.name) throw new Error(`${q.name} kann nicht zugleich reparieren und gerufen werden`);
        const at = node(owner, q.ruf.node);
        reach(poi[at]!, at);
        call = einsatz(P, p, poi[at]!, q.ruf);
      }
      if (life.repair?.who === q.name) {
        const at = node(owner, life.repair.node);
        reach(poi[at]!, at);
        call = repair(P, p, quarterOf(key), poi[at]!, life.repair);
        fixer = p;
      }
      P.settle(p, day, call);
    }
  if (life.repair && !fixer) throw new Error(`${key}: ${life.repair.who} soll reparieren, wohnt hier aber nicht`);
  if (fixer) P.w.power.crew(quarterOf(key));
}

function einsatz(P: People, p: Person, node: number, r: Ruf): Call {
  return {
    due: () => r.wann(P.w),
    run: function* () {
      yield* P.goOut(p);
      p.hold = '';
      yield* P.walkTo(p, node);
      yield* r.tut(p, P.visits);
    },
  };
}
/** Lässt alles stehen, sobald das Viertel dunkel ist, und lebt erst weiter, wenn es wieder leuchtet. */
function repair(P: People, p: Person, q: number, node: number, r: Repair): Call {
  const { w } = P, way = [...(r.stand.via ?? []), r.stand.at], back = [...(r.stand.via ?? [])].reverse();
  return {
    due: () => w.power.failed[q]!,
    run: function* () {
      yield* P.goOut(p);
      p.hold = '';
      p.note = r.note;
      yield* P.walkTo(p, node);
      yield* P.line(p, way, p.pace);
      p.lift = hub(r.stand);
      yield* P.stay(p, FIX, r.stand.face, 'arbeit');
      p.lift = 0;
      w.power.repair(q);
      w.chronicle.log('strom', r.done, 4);
      yield* P.line(p, [...back, [walk[node]!.x, walk[node]!.z]], p.pace);
    },
  };
}

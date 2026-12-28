/** Setzt die Pläne der Regionen an die Stadt an: Häuser, Wege, Stege. Die Stadt steht dann schon und ändert sich nicht mehr. */
import { Path, meets, type XZ } from '../core/path.ts';
import { plans } from '../regions/all-plans.ts';
import type { Content, Deck, DistrictId, NodeName, RegionPlan } from '../regions/contract.ts';
import { network } from '../regions/network.ts';
import { QUARTERS } from './quarters.ts';
import { REGIONS, inSpan, regionAt, ring, ringGates, type RegionKey } from './table/index.ts';
import { heightAt } from './terrain.ts';
import { LINK_IN, LINK_OUT, TOWN_X, TOWN_Z, crossingDefs, doorNode, houses, inRect, poi, railMain, railTown, townFloorAt, townQuarterAt, walk, type House, type WalkLink, type WalkNode } from './town.ts';

/** Was beim Ansetzen wächst. Für die Welt sind das die Listen aus town.ts, für Prüfungen eigene. */
export type Base = { readonly houses: House[]; readonly walk: WalkNode[]; readonly poi: Record<NodeName, number>; readonly doorNode: number[]; readonly decks: Deck[] };
/** Weiter als das führt keine Haustür von selbst an einen Weg. */
const DOORSTEP = 15;

/** Stromviertel einer Region außerhalb der Stadt */
export const quarterOf = (key: RegionKey): number => QUARTERS.indexOf(REGIONS.find((r) => r.key === key)!.name as (typeof QUARTERS)[number]);
export function quarterAt(x: number, z: number): number {
  const key = regionAt(x, z);
  return key === 'stadt' ? townQuarterAt(x, z) : quarterOf(key);
}
/** Voller Name in `poi`. Die Stadt behält ihre schlichten Namen. */
export const full = (owner: string, name: NodeName): NodeName => (owner === 'stadt' ? name : `${owner}:${name}`);

/** So weit neben der Straßenmitte darf ein Fußweg das Gleis noch auf deren Übergang kreuzen. */
const BESIDE = 5;
const gates = [...crossingDefs, ...ringGates];
/** Wo ein Weg Gleise kreuzt, braucht er einen Übergang: `i` ist dessen Platz in `World.gates`. */
function crossed(pts: readonly XZ[]): WalkLink['crossings'] {
  const out: WalkLink['crossings'] = [];
  let s = 0;
  pts.slice(1).forEach((b, k) => {
    const a = pts[k]!, len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len) for (const track of [railMain, railTown, LINK_IN.path, LINK_OUT.path, ring]) for (const { sa, x, z } of meets(new Path([a, b], false, len), track)) {
      if (track === ring && inSpan(x, z)) continue;
      const i = gates.findIndex((g, n) => n >= crossingDefs.length === (track === ring) && Math.hypot(g.x - x, g.z - z) < BESIDE);
      if (i < 0) throw new Error(`Fußweg kreuzt bei ${x.toFixed(0)}, ${z.toFixed(0)} das Gleis ohne Übergang (ringGates in table/network.ts)`);
      out.push({ i, s: s + sa });
    }
    s += len;
  });
  return out.sort((p, q) => p.s - q.s);
}
function connect(to: Base, a: number, b: number, mid: readonly XZ[] = []): void {
  const A = to.walk[a]!, B = to.walk[b]!, pts: XZ[] = [[A.x, A.z], ...mid, [B.x, B.z]];
  const len = pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - pts[i]![0], p[1] - pts[i]![1]), 0);
  const link = (at: number, way: XZ[]): WalkLink => ({ to: at, len, pts: way, zebra: -1, crossings: crossed(way) });
  A.links.push(link(b, pts));
  B.links.push(link(a, [...pts].reverse()));
}

/** Setzt eine Region samt ihren Arealen an. Unbekannte und doppelte Namen brechen mit Meldung ab. */
export function addRegion(to: Base, plan: RegionPlan, height: (x: number, z: number) => number): void {
  const node = (owner: string, name: NodeName, [x, z]: XZ): number => {
    const id = full(owner, name);
    if (to.poi[id] !== undefined) throw new Error(`Wegpunkt doppelt: ${id}`);
    return (to.poi[id] = to.walk.push({ id: to.walk.length, x, z, links: [] }) - 1);
  };
  const own: (readonly [string, Content])[] = [[plan.key, plan], ...(Object.entries(plan.districts) as [DistrictId, Content][])];
  // Erst alle Punkte, dann die Verbindungen: Areale knüpfen an Tore der Region.
  for (const p of plan.plots) for (const [name, at] of Object.entries(p.gates)) node(plan.key, name, at);
  for (const [owner, c] of own) {
    for (const [name, at] of Object.entries(c.walk?.nodes ?? {})) node(owner, name, at);
    for (const h of c.houses ?? []) {
      const key = `${plan.key}/${h.key}`;
      if (to.houses.some((q) => q.key === key)) throw new Error(`Haus doppelt: ${key}`);
      const door: XZ = [h.x + Math.sin(h.ry) * (h.d / 2 + 0.3), h.z + Math.cos(h.ry) * (h.d / 2 + 0.3)], id = to.houses.length;
      let seed = 0;
      for (const ch of key) seed = (seed * 31 + ch.charCodeAt(0)) % 9973;
      to.houses.push({ x: h.x, z: h.z, ry: h.ry, w: h.w, d: h.d, floors: h.floors, style: h.style, hue: h.hue, roof: h.roof, gable: h.gable, role: h.role, name: h.name ?? '', key, id, door, y: height(h.x, h.z), quarter: quarterOf(plan.key), seed: seed / 9973, ...(h.shell === 'eigen' && { shell: 'eigen' as const }) });
      to.doorNode[id] = node(owner, `tür:${h.key}`, door);
    }
    to.decks.push(...(c.decks ?? []));
  }
  for (const [owner, c] of own) {
    const find = (name: NodeName): number => {
      const n = to.poi[full(owner, name)] ?? to.poi[full(plan.key, name)];
      if (n === undefined) throw new Error(`${owner}: Wegpunkt „${name}“ gibt es weder hier noch bei der Region`);
      return n;
    };
    for (const l of c.walk?.links ?? []) connect(to, find(l.a), find(l.b), l.mid);
    for (const h of c.houses ?? []) {
      const n = find(`tür:${h.key}`), at = to.walk[n]!;
      if (at.links.length) continue;
      let best = -1, near = DOORSTEP;
      for (const q of [...Object.keys(c.walk?.nodes ?? {}), ...plan.plots.flatMap((p) => Object.keys(p.gates))].map(find)) {
        const d = Math.hypot(to.walk[q]!.x - at.x, to.walk[q]!.z - at.z);
        if (d < near) [best, near] = [q, d];
      }
      if (best < 0) throw new Error(`${owner}: Haus „${h.key}“ hat keinen Weg in ${DOORSTEP} Einheiten`);
      connect(to, n, best);
    }
  }
}

export const decks: Deck[] = [];
{
  const to: Base = { houses, walk, poi, doorNode, decks };
  for (const p of Object.values(plans)) if (p.key !== 'stadt') addRegion(to, p, heightAt);
  // Die Stadt steht schon, nur ihre Areale dürfen noch Böden über dem Gelände nennen.
  for (const c of Object.values(plans.stadt!.districts)) decks.push(...(c.decks ?? []));
  for (const p of network.paths) {
    const a = poi[p.a], b = poi[p.b];
    // Fehlt eine Seite, steht ihre Region noch nicht in all-plans.ts.
    if (a !== undefined && b !== undefined) connect(to, a, b, p.mid);
  }
}
/** Decks nach Feldern: Jede Figur fragt in jedem Schritt nach dem Boden, und fast nirgends liegt ein Deck. */
const CELL = 8, fields = new Map<number, Deck[]>();
let filed = 0;
const fieldOf = (x: number, z: number): number => Math.floor(x / CELL) * 1024 + Math.floor(z / CELL);
/** Nachträgliche Decks (`addRegion`) kommen beim nächsten Fragen dazu. */
function file(): void {
  for (; filed < decks.length; filed++) {
    const d = decks[filed]!, { x, z, w, d: deep } = d.area, r = Math.hypot(w, deep) / 2;
    for (let a = Math.floor((x - r) / CELL); a <= Math.floor((x + r) / CELL); a++)
      for (let b = Math.floor((z - r) / CELL); b <= Math.floor((z + r) / CELL); b++) {
        const k = fieldOf(a * CELL, b * CELL), l = fields.get(k);
        if (l) l.push(d);
        else fields.set(k, [d]);
      }
  }
}
/** Begehbare Höhe: Gelände, Brücke, Eis oder Steg. */
export function floorAt(x: number, z: number): number {
  if (filed < decks.length) file();
  for (const d of fields.get(fieldOf(x, z)) ?? []) if (inRect(d.area, x, z)) return d.height(x, z);
  return Math.abs(x) <= TOWN_X && Math.abs(z) <= TOWN_Z ? townFloorAt(x, z) : heightAt(x, z);
}

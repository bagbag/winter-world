/** Eine kleine erfundene Gegend mit vier Leuten, gemeinsam für lives.test.ts und lives-plan.test.ts. */
import './nur-stadt.ts';
import type { Life, RegionLife, RegionPlan } from '../src/regions/contract.ts';
import { HOME } from '../src/sim/visit.ts';
import type { World } from '../src/sim/world.ts';

const shell = { ry: 0, w: 4, d: 4, floors: 1, style: 'holz', hue: 0, roof: 0, gable: true, role: 'wohn' } as const;
export const plan: RegionPlan = {
  key: 'harzmeer', places: [],
  plots: [{ id: 'harzmeer/probe', name: 'Probe', ground: [], gates: { kai: [10, 97] }, power: 'Harzmeer', offers: [], budget: { triangles: 1, near: 1, moving: 1, calls: 1, lamps: 1, people: 1, ms: 1 } }],
  districts: { 'harzmeer/probe': {
    places: [], houses: [{ ...shell, key: 'krug', x: 10, z: 92, name: 'Probekrug' }, { ...shell, key: 'kate', x: 22, z: 92, name: 'Probekate' }],
    walk: { nodes: { platz: [16, 98], insel: [40, 120] }, links: [{ a: 'kai', b: 'platz' }, { a: 'platz', b: 'tür:kate' }] },
  } },
};
export const FIX = [18, 100] as const;
export const probe: Life = {
  people: [
    { name: 'Probe-Ohm', home: 'kate', coat: 0.1, day: [{ hour: 6, text: 'steht auf', at: HOME }, { hour: 8, text: 'geht herum', visit: ['sitzen', 'essen'] }, { hour: 21, text: 'schläft', at: HOME, asleep: true }] },
    { name: 'Probe-Eda', home: 'krug', coat: 0.4, day: [{ hour: 7, text: 'steht am Kai', at: 'kai' }, { hour: 11, text: 'geht herum', visit: ['sitzen', 'essen'] }, { hour: 22, text: 'schläft', at: HOME, asleep: true }] },
    { name: 'Probe-Uwe', home: 'krug', kind: 'kind', coat: 0.8, day: [{ hour: 7, text: 'geht herum', visit: ['sitzen', 'essen'] }, { hour: 20, text: 'schläft', at: HOME, asleep: true }] },
    { name: 'Probe-Isa', home: 'kate', coat: 0.6, day: [{ hour: 5, text: 'sägt', visit: 'harzmeer/probe:werkbank' }, { hour: 20, text: 'schläft', at: HOME, asleep: true }] },
  ],
  offers: [
    { id: 'harzmeer/probe:bank', kind: 'sitzen', node: 'platz', room: [{ at: [15, 99], face: [15, 104] }, { at: [15.8, 99], face: [15.8, 104] }], stay: [10, 30], notes: ['ruht'] },
    { id: 'harzmeer/probe:stube', kind: 'essen', node: 'tür:krug', inside: 'krug', room: 4, stay: [10, 30], notes: ['isst'] },
    { id: 'harzmeer/probe:werkbank', kind: 'helfen', node: 'kai', room: [{ at: [8, 98], face: [8, 90] }], stay: [900, 900], roofed: true, appeal: () => 0, notes: ['sägt'] },
  ],
};
export const life: RegionLife = { key: 'harzmeer', repair: { who: 'Probe-Ohm', node: 'platz', stand: { at: FIX, face: [18, 104] }, note: 'flickt', done: 'Probe-Ohm hat es geflickt.' }, districts: { 'harzmeer/probe': probe } };
export const only = (l: Life, repair?: RegionLife['repair']): RegionLife => ({ key: 'harzmeer', ...(repair && { repair }), districts: { 'harzmeer/probe': l } });
export const until = (w: World, day: number, hour: number, each?: () => void): void => {
  for (let i = 0; w.day * 24 + w.hour < day * 24 + hour; i++) {
    w.step(1 / 30);
    if (i % 30 === 0) each?.();
  }
};

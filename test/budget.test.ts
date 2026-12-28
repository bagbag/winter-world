import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Budget } from '../src/regions/contract.ts';
import { naehte } from '../src/regions/naehte/alle.ts';
import { measure, plans, plots, quarterOf, QUARTERS, regions } from './aufbau.ts';

function check(id: string, m: ReturnType<typeof measure>, { triangles, near, moving }: Budget): string {
  const sum = Math.round(m.fixed + m.near + m.own);
  const text = `${id}: fest ${sum} von ${triangles}, davon nah ${Math.round(m.near)} von ${near}, bewegt ${Math.round(m.moving)} von ${moving}`;
  assert.ok(sum + m.moving > 0, 'nichts gezählt');
  assert.ok(sum <= triangles && m.near <= near && m.moving <= moving, text);
  return text;
}

for (const plot of plots) test(`${plot.name} (${plot.id}) hält sein Budget`, (t) => {
  t.diagnostic(check(plot.id, measure(plot.id, regions.get(plot.id.split('/')[0]!)!.districts[plot.id]!, QUARTERS.indexOf(plot.power)), plot.budget));
});

for (const n of naehte) test(`Die Naht ${n.id} hält ihr Budget`, (t) => {
  const m = measure(n.id, n.scene, quarterOf(n.zwischen[0])), far = Math.round(m.fixed + m.own), most = n.budget.triangles - n.budget.near;
  const text = `${check(n.id, m, n.budget)}, fern ${far} von ${most}, Lampen ${m.lamps} von ${n.budget.lamps}`;
  t.diagnostic(text);
  assert.ok(far <= most && m.lamps <= n.budget.lamps, text);
});

for (const { key, budget } of plans) if (budget) test(`Was ${key} zwischen seinen Arealen baut, hält sein Budget`, (t) => {
  // Der Ring führt durch die Region: Was nicht nah heißt, sieht man auf einmal.
  const m = measure(key, regions.get(key)!, quarterOf(key)), far = Math.round(m.fixed + m.own), most = budget.triangles - budget.near;
  const text = `${check(key, m, budget)}, fern ${far} von ${most}, Lampen ${m.lamps} von ${budget.lamps}`;
  t.diagnostic(text);
  assert.ok(far <= most && m.lamps <= budget.lamps, text);
  // Was nicht nah ist, zeichnet auch das Fernbild. Es darf nicht wachsen, nur weil nah noch Platz ist.
  assert.ok(m.fixed + m.own <= budget.triangles - budget.near, `${text}, fern ${Math.round(m.fixed + m.own)} von ${budget.triangles - budget.near}`);
});

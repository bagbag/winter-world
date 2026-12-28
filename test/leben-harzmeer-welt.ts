import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { RegionPlan } from '../src/regions/contract.ts';

// Die Region steht in den Listen, bevor die Welt daraus entsteht, also mit allen Wegen, auch dem zur Stadt.
const { plans } = await import('../src/regions/all-plans.ts');
const { lives } = await import('../src/regions/all-lives.ts');
const { plan } = await import('../src/regions/harzmeer/plan.ts');
const { life } = await import('../src/regions/harzmeer/life.ts');
Object.assign(plans, { harzmeer: plan });
Object.assign(lives, { harzmeer: life });
const { World } = await import('../src/sim/world.ts');
const { inRect } = await import('../src/world/layout.ts');
const { CAB, CRANE } = await import('../src/regions/harzmeer/hafen/masse.ts');
const { SHIFTS, craneRuns } = await import('../src/regions/harzmeer/hafen/dienst.ts');
const { GALLERY_Y, TOWER } = await import('../src/regions/harzmeer/leuchtturm/masse.ts');
const { sandwinde } = await import('../src/regions/harzmeer/zustand.ts');
const { leuchtturm } = await import('../src/sim/stories/leuchtturm.ts');
type W = InstanceType<typeof World>;
/** Eine Welt, in der der Turm schon leuchtet. Bis dahin putzt Quast nur. */
export const world = (): W => {
  const w = new World();
  w.stories.load({ [leuchtturm.id]: { state: 'leuchtet', since: 0, facts: {}, beats: [] } });
  return w;
};

const { FLOTTE } = await import('../src/regions/harzmeer/flotte.ts');
/** Im Boot, das dort ist, wo es der Uhr nach sein muss */
export const unterwegs = (w: W, p: { x: number; z: number }): boolean => FLOTTE.some(({ linie, lang }) => { const f = linie.stand(w.hour); return Math.hypot(p.x - f.x, p.z - f.z) < lang / 2 + 0.3; });

export const until = (w: W, day: number, hour: number, each?: () => void): void => {
  for (let i = 0; w.day * 24 + w.hour < day * 24 + hour; i++) {
    w.step(1 / 30);
    if (i % 15 === 0) each?.();
  }
};
export const own = (w: W) => w.people.list.filter((p) => p.circle.region === 'harzmeer');
export const who = (w: W, name: string) => own(w).find((p) => p.name.endsWith(name))!;

const solid = [plan, ...Object.values((plan as RegionPlan).districts)].flatMap((c) => c.blocks ?? []).filter((b) => b.solid);
/** Diese drei arbeiten in einem Bauwerk: Führerhaus, Imbiss, Turm. */
const INSIDE = /Kranich|Sprotte|Quast/;
/** Durch die Tür des Turms geht auch Prise. */
const atDoor = (x: number, z: number): boolean => Math.abs(x - TOWER[0]) < 0.6 && z > TOWER[2] + 3;

const offers = Object.values(life.districts).flatMap((l) => l?.offers ?? []);
const SEATED = /:(stammtisch|wartebank|pause|kran)$/;
/** Wirklich am Platz, nicht nur unterwegs dorthin oder beim Plaudern am Wegrand. Mit dem Banknachbarn plaudert man am Platz. */
const present = (w: W, p: ReturnType<typeof own>[number]): boolean => {
  const aim = p.aim;
  if (!aim || (p.scene && p.scene.kind !== 'nachbarn') || p.pose === 'geh' || (SEATED.test(aim) && p.pose !== 'sitz')) return false;
  const room = offers.find((o) => o.id === aim)?.room;
  return !Array.isArray(room) || aim.endsWith(':kran') || room.some((s) => Math.hypot(s.at[0] - p.x, s.at[1] - p.z) < 1.2) || unterwegs(w, p);
};

/** Von Mitternacht bis Mitternacht: Wer war wo, und stand jemand, wo keiner stehen kann? */
function day(w: W, d: number): Map<string, number> {
  const seen = new Map<string, number>(), wrong = new Set<string>();
  const tick = (k: string): void => void seen.set(k, (seen.get(k) ?? 0) + 1);
  w.weather.auto = false;
  let turned = sandwinde(w).t, cranked = false;
  until(w, d, 23.9, () => {
    const t = sandwinde(w).t, now = w.people.visits.at('harzmeer/leuchtturm:winde').length > 0;
    if (t !== turned) {
      tick('Winde läuft');
      if (!now && !cranked) wrong.add('Die Winde dreht sich ohne Prise');
    }
    turned = t;
    cranked = now;
    const bench: string[] = [];
    for (const p of own(w)) {
      if (!p.visible || p.alpha < 0.9) continue;
      const at = `${p.name} bei ${p.x.toFixed(1)}, ${p.z.toFixed(1)} um ${w.hour.toFixed(0)} Uhr`;
      if (!INSIDE.test(p.name) && !atDoor(p.x, p.z) && solid.some((b) => inRect(b, p.x, p.z, 0.05))) wrong.add(`${at}: steckt in einem Bau`);
      if (p.y < -5.95 && !unterwegs(w, p)) wrong.add(`${at}: steht unter Wasser`);
      if (present(w, p)) tick(`${p.name} ${p.aim}`);
      if (p.aim === 'harzmeer/hafen:wartebank' && p.pose === 'sitz') bench.push(p.name);
      if (p.aim === 'harzmeer/hafen:kran' && p.pose === 'sitz') {
        const c = Math.cos(p.goal), s = Math.sin(p.goal);
        if (Math.hypot(p.x - CRANE[0] - CAB[0] * c - CAB[2] * s, p.z - CRANE[2] + CAB[0] * s - CAB[2] * c) > 0.01) wrong.add(`${at}: sitzt neben dem Führerhaus`);
      }
      if (p.name.endsWith('Quast') && p.y > TOWER[1] + GALLERY_Y - 0.2) tick('Galerie');
      if (p.name.endsWith('Quast') && p.pose === 'wink' && w.people.visits.at('harzmeer/hafen:turmgruß').length) tick('Gruß');
    }
    const table = own(w).filter((p) => p.aim === 'harzmeer/hafen:stammtisch' && present(w, p));
    if (table.length === 2) tick('Mittag zu zweit');
    if (craneRuns(w)) {
      tick('Kran läuft');
      const k = who(w, 'Kranich');
      if (k.pose !== 'sitz' || !k.visible || k.y < CRANE[1] + 3) wrong.add('Der Kran dreht ohne Kranführerin');
    }
    if (bench.length > 1) wrong.add('Ebbe und Flut sitzen zugleich auf der Bank');
  });
  assert.deepEqual([...wrong], []);
  return seen;
}

/** Ein ganzer Hafentag ab `start` Uhr. Zwei verschiedene laufen in zwei Dateien, sonst reicht die Frist von 10 Sekunden nicht. */
export const harbourDay = (start: number): Promise<void> => test(`Harzmeer ab ${start} Uhr: Jeder kommt an seinen Platz, und niemand steckt in Wand oder Wasser`, () => {
  const w = world();
  w.hour = start;
  until(w, w.day, start + 0.5);
  const seen = day(w, w.day), spent = (name: string, offer: string): number => [...seen].find(([k]) => k.includes(name) && k.endsWith(`:${offer}`))?.[1] ?? 0;
  for (const [name, offer] of [['Poller', 'aufsicht'], ['Poller', 'stammtisch'], ['Swantje', 'nussschale'], ['Swantje', 'stammtisch'], ['Swantje', 'turmgruß'], ['Ebbe', 'morgenfahrt'], ['Flut', 'abendfahrt'], ['Fiete', 'schiffsjunge'], ['Kranich', 'kran'], ['Hinnerk', 'stapel-links'], ['Jannes', 'stapel-rechts'], ['Jannes', 'pause'], ['Fiete', 'hüpfen'], ['Sprotte', 'ausschank'], ['Ebbe', 'wartebank'], ['Flut', 'wartebank'], ['Quast', 'wache'], ['Prise', 'winde'], ['Prise', 'haufen'], ['Prise', 'steg']] as const)
    if (!(start && offer === 'morgenfahrt')) assert.ok(spent(name, offer) > 20, `${name} war kaum bei „${offer}“ (${spent(name, offer)}), Start ${start} Uhr`);
  assert.ok((seen.get('Mittag zu zweit') ?? 0) > 30, `Poller und Swantje essen kaum zusammen (${seen.get('Mittag zu zweit')})`);
  // Ein Schlag alle halbe Sekunde, eine Stunde hat 27,5 Sekunden.
  assert.ok(seen.get('Kran läuft')! > SHIFTS.reduce((n, [a, b]) => n + b - Math.max(a, start + 0.5), 0) * 55 * 0.9, `Der Kran steht zu oft (${seen.get('Kran läuft')})`);
  assert.ok(seen.get('Winde läuft')! > 200, `Die Winde steht zu oft (${seen.get('Winde läuft')})`);
  assert.ok(seen.get('Galerie')! > 200, 'Quast wacht auf der Galerie');
  assert.ok(seen.get('Gruß')! > 5, 'Abends winken Quast und Swantje zur selben Zeit');
  assert.ok(own(w).filter((p) => !/Quast|Prise/.test(p.name)).every((p) => unterwegs(w, p) || (p.x < 101 && p.z > 75 && p.z < 94)), 'niemand geht ans falsche Ufer, das Maßband endet bei 100');
});

import * as THREE from 'three';
import { damp } from '../../../core/math.ts';
import type { World } from '../../../sim/world.ts';
import { Geo } from '../../../view/geo.ts';
import { matStatic } from '../../../view/material.ts';
import { Props } from '../../../view/props.ts';
import type { Scene } from '../../contract.ts';
import type { Model, Part, V3 } from '../../model.ts';
import { place, type Placed } from '../../place.ts';
import { gruss } from './gruss.ts';
import { STROKE, TALLY_MAX, boards, flapBoard, glassMaterial, kiosk, luggageRoof, piles, placement, platform, rooms, station, tally, timetable, trolley } from './index.ts';

/** Bis hierher lohnen Zeiger der Dienststube, Türen, Zeitungsbündel und Klapptafeln. */
const NEAR = 120;
const STRIPE = { personen: '#2f7a4c', schienenbus: '#c8302a', güter: '#3f78b8' } as const;
const at = (key: string): readonly [V3, number] => {
  const p = placement.find((q) => q.key === key)!;
  return [[p.x, p.y, p.z], p.ry];
};
/** Der Päckchenzug nimmt niemanden mit und steht deshalb nicht auf der Tafel. */
const arrivals = (w: World) => w.rail.trains.filter((t) => t.kind !== 'güter').map((t) => ({ name: t.name, eta: w.rail.eta(t), stripe: STRIPE[t.kind as keyof typeof STRIPE] }));
const halted = (w: World) => w.rail.trains.some((t) => t.stop === 'bahnhof' && (t.state === 'hält' || t.state === 'abfahrbereit'));

/** Der Bahnhof am Tisch */
export const scene: Scene = {
  build: (site) => {
    const far = new THREE.Group(), near = new THREE.Group();
    /** Bewegte Teile, gebündelt zu je einem Zeichenaufruf für fern und nah */
    const moving: { name: string; draw: Part['draw']; o: THREE.Object3D; far: boolean }[] = [];
    const roots: THREE.Group[] = [];
    /** `visible` nennt Teile, die auch aus der Ferne in Bewegung bleiben. */
    const put = <S>(model: Model<S>, key: string, visible: (part: string) => boolean = () => false): Placed<S> => {
      const [pos, ry] = at(key), p = place(site, model, pos, ry);
      for (const { name, draw } of model.parts) moving.push({ name: `${key}/${name}`, draw, o: p.parts.get(name)!, far: visible(name) });
      roots.push(p.group);
      return p;
    };
    // Das Haus baut seine Räume einzeln auf, sonst ruckelt es beim Näherkommen.
    const [home] = at('gebäude');
    const house = put({ ...station, detail: () => {} }, 'gebäude', (n) => n.startsWith('uhr/') || n === 'fahne');
    for (const r of rooms) site.near(home[0] + r.x, home[2], (g) => g.at(...home, 0, () => r.draw(g)));
    const [greeting, ...names] = platform.signs;
    put({ ...platform, signs: names }, 'bahnsteig');
    const [deck] = at('bahnsteig');
    const banner = site.sign({ ...greeting!, text: gruss.text, at: [deck[0] + greeting!.at[0], deck[1] + greeting!.at[1], deck[2] + greeting!.at[2]] });
    const shop = put(kiosk, 'kiosk');
    put(luggageRoof, 'gepäckdach');
    put(trolley, 'wagen').pose({});
    piles.forEach((p, i) => put(p, `stapel/${i + 1}`));

    const g = new Geo();
    g.q = site.q;
    for (const p of placement) if (p.model.glass) g.at(p.x, p.y, p.z, p.ry, () => p.model.glass!(g));
    const panes = g.mesh(glassMaterial(), false);
    panes.renderOrder = 3;
    far.add(panes);

    const [inside, outside] = boards.map((b) => {
      const f = flapBoard(b);
      f.position.set(b.at[0], b.at[1], b.at[2]);
      near.add(f);
      return f;
    });
    const chalk = new Geo();
    chalk.q = site.q;
    chalk.at(...home, 0, () => tally(chalk));
    const strokes = chalk.mesh(matStatic, false);
    near.add(strokes);
    const bundle = (list: typeof moving) => {
      const props = new Props(Object.fromEntries(list.map((m) => [m.name, m.draw])), list.length, 0, site.q);
      return { mesh: props.mesh, draw: () => {
        props.begin();
        for (const m of list) if (m.o.visible) props.put(m.name, m.o.matrixWorld);
        props.end();
      } };
    };
    const always = bundle(moving.filter((m) => m.far)), close = bundle(moving.filter((m) => !m.far));
    far.add(always.mesh);
    near.add(close.mesh);
    let text = gruss.text, open = 0;
    return {
      group: far,
      detail: { group: near, until: NEAR },
      update: (w, dt, eye) => {
        if (gruss.text !== text) banner.write((text = gruss.text));
        open = damp(open, halted(w) ? 1 : 0, 2.5, dt);
        house.pose({ hour: w.hour, time: w.time, south: open, north: open * 0.6, wind: 0.5 + Math.sin(w.time * 0.7) * w.weather.wind * 0.4 });
        const nearby = eye.distance <= NEAR;
        // Frühmorgens liegen die Bündel des Tischrand-Boten vor dem Kiosk, bis zum Mittag sind sie verkauft.
        if (nearby) shop.pose({ bundles: w.hour < 5 ? 0 : w.hour < 8 ? 4 : w.hour < 10 ? 3 : w.hour < 12 ? 2 : 1 });
        for (const r of roots) r.updateMatrixWorld();
        always.draw();
        if (!nearby) return;
        close.draw();
        const misses = w.people.misses;
        strokes.geometry.setDrawRange(0, (misses && ((misses - 1) % TALLY_MAX) + 1) * STROKE);
        const all = timetable(arrivals(w), misses, boards[0]!.cols), rows = all.text.split('\n'), last = rows.length - 1;
        inside!.write(all.text, all.stripes);
        outside!.write(`${rows[0]}\n${rows[last]}`, [all.stripes[0], all.stripes[last]]);
        for (const f of [inside!, outside!]) f.tick(w.time);
      },
    };
  },
};

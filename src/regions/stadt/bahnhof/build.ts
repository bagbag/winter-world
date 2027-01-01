import * as THREE from 'three';
import { damp } from '../../../core/math.ts';
import { BIRDS, type Bird } from '../../../sim/flock.ts';
import type { World } from '../../../sim/world.ts';
import { Geo } from '../../../view/geo.ts';
import { matStatic } from '../../../view/material.ts';
import type { Beast } from '../../../view/folk/beasts.ts';
import type { Draw, Scene } from '../../contract.ts';
import type { Model, V3 } from '../../model.ts';
import { place, type Placed } from '../../place.ts';
import { stellhebel } from './stellhebel.ts';
import { gruss, grussText } from './gruss.ts';
import { STROKE, TALLY_MAX, boards, flapBoard, glassMaterial, innenbau, kiosk, kioskHaut, kioskLicht, kioskWaren, lights, luggageRoof, piles, placement, platform, rooms, station, tally, timetable, trolley } from './index.ts';

/** Bis hierher lohnen Zeitungsbündel, Strichliste und Klapptafeln. */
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
    const put = <S>(model: Model<S>, key: string): Placed<S> => place(site, model, ...at(key));
    // Das Haus baut seine Räume einzeln auf, sonst ruckelt es beim Näherkommen.
    const [home] = at('gebäude');
    const house = put({ ...station, detail: () => {} }, 'gebäude');
    const stuben = site.interior(lights.map((l) => ({ ...l, at: home }))), here = (draw: Draw): Draw => (g) => g.at(...home, 0, () => draw(g));
    stuben(here(innenbau))(site.g);
    for (const r of rooms) site.near(home[0] + r.x, home[2], r.inside ? stuben(here(r.draw)) : here(r.draw));
    const [greeting, ...names] = platform.signs;
    put({ ...platform, signs: names }, 'bahnsteig');
    const [deck] = at('bahnsteig');
    const banner = site.sign({ ...greeting!, text: grussText, wechselt: true, at: [deck[0] + greeting!.at[0], deck[1] + greeting!.at[1], deck[2] + greeting!.at[2]] });
    const shop = put(kiosk, 'kiosk'), [laden, ry] = at('kiosk'), imLaden = site.interior({ ...kioskLicht, at: laden, ry }), dort = (draw: Draw): Draw => imLaden((g) => g.at(...laden, ry, () => draw(g)));
    dort(kioskHaut)(site.g);
    site.near(laden[0], laden[2], dort(kioskWaren));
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
    stuben(here(tally))(chalk);
    const strokes = chalk.mesh(matStatic, false);
    near.add(strokes);
    let text = gruss.text, open = 0;
    // Der Schwarm wohnt am Bahnhof und zieht von hier über das ganze Land.
    const birds = Array.from({ length: BIRDS }, (_, i): Beast => ({ kind: 'vogel', x: 0, y: 0, z: 0, heading: 0, pose: 'steh', alpha: 1, size: 1.8, seed: i / BIRDS, coat: [0xc8452f, 0xd9a13a, 0x4d7f9c][i % 3]! }));
    const b: Bird = { x: 0, y: 0, z: 0, heading: 0, flying: false, over: false, way: 0 };
    const stell = stellhebel(site);
    return {
      group: far,
      beasts: [...birds, ...stell.vögel],
      detail: { group: near, until: NEAR },
      update: (w, dt, eye) => {
        stell.update(w, eye.calm);
        birds.forEach((o, i) => {
          w.flock.at(i, b);
          Object.assign(o, { x: b.x, y: b.y, z: b.z, heading: b.heading, over: b.over, pose: b.flying ? 'flieg' : 'steh' });
          // Ruhige Bewegung: Sie verschwinden am alten Platz und tauchen am neuen auf.
          o.alpha = eye.calm && b.flying ? Math.max(0, 1 - b.way * 40, b.way * 40 - 39) : 1;
        });
        if (gruss.text !== text) (text = gruss.text), banner.write(grussText);
        open = damp(open, halted(w) ? 1 : 0, 2.5, dt);
        house.pose({ hour: w.hour, time: w.time, south: open, north: open * 0.6, wind: 0.5 + Math.sin(w.time * 0.7) * w.weather.wind * 0.4 });
        const nearby = eye.distance <= NEAR;
        // Frühmorgens liegen die Bündel des Tischrand-Boten vor dem Kiosk, bis zum Mittag sind sie verkauft.
        if (nearby) shop.pose({ bundles: w.hour < 5 ? 0 : w.hour < 8 ? 4 : w.hour < 10 ? 3 : w.hour < 12 ? 2 : 1 });
        if (!nearby) return;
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

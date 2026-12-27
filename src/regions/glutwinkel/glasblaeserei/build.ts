import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Folk } from '../../../view/folk/folk.ts';
import { Geo } from '../../../view/geo.ts';
import type { Lamp } from '../../../view/lightmap.ts';
import { heightAt } from '../../../world/layout.ts';
import type { Draw, Scene, Sight, Site } from '../../contract.ts';
import { setPose } from '../../model.ts';
import { before, dusk, facing, place, type Placed as Put } from '../../place.ts';
import { toTable, type Lage } from '../lage.ts';
import { glasKlar, glasSilber } from './glas.ts';
import { LATERNEN, PIVOT, areal, aussen, blasgang, innen, kugelallee, zweiteWahl, type Placed } from './index.ts';
import type { GlassModel, Stack } from './kit.ts';
import { stateOf } from './zustand.ts';

/** Bis hierher lohnen Regal, Pfeife und Drehteller. */
const NEAR = 150;

/** Glas hat ein eigenes Material und läuft deshalb nicht über den Kern. */
function glass(site: Site, material: THREE.Material, draw: Draw, cast = true): THREE.Mesh {
  const g = new Geo();
  g.q = site.q;
  draw(g);
  return g.mesh(material, cast);
}
/** Gezählter Vorrat: ein Netz, gezeichnet werden die ersten `count` Stück. */
function stack<S>(site: Site, s: Stack<S>): { readonly mesh: THREE.Mesh; show(state: S): void } {
  const ends = [0], each = Array.from({ length: s.size }, (_, i) => {
    const g = new Geo();
    g.q = site.q;
    s.each(g, i);
    const b = g.build();
    ends.push(ends[i]! + b.getAttribute('position').count);
    return b;
  });
  const mesh = new THREE.Mesh(mergeGeometries(each), glasSilber);
  for (const b of each) b.dispose();
  mesh.castShadow = mesh.receiveShadow = true;
  return { mesh, show: (state) => {
    const n = Math.min(s.size, Math.max(0, Math.floor(s.count(state))));
    mesh.visible = n > 0;
    mesh.geometry.setDrawRange(0, ends[n]!);
  } };
}

type Standing<S> = { readonly lamps: readonly Lamp[]; update(state: S): void };
/** Setzt ein Bauwerk mit Glas auf den Tisch. `ohneNetz` nennt die Lampen, in denen Feuer brennt. */
function put<S>(site: Site, far: THREE.Group, near: THREE.Group, { model, at }: Placed<S>, ohneNetz: (i: number) => boolean, sight?: Sight): Standing<S> {
  const paints = model.stacks.filter((s) => s.skin === 'lack'), silver = model.stacks.filter((s) => s.skin === 'glas');
  const placed: Put<S> = place(site, { ...model, parts: model.parts.filter((p) => !model.skins[p.name]), lamps: [] }, [at.x, at.y, at.z], at.ry, dusk, sight);
  const frame = facing(at.x, at.y, at.z, at.ry), inNear = new THREE.Group(), inFar = new THREE.Group();
  inNear.applyMatrix4(frame);
  inFar.applyMatrix4(frame);
  near.add(inNear);
  far.add(inFar);
  const heat = { value: 0 };
  const blown = model.parts.filter((p) => model.skins[p.name]).map((part) => {
    const hot = model.skins[part.name] === 'heiss', mesh = glass(site, hot ? glasKlar(heat) : glasSilber, part.draw);
    // Durchsichtiges nach dem Festen, das heiße Glas zuletzt
    if (hot) mesh.renderOrder = 2;
    inNear.add(mesh);
    return { part, mesh };
  });
  const stacks = silver.map((s) => {
    const one = stack(site, s);
    (s.near ? inNear : inFar).add(one.mesh);
    return one;
  });
  // Farbe auf der Kugel: ein Teil je Pinselstrich, das der Kern mitzeichnet
  const strokes = paints.flatMap((s) => Array.from({ length: s.size }, (_, i) => {
    const o = site.part((g) => s.each(g, i), sight);
    placed.group.add(o);
    return { o, s, i };
  }));
  const lamps = model.lamps.map((l, i) => {
    const [x, z] = toTable(at, l.x, l.z);
    return site.lamp({ x, z, r: l.r, color: l.color, power: l.power, ...(ohneNetz(i) && { q: -1 }) });
  });
  return {
    lamps,
    update: (state) => {
      placed.pose(state);
      const poses = model.pose(state);
      for (const b of blown) setPose(b.mesh, b.part, poses[b.part.name]);
      for (const s of stacks) s.show(state);
      for (const { o, s, i } of strokes) o.visible = i < s.count(state);
      heat.value = model.heat(state);
    },
  };
}
const within = (g: Geo, { x, y, z, ry }: Lage, draw: Draw): void => g.at(x, y, z, ry, () => draw(g));

/** Glasbläserei, Kugelallee und Eierkarton am Tisch */
export const scene: Scene = {
  build: (site) => {
    const far = new THREE.Group(), near = new THREE.Group(), { blaeserei, karton } = areal, home = blaeserei.at, foot = [home.x, home.y, home.z] as const;
    // Zum Ring hin steigt der Boden ein wenig: Jede Laterne steht auf ihrer eigenen Höhe.
    const { at } = areal.allee, allee = { at, model: kugelallee((x, z) => heightAt(...toTable(at, x, z)) - at.y) };
    const front: Sight = { seen: before(foot, home.ry) };
    // Werkstatt und Vorplatz einzeln: Beides zusammen wäre ein zu großes Häppchen, und die Werkstatt sieht man nur von vorn.
    const shop = put(site, far, near, { ...blaeserei, model: { ...blaeserei.model, detail: () => {} } }, (i) => i !== 2, front);
    site.near(home.x, home.z, (g) => within(g, home, innen), front);
    site.near(home.x, home.z, (g) => within(g, home, aussen));
    const lanterns = put(site, far, near, allee, () => true), store = put(site, far, near, karton, () => false);

    const models: readonly { readonly model: Pick<GlassModel<never>, 'glass'>; readonly at: Lage }[] = [blaeserei, allee];
    far.add(glass(site, glasSilber, (g) => models.forEach((p) => within(g, p.at, p.model.glass))));
    near.add(glass(site, glasSilber, (g) => within(g, home, zweiteWahl)));
    const clear = glass(site, glasKlar(), (g) => within(g, home, blaeserei.model.clear), false);
    clear.renderOrder = 1;
    near.add(clear);

    // Die Pfeife bläst nicht von allein. Bis die Simulation Perle schickt, steht sie nur im Bild.
    const [px, pz] = toTable(home, PIVOT[0], PIVOT[2]);
    const perle: Folk = { x: px, y: home.y + 0.2, z: pz, heading: 0, phase: 0, size: 1, coat: 0.6, hat: 0.4, pose: 'steh', hold: '', carry: false, alpha: 0, name: 'Perle' };
    const power = allee.model.lamps.map((l) => l.power);
    return {
      group: far, detail: { group: near, until: NEAR, ...front }, figures: [perle],
      update: (w) => {
        const now = stateOf(w), { gang } = now.blaeserei;
        shop.update(now.blaeserei);
        lanterns.update(now.allee);
        store.update(now.karton);
        for (let i = 0; i < LATERNEN; i++) lanterns.lamps[i]!.power = i < now.allee.brennen ? power[i]! : 0;
        perle.alpha = gang === null ? 0 : 1;
        if (gang === null) return;
        perle.heading = home.ry + Math.PI / 2 + blasgang(gang).turn;
        perle.pose = gang > 0.25 && gang < 0.64 ? 'bläst' : 'arbeit';
      },
    };
  },
};

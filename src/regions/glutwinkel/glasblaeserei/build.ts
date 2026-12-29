import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp } from '../../../core/math.ts';
import { Geo } from '../../../view/geo.ts';
import type { Lamp } from '../../../view/lightmap.ts';
import { heightAt } from '../../../world/layout.ts';
import type { Draw, Scene, Sight, Site } from '../../contract.ts';
import { setPose } from '../../model.ts';
import { before, dusk, facing, place, type Placed as Put } from '../../place.ts';
import { ALLEE, SCHACHTEL, SECHSERPACK, toLocal, toTable, type Lage } from '../lage.ts';
import { PIVOT } from './gang.ts';
import { glasKlar, glasSilber, glutloch } from './glas.ts';
import { leiter, schachtel, sechserpack } from './haeuser.ts';
import { GLUTLOCH, LATERNEN, areal, hülle, innen, kugelallee, raumplan, zweiteWahl, type Placed } from './index.ts';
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
/** Setzt ein Bauwerk mit Glas auf den Tisch. `ohneNetz` nennt die Lampen, in denen Feuer brennt, `stube` umhüllt, was sich in einem Innenraum bewegt. */
function put<S>(site: Site, far: THREE.Group, near: THREE.Group, { model, at }: Placed<S>, ohneNetz: (i: number) => boolean, sight?: Sight, stube: (d: Draw) => Draw = (d) => d): Standing<S> {
  const paints = model.stacks.filter((s) => s.skin === 'lack'), silver = model.stacks.filter((s) => s.skin === 'glas');
  const placed: Put<S> = place(site, { ...model, parts: model.parts.filter((p) => !model.skins[p.name]).map((p) => ({ ...p, draw: stube(p.draw) })), lamps: [] }, [at.x, at.y, at.z], at.ry, dusk, sight);
  const frame = facing(at.x, at.y, at.z, at.ry), inNear = new THREE.Group(), inFar = new THREE.Group();
  inNear.applyMatrix4(frame);
  inFar.applyMatrix4(frame);
  near.add(inNear);
  far.add(inFar);
  const heat = { value: 0 };
  const blown = model.parts.filter((p) => model.skins[p.name]).map((part) => {
    const hot = model.skins[part.name] === 'heiss', mesh = glass(site, hot ? glasKlar(heat) : glasSilber, stube(part.draw));
    // Durchsichtiges nach dem Festen, das heiße Glas zuletzt
    if (hot) mesh.renderOrder = 2;
    inNear.add(mesh);
    return { part, mesh };
  });
  const stacks = silver.map((s) => {
    const one = stack(site, { ...s, each: (g, i) => stube((q) => s.each(q, i))(g) });
    (s.near ? inNear : inFar).add(one.mesh);
    return one;
  });
  // Farbe auf der Kugel: ein Teil je Pinselstrich, das der Kern mitzeichnet
  const strokes = paints.flatMap((s) => Array.from({ length: s.size }, (_, i) => {
    const o = site.part(stube((g) => s.each(g, i)), sight);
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
    const stube = site.interior({ ...raumplan, at: foot, ry: home.ry }), [gx, gz] = toTable(home, GLUTLOCH[0], GLUTLOCH[2]);
    glutloch.value.set(gx, home.y + GLUTLOCH[1], gz);
    stube((g) => within(g, home, hülle))(site.g);
    // Die Werkstatt sieht man nur von vorn, den Vorplatz auch von der Seite.
    const shop = put(site, far, near, { ...blaeserei, model: { ...blaeserei.model, detail: () => {} } }, (i) => i === 0, front, stube);
    site.near(home.x, home.z, stube((g) => within(g, home, innen)), front);
    site.near(home.x, home.z, (g) => within(g, home, blaeserei.model.detail));
    const lanterns = put(site, far, near, allee, () => true), store = put(site, far, near, karton, () => false);

    const models: readonly { readonly model: Pick<GlassModel<never>, 'glass'>; readonly at: Lage }[] = [blaeserei, allee];
    far.add(glass(site, glasSilber, (g) => models.forEach((p) => within(g, p.at, p.model.glass))));
    near.add(glass(site, glasSilber, (g) => within(g, home, zweiteWahl)));
    // Die Linse steht draußen: Außerhalb des Kastens gilt auch umhüllt das Licht der Straße.
    const clear = glass(site, glasKlar(), stube((g) => within(g, home, blaeserei.model.clear)), false);
    clear.renderOrder = 1;
    near.add(clear);

    place(site, schachtel, [SCHACHTEL.x, SCHACHTEL.y, SCHACHTEL.z], SCHACHTEL.ry, 'schachtel');
    place(site, sechserpack, [SECHSERPACK.x, SECHSERPACK.y, SECHSERPACK.z], SECHSERPACK.ry, 'sechserpack');
    // Die Leiter gehört, wer die Laternen putzt: unterwegs auf der Schulter, sonst am Wegweiser.
    const ladder = site.part(leiter), [lx, lz] = toTable(ALLEE, -2.2, 11.9), rest = heightAt(lx, lz);
    const power = allee.model.lamps.map((l) => l.power);
    let geplatzt = Infinity;
    return {
      group: far, detail: { group: near, until: NEAR, ...front },
      update: (w, _, eye) => {
        const now = stateOf(w), { blase } = now.blaeserei, id = 'glutwinkel/glasblaeserei:laternen', { visits } = w.people, p = visits.rooms.has(id) ? visits.at(id)[0] : undefined;
        // Ihr Gesicht schaut den an, der gepustet hat, höchstens so weit, dass es noch zur Kugel passt.
        const [ex, ez] = toLocal(home, eye.x, eye.z);
        shop.update({ ...now.blaeserei, zu: clamp(Math.atan2(ex, ez - PIVOT[2]), -0.7, 0.7), ruhig: eye.calm });
        const seit = blase?.geplatzt ?? Infinity;
        if (seit < geplatzt && seit < 0.3 && !eye.calm) for (let i = 0; i < 9; i++) {
          const a = i * 2.39996, [x, z] = toTable(home, 0.5 + Math.cos(a) * 1.1, PIVOT[2] + 0.5);
          site.puff(x, home.y + 3 + Math.sin(a) * 1.1, z, 0.3, 1.1, 1.1, 0.3, Math.cos(a) * 1.6, 0.5, 0.35);
        }
        geplatzt = seit;
        lanterns.update(now.allee);
        store.update(now.karton);
        for (let i = 0; i < LATERNEN; i++) lanterns.lamps[i]!.power = i < now.allee.brennen ? power[i]! : 0;
        if (!p) ladder.position.set(lx, rest, lz), ladder.rotation.set(-0.1, ALLEE.ry + 0.4, 0);
        else if (p.pose === 'geh') ladder.position.set(p.x + Math.cos(p.heading) * 0.24 - Math.sin(p.heading) * 0.8, p.y - p.lift + 0.72, p.z - Math.sin(p.heading) * 0.24 - Math.cos(p.heading) * 0.8), ladder.rotation.set(Math.PI / 2, p.heading, 0, 'YXZ');
        else ladder.position.set(p.x, p.y - p.lift, p.z), ladder.rotation.set(0, p.heading, 0);
      },
    };
  },
};

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Geo } from '../../../view/geo.ts';
import { matMoving, matStatic, sign } from '../../../view/material.ts';
import { setPose } from '../../model.ts';
import { glasKlar, glasSilber } from './glas.ts';
import type { GlassModel } from './kit.ts';

const klar = glasKlar();

export type Mounted<S> = {
  /** Grundform, aus jeder Entfernung */
  readonly group: THREE.Group;
  /** Nur aus der Nähe */
  readonly detail: THREE.Group;
  /** Stellt alles auf den Zustand. Hält selbst nichts fest. */
  readonly update: (state: S) => void;
};

/** Baut ein Bauwerk samt Glas zusammen. `near` zeichnet weitere Glasteile in die Nahgruppe. */
export function mount<S>(m: GlassModel<S>, q = 5, near?: (g: Geo) => void): Mounted<S> {
  const group = new THREE.Group(), detail = new THREE.Group();
  const put = (to: THREE.Group, fn: (g: Geo) => void, mat: THREE.Material, cast = true): THREE.Mesh | null => {
    const g = new Geo();
    g.q = q;
    fn(g);
    if (g.empty) return null;
    const o = g.mesh(mat, cast);
    to.add(o);
    return o;
  };
  put(group, m.base, matStatic);
  put(group, m.glass, glasSilber);
  put(detail, m.detail, matStatic);
  if (near) put(detail, near, glasSilber);
  const c = put(detail, m.clear, klar, false);
  if (c) c.renderOrder = 1;
  const hitze = { value: 0 }, heiss = Object.values(m.skins).includes('heiss') ? glasKlar(hitze) : null;
  const parts = m.parts.map((p) => {
    const skin = m.skins[p.name], o = put(detail, p.draw, skin === 'glas' ? glasSilber : skin === 'heiss' && heiss ? heiss : matMoving)!;
    if (skin === 'heiss') o.renderOrder = 2;
    return [p, o] as const;
  });
  const stacks = m.stacks.map((s) => {
    const ends = [0];
    const one = Array.from({ length: s.size }, (_, i) => {
      const g = new Geo();
      g.q = q;
      s.each(g, i);
      const b = g.build();
      ends.push(ends[i]! + b.getAttribute('position').count);
      return b;
    });
    const all = mergeGeometries(one);
    for (const b of one) b.dispose();
    const o = new THREE.Mesh(all, s.skin === 'glas' ? glasSilber : matStatic);
    o.castShadow = o.receiveShadow = true;
    (s.near ? detail : group).add(o);
    return [s, o, ends] as const;
  });
  for (const s of m.signs) {
    const o = sign(s.text, s.w, s.h, s.o);
    o.position.set(...s.at);
    o.rotation.y = s.ry;
    detail.add(o);
  }
  return {
    group, detail,
    update: (state) => {
      const pose = m.pose(state);
      for (const [p, o] of parts) setPose(o, p, pose[p.name]);
      for (const [s, o, ends] of stacks) {
        const n = Math.min(s.size, Math.max(0, Math.floor(s.count(state))));
        o.visible = n > 0;
        o.geometry.setDrawRange(0, ends[n]!);
      }
      hitze.value = m.heat(state);
    },
  };
}

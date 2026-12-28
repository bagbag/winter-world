import * as THREE from 'three';
import type { SignSpot } from '../regions/model.ts';
import { beimWechsel } from '../sprache/index.ts';
import { letter, paint, type Aufschrift } from './material.ts';

const PAGE = 2048, PAD = 6;

type Entry = { readonly s: SignSpot; text: Aufschrift; readonly w: number; readonly h: number; x: number; y: number; redraw: (() => void) | null };

/** Alle Schilder auf gemeinsamen Bögen: wenige Texturen, wenige Zeichenaufrufe. */
export class Signs {
  private list: Entry[] = [];

  add(s: SignSpot): { write(text: Aufschrift): void } {
    const e: Entry = { s, text: s.text, w: Math.round(s.w * (s.o?.px ?? 96)), h: Math.round(s.h * (s.o?.px ?? 96)), x: 0, y: 0, redraw: null };
    this.list.push(e);
    return { write: (text) => {
      e.text = text;
      e.redraw?.();
    } };
  }
  finish(): THREE.Group {
    const group = new THREE.Group(), lampOf = (e: Entry) => e.s.o?.lamp ?? 1.3;
    for (const lamp of new Set(this.list.map(lampOf))) {
      // Hohe zuerst, dann füllen sich die Zeilen ohne große Lücken.
      const items = this.list.filter((e) => lampOf(e) === lamp).sort((a, b) => b.h - a.h);
      let page: Entry[] = [], x = 0, y = 0, row = 0;
      for (const i of items) {
        if (i.w > PAGE || i.h > PAGE) throw new Error(`Schild „${String(i.s.text)}“ ist mit ${i.w} x ${i.h} Punkten zu groß, höchstens ${PAGE}`);
        if (x + i.w > PAGE) (x = 0), (y += row + PAD), (row = 0);
        if (y + i.h > PAGE) {
          group.add(sheet(page, lamp));
          (page = []), (x = y = row = 0);
        }
        (i.x = x), (i.y = y), (x += i.w + PAD), (row = Math.max(row, i.h));
        page.push(i);
      }
      if (page.length) group.add(sheet(page, lamp));
    }
    this.list = [];
    return group;
  }
}

function sheet(items: readonly Entry[], lamp: number): THREE.Mesh {
  const c = document.createElement('canvas'), high = Math.max(...items.map((i) => i.y + i.h));
  c.width = PAGE;
  c.height = Math.min(PAGE, THREE.MathUtils.ceilPowerOfTwo(high));
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const g2 = c.getContext('2d')!, draw = (i: Entry) => {
    letter(g2, i.x, i.y, i.w, i.h, i.text, i.s.o);
    tex.needsUpdate = true;
  };
  for (const i of items) {
    draw(i);
    i.redraw = () => draw(i);
  }
  document.fonts?.ready.then(() => items.forEach(draw));
  beimWechsel(() => items.forEach(draw));
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3();
  for (const i of items) {
    m.compose(v.set(...i.s.at), q.setFromEuler(e.set(i.s.rx ?? 0, i.s.ry, 0, 'YXZ')), one);
    const n = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
    for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] as const) {
      v.set((a - 0.5) * i.s.w, (b - 0.5) * i.s.h, 0).applyMatrix4(m);
      pos.push(v.x, v.y, v.z);
      nor.push(n.x, n.y, n.z);
      uv.push((i.x + a * i.w) / c.width, 1 - (i.y + (1 - b) * i.h) / c.height);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return new THREE.Mesh(g, paint({ map: tex, roughness: 0.6, lamp, roam: true }));
}

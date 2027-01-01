import * as THREE from 'three';
import type { SignSpot } from '../regions/model.ts';
import { beimWechsel } from '../sprache/index.ts';
import { bogen } from './kopie.ts';
import { letter, paint, type Aufschrift } from './material.ts';

/**
 * Größter Bogen in Punkten. Aus der Ferne nimmt die Grafikkarte verkleinerte Fassungen des Bogens, bis etwa auf ein Sechzehntel. Damit eine Tafel darin aussieht wie auf einem eigenen Bild,
 * beginnt jede auf dem Raster ihres `saum` und hat ihn in ihrer Farbe um sich: Sonst verschwimmt ihr Rahmen und bekommt einen fremden oder dunklen Rand.
 * Niedrigen Tafeln genügt die Hälfte. Die meisten sind niedrig, ihr Saum bräuchte sonst mehr Speicher als die Schrift.
 */
const PAGE = 2048, RAND = 16;
const raster = (n: number, r = RAND): number => Math.ceil(n / r) * r;
const saum = (i: Entry): number => (i.h >= 96 ? RAND : RAND / 2);

type Entry = { readonly s: SignSpot; text: Aufschrift; readonly w: number; readonly h: number; x: number; y: number; redraw: (() => void) | null };

/** Schilder auf gemeinsamen Bögen: wenige Texturen, wenige Zeichenaufrufe. */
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
    const group = new THREE.Group();
    for (const wechselt of [false, true]) {
      // Hohe zuerst, dann füllen sich die Zeilen ohne große Lücken.
      const items = this.list.filter((e) => !!e.s.wechselt === wechselt).sort((a, b) => b.h - a.h);
      let page: Entry[] = [], x = 0, y = 0, row = 0;
      for (const i of items) {
        const r = saum(i), w = raster(i.w + r * 2, r), h = raster(i.h + r * 2);
        if (w > PAGE || h > PAGE) throw new Error(`Schild „${String(i.s.text)}“ ist mit ${i.w} x ${i.h} Punkten zu groß, höchstens ${PAGE - RAND * 2}`);
        if (x + w > PAGE) (x = 0), (y += row), (row = 0);
        if (y + h > PAGE) {
          group.add(sheet(page));
          (page = []), (x = y = row = 0);
        }
        (i.x = x + r), (i.y = y + r), (x += w), (row = Math.max(row, h));
        page.push(i);
      }
      if (page.length) group.add(sheet(page));
    }
    this.list = [];
    return group;
  }
}

/** Wie stark Lampen eine Tafel beleuchten, steht an ihren Ecken. So teilen sich auch verschieden helle einen Aufruf. */
const LAMPE = { vertex: { head: 'attribute float aLampe; flat varying float vLampe;', after: 'vLampe = aLampe;' }, head: '#define uLampe vLampe\nflat varying float vLampe;' };

function sheet(items: readonly Entry[]): THREE.Mesh {
  const wide = raster(Math.max(...items.map((i) => i.x + i.w)) + RAND), high = raster(Math.max(...items.map((i) => i.y + i.h)) + RAND);
  const { tex, neu } = bogen(wide, high, (g) => items.forEach((i) => letter(g, i.x, i.y, i.w, i.h, i.text, i.s.o, saum(i))));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  for (const i of items) i.redraw = neu;
  document.fonts?.ready.then(neu);
  beimWechsel(neu);
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], lampe: number[] = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3();
  for (const i of items) {
    m.compose(v.set(...i.s.at), q.setFromEuler(e.set(i.s.rx ?? 0, i.s.ry, 0, 'YXZ')), one);
    const n = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
    for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] as const) {
      v.set((a - 0.5) * i.s.w, (b - 0.5) * i.s.h, 0).applyMatrix4(m);
      pos.push(v.x, v.y, v.z);
      nor.push(n.x, n.y, n.z);
      uv.push((i.x + a * i.w) / wide, 1 - (i.y + (1 - b) * i.h) / high);
      lampe.push(i.s.o?.lamp ?? 1.3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aLampe', new THREE.Float32BufferAttribute(lampe, 1));
  return new THREE.Mesh(g, paint({ map: tex, roughness: 0.6, roam: true, ...LAMPE }));
}

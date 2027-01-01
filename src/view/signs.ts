import * as THREE from 'three';
import type { SignSpot } from '../regions/model.ts';
import { beimWechsel } from '../sprache/index.ts';
import { bogen } from './kopie.ts';
import { malNach } from './schriften.ts';
import { letter, paint, type Aufschrift, type PaintOpts, type SignOpts } from './material.ts';

/**
 * Größter Bogen in Punkten. Aus der Ferne nimmt die Grafikkarte verkleinerte Fassungen des Bogens, bis etwa auf ein Sechzehntel. Damit eine Tafel darin aussieht wie auf einem eigenen Bild,
 * beginnt jede auf dem Raster ihres `saum` und hat ihn als Grund um sich: Sonst verschwimmt ihr Rahmen und bekommt etwas von der Nachbarin.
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

/**
 * Ein Bogen trägt nur, wo Schrift und wo Rahmen ist, in Rot und Grün: halb so viel Speicher wie ein farbiges Bild, bei gleicher Schärfe.
 * Die drei Farben jeder Tafel stehen an ihren Ecken. Gemalt wird hell auf dunkel oder dunkel auf hell wie in echt, denn Browser zeichnen dunkle Schrift kräftiger als helle.
 * Ein farbiges Zeichen (Emoji) verlöre hier seine Farbe, `test/schilder.test.ts` lässt keines zu. Wer eines braucht, nimmt `sign()` mit eigenem Netz.
 */
export function druck({ bg = '#2b4a3a', fg = '#f3e6c4', border }: SignOpts, farbe: number[]): { readonly bg: string; readonly fg: string; readonly border: string } {
  const [grund, schrift, rand] = [bg, fg, border || fg].map((c) => new THREE.Color(c)) as [THREE.Color, THREE.Color, THREE.Color], hell = (c: THREE.Color): number => c.r * 0.21 + c.g * 0.72 + c.b * 0.07;
  const dunkel = hell(schrift) < hell(grund);
  for (let i = 0; i < 6; i++) for (const c of [dunkel ? schrift : grund, dunkel ? grund : schrift, rand]) farbe.push(...c.toArray());
  const [b, f, r] = dunkel ? ['#fff', '#000', '#f0f'] : ['#000', '#fff', '#0f0'];
  return { bg: b!, fg: f!, border: border === '' ? '' : r! };
}
const FARBEN = ['aSchwarz', 'aWeiss', 'aRand'] as const;
/** Netz und Werkstoff dazu. `farbe`: was `druck` je Tafel, also je sechs Ecken, angehängt hat */
export function gedruckt(g: THREE.BufferGeometry, tex: THREE.Texture, farbe: readonly number[], { vertex, ...o }: PaintOpts): THREE.Mesh {
  tex.format = THREE.RGFormat;
  tex.anisotropy = 8;
  const b = new THREE.InterleavedBuffer(new Float32Array(farbe), 9);
  FARBEN.forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(b, 3, i * 3)));
  const reicht = `flat varying vec3 ${FARBEN.map((n) => `v${n}`).join(', ')};`;
  return new THREE.Mesh(g, paint({
    ...o, map: tex, head: `${reicht}${o.head ?? ''}`,
    // Kanten mischen sich so, wie der Browser Farben mischt, in verkleinerten Fassungen dagegen wie Licht. Ein farbiges Bild täte dasselbe.
    frag: `vec2 d = texture2D(map, vMapUv).rg, je = fwidth(vMapUv)*vec2(textureSize(map, 0)); float r = abs(d.g-d.r);
      vec3 nah = mix(mix(sqrt(vaSchwarz), sqrt(vaWeiss), d.r), sqrt(vaRand), r), fern = mix(mix(vaSchwarz, vaWeiss, d.r), vaRand, r);
      diffuseColor.rgb = mix(nah*nah, fern, clamp(log2(max(je.x, je.y)), 0.0, 1.0));`,
    vertex: { head: `attribute vec3 ${FARBEN.join(', ')}; ${reicht}${vertex?.head ?? ''}`, after: `${FARBEN.map((n) => `v${n} = ${n};`).join(' ')}${vertex?.after ?? ''}` },
  }));
}
/** Wie stark Lampen eine Tafel beleuchten, steht an ihren Ecken. So teilen sich auch verschieden helle einen Aufruf. */
const LAMPE = { vertex: { head: 'attribute float aLampe; flat varying float vLampe;', after: 'vLampe = aLampe;' }, head: '\n#define uLampe vLampe\nflat varying float vLampe;' };

function sheet(items: readonly Entry[]): THREE.Mesh {
  const wide = raster(Math.max(...items.map((i) => i.x + i.w)) + RAND), high = raster(Math.max(...items.map((i) => i.y + i.h)) + RAND);
  const farbe: number[] = [], opts = items.map(({ s: { o = {} } }) => ({ ...o, ...druck(o, farbe) }));
  const { tex, neu } = bogen(wide, high, (g) => items.forEach((i, k) => letter(g, i.x, i.y, i.w, i.h, i.text, opts[k], saum(i))));
  for (const i of items) i.redraw = neu;
  malNach(neu);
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
  return gedruckt(g, tex, farbe, { roughness: 0.6, roam: true, ...LAMPE });
}

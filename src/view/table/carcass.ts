/**
 * Der Unterbau an den Tischseiten, im wahren Maß des Zimmers (1 Einheit ≈ 17 mm). Hinter dem Gipsgebirge sieht man, wie der Berg
 * gemacht ist: Dachlatten, Geflecht aus Pappstreifen, Zeitung, darüber die Kruste. Er steht außen auf dem Rahmen vor der Schnittkante
 * aus `edges.ts` und ragt höchstens 3,5 vor, dahinter geht manchmal die Katze.
 */
import * as THREE from 'three';
import { makeRng } from '../../core/math.ts';
import { KLAPPE, RAHMEN } from '../../world/fundstuecke.ts';
import { TABLE, boundsOf, regionAt } from '../../world/table/index.ts';
import { regionHeight } from '../../world/terrain.ts';
import { Geo } from '../geo.ts';
import { Prints } from './prints.ts';

const SILL = RAHMEN + 0.05;
const WOOD = 0xccad80, WOOD2 = 0xc2a175, WOOD3 = 0xb09068, PLASTER = 0xe9ebec, CARD = [0xa8875f, 0x9c7a53, 0xb19067] as const;
/** So weit stehen die Latten vor der Schnittkante */
const DEEP = 2.5;
/** Weiches Rauschen, −1 bis 1 */
const wave = (u: number, s: number): number => 0.5 * Math.sin(u * 0.31 + s) + 0.3 * Math.sin(u * 0.83 + s * 2.3) + 0.2 * Math.sin(u * 1.9 + s * 3.1);

/** Fläche über einem Raster; `p` liefert die Lage, `k` die Helligkeit. Vorderseite nach +z. */
function sheet(nu: number, nv: number, p: (u: number, v: number) => readonly [number, number, number], k: (u: number, v: number) => number): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pos.push(...p(i / nu, j / nv)), col.push(...Array<number>(3).fill(k(i / nu, j / nv)));
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * (nu + 1) + i, b = a + nu + 1;
    idx.push(a, b + 1, a + 1, a, b, b + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g.toNonIndexed();
}

/** Rückseite des Gipsgebirges. `frame` bekommt das Licht des Zimmers, `skin` das der Anlage: Die Kruste geht oben in den Berg über. */
export function plasterBack(frame: Geo, skin: Geo, prints: Prints): void {
  const g = frame, rng = makeRng(907), { x0, x1 } = boundsOf('gipsgebirge'), a = -x1, b = -x0;
  // `u` läuft von hinten gesehen nach rechts, also gegen x.
  // Jede Ecke der Kruste fragt mehrmals nach derselben Stelle.
  const gemessen = new Map<number, Map<number, number>>();
  const ground = (u: number, z: number): number => {
    let reihe = gemessen.get(z);
    if (!reihe) gemessen.set(z, (reihe = new Map()));
    let h = reihe.get(u);
    if (h === undefined) reihe.set(u, (h = regionHeight('gipsgebirge', Math.min(x1, Math.max(x0, -u)), z)));
    return h;
  };
  const top = (u: number): number => ground(u, TABLE.z0);
  const low = (u: number, w: number): number => Math.min(top(u - w), top(u), top(u + w));
  // Spanten in unregelmäßigem Abstand, von der Klappe aus nach beiden Seiten
  const door = -KLAPPE.x, half = KLAPPE.w / 2 + 1.1, left: number[] = [], right: number[] = [];
  for (let u = door - half; u > a + 7; u -= 12 + rng() * 5) left.unshift(u);
  for (let u = door + half; u < b - 7; u += 12 + rng() * 5) right.push(u);
  const ribs = [a + 1.2, ...left, ...right, b - 1.2], bay = left.length;
  const rib = (u: number): number => Math.min(...ribs.map((r) => Math.abs(r - u)));
  // Rähm je Feld: gerade unter der Oberkante, so hoch die Gipskante es zulässt
  const rails = ribs.slice(1).map((q, i) => {
    const r = ribs[i]!, y0 = low(r, 1.2), y1 = low(q, 1.2), line = (u: number) => y0 + ((y1 - y0) * (u - r)) / (q - r);
    let sink = 0;
    for (let u = r; u <= q; u += 0.5) sink = Math.max(sink, line(u) - top(u));
    return (u: number) => line(u) - sink - 2.2;
  });
  const railAt = (u: number): number => rails[Math.max(0, ribs.findLastIndex((r, i) => r <= u && i < rails.length))]!(u);
  /** Latte zwischen zwei Punkten der Wand: Breite, Dicke, Tiefe ihrer Mitte */
  const bar = (p: readonly [number, number], q: readonly [number, number], w: number, thick: number, d: number, tone: number) => {
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    g.box(l, w, thick, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - w / 2, d, tone, { rz: Math.atan2(q[1] - p[1], q[0] - p[0]) });
  };
  const paper = (name: 'zeitung' | 'schlagzeile', w: number, h: number, u: number, y: number, turn: number) => prints.put(name, w, h, [-u, y, TABLE.z0 - 0.98], Math.PI, turn);
  g.at(0, 0, TABLE.z0, Math.PI, () => {
    // Hohlraum
    for (let s = a; s < b; s += 20) {
      const e = Math.min(b, s + 20), u = (p: number) => s + (e - s) * p;
      g.add(sheet(10, 1, (p, v) => [u(p), v < 0.5 ? top(u(p)) - 0.6 : SILL - 1.6, 0.06], (_, v) => 1 - v * 0.35), 0, 0, 0, 1, 1, 1, 0x3b2c22);
    }
    // Geflecht: beide Richtungen, an jeder Kreuzung abwechselnd oben und unten
    const pitch = 4.3, wide = 2.3;
    for (const s of [-1, 1]) for (let c = a - 45; c < b + 45; c += pitch) {
      const tone = CARD[rng.int(3)]!, wob = rng() * 0.8 - 0.4, at = (y: number) => c + wob + s * (y - SILL);
      let run: number[] = [];
      const flush = () => {
        if (run.length > 1) {
          const y0 = run[0]!, y1 = run[run.length - 1]!, y = (q: number) => y1 + (y0 - y1) * q;
          g.add(sheet(1, run.length - 1, (p, q) => [at(y(q)) + (p - 0.5) * wide, y(q), 0.62 + 0.16 * s * Math.cos(((y(q) - SILL) / pitch) * Math.PI * 2)],
            (_, q) => (0.62 + 0.38 * Math.min(1, rib(at(y(q))) / 3.2)) * (0.6 + 0.4 * Math.min(1, (top(at(y(q))) - y(q)) / 9))), 0, 0, 0, 1, 1, 1, tone);
        }
        run = [];
      };
      for (let y = SILL; y < 32; y += pitch / 4) {
        const u = at(y);
        if (u > a + 0.9 && u < b - 0.9 && y < top(u) - 1.6) run.push(y);
        else flush();
      }
      flush();
    }
    // Schwelle, Spanten, Querlatten, Kopfbänder
    g.stuff = 'holz';
    for (let s = a; s < b; s += 40) g.box(Math.min(40, b - s), 2.6, DEEP + 0.4, s + Math.min(40, b - s) / 2, SILL, (DEEP + 0.4) / 2, WOOD3);
    ribs.forEach((r, i) => {
      g.box(2, low(r, 1.2) - 0.72 - SILL, DEEP, r, SILL + 0.02, DEEP / 2 + 0.05, i % 2 ? WOOD : WOOD2);
      for (const y of [SILL + 0.8, SILL + 1.9]) g.cyl(0.24, 0.24, 0.14, r, y, DEEP + 0.42, 0x8b8f90, { rx: Math.PI / 2, stuff: 'metall' }, 8);
      const next = ribs[i + 1], rail = rails[i];
      if (next === undefined || !rail) return;
      for (const y of [7.5, 17.5]) if (y + 3 < Math.min(top(r), top(next), top((r + next) / 2))) g.box(next - r - 2, 1.9, 1.3, (r + next) / 2, y + (rng() - 0.5) * 1.4, 1.1, i % 2 ? WOOD2 : WOOD3, { rz: (rng() - 0.5) * 0.02 });
      if (Math.min(rail(r), rail(next)) < SILL + 6) return;
      bar([r + 1, rail(r + 1)], [next - 1, rail(next - 1)], 1.9, 1.4, 1.3, WOOD3);
      if (i % 2 === 0) for (const [q, s] of [[r, 1], [next, -1]] as const) if (rail(q) > 4) bar([q + s * 0.8, rail(q) - 5.4], [q + s * 4.6, rail(q + s * 4.6) - 0.8], 1.2, 1, 1.4, WOOD2);
    });
    g.stuff = 'lack';
    // Zeitung auf dem Geflecht, wo der Gips noch fehlt, nur in jedem dritten hohen Feld
    ribs.forEach((r, i) => {
      const next = ribs[i + 1];
      if (next === undefined) return;
      const m = (r + next) / 2, w = next - r - 3;
      if (i === bay) paper('schlagzeile', w + 0.4, (w + 0.4) * 0.64, m, SILL + 17, -0.05);
      else if (top(m) > 10 && Math.abs(i - bay) % 4 === 2) paper('zeitung', w, w * 1.25, m + rng() - 0.5, 1.2, (rng() - 0.5) * 0.24);
    });
    // Kabelbaum mit Schellen auf der Schwelle
    const at = (u: number, k: number): readonly [number, number, number] => [u, SILL + 1 + k * 0.42 + Math.sin(u * 0.33 + k) * 0.16, DEEP + 0.6];
    [0xa8362c, 0x2f2c2b, 0xc9a13a].forEach((tone, k) => {
      for (let u = a; u < b - 0.5; u += 4) g.beam(at(u, k), at(Math.min(b, u + 4), k), 0.19, tone);
    });
    for (let u = a + 5; u < b; u += 9.3) g.box(0.5, 1.7, 0.3, u, SILL + 0.6, DEEP + 0.65, 0xd8d0bd);
  });

  // Die Kruste kommt aus dem Berg, wölbt sich über die Latten und läuft in ruhigen Bögen aus.
  const hem = (u: number): number => Math.min(top(u) - SILL - 2.4, 5.6 + 1.9 * wave(u * 0.42, 1.7) + 0.7 * wave(u, 4.2) + Math.max(0, wave(u * 0.27, 9) - 0.25) * 9);
  const depth = (u: number, y: number): number => {
    const over = Math.exp(-((Math.max(0, rib(u) - 0.9) / 2.6) ** 2)), below = Math.min(1, Math.max(0, (railAt(u) - 2.2 - y) / 4));
    return 1.5 + (DEEP - 1.15) * Math.max(over, 1 - below * below * (3 - 2 * below)) + 0.14 * wave(u * 1.2 + y * 0.5, 2) + 0.08 * wave(y * 2.1 + u * 0.4, 6);
  };
  /** Reihen von oben nach unten: erst flach auf dem Hang, dann die Wölbung, dann hinab; zuletzt die Dicke des Saums */
  const ROWS = 15, INSIDE = 3;
  const crust = (u: number, j: number): readonly [number, number, number] => {
    if (j <= INSIDE) {
      const d = 3.6 * (1 - j / INSIDE) + 0.05;
      // Sie taucht aus dem Hang auf, statt auf ihm zu liegen: Zwei Flächen auf gleicher Höhe flimmerten.
      return [u, ground(u, TABLE.z0 + d) - 0.3 + 0.43 * (j / INSIDE), -d];
    }
    const h = hem(u), q = Math.min(1, (j - INSIDE) / (ROWS - INSIDE - 2)), s = q * (h + 1.4), bend = Math.min(1, s / 2.2), y = top(u) + 0.13 - (s < 2.2 ? 0.8 * (1 - Math.cos((bend * Math.PI) / 2)) : 0.8 + (s - 2.2));
    const d = depth(u, y) * Math.sin((bend * Math.PI) / 2);
    // Saum: dicke, runde Kante zurück zum Holz
    return j === ROWS - 1 ? [u, y - 0.28, d - 0.3] : j === ROWS ? [u, y - 0.1, d - 0.85] : [u, y, d];
  };
  const shade = (u: number, j: number): number => (j >= ROWS - 1 ? 0.62 : 1) * (j > 7 ? 1 - 0.1 * ((j - 7) / (ROWS - 8)) : 1);
  skin.at(0, 0, TABLE.z0, Math.PI, () => {
    // Stücke von 16 Einheiten; die Normalen kommen aus der Fläche selbst, damit an den Stößen keine Naht bleibt.
    for (let s = a; s < b; s += 16) {
      const e = Math.min(b, s + 16), n = Math.ceil(e - s), u = (p: number) => s + (e - s) * p;
      const m = sheet(n, ROWS, (p, v) => crust(u(p), Math.round(v * ROWS)), (p, v) => shade(u(p), Math.round(v * ROWS)));
      const pos = m.getAttribute('position'), nor = m.getAttribute('normal'), j = (i: number) => Math.floor(Math.floor(i / 6) / n) + [0, 1, 0, 0, 1, 1][i % 6]!;
      const P = new THREE.Vector3(), Q = new THREE.Vector3(), of = (x: number, r: number) => new THREE.Vector3(...crust(x, Math.min(ROWS, Math.max(0, r))));
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), r = j(i);
        P.copy(of(x + 0.3, r)).sub(of(x - 0.3, r));
        Q.copy(of(x, r - 1)).sub(of(x, r + 1));
        P.cross(Q).normalize();
        nor.setXYZ(i, P.x, P.y, P.z);
      }
      skin.add(m, 0, 0, 0, 1, 1, 1, PLASTER, { stuff: 'putz', snow: 0 });
    }
    // Tropfen, wo der Gips beim Trocknen hing
    for (let u = a + 3; u < b - 3; u += 2.5 + rng() * 9) {
      const p = crust(u, ROWS - 2), l = 0.7 + rng() * rng() * 2.6;
      if (p[1] - l < SILL + 3) continue;
      skin.cone(0.34, -l, p[0], p[1] + 0.05, p[2] - 0.32, PLASTER, { stuff: 'putz', snow: 0 }, 7);
      skin.ball(0.2, p[0], p[1] - l + 0.12, p[2] - 0.32, PLASTER, { stuff: 'putz', snow: 0 }, 6);
    }
  });
  // Nur an wenigen Stellen schaut das Gewebe unter der Kruste hervor.
  g.at(0, 0, TABLE.z0, Math.PI, () => {
    for (let u = a + 8; u < b - 6; u += 9 + rng() * 14) {
      const w = 1.6 + rng() * 1.6, l = 0.9 + rng() * 1.2, p = crust(u, ROWS - 2);
      if (p[1] - l < SILL + 3.4 || Math.abs(u - door) < half) continue;
      const ends = Array.from({ length: 6 }, () => rng() * 0.9);
      const y = (v: number, q: number) => crust(v, ROWS - 2)[1] + 0.3 - q * (l + 0.3), at = (e: number, q: number): readonly [number, number, number] => {
        const v = u + (e - 0.5) * w;
        return [v, y(v, q) + (q > 0.9 ? ends[Math.round(e * 5)]! : 0), depth(v, y(v, q)) - 0.42 - q * 0.12];
      };
      g.add(sheet(5, 3, at, (_, q) => 0.7 + 0.2 * q), 0, 0, 0, 1, 1, 1, 0xd3d8dc, { stuff: 'stoff' });
      for (let k = 0; k < 4; k++) {
        const f = at(k / 3, 1);
        g.beam(f, [f[0] + (rng() - 0.5) * 0.5, f[1] - 0.5 - rng() * 0.8, f[2]], 0.05, 0xd3d8dc);
      }
    }
  });
}

/** Die Klappe als eigenes Netz: Sie ruckt, wenn von innen geklopft wird. Ursprung an den Bändern. */
export function hatch(): { readonly geo: Geo; readonly prints: Prints; readonly at: readonly [number, number, number] } {
  const g = new Geo(), prints = new Prints(), { w, h, x, y, z } = KLAPPE;
  g.snow = 0;
  // Bänder rechts in der Welt, von hinten gesehen links
  g.at(0, 0, 0, Math.PI, () => {
    g.box(w, h, 0.7, w / 2, -h / 2, -0.35, 0xd3b98a, { stuff: 'holz' });
    for (const v of [-2.9, 2.2]) g.box(1.7, 0.7, 0.2, 1.1, v, 0.05, 0xa88c50, { stuff: 'metall' });
    g.torus(0.62, 0.13, w - 1.4, -0.3, 0.12, 0x7a4a2c);
  });
  prints.put('klappe', w * 0.62, w * 0.4, [-w / 2 + 0.4, 0.3, -0.04], Math.PI, 0.03);
  return { geo: g, prints, at: [x + w / 2, y, z] };
}

/** Die übrigen Seiten bleiben ruhig: Leisten, wo zwei Gegenden aneinanderstoßen, Glut im Glutwinkel, Leiterbahnen an der Klemmenau. */
export function plainSides(frame: Geo, skin: Geo): void {
  const T = TABLE, rng = makeRng(311);
  /** Eine Tischseite mit ihrer Laufrichtung `t` (x oder z) und der Normalen nach außen */
  type Side = { readonly long: 'x' | 'z'; readonly at: number; readonly out: -1 | 1; readonly ry: number; readonly from: number; readonly to: number };
  const sides: readonly Side[] = [
    { long: 'x', at: T.z0, out: -1, ry: Math.PI, from: T.x0, to: T.x1 }, { long: 'x', at: T.z1, out: 1, ry: 0, from: T.x0, to: T.x1 },
    { long: 'z', at: T.x0, out: -1, ry: -Math.PI / 2, from: T.z0, to: T.z1 }, { long: 'z', at: T.x1, out: 1, ry: Math.PI / 2, from: T.z0, to: T.z1 },
  ];
  const spot = (s: Side, t: number, d: number): readonly [number, number] => (s.long === 'x' ? [t, s.at + s.out * d] : [s.at + s.out * d, t]);
  const key = (s: Side, t: number) => regionAt(...spot(s, t, -0.1)), top = (s: Side, t: number) => regionHeight(key(s, t), ...spot(s, t, 0));
  const put = (g: Geo, s: Side, t: number, d: number, fn: () => void) => {
    const [x, z] = spot(s, t, d);
    g.at(x, 0, z, s.ry, fn);
  };
  for (const s of sides) {
    let was = key(s, s.from + 0.5);
    for (let t = s.from + 1; t < s.to; t++) {
      const now = key(s, t);
      if (now === was) continue;
      const pair = [was, now];
      was = now;
      // Hinter dem Gipsgebirge stehen schon Spanten, am Meer gibt es keine Wand.
      if (pair.includes('gipsgebirge')) continue;
      const h = Math.min(top(s, t - 1.6), top(s, t + 1.6)) - 0.4 - SILL;
      if (h > 2) put(frame, s, t - 0.5, 0.25, () => { frame.box(2, h, 0.44, 0, SILL, 0, WOOD2, { stuff: 'holz' }); });
    }
    // Glutadern: eine große, die sich verzweigt, tief in der dunklen Schicht
    for (let t = s.from; t < s.to; t += 3) {
      if (key(s, t + 1.5) !== 'glutwinkel' || t + 3 > s.to || key(s, Math.min(s.to - 0.1, t + 3)) !== 'glutwinkel' || key(s, t + 0.01) !== 'glutwinkel') continue;
      const y = (q: number) => SILL + 1.5 + 0.9 * wave(q * 0.5, 2.2), a = y(t), b = y(t + 3), vein = (p: number, q: number, len: number, w: number, mid: number, tone: number, glow: number, d: number) => put(skin, s, mid, d, () => {
        const flip = s.ry === 0 || s.ry === -Math.PI / 2 ? 1 : -1;
        skin.box(len, w, 0.08, 0, (p + q) / 2 - w / 2, 0, tone, { rz: Math.atan2(q - p, 3) * flip, glow, q: -1, snow: 0 });
      });
      const l = Math.hypot(3, b - a) + 0.08;
      vein(a, b, l, 0.75 + 0.3 * wave(t, 5), t + 1.5, 0x9c3212, 0.2, 0.05);
      vein(a, b, l + 0.03, 0.26, t + 1.5, 0xf0641e, 0.5, 0.07);
      if (rng() < 0.4) put(skin, s, t + 1.5, 0.06, () => { const up = 1 + rng() * 1.6; skin.box(0.24, up, 0.08, 0, (a + b) / 2, 0, 0xc2461a, { rz: (rng() - 0.5) * 0.9, glow: 0.28, q: -1, snow: 0 }); });
    }
    // Leiterbahnen mit Lötaugen
    for (let k = 0; k < 4; k++) for (let t = s.from + 4 + k * 5; t < s.to - 4; ) {
      const len = 9 + rng() * 22, y = SILL + 0.7 + k * 1.05, e = t + len;
      if (key(s, t - 1) === 'klemmenau' && key(s, e + 1) === 'klemmenau' && Math.min(top(s, t), top(s, e)) - 1.9 > y) {
        put(skin, s, t + len / 2, 0.06, () => { skin.box(len, 0.3, 0.1, 0, y - 0.15, 0, 0xb98a45, { stuff: 'metall', snow: 0 }); });
        for (const q of [t, e]) put(skin, s, q, 0.06, () => { skin.cyl(0.42, 0.42, 0.14, 0, y - 0.07, 0, 0xc9ced0, { rx: Math.PI / 2, stuff: 'metall', snow: 0 }, 10); });
      }
      t = e + 3 + rng() * 8;
    }
  }
}

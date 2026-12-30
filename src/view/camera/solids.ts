/** Was der Kamera im Weg steht, aus Lageplan und Bauplänen. Maße wie in buildings.ts, market.ts, nature.ts und workshop-rooms.ts. */
import { lerp } from '../../core/math.ts';
import { pose } from '../../core/path.ts';
import { ALLEE, toTable } from '../../regions/glutwinkel/lage.ts';
import { HANG, OUT, PLATZ, R } from '../../regions/glutwinkel/glasblaeserei/allee.ts';
import { GIPFEL, MITTE, TAL } from '../../regions/stadt/seilbahn-piste/seil.ts';
import { plans } from '../../regions/all-plans.ts';
import type { Block } from '../../regions/contract.ts';
import { lampenarm } from '../../regions/buecherkuppen/aufklappbuch/koerper.ts';
import { HUT, PAVILION } from '../../regions/stadt/see/masse.ts';
import { plan as westwald } from '../../regions/stadt/westwald/plan.ts';
import { koerper } from '../../regions/vorlaeufig/bauplaetze/koerper.ts';
import { CABLE_LEN, PROPS, ropeAt } from '../../sim/cableway.ts';
import { FLOOR } from '../../sim/workshop.ts';
import type { World } from '../../sim/world.ts';
import {
  HALF_X, HALF_Z, TOWN_Z, MARKET, PEAK, TREE, TWEEZERS, WORKSHOP, floorAt, heightAt, houses, portals, stalls, trafos, workshopTop, type House,
} from '../../world/layout.ts';
import { lookOf, type Look } from '../houses/look.ts';
import type { Site } from '../houses/pen.ts';
import { townSite } from '../houses/site.ts';
import { TOWN } from '../houses/town.ts';
import { PLACES, POSTS } from '../rolling/trackwork.ts';
import type { Hollow, Solid, Terrain } from './sight.ts';
import { carAt, trainAt } from './subjects.ts';
import { roehren } from '../table/roehren.ts';
import type { ViewWall } from './walls.ts';

export type TreeSpot = { readonly x: number; readonly z: number; readonly s: number; readonly kind: number };

const box = (x: number, z: number, w: number, d: number, y0: number, y1: number, ry = 0): Solid => ({ kind: 'quader', x, z, ry, w, d, y0, y1 });
const roof = (x: number, z: number, w: number, d: number, y0: number, h: number, ry = 0): Solid => ({ kind: 'dach', x, z, ry, w, d, y0, y1: y0 + h });
const cone = (x: number, z: number, r0: number, r1: number, y0: number, y1: number): Solid => ({ kind: 'kegel', x, z, r0, r1, y0, y1 });
/** Lokale Lage in einem gedrehten Bau nach außen rechnen */
const from = (x: number, z: number, ry: number) => (lx: number, lz: number): [number, number] => [x + lx * Math.cos(ry) + lz * Math.sin(ry), z - lx * Math.sin(ry) + lz * Math.cos(ry)];

/** Wände und Dach nach denselben Entscheidungen, nach denen houses/index.ts das Haus zeichnet */
export function houseSolids(h: House, site: Site, over: Partial<Look> = {}): Solid[] {
  const look = { ...lookOf(h, site), ...over }, chalet = h.role === 'chalet', w = chalet ? h.w * 0.84 : h.w, top = h.y + h.floors * (chalet ? 1.65 : 2) + 0.45, L = from(h.x, h.z, h.ry);
  if (h.role === 'club') {
    // Oben offen: Man schaut von oben in die Werkstatt, nur Erdgeschoss, Außenwände und Leuchtschrift stehen im Weg.
    const out: Solid[] = [box(h.x, h.z, w, h.d, h.y - 0.2, h.y + 2.85, h.ry), box(7.4, 19.1, 3.15, 0.15, h.y + 4.6, h.y + 5.5, 0.842)];
    for (const k of [-1, 1]) out.push(box(...L(k * (w / 2 - 0.1), 0), 0.42, h.d + 0.2, h.y + 2.85, top + 0.14, h.ry), box(...L(0, k * (h.d / 2 - 0.1)), w + 0.2, 0.42, h.y + 2.85, top + 0.14, h.ry));
    return out;
  }
  const front = h.d / 2 + look.jetty * (h.floors - 1), depth = front + h.d / 2, [mx, mz] = L(0, (front - h.d / 2) / 2), out: Solid[] = [box(mx, mz, w + 0.16, depth + 0.1, h.y - 0.2, top, h.ry)];
  const across = h.gable ? w : depth, along = h.gable ? depth : w, ry = h.ry + (h.gable ? Math.PI / 2 : 0), rise = Math.min(across * look.pitch, 4.4), y = top + 0.06;
  // Schnee trägt etwa eine Handbreit auf; Überstand wie im Mittel der Dächer
  if (look.roof === 'mansard') {
    const knee = rise * 0.62;
    out.push(box(mx, mz, along + 0.3, across * 0.95, y, y + knee, ry), roof(mx, mz, along + 0.4, across * 0.8, y + knee, rise - knee + 0.2, ry));
  } else out.push(roof(mx, mz, along + (look.roof === 'sattel' ? 0.6 : 0.2), across + 0.8, y - 0.2, rise + 0.4, ry));
  if (look.bay === 'turm') {
    const [x, z] = L(look.hand * (w / 2 - 0.2), front - 0.2);
    out.push(cone(x, z, 0.9, 0.9, h.y + 2, top + 0.75), cone(x, z, 1.05, 0.05, top + 0.75, top + 2.6));
  }
  return out;
}
export function treeSolid(t: TreeSpot): Solid {
  const y = heightAt(t.x, t.z) - 0.05, s = t.s;
  if (t.kind === 2) return cone(t.x, t.z, 0.75 * s, 0.45 * s, y + 1.2 * s, y + 2.5 * s);
  return t.kind === 1 ? cone(t.x, t.z, 0.86 * s, 0.06, y + 0.4 * s, y + 5.1 * s) : cone(t.x, t.z, 1.24 * s, 0.08, y + 0.4 * s, y + 4.1 * s);
}
export function blockSolid(b: Block): Solid {
  const y = b.base ?? heightAt(b.x, b.z), L = from(b.x, b.z, b.ry);
  // Am Hang reicht der Bau bis zur tiefsten Ecke hinunter, sonst schlüpfte die Kamera dort unter ihn.
  const foot = b.base ?? Math.min(y, ...[-1, 1].flatMap((u) => [-1, 1].map((v) => heightAt(...L((u * b.w) / 2, (v * b.d) / 2))))) - 0.5;
  return box(b.x, b.z, b.w, b.d, foot, y + b.top, b.ry);
}

function station(): Solid[] {
  const out: Solid[] = [];
  // Seitenflügel und Halle mit Bogengiebel. Das Glasdach am Bahnsteig hat so dichte Sprossen, dass man besser darunter schaut.
  out.push(box(-12.28, 41.68, 16.3, 3.6, 0, 3.05), roof(-12.28, 41.68, 16.6, 4.1, 2.95, 1.75), box(-12, 41.68, 6.8, 3.7, 3, 4.6), roof(-12, 41.68, 3.9, 6.9, 4.6, 2.3, Math.PI / 2));
  // Gepäckdach und Kiosk
  out.push(box(-24.2, 41.75, 5, 3.4, 2.75, 3.05), cone(-0.9, 41.9, 1.5, 1.1, 0, 3));
  return [...out, box(-12, 45.03, 33, 2.8, 2.9, 3.2), box(-24.7, 46.4, 7.6, 0.12, 4.1, 5.3)];
}
function market(): Solid[] {
  const out: Solid[] = [];
  const [tx, tz] = TREE;
  out.push(cone(tx, tz, 2.15, 2.05, 0, 0.45), cone(tx, tz, 2.95, 0.3, 1.3, 10.9), cone(tx, tz, 0.4, 0.4, 0.4, 1.4));
  stalls.forEach((s, i) => {
    const L = from(s.x, s.z, s.ry), D = s.z < 5 ? 1 : -1;
    const put = (lx: number, lz: number, w: number, d: number, y0: number, y1: number) => out.push(box(...L(lx, lz), w, d, y0, y1, s.ry));
    put(0, 0.75, 2.9, 0.7, 0.05, 1.03);
    put(0, -0.9, 2.8, 0.12, 0.05, i === 3 ? 1.15 : 2.13);
    put(-D * 1.38, 0, 0.12, 1.7, 0.05, i === 3 ? 0.95 : 2.13);
    if (i !== 3) {
      put(D * 1.38, 0.42, 0.12, 0.86, 0.05, 2.13);
      // Feld über der Tür
      put(D * 1.38, -0.42, 0.12, 0.9, 1.71, 2.13);
    }
    // Jede Bude trägt ihr eigenes Dach. Länglich runde sind zwei Kegel nebeneinander, die Bude steht nur um 0 oder π gedreht.
    const round = (rx: number, rz: number, r1: number, y0: number, y1: number) => { for (const k of [-1, 1]) out.push(cone(s.x + k * (rx - rz), s.z, rz, r1, y0, y1)); };
    if (i === 0) out.push(roof(s.x, s.z, 3.7, 2.9, 2.08, 0.95, s.ry), cone(s.x, s.z, 0.48, 0.48, 2.88, 3.7));
    if (i === 1) round(2.12, 1.72, 0.05, 2.05, 3.75);
    if (i === 6) { round(2.05, 1.7, 1.5, 2, 2.75); round(1.85, 1.5, 1.05, 2.75, 3.3); out.push(cone(s.x, s.z, 1.3, 0.5, 3.3, 4.2)); }
    if (i === 7) round(2.2, 1.8, 0.05, 2.05, 4);
    if (i === 2) out.push(roof(s.x, s.z, 2.55, 3.6, 2.1, 1.82, s.ry + Math.PI / 2));
    if (i === 3) { put(0, 0.05, 3.6, 2.9, 2.4, 2.8); put(-0.95, -0.45, 0.66, 0.66, 2.5, 3.55); put(0.3, 0.15, 2.5, 0.75, 2.8, 3.45); }
    if (i === 4) { put(0, -0.05, 3.3, 2.35, 2.12, 2.4); put(0, 1.1, 2.9, 0.22, 2.2, 2.9); put(0, 1.1, 1.8, 0.22, 2.9, 3.6); }
    if (i === 5) out.push(roof(s.x, s.z, 3.6, 3.1, 2.08, 1.5, s.ry));
  });
  const { carousel: C, pyramid: P, till: K, crib: B, store: S, treeSale: T } = MARKET;
  out.push(cone(C.x, C.z, 0.46, 0.42, 0.2, 2.4), cone(C.x, C.z, 2.42, 2.4, 2.32, 2.72), cone(C.x, C.z, 2.42, 0.1, 2.72, 3.75));
  out.push(cone(P.x, P.z, P.r, 0.2, 0, 4.4), cone(K.x, K.z, 0.42, 0.4, 0, 2), cone(K.x, K.z, 0.66, 0.05, 2, 2.4));
  out.push(box(B.x, B.z, B.w, B.d, 0, 1.6), box(S.x, S.z, S.w, S.d, 0, 1), cone(T.x, T.z, T.w / 2, 0.3, 0, 1.6));
  return out;
}
function landmarks(): Solid[] {
  const out: Solid[] = [];
  // Kirche: Schiff, Chor, dann Turm mit vier Giebeln, Helm und Hahn
  out.push(box(-22, -22.1, 7, 9, 0, 5.35), roof(-22, -22.1, 9, 8, 5.3, 4.55, Math.PI / 2), cone(-22, -27.1, 2.4, 2.4, 0, 4.95), cone(-22, -27.1, 2.7, 0.1, 4.95, 8.5));
  out.push(box(-22, -15.8, 4.1, 4.1, 0, 14.8), roof(-22, -15.8, 4.1, 4.1, 14.8, 2.3), roof(-22, -15.8, 4.1, 4.1, 14.8, 2.3, Math.PI / 2), cone(-22, -15.8, 1.9, 0.1, 14.8, 24.9), box(-22, -15.8, 0.3, 0.3, 24.9, 26.2));
  // Laderampe, Güterschuppen (vorn und zum Gleis hin offen) und Bauhof
  out.push(box(-14, 55.3, 28, 2.7, 0, 0.95), roof(-24.5, 55.3, 7.4, 3.3, 3.1, 1.8), box(-24.5, 56.45, 6.8, 0.1, 2.95, 3.25), box(-24.5, 56.5, 0.98, 0.16, 0.98, 2.95));
  for (const s of [-1, 1]) out.push(box(-24.5 + s * 3.36, 55.3, 0.08, 2.4, 0.98, 3.25), box(-24.5 + s * 2.135, 54.14, 2.37, 0.08, 0.98, 3.25));
  // Fahrzeughalle: Rückwand, Seiten, Pfeiler, Sturz und Dach. Durch die beiden Tore sieht man hinein.
  out.push(box(12, 54.28, 7.2, 0.16, 0, 3.2), box(12, 58.37, 7.2, 0.26, 2.7, 3.2), roof(12, 56.35, 4.8, 7.2, 3.1, 2.1, Math.PI / 2));
  for (const x of [8.48, 15.52]) out.push(box(x, 56.3, 0.16, 4.2, 0, 3.2));
  for (const x of [8.55, 12, 15.45]) out.push(box(x, 58.33, 0.36, 0.34, 0, 2.72));
  // Salzturm auf Stelzen, Pausenraum, Kegeltanne; Kran mit Ausleger, Gegengewicht und Adventskranz
  out.push(box(2.25, 54.95, 0.6, 0.6, 0, 6.2), box(2.67, 57, 0.4, 4.2, 4.55, 6.45, 0.2), box(2.13, 54.34, 0.8, 0.42, 4.2, 4.7, 0.2), cone(3.08, 59.07, 1.1, 1.1, 2.8, 4.2));
  out.push(box(-19.2, 55.7, 2.8, 2.6, 3.05, 5.7), box(6.4, 56.35, 4, 4.3, 0, 3.9), cone(-32.6, 56.5, 1.3, 0.1, 0, 3.6));
  for (const t of trafos) out.push(box(t.x, t.z, 1.8, 1.6, 0, 2.15, t.ry), roof(t.x, t.z, 2.1, 1.9, 2.1, 0.8, t.ry));
  // Tunnelportale: zwei Pfeiler und der Bogen darüber
  for (const p of portals) {
    const ry = Math.atan2(p.dx, p.dz), L = from(p.x + p.dx * 0.6, p.z + p.dz * 0.6, ry);
    for (const s of [-1, 1]) out.push(box(...L(s * 3.4, 0), 3.4, 1.2, -0.3, 7.5, ry));
    out.push(box(...L(0, 0), 9.6, 1.2, 3.7, 7.6, ry));
  }
  for (const p of roehren.filter((r) => r.art === 'gips').flatMap((r) => r.mund)) {
    const ry = Math.atan2(p.dx, p.dz), L = from(p.x + p.dx * 0.7, p.z + p.dz * 0.7, ry);
    for (const s of [-1, 1]) out.push(box(...L(s * 2.45, 0), 1.9, 1.5, p.y - 0.3, p.y + 4.5, ry));
    out.push(box(...L(0, 0), 7.2, 1.5, p.y + 3.7, p.y + 7.3, ry));
  }
  // Seilbahn: Talstation mit Maschinenturm, Bahnsteig und Wärterhäuschen im Bergdorf, Schindelpilz auf dem Gipfel, Skihütte
  const tilt = Math.atan2(TAL.x - MITTE.x, TAL.z - MITTE.z), V = from(TAL.x, TAL.z, tilt), Q = from(MITTE.x, MITTE.z, tilt), my = MITTE.y, gy = GIPFEL.y;
  out.push(box(TAL.x, TAL.z - 0.4, 5.3, 6, 0, 1.76), box(...V(0, -2.55), 1.4, 0.08, 1.76, 4.5, tilt), box(...V(0, -2.1), 1.54, 1.96, 4.42, 6.1, tilt), roof(...V(0, -2.1), 2.6, 1.6, 6, 1.05, tilt + Math.PI / 2));
  out.push(box(...Q(-0.1, 0.72), 1, 2, my + 1.3, my + 1.42, tilt), box(MITTE.x - 3.2, MITTE.z + 0.35, 1.12, 1.2, my - 0.7, my + 1.53), roof(MITTE.x - 3.2, MITTE.z + 0.35, 1.6, 1.36, my + 1.44, 0.68, Math.PI / 2));
  out.push(cone(GIPFEL.x, GIPFEL.z, 1.25, 0.8, gy - 0.4, gy + 0.8), cone(GIPFEL.x, GIPFEL.z, 0.34, 0.26, gy + 0.8, gy + 4.7), cone(GIPFEL.x, GIPFEL.z, 2.75, 0.1, gy + 4.65, gy + 6.85));
  const ski = heightAt(105.25, -2.4), H = from(105.25, -2.4, -Math.PI / 2);
  out.push(box(105.25, -2.4, 4.1, 3.4, ski - 0.5, ski + 2.17, -Math.PI / 2), roof(105.25, -2.4, 5, 4.6, ski + 1.81, 1.87, -Math.PI / 2), box(...H(-0.9, -0.5), 0.6, 0.6, ski + 2.9, ski + 4.5, -Math.PI / 2));
  // Gittermasten: Man sieht zwar hindurch, ruhiger ist es daneben.
  for (const [i, [a, b]] of ([[TAL, MITTE], [MITTE, GIPFEL]] as const).entries())
    for (const [t] of PROPS[i]!) {
      const x = lerp(a.x, b.x, t), z = lerp(a.z, b.z, t), y = heightAt(x, z);
      let arm = 0;
      for (let q = 0; q < CABLE_LEN; q += 0.2) {
        const r = ropeAt(q);
        if (Math.hypot(r.x - x, r.z - z) < 1.6) arm = Math.max(arm, r.y + 0.55);
      }
      out.push(cone(x, z, Math.min(0.62, 0.3 + (arm - y) * 0.022), 0.2, y - 0.3, arm), box(x, z, 2.9, 0.24, arm, arm + 0.24, Math.atan2(b.x - a.x, b.z - a.z)));
    }
  // Bahntechnik: Stellwerk, Wasserkran, Bekohlung, Signalmasten
  const { stellwerk: sw, wasserkran: wk, bekohlung: bk } = PLACES;
  out.push(box(sw.x, sw.z, 3.6, 2.4, 0, 4.5, sw.yaw), box(wk.x, wk.z, 0.5, 0.5, 0, 3, wk.yaw), box(bk.x, bk.z, 1, 0.9, 0, 0.8, bk.yaw), box(bk.x, bk.z, 0.4, 0.4, 0.8, 4.3, bk.yaw));
  for (const q of POSTS) out.push(box(q.x, q.z, 0.25, 0.25, 0, 3.9, q.yaw));
  // Bergdorf: Kapelle, Alm, Sonnenterrasse mit Schirm, Heuschober. Die Alm ist vorn offen.
  const ky = heightAt(66.8, -25);
  out.push(box(66.8, -25.2, 2.9, 4.2, ky, ky + 2.35), roof(66.8, -25.2, 4.55, 3.5, ky + 2.34, 2, Math.PI / 2), box(66.8, -23.6, 1.4, 1.4, ky, ky + 5.5), cone(66.8, -23.6, 0.8, 0.05, ky + 5.5, ky + 8.1));
  out.push(box(71.8, -20.88, 4.7, 2.75, ky - 0.6, ky + 0.36), box(71.8, -22.19, 4.7, 0.14, ky + 0.36, ky + 2.65), roof(71.8, -20.88, 5.3, 3.45, ky + 2.65, 1.2));
  for (const s of [-1, 1]) out.push(box(71.8 + s * 2.29, -20.88, 0.14, 2.75, ky + 0.36, ky + 2.65));
  out.push(box(67.75, -20.53, 2.8, 2.5, ky, ky + 0.25), cone(67.25, -20.65, 0.95, 0.05, ky + 1.75, ky + 2.35), box(60.4, -24.2, 2.4, 1.1, ky, ky + 2.3, -Math.PI / 2));
  // Sternwarte: Turm mit Kuppel, Vorbau, dahinter die vorn offene Stube
  const [sx, sz] = [86.4, -45.4], sy = PEAK.y;
  out.push(cone(sx, sz, 2.5, 2.5, sy - 0.3, sy + 2.7), cone(sx, sz, 2.6, 1.3, sy + 2.7, sy + 5.1), box(sx - 3, sz + 0.55, 1.9, 2.5, sy, sy + 1.9), roof(sx - 3, sz + 0.6, 2.9, 2.4, sy + 1.9, 0.95, Math.PI / 2));
  out.push(box(sx + 3.15, sz - 3.1, 4.5, 3.8, sy - 2, sy + 0.32), box(sx + 3.15, sz - 4.95, 4.5, 0.12, sy, sy + 2.86), box(sx + 3.15, sz - 3.1, 4.8, 4.2, sy + 2.3, sy + 2.9));
  for (const x of [0.95, 5.35]) out.push(box(sx + x, sz - 3.1, 0.12, 3.8, sy, sy + 2.5));
  // See: Hütte und Pavillon. Der Pavillon ist ringsum offen, nur sein Dach zählt.
  const hy = heightAt(HUT.x, HUT.z), py = heightAt(PAVILION.x, PAVILION.z);
  out.push(box(HUT.x, HUT.z, 5, 3, hy, hy + 2.15, HUT.ry), roof(HUT.x, HUT.z, 5.5, 3.84, hy + 2.1, 1.5, HUT.ry), cone(PAVILION.x, PAVILION.z, 2.45, 0.1, py + 2.5, py + 4.2));
  // Burgruine: Turm, Giebel, Ostmauer und zwei Torpfeiler
  out.push(cone(-83.75, -33.15, 2.5, 2.3, 7.8, 18.9), box(-79.29, -38.73, 7, 0.5, 5.6, 15.2, 0.4), box(-74.85, -36.48, 0.5, 7.2, 6, 10.4, 0.4));
  out.push(box(-78.86, -30.23, 1.05, 0.7, 7.6, 11.6, 0.4), box(-75.88, -31.48, 1.05, 0.7, 7.6, 10.8, 0.4));
  out.push(cone(TWEEZERS[0], TWEEZERS[1], 0.9, 0.3, 0, 9.6));
  // Wunschpost mit Kasten; Klassenzimmer im Obergeschoss, darunter ist frei
  out.push(box(13.75, -3.85, 1.7, 1.1, 0, 2.5), box(15.45, -4.2, 1.8, 1.8, 0, 2.5), box(11.88, -3.44, 1.1, 0.62, 0, 2.1, 0.44), box(-40.2, -4.2, 2.1, 2.7, 1.85, 4.2));
  // Gartenlauben
  for (const x of [-25, -14.8, -10.5, 20.7, 24.6, 34.8, 38.6]) out.push(box(x, 69.3, 2.5, 2.4, 0, 2.15));
  return out;
}
/** Zwischendecken und Trennwände der Fabrik. Maschinen fehlen: Zwischen ihnen findet das Auge seinen Weg. */
function factory(): Solid[] {
  const W = WORKSHOP, z = (W.z0 + TOWN_Z) / 2, d = TOWN_Z - W.z0, out: Solid[] = [];
  const slab = (x0: number, x1: number, y: number, h: number) => out.push(box((x0 + x1) / 2, z, x1 - x0, d, y - h, y));
  for (const f of [1, 2]) slab(W.x0, W.x1, FLOOR[f]!, 0.36);
  slab(W.wingX, W.x1, FLOOR[3], 0.36);
  // Trennwände gehen hinten bis zur Decke; davor läuft über Bahn und Gang nur ein Sturz durch.
  const wall = (x: number, f: number) => {
    const y = FLOOR[f]!, top = f === 3 ? W.y1 : FLOOR[f + 1]! - 0.3;
    out.push(box(x, W.z0 + 1.1, 0.3, 2.2, y, top));
    // Pfosten an der Schnittkante
    out.push(box(x, TOWN_Z - 0.22, 0.4, 0.44, y - 0.2, top + 0.1));
    if (!(f === 2 && x === W.wingX)) out.push(box(x, W.z0 + 4.65, 0.3, 4.9, y + 3.3, top));
  };
  for (const [x, top] of [[W.x0, W.wingY], [W.x1, W.y1]] as const) out.push(box(x, TOWN_Z - 0.22, 0.4, 0.44, W.y0, top));
  for (const [f, xs] of [[0, [-101, -98, -86.6, -79.2]], [1, [-101, -98, -84.6, -76.2]], [2, [-98, -83.5]], [3, [-86.6, -76]]] as const) for (const x of xs) wall(x, f);
  return out;
}

/** Alles Feste der heutigen Stadt; im Westwald genügen die Grundflächen aus seinem Plan. Häuser mit eigener Hülle zählen nur mit ihrem Rumpf, Dach und Anbauten nennt ihr Areal in `blocks`. `trees` ist das Ergebnis von plantTrees(); es ist bei gleichem Startwert immer dasselbe. */
/** Die Christbaumkugeln der Kugelallee hängen in Kopfhöhe. Ihre Töpfe stehen im Lageplan. */
const kugeln = (): Solid[] => PLATZ.map((q) => {
  const [x, z] = toTable(ALLEE, q.x - Math.sign(q.x) * OUT, q.z), y = heightAt(...toTable(ALLEE, q.x, q.z)) + HANG;
  return box(x, z, 2 * R, 2 * R, y - R, y + R);
});
export function citySolids(trees: readonly TreeSpot[], extra: readonly Block[] = []): Solid[] {
  const site = townSite(trees);
  return [...houses.flatMap((h) => (h.shell ? [box(h.x, h.z, h.w, h.d, h.y - 0.2, h.y + h.floors * 2 + 0.45, h.ry)] : houseSolids(h, site, TOWN[h.id]))), ...trees.map(treeSolid), ...station(), ...market(), ...landmarks(), ...factory(), ...kugeln(), ...lampenarm(), ...[...westwald.blocks!, ...extra].map(blockSolid)];
}
const W = WORKSHOP;
const hollows: Hollow[] = [
  { x0: W.x0, x1: W.wingX, z0: W.z0, z1: TOWN_Z + 1, y0: W.y0, y1: W.wingY },
  { x0: W.wingX, x1: W.x1, z0: W.z0, z1: TOWN_Z + 1, y0: W.y0, y1: W.y1 },
];
export const cityTerrain: Terrain = { half: [HALF_X, HALF_Z], height: heightAt, floor: floorAt, hollows, roehren };
export const cityWalls: ViewWall[] = [
  { id: 'fabrik', x: (W.x0 + W.x1) / 2, z: TOWN_Z, ry: 0, w: W.x1 - W.x0, low: W.y0 + 2, high: (u) => workshopTop((W.x0 + W.x1) / 2 + u) - 2, depth: 4, room: TOWN_Z - W.z0 },
];

const o = pose(), q = { ...pose(), dy: 0 };
/** Der Grillstand hat weder Klappe noch Tür. */
const GRILL = 3;
/** Lauf des Seils je Sekunde bei vollem Strom, wie in `World.step` */
const ROPE_SPEED = 1.9;
/** Züge, Autos, Gondeln und Budenklappen, wie sie in `ahead` Sekunden ungefähr stehen werden */
export function movers(w: World, ahead = 0): Solid[] {
  const out: Solid[] = [];
  for (const t of w.rail.trains)
    t.cars.forEach((c, k) => {
      if (ahead && t.v > 0.05) trainAt(w, t.id, c.back + c.len / 2, ahead, o);
      else w.rail.carPose(t, k, o);
      out.push({ kind: 'quader', x: o.x, z: o.z, ry: Math.atan2(o.dx, o.dz), w: 1.7, d: c.len, y0: 0.1, y1: 2.8, of: `zug:${t.id}` });
    });
  w.ring.trains.forEach(({ line, v }, n) => v.cars.forEach((c, k) => {
    line.carPose(v, k, q, v.v * ahead);
    out.push({ kind: 'quader', x: q.x, z: q.z, ry: Math.atan2(q.dx, q.dz), w: 1.7, d: c.len, y0: q.y + 0.1, y1: q.y + 2.8, of: `ring:${n}` });
  }));
  for (const c of w.traffic.cars) {
    carAt(w, c.id, ahead, o);
    out.push({ kind: 'quader', x: o.x, z: o.z, ry: Math.atan2(o.dx, o.dz), w: 1.5, d: c.body, y0: o.y + 0.1, y1: o.y + 2.1, of: `auto:${c.id}` });
  }
  // Buden: Klappe (offen ein Vordach), Ware auf oder über der Theke, offene Tür. Maße wie in view/market.ts.
  w.market.booths.forEach((b, i) => {
    if (i === GRILL) return;
    const s = stalls[i]!, L = from(s.x, s.z, s.ry), D = s.z < 5 ? 1 : -1, e = 1.78 * b.open * b.open * (3 - 2 * b.open), reach = Math.max(0.1, 0.94 * Math.sin(e)), tip = 2.02 - 0.94 * Math.cos(e);
    out.push(box(...L(0, 1.09 + reach / 2), 2.76, reach, Math.min(tip, 2), Math.max(tip, 2.05), s.ry));
    if (b.open > 0.02 && b.stock) {
      // Herzen und Sterne hängen als Reihe in der Öffnung, alles andere steht auf der Theke.
      const [y0, y1, d] = i === 5 ? [1.62, 1.98, 0.1] : i === 7 ? [1.6, 1.98, 0.25] : [1.03, i === 4 ? 1.4 : 1.25, 0.4];
      out.push(box(...L(0, 0.92 - d / 2), 2.6, d, y0, y1, s.ry));
    }
    if (b.staffed) out.push(box(...L(D * 1.61, -1.3), 0.06, 0.86, 0.1, 1.7, s.ry + D * 2.75));
  });
  // Gondeln: Wanne und Dach. Dazwischen sind sie offen, dort sieht man die Fahrgäste.
  const line = w.people.cableway;
  for (let i = 0; i < line.cabins.length; i++) {
    const r = ropeAt(line.place(i) + ahead * ROPE_SPEED * w.power.level[4]!);
    for (const [y0, y1] of [[-2.5, -1.88], [-1.21, -0.75]] as const) out.push({ kind: 'quader', x: r.x, z: r.z, ry: r.heading, w: 1.2, d: 1.3, y0: r.y + y0, y1: r.y + y1 });
  }
  if (plans.vorlaeufig) out.push(...koerper(w));
  return out;
}

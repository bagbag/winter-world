import { TAU, clamp, lerp, makeRng, type Rng } from '../../core/math.ts';
import { SNOW, SNOW_SHADE, Skin, color, type P3, type TreeShape } from './skin.ts';

type Habit = {
  seed: number;
  /** Halbmesser unten, Höhe der untersten Zweige, Zahl der Quirle, Zweige im untersten Quirl */
  r: number; foot: number; tiers: number; boughs: number;
  /** Umriss: 1 Kegel, kleiner bauchig, größer spitz ausgezogen */
  taper: number;
  /** Hang der Zweige zur Länge und wie sehr die Spitze wieder steigt */
  droop: number; lift: number;
  /** Anteil der Zweige, auf denen Schnee liegt */
  load: number;
  /** Unregelmäßigkeit in Länge und Lücken */
  wild: number;
  green: number; bark: number; stem: number;
};
const TOP = 4.4;
type Bough = { a: number; y: number; r: number; w: number; tier: number; snow: number; tone: number };

const radius = (h: Habit, t: number): number => h.r * (1 - t) ** h.taper + 0.05;

/** Ein Quirl nach dem anderen, unten weit, oben eng. Alle Feinheiten lesen dieselbe Liste. */
function boughs(h: Habit, tiers: number, share: number, rng: Rng): Bough[] {
  const out: Bough[] = [];
  let turn = rng() * TAU;
  for (let i = 0; i < tiers; i++) {
    const t = i / tiers, n = Math.max(3, Math.round(h.boughs * share * (1 - t * 0.55)));
    turn += 2.1;
    for (let k = 0; k < n; k++) {
      const a = turn + ((k + (rng() - 0.5) * 0.5 * h.wild) / n) * TAU, r = radius(h, t) * (1 + (rng() - 0.62) * 0.55 * h.wild);
      out.push({
        a, r, w: Math.min(r * 0.62, (Math.PI * r) / n) * 1.12, tier: i, snow: rng(), tone: 0.82 + rng() * 0.36 + t * 0.12,
        y: lerp(h.foot, TOP * 0.93, t ** 0.92) + (rng() - 0.5) * 0.16 * h.wild,
      });
    }
  }
  return out;
}

const conifer = (h: Habit): TreeShape => (g, level) => {
  const rng = makeRng(h.seed), body = new Skin(), snow = new Skin();
  const G = color(h.green), dark = G.clone().multiplyScalar(0.36), tip = G.clone().lerp(color(0x8fb59a), 0.28);
  const tiers = level === 0 ? h.tiers : level === 1 ? Math.max(4, Math.round(h.tiers * 0.72)) : 4;
  const list = level === 2 ? [] : boughs(h, tiers, level ? 0.62 : 1, rng);
  const at = (a: number, r: number, y: number, side = 0): P3 => [Math.cos(a) * r - Math.sin(a) * side, y, Math.sin(a) * r + Math.cos(a) * side];
  for (const b of list) {
    const gap = (TOP - h.foot) / tiers, drop = b.r * h.droop, up: P3 = [Math.cos(b.a) * 0.45, 0.9, Math.sin(b.a) * 0.45], down: P3 = [Math.cos(b.a) * 0.4, -0.9, Math.sin(b.a) * 0.4];
    const green = G.clone().multiplyScalar(b.tone), light = tip.clone().multiplyScalar(b.tone);
    const laden = b.snow < h.load * 0.45, dusted = b.snow < h.load;
    const root = at(b.a, b.r * 0.1, b.y + gap * 0.62), end = at(b.a, b.r, b.y - drop + b.r * h.lift);
    if (level) {
      const s = b.r * 0.6, L = at(b.a, s, b.y - drop * 0.75, b.w * 1.1), R = at(b.a, s, b.y - drop * 0.75, -b.w * 1.1), M = at(b.a, s, b.y - drop * 0.45);
      const q = laden || (dusted && b.tier % 2 === 0) ? snow : body, c = q === snow ? SNOW : green;
      q.tri(root, L, M, up, c, 0.35);
      q.tri(root, M, R, up, c, 0.35);
      body.tri(M, L, end, up, laden ? SNOW_SHADE : light, 0.35);
      body.tri(M, end, R, up, laden ? SNOW_SHADE : light, 0.35);
      continue;
    }
    const s = b.r * 0.66, y = b.y - drop * 0.62, puff = dusted ? 0.055 : 0;
    const S1 = at(b.a, s * 0.98, y - b.w * 0.2, b.w), S2 = at(b.a, s * 0.98, y - b.w * 0.2, -b.w);
    const N1 = at(b.a, s * 1.02, y - b.w * 0.06, b.w * 0.42), N2 = at(b.a, s * 1.02, y - b.w * 0.06, -b.w * 0.42), M = at(b.a, s * 0.94, y + b.w * 0.16 + puff);
    const wing = laden ? snow : body, wingC = laden ? SNOW_SHADE : green;
    wing.tri(root, S1, N1, up, wingC, 0.3);
    wing.tri(root, N2, S2, up, wingC, 0.3);
    const back = dusted ? snow : body, backC = dusted ? SNOW : green;
    back.tri(root, N1, M, up, backC, 0.3);
    back.tri(root, M, N2, up, backC, 0.3);
    body.tri(M, N1, end, up, laden ? SNOW : light, 0.3);
    body.tri(M, end, N2, up, light, 0.3);
    body.tri(root, S1, S2, down, dark);
    body.tri(N1, N2, end, down, dark);
  }
  // Wipfel und dunkler Kern, damit man zwischen den Zweigen nicht hindurchsieht
  if (level < 2) {
    const n = level ? 5 : 7, k = level ? 0.62 : 0.56;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU, b = ((i + 1) / n) * TAU, m = (a + b) / 2;
      body.tri(at(a, h.r * k, h.foot + 0.08), at(b, h.r * k, h.foot + 0.08), [0, TOP * 0.95, 0], [Math.cos(m), 0.3, Math.sin(m)], dark, 0.3);
      if (level === 0) body.tri(at(a, h.r * k, h.foot + 0.08), at(b, h.r * k, h.foot + 0.08), [0, h.foot + 0.3, 0], [0, -1, 0], dark);
    }
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU, b = ((i + 1) / 3) * TAU, m = (a + b) / 2;
      body.tri(at(a, 0.12, TOP * 0.88), at(b, 0.12, TOP * 0.88), [0, TOP + 0.12, 0], [Math.cos(m), 0.3, Math.sin(m)], tip, 0.3);
    }
  } else {
    // Von fern: vier Kränze, deren Flächen im selben Verhältnis weiß und grün sind
    const n = 5;
    for (let i = 0; i < tiers; i++) {
      const t0 = i / tiers, t1 = Math.min(1, (i + 1.7) / tiers), y0 = lerp(h.foot, TOP, t0) - h.r * h.droop * 0.7 * (1 - t0), y1 = i === tiers - 1 ? TOP + 0.1 : lerp(h.foot, TOP, t1), r = radius(h, t0) * 0.9;
      for (let k = 0; k < n; k++) {
        const a = ((k + i * 0.4) / n) * TAU, b = a + TAU / n, m = (a + b) / 2, white = clamp(h.load * 0.5 + (rng() - 0.5) * 0.45);
        body.tri(at(a, r, y0), at(b, r, y0), [0, y1, 0], [Math.cos(m), 0.75, Math.sin(m)], G.clone().multiplyScalar(0.8).lerp(SNOW, white), 0.4);
      }
    }
  }
  body.into(g, 0.12);
  snow.into(g, 1);
  g.cyl(h.stem * 0.8, h.stem * 1.25, h.foot + 0.5, 0, -0.3, 0, h.bark, { snow: 0 }, level === 0 ? 6 : 3);
};

/** Waldfichte: hängende Zweige, Spitzen wieder aufgebogen */
export const fichte = conifer({ seed: 11, r: 1.22, foot: 0.62, tiers: 8, boughs: 8, taper: 0.95, droop: 0.42, lift: 0.1, load: 0.55, wild: 0.8, green: 0x2a5740, bark: 0x54392a, stem: 0.13 });
/** Weißtanne: breite, fast waagrechte Etagen */
export const tanne = conifer({ seed: 23, r: 1.5, foot: 0.5, tiers: 7, boughs: 9, taper: 0.82, droop: 0.2, lift: 0.04, load: 0.42, wild: 0.55, green: 0x1f4b39, bark: 0x6a5a50, stem: 0.15 });
/** Hochlagenfichte: schmale Säule unter schwerer Last */
export const saeule = conifer({ seed: 37, r: 0.78, foot: 0.4, tiers: 10, boughs: 6, taper: 0.7, droop: 0.75, lift: 0, load: 0.92, wild: 0.6, green: 0x2c5145, bark: 0x54392a, stem: 0.11 });
/** Wetterfichte am Waldrand: hoher kahler Stamm, zerzaust und lückig */
export const wetterfichte = conifer({ seed: 58, r: 1.3, foot: 1.25, tiers: 7, boughs: 6, taper: 0.88, droop: 0.36, lift: 0.12, load: 0.5, wild: 1.7, green: 0x33573a, bark: 0x5d4434, stem: 0.15 });
/** Jungwuchs: buschig bis zum Boden; wird klein gepflanzt */
export const jungfichte = conifer({ seed: 71, r: 1.75, foot: 0.3, tiers: 5, boughs: 8, taper: 1.05, droop: 0.12, lift: 0.2, load: 0.34, wild: 0.7, green: 0x3d6f4c, bark: 0x54392a, stem: 0.12 });

/** Entscheidet aus den Daten eines Hauses und seinem Platz, wie es aussieht. Zeichnet nichts. */
import { makeRng, type Rng } from '../../core/math.ts';
import type { Shell, Site } from './pen.ts';

export type Side = 'vorn' | 'hinten' | 'links' | 'rechts';
export type Row = 'drei' | 'paare' | 'vier' | 'fünf';
export type RoofKind = 'sattel' | 'krüppel' | 'mansard' | 'walm';
export type GableKind = 'glatt' | 'stufen' | 'schweif';
export type Trade = 'uhren' | 'bücher' | 'hüte' | 'tee' | 'schlüssel' | 'blumen';
export type Folk = 'kinder' | 'garten' | 'ski' | 'katze' | 'werkstatt' | 'ordnung' | 'vögel';
export type Snow = 'voll' | 'gerutscht' | 'sonne' | 'schwer';

export type Look = {
  wall: number; base: number; trimC: number; timber: number; roofC: number; shutter: number; doorC: number;
  /** Farbe des Erdgeschosses, wenn es anders gebaut ist */
  ground: number | null;
  roof: RoofKind; gable: GableKind; pitch: number; snow: Snow;
  row: Row; shutters: boolean; jetty: number;
  /** Muster im Fachwerk */
  frame: 'mann' | 'kreuz' | 'raute' | 'schlicht';
  bay: 'erker' | 'turm' | 'balkon' | 'loggia' | null;
  /** Seite, an der Turm oder seitlicher Erker sitzt: −1 links, 1 rechts */
  hand: 1 | -1;
  dormers: number; cross: boolean;
  shop: Trade | null; porch: boolean;
  chimney: 'ziegel' | 'putz' | 'doppelt' | 'rohr';
  lights: 'warm' | 'bunt' | null;
  folk: Folk;
  /** Freie Luft je Seite bis zum nächsten festen Hindernis, höchstens 3 */
  gap: Record<Side, number>;
  /** Freier Boden je Seite, höchstens 2,6 */
  yard: Record<Side, number>;
};

const hash = (s: string): number => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};
/** Eigene Zufallsfolge je Haus und Thema: Eine Änderung am Hof würfelt die Fassade nicht neu. */
export const dice = (h: Shell, topic: string): Rng => makeRng((Math.floor(h.seed * 4294967295) ^ hash(topic)) >>> 0);
/** Startwert eines Hauses aus seinem festen Schlüssel, für `HousePlan` */
export const seedOf = (key: string): number => makeRng(hash(key))();

const WALL: Record<Shell['style'], readonly number[]> = {
  fachwerk: [0xf0e6d0, 0xe8d3a8, 0xe3ddcb, 0xd9b98c, 0xcfd4c2, 0xe6c4ac],
  putz: [0xd8ab62, 0xb9705c, 0x86a294, 0xd9c998, 0x8ea6b8, 0xc9958a, 0xe2dac8, 0xa9b086, 0x9a8fa6],
  backstein: [0x8f5040, 0x7c4438, 0xa06a4c, 0x6f463e],
  holz: [0x8a4a3c, 0x7a5a3e, 0x5f7468, 0xb08a4e, 0x56616e, 0xcdc3ad],
};
const ROOF = [0x8a4a38, 0x74413a, 0x55504f, 0x4a535d, 0x9a5b40, 0x5c4438, 0x4d5a52];
const SHUTTER = [0x4c6a54, 0x7a3f38, 0x44607a, 0x6e5438, 0x38544f, 0x8a6a34];
const DOOR = [0x7a2f2c, 0x2f5a46, 0x31506e, 0x6b4423, 0x8a6a2c, 0x43384e];
const TIMBER = [0x4a3022, 0x3a2a24, 0x5e3a26, 0x6a2f28];

const GAP = 3, YARD = 2.6;
/** Abstand vor einer Wand, bis etwas Festes kommt (`gap`) und bis der freie Boden endet (`yard`) */
function reach(h: Shell, side: Side, site: Site): { readonly gap: number; readonly yard: number } {
  let yard = -1;
  const c = Math.cos(h.ry), s = Math.sin(h.ry), along = side === 'vorn' || side === 'hinten' ? h.w : h.d, deep = (side === 'vorn' || side === 'hinten' ? h.d : h.w) / 2;
  for (let t = 0.1; t < GAP; t += 0.1)
    // Vor der Tür läuft immer ein Weg; dort zählen nur die Hausecken
    for (const k of side === 'vorn' ? [-0.5, 0.5] : [-0.5, -0.25, 0, 0.25, 0.5]) {
      const u = k * along, v = deep + t;
      const [lx, lz] = side === 'vorn' ? [u, v] : side === 'hinten' ? [u, -v] : side === 'links' ? [-v, u] : [v, u];
      const use = site.use(h.x + lx * c + lz * s, h.z - lx * s + lz * c);
      if (yard < 0 && use !== 'frei') yard = t < YARD ? t - 0.1 : YARD;
      if (use === 'belegt') return { gap: t - 0.1, yard };
    }
  return { gap: GAP, yard: yard < 0 ? YARD : yard };
}

const decided = new WeakMap<Site, Map<Shell, Look>>();

/** Bühne und Kamera fragen nach denselben Häusern: Gewürfelt und gemessen wird einmal. */
export function lookOf(h: Shell, site: Site): Readonly<Look> {
  let all = decided.get(site);
  if (!all) decided.set(site, (all = new Map()));
  let l = all.get(h);
  if (!l) all.set(h, (l = decide(h, site)));
  return l;
}
function decide(h: Shell, site: Site): Look {
  const r = dice(h, 'gestalt'), pick = <T>(l: readonly T[]): T => l[Math.floor(r() * l.length)]!;
  const by = (l: readonly number[], u: number): number => l[Math.min(l.length - 1, Math.floor(u * l.length))]!;
  const sides = ['vorn', 'hinten', 'links', 'rechts'] as const;
  const gap = {} as Look['gap'], yard = {} as Look['yard'];
  for (const s of sides) {
    const r = reach(h, s, site);
    gap[s] = r.gap;
    yard[s] = r.yard;
  }
  const city = yard.vorn < 0.6 && h.floors > 1, wide = h.w > 6.2;
  const hand: 1 | -1 = gap.rechts >= gap.links ? 1 : -1, open = Math.max(gap.links, gap.rechts);
  const l: Look = {
    wall: by(WALL[h.style], (h.hue * 7.3) % 1), base: pick([0x7d776f, 0x8a8074, 0x6c6762]), trimC: pick([0xe6ddc8, 0xefe9dc, 0xd2c3a4]), timber: pick(TIMBER),
    roofC: by(ROOF, h.roof), shutter: pick(SHUTTER), doorC: by(DOOR, h.seed), ground: null,
    roof: 'sattel', gable: 'glatt', pitch: 0.6, snow: pick(['voll', 'gerutscht', 'gerutscht', 'sonne', 'sonne', 'schwer'] as const),
    row: wide ? pick(['drei', 'paare', 'vier', 'fünf'] as const) : pick(['drei', 'drei', 'paare'] as const),
    shutters: r() < 0.55, jetty: 0, frame: pick(['mann', 'kreuz', 'raute', 'schlicht'] as const), bay: null, hand,
    dormers: 0, cross: false, shop: null, porch: false,
    chimney: pick(['ziegel', 'ziegel', 'putz', 'doppelt'] as const), lights: h.seed > 0.75 ? 'bunt' : h.seed > 0.3 ? 'warm' : null,
    folk: pick(['kinder', 'garten', 'ski', 'katze', 'werkstatt', 'ordnung', 'vögel'] as const), gap, yard,
  };
  const u = r();
  if (h.style === 'fachwerk') {
    l.jetty = h.floors > 1 ? 0.13 : 0;
    l.pitch = r.range(0.58, 0.65);
    l.roof = u < 0.35 ? 'krüppel' : 'sattel';
    l.ground = h.floors > 1 && r() < 0.5 ? pick([0x9a8f80, 0xb9a88c]) : null;
    l.shutters = l.shutters && l.row !== 'fünf' && l.row !== 'vier';
    l.bay = h.floors > 1 ? pick(['erker', null, 'balkon'] as const) : null;
  } else if (h.style === 'backstein') {
    l.gable = h.gable ? (u < 0.5 ? 'stufen' : u < 0.75 ? 'schweif' : 'glatt') : 'glatt';
    l.roof = h.gable ? 'sattel' : u < 0.5 ? 'walm' : 'krüppel';
    l.pitch = 0.56;
    l.shutters = false;
    l.bay = h.floors > 1 ? pick(['erker', 'loggia', null] as const) : null;
  } else if (h.style === 'putz') {
    l.roof = u < 0.38 ? 'mansard' : u < 0.6 ? 'krüppel' : 'sattel';
    l.pitch = l.roof === 'mansard' ? 0.5 : r.range(0.52, 0.62);
    l.bay = h.floors > 1 ? (open > 1.6 && r() < 0.6 ? 'turm' : pick(['balkon', 'erker', 'loggia'] as const)) : null;
  } else {
    l.pitch = 0.5;
    l.roof = u < 0.25 ? 'krüppel' : 'sattel';
    l.trimC = 0xefe9dc;
    l.porch = yard.vorn > 0.9;
    l.bay = h.floors > 1 ? 'balkon' : null;
  }
  l.dormers = h.gable ? (r() < 0.5 ? 1 : 0) : 2 - Math.floor(r() * 1.4);
  l.cross = !h.gable && h.floors < 3 && l.roof !== 'walm' && r() < 0.4;
  if (l.cross) l.dormers = 0;
  if (l.gable !== 'glatt') l.snow = l.snow === 'schwer' ? 'voll' : l.snow;
  if (city && h.role === 'wohn' && l.bay !== 'loggia') l.shop = r() < 0.72 ? pick(['uhren', 'bücher', 'hüte', 'tee', 'schlüssel', 'blumen'] as const) : null;
  if (gap.vorn < 0.8 && l.bay !== 'loggia') l.bay = null;

  switch (h.role) {
    case 'bäckerei':
      Object.assign(l, { bay: null, wall: 0xf3e3c0, timber: 0x6a3a22, roofC: 0x9a5b40, frame: 'kreuz', row: 'drei', shutters: false, chimney: 'doppelt', dormers: 1, ground: 0xead2a4, snow: 'sonne', lights: 'warm', folk: 'ordnung', roof: 'sattel' } satisfies Partial<Look>);
      break;
    case 'gasthof':
      Object.assign(l, { bay: 'erker', wall: 0x7f4a3c, gable: 'stufen', row: 'drei', roofC: 0x4d5a52, snow: 'voll', lights: 'warm', doorC: 0x2f5a46, ground: 0xc9b48c } satisfies Partial<Look>);
      break;
    case 'schule':
      Object.assign(l, { bay: null, wall: 0x9a6248, gable: 'glatt', roof: 'sattel', row: 'paare', roofC: 0x4a535d, dormers: 0, snow: 'sonne', chimney: 'ziegel', doorC: 0x31506e, folk: 'kinder', pitch: 0.5 } satisfies Partial<Look>);
      break;
    case 'post':
      Object.assign(l, { bay: null, wall: 0xdcae3c, trimC: 0xf4ecd8, roof: 'mansard', pitch: 0.5, row: 'drei', roofC: 0x4a535d, shutters: false, doorC: 0x31506e, dormers: 1, snow: 'gerutscht', folk: 'ordnung' } satisfies Partial<Look>);
      break;
    case 'club':
      Object.assign(l, { bay: null, row: 'drei', shutters: false, wall: 0xe6d8b8, timber: 0x3a4a54, frame: 'kreuz', jetty: 0, ground: null, doorC: 0x23415c, lights: null, folk: 'werkstatt' } satisfies Partial<Look>);
      break;
    case 'hütte':
      Object.assign(l, { bay: null, pitch: 0.65, roof: 'krüppel', chimney: 'rohr', wall: 0xcdb98e, timber: 0x3a2a24, snow: 'schwer', row: 'drei', shutters: true, shutter: 0x7a3f38, folk: 'werkstatt', porch: true } satisfies Partial<Look>);
      break;
    case 'chalet':
      Object.assign(l, { bay: 'balkon', pitch: 0.36, roof: 'sattel', snow: 'schwer', wall: by([0x8a6240, 0x7a5236, 0x9a7048], h.hue), ground: 0xe4dccb, timber: 0x4e3424, roofC: 0x5a4636, chimney: 'putz', row: 'drei', shutters: true, dormers: 0, cross: false, porch: false, lights: h.seed > 0.3 ? 'warm' : null, folk: h.hue < 0.5 ? 'ski' : 'vögel' } satisfies Partial<Look>);
      break;
    case 'wohn':
  }
  return l;
}

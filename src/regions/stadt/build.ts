import { pose } from '../../core/path.ts';
import { BRIDGE, PEAK, PLATEAU, heightAt, liftPath, poi, quarterAt, roads, skiPath, walk } from '../../world/layout.ts';
import type { RegionScene, Site } from '../contract.ts';
import { scene as altstadt } from './altstadt/build.ts';
import { scene as bahnhof } from './bahnhof/build.ts';
import { scene as bauhof } from './bauhof/build.ts';
import { scene as bergdorf } from './bergdorf/build.ts';
import { scene as burgruine } from './burgruine/build.ts';
import { scene as modellbauklub } from './modellbauklub/build.ts';
import { rock } from '../../view/flora/undergrowth.ts';
import { lamps } from '../../world/lamps.ts';
import { wayDist } from '../../world/walkway.ts';
import { haut } from './modellbauklub/kit.ts';
import { scene as postSchule } from './post-schule/build.ts';
import { scene as schrebergaerten } from './schrebergaerten/build.ts';
import { scene as see } from './see/build.ts';
import { scene as seilbahnPiste } from './seilbahn-piste/build.ts';
import { scene as sternwarte } from './sternwarte/build.ts';
import { scene as tischrand } from './tischrand/build.ts';
import { scene as weihnachtsmarkt } from './weihnachtsmarkt/build.ts';
import { scene as werkstatt } from './werkstatt/build.ts';
import { scene as westwald } from './westwald/build.ts';
import { IRON, WARM, WOOD } from './farben.ts';
import { hebel } from './hebel.ts';

/** Straßenlaternen, Brücke, Wegweiser und Bänke am Weg */
function streets(site: Site): void {
  const g = site.g;
  const o = pose();
  for (const { x, y, z, ry } of lamps) {
    const q = quarterAt(x, z);
    g.at(x, y, z, ry, () => {
      g.cyl(0.13, 0.18, 0.3, 0, 0, 0, 0x26332e, {}, 7);
      g.cyl(0.055, 0.075, 2.6, 0, 0.2, 0, 0x26332e, {}, 6);
      g.cyl(0.2, 0.13, 0.42, 0, 2.8, 0, 0xffd08a, { glow: 4.2, q, snow: 0 }, 6);
      g.cone(0.29, 0.24, 0, 3.22, 0, 0x26332e, {}, 6);
    });
    site.lamp({ x: x + Math.sin(ry) * 0.7, z: z + Math.cos(ry) * 0.7, r: 7.2, color: WARM, power: 0.95, q });
  }
  g.box(BRIDGE.x1 - BRIDGE.x0, 0.36, 7.8, (BRIDGE.x0 + BRIDGE.x1) / 2, -0.34, BRIDGE.z, 0x9a9187, { snow: 0.15 });
  g.box(BRIDGE.x1 - BRIDGE.x0 + 0.01, 0.05, 4.8, (BRIDGE.x0 + BRIDGE.x1) / 2, 0.0, BRIDGE.z, 0x3a3b41, { snow: 0.06 });
  // Mittellinie im selben Takt wie auf der gemalten Fahrbahn (`groundChart`), sonst reißt sie an der Brücke ab
  for (const r of roads) for (let s = 7.5; s < r.path.len - 7.5; s += 2.6) {
    r.path.at(s + 0.55, o);
    if (o.x > BRIDGE.x0 && o.x < BRIDGE.x1 && Math.abs(o.z - BRIDGE.z) < 0.5) g.box(1.1, 0.012, 0.18, o.x, 0.05, o.z, 0xccc7b8, { snow: 0 });
  }
  for (const s of [-1, 1]) {
    g.box(BRIDGE.x1 - BRIDGE.x0 + 0.4, 0.75, 0.32, (BRIDGE.x0 + BRIDGE.x1) / 2, 0, BRIDGE.z + s * 3.95, 0xa39a8e);
    for (const x of [BRIDGE.x0, (BRIDGE.x0 + BRIDGE.x1) / 2, BRIDGE.x1]) g.box(0.6, 1.156, 0.4, x, -0.006, BRIDGE.z + s * 3.95, 0x8d8478);
  }
  /* --------------------------------------------- Wegweiser und Bänke */
  for (const [x, z, text] of [[-15.6, -4.1, 'Markt ◀\uFE0E  ▶\uFE0E Kirche'], [54.4, 12.6, 'See ▶\uFE0E'], [-64, 9.2, '◀\uFE0E Winterwald']] as const) {
    g.cyl(0.05, 0.06, 1.7, x, 0, z, 0x55402c, {}, 6);
    site.sign({ text, w: 1.8, h: 0.36, o: { bg: '#e9d9b4', fg: '#3a2a1c', border: '#6b4a30', px: 120 }, at: [x, 1.55, z + 0.08], ry: 0 });
    // Rückwand, sonst ist die Tafel von hinten unsichtbar
    g.box(1.84, 0.4, 0.04, x, 1.35, z + 0.05, 0x8a6a48, { snow: 0.5 });
  }
  for (const n of [poi['gärten']!, poi.schneemann!]) {
    const w = walk[n]!;
    g.box(1.5, 0.08, 0.45, w.x + 2.2, 0.42, w.z + 0.3, WOOD);
    for (const s of [-0.6, 0.6]) g.box(0.08, 0.42, 0.4, w.x + 2.2 + s, 0, w.z + 0.3, IRON);
  }
}
/** Gefrorener Wasserfall in der Rinne über dem Bach: ein Vorhang, der dem Fels folgt, Zapfen an seinen Stufen, am Fuß eine Scholle über dem Bachanfang */
function icefall(site: Site): void {
  const { g, rng } = site, X = 73.6, TOP = -17.2, FOOT = -11.9, ICE = [0xbfe0ee, 0xd8eef6, 0xa9d4e6] as const;
  // Erst die Falllinie über alle Spalten mitteln, dann gleichmäßig nach Weg teilen: An der Wand braucht es mehr Reihen als auf der Kuppe.
  const at = (u: number, v: number): readonly [number, number, number] => {
    const x = X + (u - 0.5) * (3 + 1.1 * v), z = TOP + (FOOT - TOP) * v, y = Math.max(heightAt(x, z), -0.7);
    const drop = Math.min(1, Math.max(0, (heightAt(x, z - 0.6) - y) / 3)), rib = Math.abs(Math.sin(u * 17 + Math.sin(v * 5) * 0.8)), edge = Math.min(1, Math.min(u, 1 - u) * 7);
    return [x, y + (0.16 + 0.24 * rib) * edge - 0.06, z + drop * (0.35 + 0.35 * rib) * edge];
  };
  g.add(haut(26, 30, at), 0, 0, 0, 1, 1, 1, ICE[0], { snow: 0.35, stuff: 'kristall' });
  for (let i = 0; i < 34; i++) {
    const u = 0.1 + rng() * 0.8, v = 0.42 + rng() * 0.42, [x, y, z] = at(u, v), below = at(u, Math.min(1, v + 0.12))[1];
    // Nur wo der Vorhang steil fällt, hängt ein Zapfen; auf flachem Eis stünde er in der Luft.
    if (y - below > 0.7) g.cone(0.1 + rng() * 0.13, -Math.min(y + 0.3, 0.7 + rng() * 1.3), x, y + 0.1, z + 0.06, ICE[i % 3]!, { snow: 0.3, stuff: 'kristall' }, 6);
  }
  for (let i = 0; i < 9; i++) g.ball(0.5 + rng() * 0.35, X - 1.9 + i * 0.46, -0.5, FOOT + 0.35 + rng() * 0.5, ICE[i % 3]!, { sy: 0.7, snow: 0.7 }, 8);
  const floe = Array.from({ length: 14 }, (_, i) => rng.range(0.85, 1.1) * (i > 7 ? 1.15 : 1));
  g.add(haut(14, 1, (u, v) => { const a = -u * Math.PI * 2, r = (1 - v) * floe[Math.round(u * 14) % 14]!; return [X - 0.1 + Math.cos(a) * 2.3 * r, -0.36, FOOT + 1 + Math.sin(a) * 1.5 * r]; }), 0, 0, 0, 1, 1, 1, ICE[1], { snow: 0.5 });
}
/** Fels und Eis am Berg, zwischen den Grundstücken */
function mountain(site: Site): void {
  const g = site.g;
  const rng = site.rng;
  icefall(site);
  // Felsen
  for (let i = 0; i < 150; i++) {
    const x = rng.range(52, 118), z = rng.range(-72, 2), h = heightAt(x, z);
    if (h < 2.5 || wayDist(x, z) < 1.8 || skiPath.nearest(x, z).d < 4.6 || liftPath.nearest(x, z).d < 2.4 || Math.hypot(x - PLATEAU.x, z - PLATEAU.z) < 11 || Math.hypot(x - PEAK.x, z - PEAK.z) < 8) continue;
    const s = rng.range(0.4, 1.3);
    const turn = rng() * 3;
    // Steiler als 45 Grad bliebe kein Stein liegen, und man sähe seine runde Unterseite.
    if (Math.hypot(heightAt(x + s, z) - heightAt(x - s, z), heightAt(x, z + s) - heightAt(x, z - s)) > 2 * s) continue;
    g.at(x, 0, z, turn, () => rock(g, 0, h - s * 0.35, 0, s, i + 1));
  }
}

export const scene: RegionScene = {
  build: (site) => {
    streets(site);
    mountain(site);
    return { update: hebel(site) };
  },
  districts: {
    'stadt/altstadt': altstadt, 'stadt/bahnhof': bahnhof, 'stadt/bauhof': bauhof, 'stadt/bergdorf': bergdorf, 'stadt/burgruine': burgruine,
    'stadt/modellbauklub': modellbauklub, 'stadt/post-schule': postSchule, 'stadt/schrebergaerten': schrebergaerten, 'stadt/see': see, 'stadt/seilbahn-piste': seilbahnPiste,
    'stadt/sternwarte': sternwarte, 'stadt/tischrand': tischrand, 'stadt/weihnachtsmarkt': weihnachtsmarkt, 'stadt/werkstatt': werkstatt, 'stadt/westwald': westwald,
  },
};

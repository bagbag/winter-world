import { pose } from '../../core/path.ts';
import { BRIDGE, PEAK, PLATEAU, crossingDefs, hasWalk, heightAt, liftPath, poi, quarterAt, roads, skiPath, walk } from '../../world/layout.ts';
import type { RegionScene, Site } from '../contract.ts';
import { scene as altstadt } from './altstadt/build.ts';
import { scene as bahnhof } from './bahnhof/build.ts';
import { scene as bauhof } from './bauhof/build.ts';
import { scene as bergdorf } from './bergdorf/build.ts';
import { scene as burgruine } from './burgruine/build.ts';
import { scene as modellbauklub } from './modellbauklub/build.ts';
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

/** Straßenlaternen, Brücke, Wegweiser und Bänke am Weg */
function streets(site: Site): void {
  const g = site.g;
  const o = pose();
  const lamp = (x: number, z: number, ry: number, y = 0) => {
    const q = quarterAt(x, z);
    g.at(x, y, z, ry, () => {
      g.cyl(0.13, 0.18, 0.3, 0, 0, 0, 0x26332e, {}, 7);
      g.cyl(0.055, 0.075, 2.6, 0, 0.2, 0, 0x26332e, {}, 6);
      g.cyl(0.2, 0.13, 0.42, 0, 2.8, 0, 0xffd08a, { glow: 4.2, q, snow: 0 }, 6);
      g.cone(0.29, 0.24, 0, 3.22, 0, 0x26332e, {}, 6);
    });
    site.lamp({ x: x + Math.sin(ry) * 0.7, z: z + Math.cos(ry) * 0.7, r: 7.2, color: WARM, power: 0.95, q });
  };
  for (const r of roads) {
    if (r.loop && !r.walks) continue;
    let k = 0;
    const far = ['see', 'wald', 'front', 'nord'].includes(r.id) ? 12 : 9.5;
    for (let s = 8.4; s < r.path.len - 7.5; s += far, k++) {
      const side = (k % 2 ? 1 : -1) as 1 | -1;
      r.path.at(s, o, side * (hasWalk(r, side) ? 2.62 : 2.9));
      if (r.id === 'front' && side < 0) continue;
      if (crossingDefs.some((c) => Math.hypot(c.x - o.x, c.z - o.z) < 5) || (o.x > BRIDGE.x0 - 1 && o.x < BRIDGE.x1 + 1 && Math.abs(o.z - 8) < 5)) continue;
      lamp(o.x, o.z, Math.atan2(o.dz * side, -o.dx * side) + Math.PI);
    }
  }
  for (const [x, z] of [[61, -21.8], [68.6, -27.2], [59.9, -26]] as const) lamp(x, z, 1, heightAt(x, z));
  for (const [x, z] of [[80.4, 18.7], [85.6, 18.9]] as const) lamp(x, z, 0, heightAt(x, z));
  g.box(BRIDGE.x1 - BRIDGE.x0, 0.36, 7.8, (BRIDGE.x0 + BRIDGE.x1) / 2, -0.34, BRIDGE.z, 0x9a9187, { snow: 0.15 });
  g.box(BRIDGE.x1 - BRIDGE.x0, 0.05, 4.8, (BRIDGE.x0 + BRIDGE.x1) / 2, 0.0, BRIDGE.z, 0x3a3b41, { snow: 0.35 });
  for (const s of [-1, 1]) {
    g.box(BRIDGE.x1 - BRIDGE.x0 + 0.4, 0.75, 0.32, (BRIDGE.x0 + BRIDGE.x1) / 2, 0, BRIDGE.z + s * 3.95, 0xa39a8e);
    for (const x of [BRIDGE.x0, (BRIDGE.x0 + BRIDGE.x1) / 2, BRIDGE.x1]) g.box(0.6, 1.15, 0.6, x, 0, BRIDGE.z + s * 3.95, 0x8d8478);
  }
  /* --------------------------------------------- Wegweiser und Bänke */
  for (const [x, z, text] of [[-15.6, -4.4, 'Markt ◀  ▶ Kirche'], [54.4, 12.6, 'See ▶'], [-64, 9.2, '◀ Winterwald']] as const) {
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
/** Fels und Eis am Berg, zwischen den Grundstücken */
function mountain(site: Site): void {
  const g = site.g;
  const rng = site.rng;
  // Eingefrorener Wasserfall
  for (let i = 0; i < 46; i++) {
    const x = 73.2 + (rng() - 0.5) * 3.6, t = rng();
    const z = -14.4 + t * 2.6;
    const top = Math.max(0.6, heightAt(x, z - 1.1) + 0.35);
    const l = Math.min(top + 0.8, 1.6 + rng() * 5);
    g.cone(0.16 + rng() * 0.26, -l, x, top, z, [0xbfe0ee, 0xd8eef6, 0x9fcfe4][i % 3]!, { snow: 0.6 }, 7);
  }
  // Felsen
  for (let i = 0; i < 150; i++) {
    const x = rng.range(52, 118), z = rng.range(-72, 2), h = heightAt(x, z);
    if (h < 2.5 || skiPath.nearest(x, z).d < 4.6 || liftPath.nearest(x, z).d < 2.4 || Math.hypot(x - PLATEAU.x, z - PLATEAU.z) < 11 || Math.hypot(x - PEAK.x, z - PEAK.z) < 8) continue;
    const s = rng.range(0.4, 1.3);
    g.ball(s, x, h - s * 0.15, z, [0x6b6870, 0x7a7678, 0x5c5a63][i % 3]!, { sy: 0.8, sx: 1.2, ry: rng() * 3, rz: rng() * 0.6 }, 5);
  }
}

export const scene: RegionScene = {
  build: (site) => {
    streets(site);
    mountain(site);
    return null;
  },
  districts: {
    'stadt/altstadt': altstadt, 'stadt/bahnhof': bahnhof, 'stadt/bauhof': bauhof, 'stadt/bergdorf': bergdorf, 'stadt/burgruine': burgruine,
    'stadt/modellbauklub': modellbauklub, 'stadt/post-schule': postSchule, 'stadt/schrebergaerten': schrebergaerten, 'stadt/see': see, 'stadt/seilbahn-piste': seilbahnPiste,
    'stadt/sternwarte': sternwarte, 'stadt/tischrand': tischrand, 'stadt/weihnachtsmarkt': weihnachtsmarkt, 'stadt/werkstatt': werkstatt, 'stadt/westwald': westwald,
  },
};

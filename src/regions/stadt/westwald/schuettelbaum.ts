import * as THREE from 'three';
import { clamp, smooth } from '../../../core/math.ts';
import { BAUM, baumFuß, baumstand } from '../../../sim/schuettelbaum.ts';
import type { World } from '../../../sim/world.ts';
import { tanne } from '../../../view/flora/conifers.ts';
import type { Geo } from '../../../view/geo.ts';
import type { Site } from '../../contract.ts';

/*
 * Die große Tanne am Bach: steht wie jeder Baum da, bewegt sich aber, wenn man sie schüttelt. Regeln in sim/schuettelbaum.ts.
 * Alles schaut nach Süden, von dort kommt man.
 */
/** Schnee auf den Ästen: Höhe, Winkel, Größe. Beim Schütteln rutscht er herunter und wächst nach. */
const LAST = [[1.05, -0.75, 0.36], [1.25, 0.35, 0.4], [1.85, -0.2, 0.33], [2.05, 0.95, 0.3], [2.7, -0.65, 0.27], [2.85, 0.4, 0.25], [3.5, -0.05, 0.2]] as const;
/** So weit ragen die Äste in dieser Höhe */
const breit = (y: number): number => 1.5 * (1 - y / 4.5) ** 0.82;
const fenster = (t: number, ab: number, bis: number, weich: number): number => smooth(ab, ab + weich, t) * (1 - smooth(bis - weich, bis, t));
const wurf = (t: number, ab: number, y0: number, y1: number): { y: number; an: boolean } => ({ y: Math.max(y1, y0 - 4.5 * Math.max(0, t - ab) ** 2), an: t > ab });

const klumpen = (g: Geo): void => {
  g.ball(1, 0, 0, 0, 0xf2f6fc, { sy: 0.5 }, 9);
  g.ball(0.6, 0.62, -0.08, 0.1, 0xf2f6fc, { sy: 0.5 }, 8);
  g.ball(0.55, -0.6, -0.06, 0.14, 0xf2f6fc, { sy: 0.5 }, 8);
};
const haufen = (g: Geo): void => {
  g.ball(0.8, 0, 0, 0, 0xf2f6fc, { sy: 0.55, sz: 0.8 }, 12);
  g.ball(0.45, 0.62, 0, 0.1, 0xf2f6fc, { sy: 0.6 }, 10);
  g.ball(0.5, -0.6, 0, 0.12, 0xf2f6fc, { sy: 0.5 }, 10);
};
/** Eule: rund, große Augen. Der Kopf ist eigen, er dreht sich. */
const eule = (g: Geo): void => {
  g.snow = 0;
  g.ball(0.3, 0, 0.3, 0, 0x8a5f3c, { sy: 1.15, sz: 0.85 }, 14);
  g.ball(0.22, 0, 0.26, 0.11, 0xe6cda2, { sy: 1.15, sz: 0.75 }, 12);
  for (const [x, y] of [[-0.08, 0.36], [0.08, 0.36], [0, 0.26], [-0.1, 0.18], [0.1, 0.18]] as const) g.ball(0.03, x, y, 0.265 - Math.abs(y - 0.26) * 0.12, 0x9a6a40, { sz: 0.4 }, 6);
  for (const s of [-1, 1]) {
    g.ball(0.15, s * 0.27, 0.3, -0.02, 0x6f4a2e, { sx: 0.4, sy: 1.5 }, 10);
    g.ball(0.06, s * 0.1, 0.0, 0.12, 0xf0a93a, { sy: 0.6, sz: 1.3 }, 7);
  }
};
const eulenkopf = (g: Geo): void => {
  g.snow = 0;
  g.ball(0.27, 0, 0.12, 0, 0x8a5f3c, { sy: 0.86, sz: 0.85 }, 14);
  for (const s of [-1, 1]) {
    g.ball(0.125, s * 0.115, 0.13, 0.15, 0xf0deba, { sz: 0.55 }, 12);
    g.ball(0.085, s * 0.11, 0.14, 0.2, 0xffd45a, { sz: 0.45, glow: 0.35 }, 12);
    g.ball(0.05, s * 0.105, 0.14, 0.235, 0x1b1512, { sz: 0.4 }, 10);
    g.ball(0.016, s * 0.105 + 0.02, 0.165, 0.255, 0xffffff, { glow: 0.8 }, 6);
    g.cone(0.07, 0.15, s * 0.17, 0.27, 0, 0x6f4a2e, { rz: -s * 0.35 }, 6);
  }
  g.cone(0.045, 0.1, 0, 0.06, 0.24, 0xf0a93a, { rx: 2.5 }, 6);
};
const lid = (g: Geo): void => void g.ball(0.092, 0, 0, 0, 0x7a5234, { snow: 0, sz: 0.5 }, 10);
const hörnchen = (g: Geo): void => {
  g.snow = 0;
  const fell = 0xb5562a, bauch = 0xf2dcc0;
  g.ball(0.17, 0, 0.17, 0, fell, { sy: 1.25 }, 12);
  g.ball(0.12, 0, 0.16, 0.08, bauch, { sy: 1.25 }, 10);
  g.ball(0.14, 0, 0.44, 0.04, fell, {}, 12);
  g.ball(0.075, 0, 0.4, 0.14, bauch, {}, 9);
  g.ball(0.026, 0, 0.42, 0.21, 0x2a1a14, {}, 6);
  for (const s of [-1, 1]) {
    g.ball(0.034, s * 0.07, 0.48, 0.145, 0x1b1512, {}, 8);
    g.cone(0.055, 0.2, s * 0.085, 0.53, 0, fell, { rz: -s * 0.25 }, 7);
    g.cone(0.02, 0.1, s * 0.115, 0.66, 0, 0x7a3418, { rz: -s * 0.3 }, 5);
    g.ball(0.045, s * 0.1, 0.26, 0.13, fell, { sy: 1.5 }, 7);
    g.ball(0.055, s * 0.09, 0.0, 0.09, fell, { sz: 1.5 }, 7);
  }
  // Der buschige Schwanz steht seitlich hoch, sonst hielte man es für einen Bären.
  for (const [x, y, r] of [[0.16, 0.08, 0.09], [0.27, 0.18, 0.12], [0.33, 0.34, 0.15], [0.34, 0.52, 0.16], [0.27, 0.68, 0.14], [0.17, 0.74, 0.09]] as const) g.ball(r, x, y, -0.13, y > 0.5 ? 0xe08a52 : 0xc8683a, {}, 10);
};
const zapfen = (g: Geo): void => {
  for (let i = 0; i < 5; i++) g.cone(0.085 - Math.abs(i - 1.4) * 0.014, 0.08, 0, i * 0.045, 0, 0x7a4c2c, { snow: 0.2 }, 8);
};
const KUPPEL = new THREE.SphereGeometry(1, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2).toNonIndexed();
const mütze = (g: Geo): void => {
  g.snow = 0;
  g.add(KUPPEL, 0, 0.03, 0, 0.24, 0.27, 0.24, 0xc8302a);
  g.torus(0.22, 0.055, 0, 0.03, 0, 0xf4efe4, { rx: Math.PI / 2 });
  g.cyl(0.236, 0.243, 0.05, 0, 0.12, 0, 0xf4efe4, {}, 14);
  g.ball(0.09, 0, 0.31, 0, 0xf4efe4, {}, 10);
};

/** Baut den Baum. Die Rückgabe bewegt ihn. */
export function schüttelbaum(site: Site): (w: World, calm: boolean) => void {
  const fuß = baumFuß(), baum = new THREE.Group(), steht = new THREE.Group(), teil = (d: (g: Geo) => void, an: THREE.Object3D = steht): THREE.Object3D => {
    const o = site.part(d);
    an.add(o);
    return o;
  };
  const stamm = site.part([{ draw: (g) => tanne(g, 0), until: 45 }, { draw: (g) => tanne(g, 1), until: 110 }, { draw: (g) => tanne(g, 2), until: Infinity }]);
  baum.add(stamm);
  for (const o of [baum, steht]) {
    o.position.set(fuß.x, fuß.y, fuß.z);
    o.scale.setScalar(BAUM.s);
  }
  const last = LAST.map(() => teil(klumpen, baum)), vorn = teil(haufen), vogel = teil(eule, baum), kopf = teil(eulenkopf, vogel), lider = [-1, 1].map(() => teil(lid, kopf)), tier = teil(hörnchen, baum), zapf = teil(zapfen), hut = teil(mütze);
  let staub = 0;
  return (w, calm) => {
    const { kommt, seit: t, stoß, nr } = baumstand(w), kraft = Math.exp(-stoß * 1.7) * (calm ? 0.25 : 1), lawine = kommt === 'lawine';
    baum.rotation.set(Math.sin(stoß * 11 + 1) * 0.022 * kraft, 0, Math.sin(stoß * 13) * 0.075 * kraft);
    // Der Schnee fällt zuerst oben, dann unten, und wächst in ein paar Sekunden nach.
    last.forEach((o, i) => {
      const [y, a, r] = LAST[i]!, ab = 0.04 + (3.5 - y) * 0.06, weg = nr > 0 && t > ab, f = t - ab, q = breit(y) * 0.86;
      const fällt = weg && f < 1.1, nach = weg ? smooth(2.2 + i * 0.3, 4.4 + i * 0.3, t) : 1;
      o.visible = fällt || nach > 0.02;
      o.scale.setScalar(r * (fällt ? 1 : nach));
      o.position.set(Math.sin(a) * (q + (fällt ? f * 0.5 : 0)), fällt ? Math.max(0.02, y - 4.4 * f * f) : y, Math.cos(a) * (q + (fällt ? f * 0.5 : 0)));
      if (fällt && o.position.y <= 0.03) o.visible = false;
    });
    // Am Fuß bleibt ein Haufen liegen, nach der Lawine ein großer.
    const hoch = !nr ? 0.25 : lawine ? 0.25 + 1.05 * smooth(0.5, 0.85, t) : 0.25 + 0.3 * smooth(0.4, 0.8, t) * (1 - smooth(6, 12, t));
    vorn.position.set(0.1, 0, 1.45);
    vorn.scale.set(0.7 + hoch * 0.55, hoch, 0.7 + hoch * 0.3);

    // Eule: rechts oben zwischen den Ästen. Mit der Mütze bleibt sie länger, sie gefällt sich.
    const mitHut = kommt === 'eulenmütze', schaut = kommt === 'eule' || mitHut ? fenster(t, 0.35, mitHut ? 9 : 6.5, 0.3) : 0, blinzelt = fenster((t + 1.3) % 2.4, 1, 1.22, 0.08);
    vogel.visible = schaut > 0.02;
    vogel.position.set(0.42, 1.72 + 0.12 * Math.sin(schaut * Math.PI), 0.5 + 0.62 * schaut);
    vogel.scale.setScalar(1.12 * (0.55 + 0.45 * schaut));
    kopf.position.set(0, 0.52, 0.02);
    kopf.rotation.set(0, mitHut ? 0.35 * Math.sin(t * 1.4) : 1.15 * (fenster(t, 1.6, 2.7, 0.25) - fenster(t, 3.1, 4.2, 0.25)), 0.22 * fenster(t, 4.6, 5.8, 0.25));
    lider.forEach((o, i) => {
      o.position.set((i ? 1 : -1) * 0.11, 0.145 + 0.1 * (1 - blinzelt), 0.205 - 0.05 * (1 - blinzelt));
      o.visible = blinzelt > 0.1;
    });
    // Eichhörnchen: links, wirft einen Zapfen. Nach der Lawine schaut es aus dem Haufen, mit der Mütze auf.
    const zeigt = kommt === 'zapfen' ? fenster(t, 0.3, 6, 0.28) : 0, taucht = lawine ? fenster(t, 1.7, 9, 0.35) : 0;
    tier.visible = zeigt > 0.02 || taucht > 0.02;
    if (taucht > 0.02) tier.position.set(0.1, 0.12 + 0.62 * taucht + 0.05 * Math.abs(Math.sin(t * 5)) * fenster(t, 2.2, 4, 0.2), 1.5);
    else tier.position.set(-0.6, 1.12 + 0.1 * Math.abs(Math.sin(t * 6)) * fenster(t, 2, 3.4, 0.2), 0.55 + 0.68 * zeigt);
    tier.scale.setScalar(1.3 * (0.5 + 0.5 * Math.max(zeigt, taucht)));
    tier.rotation.set(0, taucht > 0.02 ? 0.4 * Math.sin(t * 2.2) : 0.25, 0);
    const z = wurf(t, 1, 1.6, 0.42), fliegt = clamp((t - 1) / 0.52);
    zapf.visible = kommt === 'zapfen' && z.an && t < 12;
    zapf.position.set(-0.45 + 0.3 * fliegt, z.y, 1.35 + 0.55 * fliegt);
    zapf.rotation.set(calm ? 1.3 : 1.3 + (1 - fliegt) * 9, 0.4, 0);

    // Die Mütze: fällt, liegt auf dem Haufen, sitzt auf der Eule, dann auf dem Eichhörnchen.
    hut.visible = kommt === 'mütze' || (mitHut && schaut > 0.02) || taucht > 0.02;
    if (kommt === 'mütze') {
      const { y } = wurf(t * 0.75, 0.2, 3.3, 0.33);
      hut.position.set(0.1 + (y > 0.34 && !calm ? 0.16 * Math.sin(t * 7) : 0), y + (y <= 0.34 ? 0.1 * Math.exp(-(t - 1.3) * 3) * Math.abs(Math.sin(t * 8)) : 0), 1.55);
      hut.rotation.set(-0.1, y > 0.34 && !calm ? t * 5 : 0.4, 0.18);
      hut.scale.setScalar(1.25);
    } else if (mitHut) {
      hut.position.set(vogel.position.x, vogel.position.y + 0.84 * vogel.scale.x, vogel.position.z);
      hut.rotation.set(-0.12, kopf.rotation.y, 0.14);
      hut.scale.setScalar(1.05 * vogel.scale.x);
    } else if (lawine) {
      hut.position.set(tier.position.x, tier.position.y + 0.56 * tier.scale.x, tier.position.z + 0.02);
      hut.rotation.set(-0.08, tier.rotation.y, 0.1);
      hut.scale.setScalar(0.66 * tier.scale.x);
    }
    // Pulverschnee, solange es rutscht
    const n = Math.floor(stoß * (lawine ? 26 : 13));
    if (nr && n !== staub && stoß < (lawine ? 1.3 : 0.8)) {
      staub = n;
      const a = n * 2.4, y = 3.4 - stoß * 2.4, q = breit(Math.max(0.3, y)) * 0.8;
      site.puff(fuß.x + Math.sin(a) * q, fuß.y + Math.max(0.3, y), fuß.z + Math.abs(Math.cos(a)) * q + 0.2, lawine ? 0.55 : 0.34, 1, 1.5, -0.7, Math.sin(a) * 0.4, 0.4, calm ? 0.2 : lawine ? 0.6 : 0.45);
    }
  };
}

import * as THREE from 'three';
import { clamp, lerp, smooth } from '../../../core/math.ts';
import type { World } from '../../../sim/world.ts';
import { greife, type Folk } from '../../../view/folk/folk.ts';
import type { Geo } from '../../../view/geo.ts';
import type { Eye, Site } from '../../contract.ts';
import { WARE } from '../../model.ts';
import { C, DRY } from '../bauplaetze/kit.ts';
import { BANK1, BANKORT, KIND, KINDER, RIESENBANK, UNTER, VORNE, anwesend, auftritt, bankJetzt, banklauf, kante, nähert, stürmt, zeichnerin, type Auftritt, type Bankstand } from './bank.ts';

const { w: W, d: D, sitz: S, h: H } = BANK1, LANG = 1.75, /** Sekunden bis unter die Bank */ LAUF = 2.6, HOCH = new THREE.Vector3(0, 1, 0), V = new THREE.Vector3();
/** Rote Latten auf vier gelben Beinen, wie ein Kind sie malt. Maßstab 1, die Bühne macht sie winzig oder riesig. */
function bank(g: Geo): void {
  // Ohne Leisten dazwischen: Bei Sturm läuft man hier hinein.
  for (const x of [-1, 1]) for (const z of [-1, 1]) g.box(0.1, z < 0 ? H : S - 0.05, 0.1, x * (W / 2 - 0.12), 0, z * (D / 2 - 0.07), WARE.holz, { snow: 0.1 });
  for (const [i, z] of [-0.2, 0, 0.2].entries()) g.box(W, 0.06, 0.17, 0, S - 0.06, z, i === 1 ? C.papier : WARE.band, { snow: 0.25 });
  for (const [i, y] of [0.6, 0.82].entries()) g.box(W, 0.15, 0.05, 0, y, -D / 2 + 0.14, i ? WARE.band : C.papier, { snow: 0.25 });
}
/** Riesenbleistift, die Spitze im Ursprung */
function stift(g: Geo): void {
  g.cone(0.085, 0.26, 0, 0.26, 0, C.spitze, { snow: 0, rx: Math.PI }, 6);
  g.cyl(0.085, 0.085, LANG - 0.46, 0, 0.26, 0, WARE.glas, DRY, 6);
  g.cyl(0.09, 0.09, 0.2, 0, LANG - 0.2, 0, C.gummi, DRY, 6);
}
const strich = (g: Geo): void => void g.box(1, 0.012, 0.13, 0, 0.03, 0, C.graphit, DRY);
const figur = (size: number, phase: number, coat: number, hat: number, name: string): Folk => ({ x: 0, y: 0, z: 0, heading: 0, phase, size, coat, hat, pose: 'steh', hold: '', carry: false, alpha: 0, name, kind: size < 1 ? 'kind' : 'mensch' });

export function diebank(site: Site): { readonly figures: Folk[]; readonly update: (w: World, eye: Eye) => void } {
  const teil = site.part(bank), stock = site.part(stift), kanten = [0, 1, 2, 3].map(() => site.part(strich));
  const kinder = [[0.3, 0.02, 0.6], [1.4, 0.58, 0.1], [2.6, 0.36, 0.95]].map(([p, c, h]) => figur(KIND, p!, c!, h!, 'Bankkind')), malerin = figur(1, 0.8, 0.76, 0.12, 'Bankzeichnerin');
  let sturm = false, seit = -Infinity, war: World | null = null, zeit = 0, klappte = 0, s: Bankstand = RIESENBANK;
  return {
    figures: [...kinder, malerin],
    update: (w, { calm }) => {
      if (w !== war || stürmt(w) !== sturm) [seit, sturm, war] = [w === war ? w.time : -Infinity, stürmt(w), w];
      // Vor dem Sturm laufen alle unter die große Bank, danach wieder dorthin, wo sie gerade dran sind. Solange jemand darunter ist, bleibt sie stehen.
      const lauf = smooth(0, LAUF, w.time - seit), drunter = sturm ? lauf : 1 - lauf, läuft = drunter > 0 && drunter < 1, dt = w.time - zeit, soll = drunter > 0 ? RIESENBANK : bankJetzt(w);
      s = dt >= 0 && dt < 0.5 ? nähert(s, soll, dt) : soll;
      zeit = w.time;
      const t = banklauf(w), da = anwesend(w), k = Math.max(0.012, calm ? Math.min(1, s.hoch) : s.hoch) * s.mass;
      teil.visible = s.hoch > 0.01;
      teil.position.set(BANKORT.x, s.kopf ? k * H : 0, BANKORT.z + s.z);
      teil.rotation.z = s.kopf ? Math.PI : 0;
      teil.scale.set(s.mass, k, s.mass);
      kanten.forEach((o, i) => {
        const q = kante(s, i);
        o.visible = !!q;
        if (!q) return;
        o.position.set(BANKORT.x + q.x, 0, BANKORT.z + q.z);
        o.rotation.y = q.ry;
        o.scale.x = q.l + 0.13;
      });
      // Klappt sie auf, staubt das Papier.
      if (s.hoch > 0.05 && klappte <= 0.05 && dt < 0.5) for (let i = 0; i < 9; i++) { const a = i * 0.7, m = s.mass; site.puff(BANKORT.x + Math.cos(a) * m * 0.8, 0.15, BANKORT.z + s.z + Math.sin(a) * m * 0.35, 0.12 + m * 0.05, 1, 1.1, 0.35, Math.cos(a) * 0.7, Math.sin(a) * 0.7, 0.5); }
      klappte = s.hoch;

      const stelle = (f: Folk, i: number, q: Auftritt): void => {
        const [ux, uz] = UNTER[i]!, zuerst = clamp(drunter / 0.65), dann = clamp((drunter - 0.65) / 0.35), x = lerp(q.x, ux, zuerst), z = lerp(lerp(q.z, VORNE, zuerst), uz, dann);
        const nach = dann > 0 ? [0, uz - VORNE] as const : [ux - q.x, VORNE - q.z] as const, zurück = sturm ? 0 : Math.PI;
        Object.assign(f, { x: BANKORT.x + x, y: q.y * (1 - smooth(0, 0.3, drunter)), z: BANKORT.z + z, alpha: da, heading: läuft ? Math.atan2(nach[0], nach[1]) + zurück : drunter ? 0.25 * (i - 1.5) : q.heading, pose: läuft ? 'renn' : drunter ? 'frier' : q.pose, mood: drunter ? 'staunt' : q.mood });
      };
      kinder.forEach((f, i) => stelle(f, i, auftritt(KINDER[i]!, t ?? 0)));
      const z = zeichnerin(t ?? 0);
      stelle(malerin, 3, z);
      stock.visible = t !== null;
      stock.scale.setScalar(Math.max(0.01, da));
      if (t === null) return;
      // Beide Hände am Stift. Er lehnt vom Strich zu ihr herüber, sonst steht er vor ihr.
      const vor = [Math.sin(malerin.heading), Math.cos(malerin.heading)] as const, malt = z.malt && !drunter;
      if (malt) stock.position.set(BANKORT.x + z.spitze[0], z.spitze[1], BANKORT.z + z.spitze[2]);
      else stock.position.set(malerin.x + vor[0] * 0.34, malerin.pose === 'steh' || malerin.pose === 'frier' ? 0.02 : 0.14, malerin.z + vor[1] * 0.34);
      V.set(malerin.x + vor[0] * 0.3 - stock.position.x, 0.78 - stock.position.y, malerin.z + vor[1] * 0.3 - stock.position.z).normalize();
      stock.quaternion.setFromUnitVectors(HOCH, V);
      const an = (l: number, seite: number) => ({ x: stock.position.x + V.x * l + vor[1] * seite, y: stock.position.y + V.y * l, z: stock.position.z + V.z * l - vor[0] * seite });
      const griff = malt ? 0.86 : 0.7;
      greife(malerin, { dreh: 0, neigt: malt ? 0.18 : 0, nickt: malt ? 0.3 : t > 39 && t < 66 ? -0.35 : 0.05, schaut: 0, l: an(griff, 0.05), r: an(griff - 0.17, -0.05), wie: 1 });
    },
  };
}

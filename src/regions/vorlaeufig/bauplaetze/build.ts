import * as THREE from 'three';
import { clamp, lerp } from '../../../core/math.ts';
import type { World } from '../../../sim/world.ts';
import { Windows, type Win } from '../../../view/windows.ts';
import type { Scene, Site } from '../../contract.ts';
import type { Model } from '../../model.ts';
import { dusk, place, type Placed } from '../../place.ts';
import { ease } from './ablauf.ts';
import { TISCHZEIT, WORK } from '../kalender.ts';
import { baustand, type Baustand } from './baustand.ts';
import { ACHSE, BAUPLAETZE, GLASS, LIGHTS, NEAR_PARTS, STANDORTE, kranFuer, within } from './index.ts';
import type { KranState } from './kran.ts';

/** Bis hierher lohnen Zierleisten, Möbel und Pinsel. */
const NEAR = 130;
const nothing = (): void => {};
/** Anteil der Zeit von a bis b Uhr */
const span = (w: World, a: number, b: number): number => clamp((w.hour - a) / (b - a));

function put<S>(site: Site, s: { readonly model: Model<S>; readonly lage: { readonly x: number; readonly z: number; readonly ry: number } }): Placed<S> {
  return place(site, s.model, [s.lage.x, 0, s.lage.z], s.lage.ry, dusk);
}
/** Alles am Kran fährt mit, auch Fahrgestell und Mast. */
const rolling = (m: Model<KranState>): Model<KranState> => ({
  ...m, base: nothing, detail: nothing, lamps: [],
  parts: [{ name: 'mast', at: [0, 0, 0], draw: m.base }, { name: 'beschläge', at: [0, 0, 0], draw: m.detail }, ...m.parts],
});
/** Kran über dem Haken von Platz `i`; `x` ist sein Stand auf der Allee */
const craneAt = (i: number, bau: number): KranState & { readonly x: number } => {
  const { platz, lage } = BAUPLAETZE[i]!;
  return { ...kranFuer(platz, lage, ACHSE, bau), x: lage.x };
};
function crane(b: Baustand): KranState & { readonly x: number } {
  const to = craneAt(b.hier, b.bau[b.hier]!);
  if (b.fahrt >= 1) return to;
  const from = craneAt(b.vorher, 1), k = ease(0, 1, b.fahrt), mix = (key: 'dreh' | 'katze' | 'haken' | 'x'): number => lerp(from[key], to[key], k), x = mix('x');
  return { dreh: mix('dreh'), katze: mix('katze'), haken: mix('haken'), x, weg: x };
}

/** Ein Haus: seine Teile stehen, wie es der Bau verlangt, Licht und Rauch kommen erst, wenn es sie gibt. */
function house(site: Site, i: number) {
  const { platz, lage } = BAUPLAETZE[i]!, at = [lage.x, 0, lage.z] as const;
  const bare = { ...platz, lamps: [], windows: [], smokes: [] };
  const shell = place(site, { ...bare, parts: platz.parts.filter((p) => !NEAR_PARTS.has(p.name)) }, at, lage.ry);
  const trim = place(site, { ...bare, base: nothing, detail: nothing, parts: platz.parts.filter((p) => NEAR_PARTS.has(p.name)) }, at, lage.ry, dusk, { until: NEAR });
  const rest = shell.group.matrix.clone(), v = new THREE.Vector3(), world = (p: { x: number; y: number; z: number }) => v.set(p.x, p.y, p.z).applyMatrix4(rest);
  const [parlour, porch] = platz.lamps.map((l) => {
    const p = world(l);
    return { on: site.lamp({ x: p.x, z: p.z, r: l.r, color: l.color, power: 0 }), power: l.power };
  });
  const [sx, sy, sz] = platz.smokes[0]!, top = world({ x: sx, y: sy, z: sz }).clone();
  const groups = [shell.group, trim.group];
  let was = -1, blown = 0;
  return {
    top,
    /** Liefert, ob sich etwas geändert hat, das die Scheiben angeht. */
    set(bau: number, wind: number): boolean {
      if (bau === was && wind === blown) return false;
      if (bau !== was) for (const p of [shell, trim]) p.pose({ bau });
      // Bis zur letzten Wand scheint das Wohnzimmer auf die Platte.
      parlour!.on.power = bau >= LIGHTS.wohnzimmer && bau < 1 ? parlour!.power : 0;
      porch!.on.power = bau >= LIGHTS.haustuer && wind === 0 ? porch!.power : 0;
      // Der Wind hebt das leere Haus an und trägt es über den Tischrand.
      const k = wind * wind;
      for (const g of groups) {
        g.position.set(lage.x + 90 * k * wind, 70 * k, lage.z + 60 * k * wind);
        g.rotation.set(0.5 * k, lage.ry + 2.5 * k, -0.7 * k);
        g.updateMatrixWorld();
      }
      const glass = was < GLASS !== bau < GLASS || wind !== blown;
      (was = bau), (blown = wind);
      return glass;
    },
    get matrix() {
      return shell.group.matrixWorld;
    },
  };
}

export const scene: Scene = {
  build: (site) => {
    const { kran, letzterPlatz } = STANDORTE;
    for (const s of [STANDORTE.allee, STANDORTE.bauwagen, STANDORTE.kleinteile, STANDORTE.drahtrand]) put(site, s);
    const table = put(site, STANDORTE.zeichentisch), pot = put(site, STANDORTE.leimtopf), yard = put(site, STANDORTE.lieferplatz);
    // Laterne und Schild kommen erst, wenn der rote Faden gefunden ist. Das weiß die Welt noch nicht.
    put(site, { ...letzterPlatz, model: { ...letzterPlatz.model, lamps: [] } }).pose({ gefunden: false });
    const tower = put(site, { ...kran, model: rolling(kran.model) }), [glow] = kran.model.lamps, beacon = site.lamp({ x: kran.lage.x, z: kran.lage.z, r: glow!.r, color: glow!.color, power: glow!.power });

    // Scheiben aus dem gemeinsamen Fensterbau in einem eigenen Netz: `site.window` hinge schon über leeren Plätzen.
    const homes = BAUPLAETZE.map((_, i) => house(site, i));
    const wins = BAUPLAETZE.flatMap(({ platz }, i) => platz.windows.map((w): Win => ({ ...w, house: i, q: site.q, seed: site.rng() })));
    const panes = new Windows(wins), none = new THREE.Matrix4().makeScale(0, 0, 0), m = new THREE.Matrix4();
    panes.mesh.frustumCulled = false;
    const glaze = (i: number, there: boolean): void => {
      wins.forEach((w, k) => w.house === i && panes.mesh.setMatrixAt(k, there ? m.multiplyMatrices(homes[i]!.matrix, w.m) : none));
      panes.mesh.instanceMatrix.needsUpdate = true;
    };
    homes.forEach((_, i) => glaze(i, false));
    const group = new THREE.Group().add(panes.mesh);
    let smoke = 0;
    return {
      group,
      update: (w, dt) => {
        const b = baustand(w.day, w.hour), now = b.bau[b.hier]!, h = w.hour;
        homes.forEach((q, i) => {
          const wind = i === b.hier ? b.wind : 0, bau = b.bau[i]!;
          if (q.set(bau, wind)) glaze(i, bau >= GLASS);
          // Jeder geht zu seiner Zeit ins Bett. Wer weggeweht wird, war nicht zu Hause.
          panes.set(i, bau >= GLASS && !wind && ((h > 15.5 + i * 0.12 && h < 21 + ((i * 3) % 8) * 0.3) || (h > 5.8 + ((i * 5) % 8) * 0.15 && h < 8)) ? 1 : 0, 1);
        });
        panes.flush();

        const c = crane(b);
        tower.group.position.x = beacon.x = c.x;
        tower.pose(c);
        // Bis Zirkel zur Schraubzwinge aufbricht, vergleicht er am Tisch die Allee mit dem Plan. Gerührt wird den ganzen Arbeitstag.
        table.pose({ arm: 0.5 + 0.5 * Math.sin(span(w, ...TISCHZEIT) * Math.PI * 16) });
        pot.pose({ ruehren: 0.1 + span(w, WORK.from, WORK.to) * 40 });
        // Jede Lieferung reicht für ein Haus.
        yard.pose({ holz: 1 - 0.8 * within(now, 'holz'), papier: 1 - 0.8 * within(now, 'bausatz'), glas: 1 - 0.8 * within(now, 'licht') });

        smoke += dt;
        if (smoke < 0.9) return;
        smoke = 0;
        if (h > 6 && h < 22) homes.forEach((q, i) => {
          if (b.bau[i] === 1 && !(i === b.hier && b.wind)) site.puff(q.top.x, q.top.y, q.top.z, 0.16, 0.9, 3.4, 0.5, w.weather.wind * 0.5, 0.03);
        });
      },
    };
  },
};

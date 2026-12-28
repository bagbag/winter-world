import * as THREE from 'three';
import { Geo } from '../../../view/geo.ts';
import { DAY_SECONDS, type World } from '../../../sim/world.ts';
import { PLATEAU } from '../../../world/layout.ts';
import type { Draw, Level, Scene } from '../../contract.ts';
import type { Model } from '../../model.ts';
import { before, facing, place } from '../../place.ts';
import { WARM } from '../farben.ts';
import { ALM, BERGDORF, Herde, ziegen, type Lage } from './index.ts';
import { C } from './kit.ts';

const open: Level = (w) => (w.hour > 16 || w.hour < 7 ? 1 : 0);
/** Das übrige Bewegte erkennt man nur aus der Nähe. */
const FERN = /^(glocke|klöppel|tür[LR]|mast|schirm|tor)$/;
/** Höchstens so viele Tiere stehen zugleich da. */
const TIERE = 5;

/** Sekunden seit dem Anläuten. Die Kapelle läutet alle sechs Stunden, 1,07 s nach dem Stundenschlag holt die Glocke aus (Klang: `stunde` in audio/cues.ts). */
const glocke = (w: World): number => (w.dayRate > 1.5 ? -1 : ((w.hour % 6) * DAY_SECONDS) / 24 / w.dayRate - 1.07);

export const scene: Scene = {
  build: (site) => {
    const group = new THREE.Group(), nah = new THREE.Group();
    let stall = (d: Draw): Draw => d;
    const orte = BERGDORF.map((b) => {
      const at = [b.x, b.y, b.z] as const, { raum } = b, schein = raum?.feuer;
      let { parts } = b.model;
      if (raum) {
        const stube = site.interior(raum.plan.map((p) => ({ ...p, at, ry: b.ry }))), hier = (d: Draw): Draw => stube((g) => g.at(...at, b.ry, () => d(g)));
        hier(raum.fest)(site.g);
        site.near(b.x, b.z, hier(raum.nah), { seen: before(at, b.ry) });
        parts = parts.map((t) => (raum.bewegt.includes(t.name) ? { ...t, draw: stube(t.draw) } : t));
        if (b.x === ALM.x && b.z === ALM.z) stall = stube;
      }
      const feuer = b.model.lamps.filter((l) => l.color === C.feuer);
      const o = place<Lage>(site, { ...b.model, parts, pose: b.pose, lamps: b.model.lamps.filter((l) => l.color !== C.feuer) } as Model<Lage>, at, b.ry, open);
      // Holzfeuer brennt auch bei Stromausfall.
      for (const l of feuer) {
        const p = new THREE.Vector3(l.x, l.y, l.z).applyMatrix4(facing(...at, b.ry));
        site.lamp({ x: p.x, z: p.z, r: l.r, color: l.color, power: l.power, q: -1, on: schein && (() => schein(site.world)) });
      }
      const innen = o.group.clone(false);
      for (const [name, teil] of o.parts) if (teil.parent === o.group && !FERN.test(name)) innen.add(teil);
      if (o.group.children.length) group.add(o.group);
      if (innen.children.length) nah.add(innen);
      return o;
    });
    const herde = new Herde(TIERE, () => {
      const g = new Geo();
      g.q = site.q;
      return g;
    }, stall);
    nah.add(herde.group);
    site.lamp({ x: PLATEAU.x, z: PLATEAU.z, r: 11, color: WARM, power: 0.3 });
    return {
      group,
      detail: { group: nah, until: 110 },
      update: (w) => {
        const lage: Lage = { hour: w.hour, time: w.time, glocke: glocke(w) };
        for (const o of orte) o.pose(lage);
        if (nah.visible) herde.update(ziegen(lage));
      },
    };
  },
};

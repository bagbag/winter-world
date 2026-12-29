import * as THREE from 'three';
import { Geo } from '../../../view/geo.ts';
import { smooth } from '../../../core/math.ts';
import { griff } from '../../../sim/griffe.ts';
import { DAY_SECONDS, type World } from '../../../sim/world.ts';
import { PLATEAU } from '../../../world/layout.ts';
import type { Draw, Level, Scene } from '../../contract.ts';
import type { Model } from '../../model.ts';
import { before, facing, place } from '../../place.ts';
import { WARM } from '../farben.ts';
import { ALM, BERGDORF, Herde, antwort, ziegen, type Lage } from './index.ts';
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
    // Seil neben der Kapellentür und die Schnarcher des Bergs: Z, z, Z. Wacht er auf, steht da ein Ausrufezeichen.
    const seil = site.part((g) => { g.beam([0, 0, 0], [0, 1.6, 0], 0.03, 0xe8dcc0, { snow: 0 }).ball(0.13, 0, 0, 0, 0xe2b64c, { snow: 0 }, 10).cyl(0.07, 0.07, 0.3, 0, 0.1, 0, 0xb5342f, { snow: 0 }, 8); });
    const Z = (g: Geo): void => { for (const y of [0, 0.8]) g.box(0.8, 0.18, 0.16, 0, y, 0, 0x7fa6d8, { snow: 0, glow: -0.35 }); g.beam([-0.3, 0.12, 0], [0.3, 0.86, 0], 0.09, 0x7fa6d8, { snow: 0, glow: -0.35 }); };
    const träume = [0, 1, 2].map(() => site.part(Z)), wach = site.part((g) => { g.cyl(0.24, 0.13, 1, 0, 0.45, 0, 0xffb347, { snow: 0, glow: -0.6 }, 10).ball(0.17, 0, 0.12, 0, 0xffb347, { snow: 0, glow: -0.6 }, 10); });
    site.lamp({ x: PLATEAU.x, z: PLATEAU.z, r: 11, color: WARM, power: 0.3 });
    return {
      group,
      detail: { group: nah, until: 110 },
      update: (w, _dt, eye) => {
        const { tipps, seit, schwung } = griff(w, 'ding:kapellenglocke'), letzter = tipps.at(-1), t = letzter ? w.time - letzter.zeit : Infinity, weckt = letzter?.nr ? letzter.nr % 3 === 0 : false;
        const lage: Lage = { hour: w.hour, time: w.time, glocke: glocke(w), zug: schwung ? 0.7 * schwung * (eye.calm ? 0.4 : 1) * Math.sin((seit * Math.PI) / 0.86) : 0, ...antwort(griff(w, 'ding:ziegen').tipps, { hour: w.hour, time: w.time }, eye.calm) };
        seil.position.set(65.42, 12.1 - (t < 1 ? 0.35 * Math.sin(t * Math.PI) : 0), -22.85);
        träume.forEach((o, i) => {
          const u = (t - i * 0.45) / 2.2;
          o.visible = !weckt && u > 0 && u < 1;
          if (!o.visible) return;
          o.position.set(64.9 + i * 0.4 + 0.25 * Math.sin(u * 5 + i), 11.9 + u * 1.8, -22.1);
          o.scale.setScalar((0.7 + i * 0.25) * smooth(0, 0.2, u) * (1 - smooth(0.75, 1, u)) + 0.001);
        });
        wach.visible = weckt && t < 2;
        if (wach.visible) { wach.position.set(65.2, 12, -22.1); wach.scale.setScalar(1.4 * smooth(0, 0.15, t) * (1 - smooth(1.6, 2, t)) + 0.001); }
        for (const o of orte) o.pose(lage);
        // Beim dritten Läuten hüpfen alle, jede ein wenig später als die vorige.
        const satz = tipps.findLast((q) => q.nr % 3 === 0), h = satz && !eye.calm ? w.time - satz.zeit : Infinity;
        if (nah.visible) herde.update(ziegen(lage).map((q, i) => { const u = (h - i * 0.09) / 0.6; return u > 0 && u < 3 ? { ...q, y: q.y + 0.8 * Math.sin((u % 1) * Math.PI) * (1 - u / 4) } : q; }));
      },
    };
  },
};

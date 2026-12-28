import * as THREE from 'three';
import { heightAt } from '../../../world/layout.ts';
import type { Scene } from '../../contract.ts';
import type { Model } from '../../model.ts';
import { place } from '../../place.ts';
import { SCARF_PATH } from '../spinnerei/index.ts';
import { frei } from '../../wegband.ts';
import { bahnsteig, haltschild, leuchte, mehlschütte, senkung, säcke, unterstand } from './halt.ts';
import { HUFE, KÖRPER, SCHÄDEL, atem } from './huegel.ts';
import { BALLEN, BEETE, BEUTEL, BLICKBANK, DACH, HALS, HALTSCHILD, HÜGEL, KANTE, LEUCHTEN, NACHTLICHT, STEIG, SÄCKE, TAFEL, punkt, type Fuß } from './lage.ts';
import { läufer } from './laeufer.ts';
import { ballen, blickbank, blumen, nachtlicht, tafel } from './weg.ts';

/** So steil liegt der Leib am Hang. Der Kopf ruht eben auf der Kuppe. */
const [hx, hz] = punkt(HÜGEL, 0, HALS), [tx, tz] = punkt(HÜGEL, 0, -HALS), GEFÄLLE = Math.atan2(heightAt(hx, hz) - heightAt(tx, tz), 2 * HALS);
const FUSS = (heightAt(hx, hz) + heightAt(tx, tz)) / 2 - 0.2, NASE = punkt(HÜGEL, 0, HALS + 5), KUPPE = heightAt(...punkt(HÜGEL, 0, HALS + 4.5));
const amSchal = (x: number, z: number): boolean => SCARF_PATH.some(([a, b]) => Math.hypot(a - x, b - z) < 2.4);

/** Was die Orte in den Wollweiden verbindet: Halt mit Mehlschütte, gestrickte Läufer und ein Hügel, der schläft. */
export const scene: Scene = {
  build: (site) => {
    const boden = ({ x, z }: { readonly x: number; readonly z: number }) => heightAt(x, z);
    const put = <S>(model: Model<S>, o: Fuß, y = boden(o)) => place(site, model, [o.x, y, o.z], o.ry);
    läufer(site, (x, z) => frei(x, z) && !amSchal(x, z));
    put(bahnsteig, { ...STEIG }, 0);
    put(unterstand, DACH, KANTE);
    put(haltschild, HALTSCHILD, KANTE);
    LEUCHTEN.forEach((o, i) => put(leuchte, o, i < 2 ? KANTE : boden(o)));
    const schütte = put(mehlschütte, BEUTEL);
    put(säcke, SÄCKE);
    for (const o of BALLEN) put(ballen, o);
    put(blickbank, BLICKBANK);
    put(nachtlicht, NACHTLICHT);
    put(tafel, TAFEL);
    BEETE.forEach((o, i) => site.near(o.x, o.z, (n) => n.at(o.x, boden(o), o.z, i, () => blumen(n, i))));

    const schaf = new THREE.Group(), leib = site.part(KÖRPER), kopf = site.part(SCHÄDEL);
    schaf.position.set(HÜGEL.x, FUSS, HÜGEL.z);
    schaf.rotation.set(-GEFÄLLE, HÜGEL.ry, 0, 'YXZ');
    kopf.position.set(0, (KUPPE - HUFE - FUSS - HALS * Math.sin(GEFÄLLE)) / Math.cos(GEFÄLLE), HALS);
    schaf.add(leib, kopf);
    let hauch = 0;
    return {
      update: (w, dt, eye) => {
        const a = atem(w.time), zug = w.ring.line.vehicles.find((v) => v.id === 'fahrzeug:samstag');
        leib.scale.set(1 + a * 0.008, 1 + a * 0.02, 1);
        kopf.rotation.x = GEFÄLLE - a * 0.012;
        schütte.pose({ senk: zug?.state === 'hält' && w.ring.line.stopOf(zug)?.place === 'ort:masche' ? senkung(zug.timer) : 0 });
        // Beim Ausatmen ein Wölkchen vor der Nase
        if (a < 0 && (hauch -= dt) < 0 && eye.distance < 160) { hauch = 1.1; site.puff(NASE[0], KUPPE + 2.6, NASE[1], 0.28, 0.95, 2.6, 0.25, Math.sin(HÜGEL.ry) * 0.4, Math.cos(HÜGEL.ry) * 0.4); }
      },
    };
  },
};

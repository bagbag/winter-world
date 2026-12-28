import * as THREE from 'three';
import { atem } from '../../../sim/gesten.ts';
import { heightAt } from '../../../world/layout.ts';
import type { Scene } from '../../contract.ts';
import type { Model } from '../../model.ts';
import { place } from '../../place.ts';
import { SCARF_PATH } from '../spinnerei/index.ts';
import { frei } from '../../wegband.ts';
import { bahnsteig, haltschild, leuchte, mehlschütte, senkung, säcke, unterstand } from './halt.ts';
import { AUGE, GELENK, KOPF, KÖRPER, rutscht } from './huegel.ts';
import { BALLEN, BEETE, BEUTEL, BLICKBANK, DACH, HALS, HALTSCHILD, HÜGEL, KANTE, LEUCHTEN, NACHTLICHT, STEIG, SÄCKE, TAFEL, punkt, type Fuß } from './lage.ts';
import { läufer } from './laeufer.ts';
import { miene } from './miene.ts';
import { FUSS, GEFÄLLE, HALS_Y, HEBT } from './wolle.ts';
import { ballen, blickbank, blumen, nachtlicht, tafel } from './weg.ts';

const NASE = punkt(HÜGEL, 0, HALS + 5), KUPPE = heightAt(...punkt(HÜGEL, 0, HALS + 4.5));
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

    const schaf = new THREE.Group(), leib = site.part(KÖRPER), kopf = site.part(KOPF.schädel), beine = site.part(KOPF.beine), mütze = site.part(KOPF.mütze), bommel = site.part(KOPF.bommel), kiefer = site.part(KOPF.kiefer);
    const auge = new THREE.Group(), oberlid = site.part(KOPF.oberlid), unterlid = site.part(KOPF.unterlid), pupille = site.part(KOPF.pupille);
    schaf.position.set(HÜGEL.x, FUSS, HÜGEL.z);
    schaf.rotation.set(-GEFÄLLE, HÜGEL.ry, 0, 'YXZ');
    kopf.position.set(0, HALS_Y, HALS);
    beine.position.copy(kopf.position);
    beine.rotation.x = GEFÄLLE;
    auge.position.set(-AUGE.x, AUGE.y, AUGE.z);
    auge.rotation.y = -AUGE.ry;
    auge.add(pupille, oberlid, unterlid);
    // Das andere Auge geht nur im Film auf. Wenn die Mütze darüberrutscht, sinkt es ein, sonst stäche das Lid durch die Maschen.
    const zu = new THREE.Group();
    zu.rotation.y = AUGE.ry;
    const oben = site.part(KOPF.oberlid), unten = site.part(KOPF.unterlid), blank = site.part(KOPF.auge);
    zu.add(oben, unten, blank);
    kiefer.position.set(...GELENK);
    mütze.add(bommel);
    kopf.add(auge, zu, kiefer, mütze);
    schaf.add(leib, beine, kopf);
    let hauch = 0;
    return {
      update: (w, dt, eye) => {
        const a = atem(w.time), zug = w.ring.line.vehicles.find((v) => v.id === 'fahrzeug:samstag');
        leib.scale.set(1 + a * HEBT.breit, 1 + a * HEBT.hoch, 1);
        const m = miene(w, eye.calm), { blick } = m;
        kopf.rotation.x = GEFÄLLE - a * HEBT.nickt - m.hoch * (eye.calm ? 0.12 : 0.3);
        kiefer.rotation.x = m.maul * 0.52;
        oberlid.rotation.x = -m.auge * 1.42;
        unterlid.rotation.x = m.auge * 0.5 - m.lacht * 0.42;
        pupille.rotation.set(-blick.y * 0.5, blick.x * 0.45, 0);
        oben.rotation.x = -m.zweites * 1.42;
        unten.rotation.x = m.zweites * 0.5 - m.lacht * 0.42 * m.zweites;
        blank.visible = m.zweites > 0;
        blank.rotation.copy(pupille.rotation);
        rutscht(mütze, bommel, m.mütze);
        zu.position.set(AUGE.x, AUGE.y, AUGE.z - 0.62 * THREE.MathUtils.smoothstep(m.mütze, 0.08, 0.5));
        schütte.pose({ senk: zug?.state === 'hält' && w.ring.line.stopOf(zug)?.place === 'ort:masche' ? senkung(zug.timer) : 0 });
        // Beim Ausatmen ein Wölkchen vor der Nase
        if (a < 0 && (hauch -= dt) < 0 && eye.distance < 160) { hauch = 1.1; site.puff(NASE[0], KUPPE + 2.6, NASE[1], 0.28, 0.95, 2.6, 0.25, Math.sin(HÜGEL.ry) * 0.4, Math.cos(HÜGEL.ry) * 0.4); }
      },
    };
  },
};

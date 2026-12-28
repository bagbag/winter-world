import { clamp, smooth } from '../../core/math.ts';
import { kielwasser } from '../../view/wasser.ts';
import { SEA } from '../../world/table/shapes.ts';
import type { RegionScene } from '../contract.ts';
import type { Model } from '../model.ts';
import { dusk, place } from '../place.ts';
import { inselanleger } from './anleger.ts';
import { nutshell, nutshellHull, type BoatState } from './boats.ts';
import { bridgeEnd, bridgeLink, bridgePier } from './bridge.ts';
import { stand, wippt } from './fahrplan.ts';
import { scene as hafen } from './hafen/build.ts';
import { scene as kante } from './kante/build.ts';
import { scene as leuchtturm } from './leuchtturm/build.ts';
import { nothing } from './kit.ts';
import { footbridge } from './footbridge.ts';
import { ANLEGER, BRIDGE, DESK, FOOTBRIDGE, POUR, WINCH } from './masse.ts';
import { sandWinch, type WinchState } from './sandbar.ts';
import { deskBubble } from './secrets.ts';
import { DOWN, UP, sandwinde } from './zustand.ts';

export const winchAt = (t: number): WinchState => ({ up: smooth(...UP, t) * smooth(DOWN[1], DOWN[0], t), tip: smooth(0.43, 0.48, t) * smooth(0.59, 0.54, t), full: t > 0.02 && t < 0.455 });

export const scene: RegionScene = {
  build: (site) => {
    const { z, link, first, last, x0, x1 } = BRIDGE;
    for (let i = first; i <= last; i++) place(site, bridgeLink(i), [i * link, 0, z]);
    for (let i = first; i < last; i++) place(site, bridgePier, [(i + 0.5) * link, 0, z]);
    place(site, bridgeEnd, [x0, 0, z], Math.PI);
    place(site, bridgeEnd, [x1, 0, z]);
    place(site, deskBubble, DESK);
    place(site, footbridge, FOOTBRIDGE.at, Math.PI / 2);
    place(site, inselanleger, ANLEGER.at);
    const winch = place(site, sandWinch, WINCH);
    // Fährt sie, ist auch der Rumpf ein bewegtes Teil. Ihre Laterne fährt mit.
    const boot: Model<BoatState> = { ...nutshell, base: nothing, detail: nothing, lamps: [], parts: [nutshellHull, ...nutshell.parts] };
    const faehre = place(site, boot, [0, SEA.level, 0]), laterne = nutshell.lamps[0]!, licht = site.lamp({ x: 0, z: 0, r: laterne.r, color: laterne.color, power: laterne.power, on: () => abend });
    faehre.group.rotation.order = 'YXZ';
    let puff = 0, abend = 0;
    return {
      update: (w, dt) => {
        abend = dusk(w);
        const f = stand(w.hour), wind = w.weather.wind, bug = laterne.z;
        faehre.group.position.set(f.x, wippt(w.time, wind), f.z);
        faehre.group.rotation.set(Math.sin(w.time * 0.7) * 0.012 * (1 + 2 * wind) - 0.004 * f.tempo, f.ry, Math.sin(w.time * 0.53) * 0.02 * (1 + 2 * wind) + f.bogen * f.tempo * 0.12);
        faehre.pose({ rudder: clamp(-f.bogen * 4, -0.5, 0.5), load: 0 });
        licht.x = f.x + Math.sin(f.ry) * bug, licht.z = f.z + Math.cos(f.ry) * bug;
        // Rückwärts wirft das Heck die Welle.
        kielwasser.orte.value[0]!.set(f.x, f.z, 0, Math.abs(f.tempo));
        kielwasser.kurse.value[0]!.set(f.ry + (f.tempo < 0 ? Math.PI : 0), f.bogen, 1.5, 0);
        const s = winchAt(sandwinde(w).t);
        winch.pose(s);
        puff += dt;
        if (s.tip < 0.5 || puff < 0.25) return;
        puff = 0;
        site.puff(POUR.x, POUR.y, POUR.z, 0.12, 0.85, 0.7, -1, -0.8);
      },
    };
  },
  districts: { 'harzmeer/hafen': hafen, 'harzmeer/kante': kante, 'harzmeer/leuchtturm': leuchtturm },
};

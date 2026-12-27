import { smooth } from '../../core/math.ts';
import type { World } from '../../sim/world.ts';
import type { RegionScene } from '../contract.ts';
import { place } from '../place.ts';
import { bridgeEnd, bridgeLink, bridgePier } from './bridge.ts';
import { scene as hafen } from './hafen/build.ts';
import { scene as leuchtturm } from './leuchtturm/build.ts';
import { BRIDGE, DESK, POUR, WINCH } from './masse.ts';
import { sandWinch, type WinchState } from './sandbar.ts';
import { deskBubble } from './secrets.ts';

/** Eine Fahrt des Fingerhuts in Sekunden: hinauf, auskippen, zurück, füllen */
const TRIP = 36;
export const winchAt = (t: number): WinchState => ({ up: smooth(0.05, 0.42, t) * smooth(0.95, 0.62, t), tip: smooth(0.43, 0.48, t) * smooth(0.59, 0.54, t), full: t > 0.02 && t < 0.455 });
const working = (w: World): boolean => w.hour >= 7 && w.hour < 18 && w.weather.wind < 0.6;

export const scene: RegionScene = {
  build: (site) => {
    const { z, link, first, last, x0, x1 } = BRIDGE;
    for (let i = first; i <= last; i++) place(site, bridgeLink(i), [i * link, 0, z]);
    for (let i = first; i < last; i++) place(site, bridgePier, [(i + 0.5) * link, 0, z]);
    place(site, bridgeEnd, [x0, 0, z], Math.PI);
    place(site, bridgeEnd, [x1, 0, z]);
    place(site, deskBubble, DESK);
    const winch = place(site, sandWinch, WINCH);
    let t = 0, puff = 0;
    return {
      update: (w, dt) => {
        // Der Fingerhut kommt erst wieder unten an, bevor Feierabend ist.
        if (t > 0 || working(w)) t += dt / TRIP;
        if (t >= 1) t = 0;
        const s = winchAt(t);
        winch.pose(s);
        puff += dt;
        if (s.tip < 0.5 || puff < 0.25) return;
        puff = 0;
        site.puff(POUR.x, POUR.y, POUR.z, 0.12, 0.85, 0.7, -1, -0.8);
      },
    };
  },
  districts: { 'harzmeer/hafen': hafen, 'harzmeer/leuchtturm': leuchtturm },
};

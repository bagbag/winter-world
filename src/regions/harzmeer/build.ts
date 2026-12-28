import { smooth } from '../../core/math.ts';
import type { RegionScene } from '../contract.ts';
import { place } from '../place.ts';
import { bridgeEnd, bridgeLink, bridgePier } from './bridge.ts';
import { scene as hafen } from './hafen/build.ts';
import { scene as leuchtturm } from './leuchtturm/build.ts';
import { footbridge } from './footbridge.ts';
import { BRIDGE, DESK, FOOTBRIDGE, POUR, WINCH } from './masse.ts';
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
    const winch = place(site, sandWinch, WINCH);
    let puff = 0;
    return {
      update: (w, dt) => {
        const s = winchAt(sandwinde(w).t);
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

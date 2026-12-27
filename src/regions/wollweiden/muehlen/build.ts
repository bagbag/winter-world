import { heightAt } from '../../../world/layout.ts';
import type { Scene } from '../../contract.ts';
import { place } from '../../place.ts';
import { RUHE, advance, muehlen, type MuehlenState } from './index.ts';

/** Die Mühlen am Tisch. Mehlvorrat, Säcke und Post stehen still, bis die Simulation sie führt. */
export const scene: Scene = {
  build: (site) => {
    const placed = muehlen.map((p) => place(site, p.model, [p.x, p.y ?? heightAt(p.x, p.z), p.z], p.ry));
    let turn: MuehlenState['turn'] = RUHE.turn;
    return {
      update: (w, dt) => {
        const { wind } = w.weather;
        turn = advance(turn, wind, dt);
        for (const p of placed) p.pose({ ...RUHE, turn, wind });
      },
    };
  },
};

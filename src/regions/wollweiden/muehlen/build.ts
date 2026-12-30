import { heightAt } from '../../../world/layout.ts';
import type { Scene } from '../../contract.ts';
import type { V3 } from '../../model.ts';
import { place } from '../../place.ts';
import { placeRaum } from '../raum.ts';
import { RUHE, advance, muehlen, tempo, type MuehlenState } from './index.ts';
import { rutsche } from './mahlen.ts';

/** Die Mühlen am Tisch. Den Sack auf Rutschs Rutsche schickt Wanda; Mehlvorrat und Post stehen still, bis die Simulation sie führt. */
export const scene: Scene = {
  build: (site) => {
    const placed = muehlen.map((p) => {
      const at: V3 = [p.x, p.y ?? heightAt(p.x, p.z), p.z];
      return p.raum ? placeRaum(site, p.model, p.raum, at, p.ry, p.lit) : place(site, p.model, at, p.ry, p.lit);
    });
    let turn: MuehlenState['turn'] = RUHE.turn;
    return {
      update: (w, dt, eye) => {
        const { wind } = w.weather;
        turn = advance(turn, tempo(w, eye.calm), dt);
        const slide = rutsche(w).sack;
        for (const p of placed) p.pose({ ...RUHE, turn, wind, slide });
      },
    };
  },
};

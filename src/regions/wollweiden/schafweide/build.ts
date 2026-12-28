import { damp } from '../../../core/math.ts';
import type { Beast } from '../../../view/folk/beasts.ts';
import { heightAt, houses } from '../../../world/layout.ts';
import type { Scene } from '../../contract.ts';
import { place } from '../../place.ts';
import { dort } from '../dort.ts';
import { placeRaum } from '../raum.ts';
import { HÜPFER, Herde, LAGE, MITTE, SCHRITT, TAGSÜBER, boden, nachts } from './index.ts';
import type { Placed } from './index.ts';
import { klappe, wagenRaum } from './wagen.ts';
import { zählung } from './zaehlen.ts';

/** So oft hüpft das Schaf, das nicht stillstehen kann: alle neun Sekunden. */
const PAUSE = 9;
/** Halbmesser der Runde von Ringel */
const RUNDE = 1.1;

/** Zwirns Weide am Tisch. Die Herde bleibt an ihren Tagesplätzen, bis die Simulation sie treibt. */
export const scene: Scene = {
  build: (site) => {
    const put = <S>(p: Placed<S>) => {
      const q = place(site, p.model, [p.x, heightAt(p.x, p.z), p.z], p.ry);
      if (p.state !== undefined) q.pose(p.state);
      return q;
    };
    const { tränke, wagen, kämmplatz, knopf, unterstand, nadelgatter, stieltor, mützenständer, zählrahmen, hundehütte, flickzeug } = LAGE;
    for (const p of [unterstand, hundehütte, flickzeug]) put(p);
    put(stieltor);
    put(mützenständer);
    const gate = put(nadelgatter), beads = put(zählrahmen), door = houses.find((h) => h.key === 'wollweiden/schäferwagen')?.door;
    const trough = put(tränke), home = placeRaum(site, wagen.model, wagenRaum, [wagen.x, heightAt(wagen.x, wagen.z), wagen.z], wagen.ry), comb = put(kämmplatz), button = put(knopf);
    place(site, boden(heightAt), [MITTE[0], 0, MITTE[1]]);

    // Fussel liegt im Pantoffel, die Schnauze nach draußen.
    const { x, z, ry } = hundehütte, fx = x + Math.sin(ry) * 0.5, fz = z + Math.cos(ry) * 0.5;
    const fussel: Beast = { kind: 'hund', x: fx, y: heightAt(x, z) + 0.36, z: fz, heading: ry, pose: 'liegt', alpha: 1, seed: 0.4 };

    const herd = new Herde(site);
    let lap = 0, offen = 0, tür = 0, perlen = 0;
    return {
      beasts: [fussel],
      update: (w, dt) => {
        const t = w.time, night = nachts(w.hour);
        trough.pose({ t });
        comb.pose({ kamm: 0, t });
        const near = (x: number, z: number, r: number): number => (w.people.list.some((p) => p.visible && p.pose === 'geh' && Math.abs(p.x - x) < r && Math.abs(p.z - z) < r) ? 1 : 0);
        // Das Gatter hebt, wer hindurch will. Am Zaun entlang bleibt es zu.
        offen = damp(offen, near(nadelgatter.x, nadelgatter.z, 1.5), 5, dt);
        gate.pose({ offen });
        tür = damp(tür, door ? near(door[0], door[1], 1.1) : 0, 5, dt);
        const z = dort(w, 'wollweiden/schafweide:zählen') ? zählung(w).perlen : 0;
        perlen = damp(perlen, z, 5, dt);
        beads.pose({ gezählt: Math.abs(perlen - z) < 0.01 ? z : perlen });
        button.pose({ t });
        home.pose({ klappe: klappe(w.hour), tür });
        lap += (dt * (1 - night) * SCHRITT.länge) / SCHRITT.dauer / RUNDE;
        TAGSÜBER.forEach((p, i) => {
          let [sx, sz] = p.at, heading = p.ry, by = p.haltung, at = t;
          if (by === 'gehen') [sx, sz, heading] = [sx + RUNDE * Math.cos(lap), sz + RUNDE * Math.sin(lap), -lap];
          if (by === 'hüpfen') [by, at] = t % PAUSE < HÜPFER ? [by, t % PAUSE - i * 1.37] : ['schauen', t];
          sx += MITTE[0];
          sz += MITTE[1];
          herd.set(i, sx, heightAt(sx, sz), sz, heading, night > 0 ? { haltung: 'schlafen', t: at, von: by, anteil: night, seite: p.seite } : { haltung: by, t: at, seite: p.seite });
        });
      },
    };
  },
};

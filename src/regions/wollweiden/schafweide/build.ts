import { TAU, damp, smooth } from '../../../core/math.ts';
import { griff, type Lage } from '../../../sim/griffe.ts';
import type { Beast } from '../../../view/folk/beasts.ts';
import { heightAt, houses } from '../../../world/layout.ts';
import type { Scene } from '../../contract.ts';
import { place } from '../../place.ts';
import { dort } from '../dort.ts';
import { placeRaum } from '../raum.ts';
import { HÜPFER, Herde, LAGE, MITTE, SCHRITT, TAGSÜBER, boden, nachts } from './index.ts';
import type { Placed, SchafState } from './index.ts';
import { klappe, wagenRaum } from './wagen.ts';
import { zählung } from './zaehlen.ts';

/** So oft hüpft das Schaf, das nicht stillstehen kann: alle neun Sekunden. */
const PAUSE = 9;
/** Halbmesser der Runde von Ringel */
const RUNDE = 1.1;

/** Welches Schaf ein Tipp meint */
const gemeint = (x: number, z: number): number => TAGSÜBER.map((p, i) => [Math.hypot(MITTE[0] + p.at[0] - x, MITTE[1] + p.at[1] - z), i] as const).sort((a, b) => a[0] - b[0])[0]![1];
/** Sekunden seit dem Absprung und ob es sich dreht. Wer schon springt, springt zu Ende. Bei jedem dritten Tipp hüpft die ganze Weide in einer Welle. */
function sprung(l: Lage, i: number, jetzt: number): { t: number; dreht: boolean } | null {
  let ab = -Infinity, dreht = false, mal = 0;
  for (const { zeit, nr, wo } of l.tipps) {
    const alle = nr % 3 === 0, selbst = gemeint(wo.x, wo.z) === i, los = alle && !selbst ? zeit + 0.05 * Math.hypot(MITTE[0] + TAGSÜBER[i]!.at[0] - wo.x, MITTE[1] + TAGSÜBER[i]!.at[1] - wo.z) : zeit;
    if ((alle || selbst) && los <= jetzt && los >= ab + HÜPFER) [ab, dreht] = [los, selbst && ++mal % 2 === 0];
  }
  return jetzt - ab < HÜPFER ? { t: jetzt - ab, dreht } : null;
}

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
      update: (w, dt, eye) => {
        const stups = griff(w, 'ding:schafherde'), t = w.time, night = nachts(w.hour);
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
          let lage: SchafState = night > 0 ? { haltung: 'schlafen', t: at, von: by, anteil: night, seite: p.seite } : { haltung: by, t: at, seite: p.seite };
          const tipp = stups.tipps.at(-1);
          if (tipp && night > 0.5) {
            // Nachts hebt das Angestupste nur kurz den Kopf.
            if (gemeint(tipp.wo.x, tipp.wo.z) === i) lage = { haltung: 'schlafen', t: at, von: 'kuscheln', anteil: 1 - stups.schwung, seite: p.seite };
          } else if (tipp) {
            const hoch = sprung(stups, i, t);
            if (hoch) lage = { haltung: 'hüpfen', t: hoch.t - i * 1.37, von: by, vonT: at, anteil: smooth(0, 0.12, hoch.t) * (1 - smooth(HÜPFER - 0.15, HÜPFER, hoch.t)) * (eye.calm ? 0.3 : 1), seite: p.seite };
            if (hoch?.dreht && !eye.calm) heading += TAU * smooth(0.2, HÜPFER - 0.2, hoch.t);
          }
          herd.set(i, sx, heightAt(sx, sz), sz, heading, lage);
        });
      },
    };
  },
};

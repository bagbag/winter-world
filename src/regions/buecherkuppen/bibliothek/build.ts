import type { Scene } from '../../contract.ts';
import { setPose, type V3 } from '../../model.ts';
import { before } from '../../place.ts';
import { punkt, type Stand } from '../ort.ts';
import { STAND as MUEHLE } from '../papiermuehle/masse.ts';
import { STAND as DRUCKEREI } from '../druckerei/masse.ts';
import { lampen, setzen } from '../setzen.ts';
import { ABWURF, FALTUNGEN, abwurf, flieger, lagen, planeFlug, raumplan, saalNah, type Flug } from './index.ts';
import { bibliothek as zustand, schulglocke, type Dach } from './zustand.ts';

/** Bis hierher lohnt der Blick in den Lesesaal; weiter weg genügt die Bücherwand der Grundform. */
const EINBLICK = 110;
/** Bis hierher erkennt man Glocke, Wippe und die Flieger auf der Rampe. */
const NEAR = 160;

/** Wo die Flieger landen: Sie liegen auf dem First oder auf einem flachen Dach. */
const auf = (s: Stand, x: number, y: number, z: number): V3 => {
  const [wx, wz] = punkt(s, x, z);
  return [wx, s.y + y, wz];
};
const DAECHER: Readonly<Record<Dach, V3>> = {
  druckerei: auf(DRUCKEREI, -6, 3.72, 0.4), bibliothek: auf(lagen.bibliothek.at, 0, 11.12, 1), schule: auf(lagen.schule.at, 1, 5.88, 0), 'mühle': auf(MUEHLE.papiermuehle, -1.8, 9.58, -1),
};
const OHNE = { name: 'flieger', at: [0, 0, 0] as V3, draw: () => {} };

/** Bibliothek und Schule am Tisch, dazu die Fliegerrampe auf dem Hochstapel der Papiermühle */
export const scene: Scene = {
  build: (site) => {
    const { bibliothek, saal, schule, fliegerrampe } = lagen, teile = { until: NEAR };
    const { x, y, z, ry } = saal.at, einblick = { until: EINBLICK, seen: before([x, y, z], ry) };
    const stube = site.interior(raumplan(saal.at)), { model } = saal;
    const haus = setzen(site, bibliothek.model, bibliothek.at, { teile });
    const innen = setzen(site, { ...model, base: stube(model.base), parts: model.parts.map((p) => ({ ...p, draw: stube(p.draw) })), lamps: [] }, saal.at, { nah: saalNah.map(stube), sight: einblick });
    // Das Kaminfeuer braucht kein Netz.
    lampen(site, saal.at, model.lamps, { q: -1 });
    const hof = setzen(site, schule.model, schule.at, { teile }), rampe = setzen(site, fliegerrampe.model, fliegerrampe.at, { teile });
    // Der Flieger in der Luft. Er bleibt auf dem falschen Dach liegen, bis der nächste startet.
    const luft = FALTUNGEN.map((art) => [art, site.part((g) => flieger(g, art))] as const), start = abwurf();
    let flug: Flug | null = null, nummer = 0;
    return {
      update: (w) => {
        const { wind } = w.weather, zeit = w.time;
        haus.pose({ stunde: w.hour, wind, zeit });
        innen.pose({ stunde: w.hour, zeit });
        const z = zustand(w), seit = zeit - z.start;
        // Sitzt niemand darauf, bewegt nur der Wind die Schaukel.
        hof.pose({ glocke: schulglocke(w), schaukel: z.schaukel ?? Math.sin(zeit * 1.6) * 0.09 * wind, wippe: z.wippe });
        rampe.pose({ wind, zeit, geladen: z.geladen, ...(z.nummer && { seit }) });
        if (z.nummer !== nummer) {
          nummer = z.nummer;
          flug = planeFlug({ ...start, nach: DAECHER[z.dach], seed: nummer });
        }
        for (const [art, teil] of luft) setPose(teil, OHNE, flug && art === z.art ? flug.lage(seit - ABWURF.nach) : { show: false });
      },
    };
  },
};

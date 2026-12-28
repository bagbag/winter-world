import { smooth } from '../../../core/math.ts';
import { DAY_SECONDS, type World } from '../../../sim/world.ts';
import type { Scene } from '../../contract.ts';
import { setPose, type V3 } from '../../model.ts';
import { before } from '../../place.ts';
import { punkt, type Stand } from '../ort.ts';
import { STAND as MUEHLE } from '../papiermuehle/masse.ts';
import { STAND as DRUCKEREI } from '../druckerei/masse.ts';
import { lampen, setzen } from '../setzen.ts';
import { ABWURF, FALTUNGEN, abwurf, flieger, lagen, planeFlug, saalNah, type Flug } from './index.ts';
import { bibliothek as zustand, type Dach } from './zustand.ts';

/** Bis hierher lohnt der Blick in den Lesesaal; weiter weg genügt die Bücherwand der Grundform. */
const EINBLICK = 110;
/** Bis hierher erkennt man Glocke, Wippe und die Flieger auf der Rampe. */
const NEAR = 160;
/** Unterricht beginnt um 8 und endet um 13 Uhr. Ausschlag der Schulglocke in rad, acht Sekunden lang. */
const GLOCKE = [8, 13];
function glocke(w: World): number {
  if (w.dayRate <= 0) return 0;
  for (const h of GLOCKE) {
    const s = ((w.hour - h) * DAY_SECONDS) / 24 / w.dayRate;
    if (s > 0 && s < 8) return 0.55 * smooth(0, 0.6, s) * (1 - smooth(5, 8, s)) * Math.sin(s * 5.2);
  }
  return 0;
}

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
    const haus = setzen(site, bibliothek.model, bibliothek.at, { teile }), innen = setzen(site, { ...saal.model, lamps: [] }, saal.at, { nah: saalNah, sight: einblick });
    // Das Kaminfeuer braucht kein Netz.
    const [feuer, ...licht] = saal.model.lamps;
    lampen(site, saal.at, [feuer!], { q: -1 });
    lampen(site, saal.at, licht, {});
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
        hof.pose({ glocke: glocke(w), schaukel: z.schaukel ?? Math.sin(zeit * 1.6) * 0.09 * wind, wippe: z.wippe });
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

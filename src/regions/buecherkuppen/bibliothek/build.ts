import { smooth } from '../../../core/math.ts';
import { DAY_SECONDS, type World } from '../../../sim/world.ts';
import type { Scene } from '../../contract.ts';
import { before } from '../../place.ts';
import { lampen, setzen } from '../setzen.ts';
import { lagen, saalNah } from './index.ts';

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
    return {
      update: (w) => {
        const { wind } = w.weather, zeit = w.time;
        haus.pose({ stunde: w.hour, wind, zeit });
        innen.pose({ stunde: w.hour, zeit });
        // Schaukel und Wippe warten auf Kinder, die Schaukel bewegt nur der Wind.
        hof.pose({ glocke: glocke(w), schaukel: Math.sin(zeit * 1.6) * 0.09 * wind });
        // Ein Flieger liegt bereit. Ausgelöst wird, sobald Falz auf dem Tisch lebt.
        rampe.pose({ wind, zeit });
      },
    };
  },
};

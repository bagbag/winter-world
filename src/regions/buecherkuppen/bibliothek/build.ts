import { lerp, smooth } from '../../../core/math.ts';
import type { Scene } from '../../contract.ts';
import { setPose, type V3 } from '../../model.ts';
import { before } from '../../place.ts';
import { punkt, type Stand } from '../ort.ts';
import { STAND as MUEHLE } from '../papiermuehle/masse.ts';
import { STAND as DRUCKEREI } from '../druckerei/masse.ts';
import { lampen, setzen } from '../setzen.ts';
import { C } from './kit.ts';
import { ABWURF, FALTUNGEN, abwurf, flieger, lagen, planeFlug, raumplan, saalNah, type Flug } from './index.ts';
import { FLUEGE, bibliothek as zustand, naechster, schulglocke, type Dach } from './zustand.ts';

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
/** Größe in der Luft gegenüber dem Schlitten */
const GROSS = 2.4;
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
    // Die Flieger in der Luft, abends leuchten sie wie Papierlaternen. Jeder bleibt auf dem falschen Dach liegen, bis seine Faltung wieder startet.
    const luft = FALTUNGEN.map((art) => ({ art, tag: site.part((g) => flieger(g, art)), nacht: site.part((g) => flieger(g, art, 1, 0xffd591, C.rotstift, { glow: 1.5, snow: 0 })), flug: null as Flug | null, ab: 0 })), start = abwurf();
    let nummer = 0;
    return {
      update: (w, _dt, eye) => {
        const { wind } = w.weather, zeit = w.time;
        haus.pose({ stunde: w.hour, wind, zeit });
        innen.pose({ stunde: w.hour, zeit });
        const z = zustand(w), seit = zeit - z.start;
        // Sitzt niemand darauf, bewegt nur der Wind die Schaukel.
        hof.pose({ glocke: schulglocke(w, eye.calm), schaukel: z.schaukel ?? Math.sin(zeit * 1.6) * 0.09 * wind, wippe: z.wippe });
        rampe.pose({ wind, zeit, geladen: seit < ABWURF.nach ? z.art : FLUEGE[naechster(w)]!.art, ...(z.nummer && { seit }) });
        if (z.nummer !== nummer) {
          nummer = z.nummer;
          Object.assign(luft.find((l) => l.art === z.art)!, { flug: z.film ? null : planeFlug({ ...start, nach: DAECHER[z.dach], seed: nummer }), ab: z.start + ABWURF.nach });
        }
        for (const { tag, nacht, flug, ab } of luft) {
          // In der Luft wächst er, damit man ihm auch von weitem nachsehen kann.
          const k = lerp(1, GROSS, smooth(0, 1.6, zeit - ab)), l = flug?.lage(zeit - ab), p = l && l.show !== false ? { ...l, y: l.y! + (k - 1) * 0.12, sx: k, sy: k, sz: k } : { show: false }, dunkel = w.daylight < 0.45;
          setPose(tag, OHNE, dunkel ? { show: false } : p);
          setPose(nacht, OHNE, dunkel ? p : { show: false });
        }
      },
    };
  },
};

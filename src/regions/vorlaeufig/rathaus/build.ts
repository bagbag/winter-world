import * as THREE from 'three';
import { clamp, smooth } from '../../../core/math.ts';
import type { World } from '../../../sim/world.ts';
import { Geo } from '../../../view/geo.ts';
import { paint } from '../../../view/material.ts';
import type { Scene, Sight, Site } from '../../contract.ts';
import { before, dusk, place, type Placed } from '../../place.ts';
import { LAGE, LEIM, amtsstube, hinten, type Placed as Lage } from './index.ts';

const put = <S>(site: Site, l: Lage<S>, sight?: Sight): Placed<S> => place(site, l.model, [l.x, 0, l.z], l.ry, dusk, sight);
/** Stunden: Schlägt es, dauert es ein paar Sekunden. Das Band fällt in sechs. */
const TOLL = 0.3, CUT = 0.22;
/** Zeit seit der vollen Stunde `at`, von 0 bis 24 */
const since = (w: World, at: number): number => (w.hour - at + 24) % 24;

/** Zirkel dreht jeden Abend um fünf ein Achtel nach. Acht Achtel sehen aus wie keines. */
const turns = (w: World): number => ((Math.floor((w.stamp - 17) / 24) % 8) + smooth(0, 0.3, since(w, 17))) / 8;
/** Danach fährt er im Fingerhut hinauf und zum Abendessen wieder herunter. */
const lift = (w: World): number => smooth(17.5, 17.95, w.hour) - smooth(18.8, 19.25, w.hour);

export const scene: Scene = {
  build: (site) => {
    const { rathaus, band, schraubzwinge, leimsee, leimflasche, faehranleger, sandhaufen } = LAGE;
    const hall = put(site, rathaus), ribbon = put(site, band), vise = put(site, schraubzwinge), bottle = put(site, leimflasche), pier = put(site, faehranleger);
    // Rückseite und Amtsstube sieht nur, wer dahinter steht.
    for (const draw of [hinten, amtsstube]) site.near(rathaus.x, rathaus.z - 3, (g) => g.at(rathaus.x, 0, rathaus.z, rathaus.ry, () => draw(g)), { seen: before([rathaus.x, 0, rathaus.z], Math.PI) });
    for (const l of [LAGE.festplatz, LAGE.buehne, LAGE.tribuene, LAGE.wegweiser, LAGE.bauschild, LAGE.parkschild, LAGE.stiefel]) put(site, l);
    // Der Sandvorrat aus dem Harzmeer (K4) hat noch keine Zahl in der Welt.
    put(site, sandhaufen).pose(sandhaufen.rest);

    // Der Leim glänzt und braucht deshalb ein eigenes Netz.
    const glue = leimsee.model.parts.find((p) => p.name === 'leim')!, lake = put(site, { ...leimsee, model: { ...leimsee.model, parts: leimsee.model.parts.filter((p) => p !== glue) } });
    const g = new Geo(), group = new THREE.Group();
    g.q = site.q;
    g.at(leimsee.x, 0, leimsee.z, leimsee.ry, () => glue.draw(g));
    group.add(g.mesh(paint(LEIM), false));

    return {
      group,
      update: (w) => {
        const time = w.time, h = w.hour;
        const tolls = [8, 12, 18].some((at) => since(w, at) < TOLL) ? 1 : 0;
        hall.pose({ hour: h, time, door: smooth(7.95, 8.1, h) - smooth(18, 18.15, h), bell: tolls });
        // Um drei wird etwas eingeweiht, notfalls ein Strich. Am nächsten Morgen hängt ein neues Band.
        ribbon.pose({ cut: h < 5 ? 1 : clamp((h - 15) / CUT), time });
        vise.pose({ time, turns: turns(w), lift: lift(w), scarf: false });
        lake.pose({ time });
        bottle.pose({ time });
        // Solange keine Fähre fährt, bleibt die Schranke zu.
        pier.pose({ time, gate: 0, bell: 0 });
      },
    };
  },
};

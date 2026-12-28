import * as THREE from 'three';
import { clamp, smooth } from '../../../core/math.ts';
import { trägtSchal } from '../../../sim/stories/schal.ts';
import type { World } from '../../../sim/world.ts';
import { Geo } from '../../../view/geo.ts';
import { paint } from '../../../view/material.ts';
import type { Scene, Sight, Site } from '../../contract.ts';
import { WARE } from '../../model.ts';
import { before, dusk, place, type Placed } from '../../place.ts';
import { BAND, ZWINGE, bandtag } from '../kalender.ts';
import { LAGE, LEIM, amtsstube, hinten, stubeFest, stubeLicht, type Placed as Lage } from './index.ts';
import { BETT, aufzug } from './lage.ts';

const put = <S>(site: Site, l: Lage<S>, sight?: Sight): Placed<S> => place(site, l.model, [l.x, 0, l.z], l.ry, dusk, sight);
/** Zeit seit der vollen Stunde `at`, von 0 bis 24 */
const since = (w: World, at: number): number => (w.hour - at + 24) % 24;

/** Zirkel dreht jeden Abend um fünf ein Achtel nach. Acht Achtel sehen aus wie keines. */
const turns = (w: World): number => ((Math.floor((w.stamp - ZWINGE.dreh[0]) / 24) % 8) + smooth(0, ZWINGE.dreh[1] - ZWINGE.dreh[0], since(w, ZWINGE.dreh[0]))) / 8;
/** Nur wo am Bau nichts zu eröffnen ist, fällt um drei das Band am Rathaus. Am nächsten Morgen hängt ein neues. */
const cut = (w: World): number => (w.hour < 5 ? (bandtag(w.day - 1) ? 1 : 0) : bandtag(w.day) ? clamp((w.hour - BAND.at) / BAND.dauer) : 0);
/** Das Portal steht im Amt offen, sonst öffnet es, wem es gerade im Weg ist. */
const door = (w: World): number => {
  let near = 9;
  for (const p of w.people.list) if (p.visible) near = Math.min(near, Math.hypot(p.x - LAGE.rathaus.x, p.z - LAGE.rathaus.z));
  return Math.max(smooth(7.95, 8.1, w.hour) - smooth(18, 18.15, w.hour), 1 - smooth(1.5, 2.6, near));
};

export const scene: Scene = {
  build: (site) => {
    const { rathaus, band, schraubzwinge, leimsee, leimflasche, faehranleger, sandhaufen } = LAGE;
    const stube = site.interior({ at: [rathaus.x, 0, rathaus.z], ry: rathaus.ry, ...stubeLicht });
    const hall = put(site, { ...rathaus, model: { ...rathaus.model, base: (g) => { rathaus.model.base(g); stube(stubeFest)(g); } } }), ribbon = put(site, band), vise = put(site, schraubzwinge), bottle = put(site, leimflasche), pier = put(site, faehranleger);
    // Rückseite und Amtsstube sieht nur, wer dahinter steht.
    for (const draw of [hinten, stube(amtsstube)]) site.near(rathaus.x, rathaus.z - 3, (g) => g.at(rathaus.x, 0, rathaus.z, rathaus.ry, () => draw(g)), { seen: before([rathaus.x, 0, rathaus.z], Math.PI) });
    for (const l of [LAGE.festplatz, LAGE.buehne, LAGE.tribuene, LAGE.wegweiser, LAGE.bauschild, LAGE.parkschild, LAGE.stiefel]) put(site, l);
    // Der Sandvorrat aus dem Harzmeer (K4) hat noch keine Zahl in der Welt.
    put(site, sandhaufen).pose(sandhaufen.rest);

    // Wer hier schläft, ist an der Zipfelmütze zu erkennen.
    const sleeper = site.part(stube((g) => {
      const o = { stuff: 'stoff' } as const;
      g.ball(1, 0, 0.56, -0.35, WARE.band, { ...o, sx: 0.5, sy: 0.24, sz: 0.85 }, 10);
      g.ball(0.17, 0, 0.78, 0.78, 0xf0c8a4, {}, 10);
      g.cone(0.18, 0.42, 0, 0.8, 0.86, WARE.papier, { ...o, rx: 1.1 }, 9);
      g.ball(0.06, 0, 0.97, 1.26, WARE.mehl, o, 6);
    }), { seen: before([rathaus.x, 0, rathaus.z], Math.PI) });
    sleeper.position.set(rathaus.x + BETT.x, 0.14, rathaus.z + BETT.z);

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
        hall.pose({ hour: h, time, door: door(w) });
        ribbon.pose({ cut: cut(w), time });
        const mayor = w.people.list.find((p) => p.name === 'Bürgermeisterin Skizze');
        sleeper.visible = !!mayor?.inside && !mayor.awake;
        vise.pose({ time, turns: turns(w), lift: aufzug(h), scarf: trägtSchal(w, 'zwinge') });
        lake.pose({ time });
        bottle.pose({ time });
        // Solange keine Fähre fährt, bleibt die Schranke zu.
        pier.pose({ time, gate: 0, bell: 0 });
      },
    };
  },
};

import { clamp, damp, smooth } from '../../../core/math.ts';
import { imTakt } from '../../../sim/griffe.ts';
import type { World } from '../../../sim/world.ts';
import type { Folk } from '../../../view/folk/folk.ts';
import type { Scene } from '../../contract.ts';
import type { Model, V3 } from '../../model.ts';
import { before } from '../../place.ts';
import { punkt, type Stand } from '../ort.ts';
import { lampen, setzen } from '../setzen.ts';
import { ARBEITSLICHT, hausNah, modelle, raumplan, stubenNah } from './index.ts';
import { LIEGE } from './innen.ts';
import { DRUCKPRESSE, RUF, STAND } from './masse.ts';
import { druckerei, klingeln, presse as zug, wach } from './zustand.ts';

/** Bis hierher erkennt man Walzen und Zeitungen in der offenen Halle. */
const NEAR = 120;
/** So viele Zeitungen füllen den Stapelsenker. */
const BUENDEL = 12;
const steht = ({ at: [x, y, z], ry }: { readonly at: V3; readonly ry: number }): Stand => {
  const [wx, wz] = punkt(STAND, x, z);
  return { x: wx, y: STAND.y + y, z: wz, ry: STAND.ry + ry };
};

/** Die Druckerei am Tisch */
export const scene: Scene = {
  build: (site) => {
    const { q } = site, strom = (w: World): number => w.power.level[q]!;
    const licht = (w: World): number => (wach(w) ? 1 - w.daylight : 0);
    const m = modelle, ganz = m.haus.model, innen = { until: NEAR, seen: before([STAND.x, STAND.y, STAND.z], STAND.ry) };
    setzen(site, { ...ganz, lamps: ganz.lamps.slice(ARBEITSLICHT) }, steht(m.haus), { nah: hausNah, lit: licht });
    lampen(site, STAND, ganz.lamps.slice(0, ARBEITSLICHT), { on: () => licht(site.world) });
    // Halle und Redaktion, samt Presse und Falzwerk. Was durch den Auslass zur Rampe reicht, bekommt dort das Licht der Straße.
    const raum = site.interior(raumplan(STAND, licht)), drin = <S>(o: Model<S>): Model<S> => ({ ...o, base: raum(o.base), detail: raum(o.detail), ...(o.schrift && { schrift: raum(o.schrift) }), parts: o.parts.map((p) => ({ ...p, draw: raum(p.draw), ...(p.schrift && { schrift: raum(p.schrift) }) })) });
    const stuben = setzen(site, drin(m.stuben.model), steht(m.stuben), { nah: stubenNah.map(raum), sight: innen });
    const presse = setzen(site, drin(m.presse.model), steht(m.presse), { sight: innen }), falzwerk = setzen(site, drin(m.falzwerk.model), steht(m.falzwerk), { sight: innen });
    const kasten = setzen(site, m.briefkasten.model, steht(m.briefkasten)), boten = setzen(site, m.botenplatz.model, steht(m.botenplatz)), { door } = site.house('redaktion');
    // Wer daheim ist, ist in der Simulation unsichtbar. Schläft Agathe, liegt ihr Bild auf der Liege.
    const agathe = site.world.people.list.find((p) => p.home?.door === door), bett = steht({ at: [...LIEGE], ry: 0 });
    const figur: Folk | null = agathe ? { x: bett.x, y: bett.y, z: bett.z, heading: bett.ry, phase: 0, size: agathe.size, coat: agathe.coat, hat: agathe.hat, name: agathe.name, kind: agathe.kind, pose: 'liegt', hold: '', carry: false, alpha: 0 } : null;
    let tempo = 0, run = 0;
    return {
      figures: figur ? [figur] : [],
      update: (w, dt, eye) => {
        const d = druckerei(w), auf = w.time - d.klappe;
        tempo = damp(tempo, zug(w, eye.calm) * strom(w), 5, dt);
        run += tempo * dt;
        presse.pose({ run });
        falzwerk.pose({ run, stapel: (run / BUENDEL) % 1 });
        kasten.pose({ klappe: smooth(0, 0.4, auf) * (1 - smooth(1.1, 1.6, auf)) });
        // Vor dem Drucken wird geläutet, auch wenn es ein Tipp war. Ohne Strom bleibt es dabei.
        boten.pose({ glocke: clamp((w.time - d.ruf) / RUF) * 3 + ((imTakt(w, DRUCKPRESSE) ?? 0) / RUF) * (eye.calm ? 1 : 3) });
        const sie = agathe && w.people.list[agathe.id]!, muede = !!sie && sie.inside && !sie.awake;
        if (figur) figur.alpha = muede ? 1 : 0;
        stuben.pose({ licht: licht(w) > 0.3 && strom(w) > 0.5, klingeln: klingeln(w), schlaf: muede ? 0.5 + 0.5 * Math.sin(w.time * 1.4) : null });
      },
    };
  },
};

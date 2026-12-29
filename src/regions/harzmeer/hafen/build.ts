import { TAU, damp, lerp } from '../../../core/math.ts';
import type { World } from '../../../sim/world.ts';
import type { Draw, Eye, Scene } from '../../contract.ts';
import { before, dusk, place } from '../../place.ts';
import { lantern } from '../clutter.ts';
import { WARM } from '../kit.ts';
import { indoors } from '../raum.ts';
import { pencilMark } from '../secrets.ts';
import { SWING, craneAt, craneRuns, craneTime, onDuty } from './dienst.ts';
import { crane, gangway, quay, quayGoods, shed, stairs } from './harbour.ts';
import { BREAK_BOARD, CRANE, EDGE, FUSE_BOX, GANGWAY, LANTERNS, MARK, NUT_HOUSE, QUAY, SHED, STAIR, TABLES, TIN, WAITING, onQuay, onRaft } from './masse.ts';
import { bistro, corkRaft, raftGoods, snackbar, tinGoods, tinPlan, tinShell } from './snackbar.ts';
import { SEATS, officeLoose, officeShell, roomPlans, storeLoose, storeShell } from './stuben.ts';
import { SUITCASE, breakBoard, fuseBox, planke, nutHouse, suitcase, waitingBench } from './wohnen.ts';
import { liegt } from '../fahrplan.ts';
import { wurfbild } from './wurfbild.ts';

/** Das Tor steht im Dienst offen und wartet auf jeden, der noch davorsteht. */
const gateOpen = (w: World): boolean => onDuty(w) || w.people.list.some((p) => p.visible && Math.hypot(p.x - SHED[0], p.z - SHED[2] - 2.7) < 2.2);
/** Wartet jemand auf der Bank? */
const waiting = (w: World): boolean => w.people.list.some((p) => p.visible && p.pose === 'sitz' && Math.hypot(p.x - WAITING[0], p.z - WAITING[2]) < 1.2);

/** Hafen Unterkante: Kai an der Alten Kante, daneben der Imbiss auf seinem Floß */
export const scene: Scene = {
  build: (site) => {
    const fields = QUAY.length / QUAY.field;
    for (let i = 0; i < fields; i++) place(site, quay, onQuay((i - (fields - 1) / 2) * QUAY.field, 0));
    const lift = place(site, crane, CRANE), würfel = wurfbild(site), store = place(site, shed, SHED, 0, 'schreibstube');
    place(site, stairs, STAIR);
    place(site, quayGoods, EDGE);
    place(site, gangway, GANGWAY);
    place(site, pencilMark, MARK);
    for (const at of LANTERNS) place(site, lantern, at);
    place(site, corkRaft, onRaft(0, 0));
    place(site, snackbar, TIN);
    const [office, berths, tin] = [site.house('schreibstube'), site.house('schuppen'), site.house('luftblase')];
    const inDose = site.interior({ ...tinPlan((w) => w.people.lit(tin)), at: TIN }), dose = (draw: Draw): Draw => inDose((g) => g.at(...TIN, 0, () => draw(g)));
    dose(tinShell)(site.g);
    site.near(TIN[0], TIN[2], dose(tinGoods), { seen: before(TIN, 0) });
    // Durch das Tor fällt nur Licht, soweit es offen steht.
    let gate = onDuty(site.world) ? 1 : 0;
    site.lamp({ x: SHED[0], z: SHED[2] + 3.3, r: 3.4, color: WARM, power: 0.7, on: () => dusk(site.world) * gate });
    const inShed = site.interior(roomPlans((w) => w.people.lit(office), (w) => w.people.lit(berths), () => gate).map((p) => ({ ...p, at: SHED }))), drin = (draw: Draw): Draw => inShed((g) => g.at(...SHED, 0, () => draw(g)));
    for (const draw of [storeShell, officeShell]) drin(draw)(site.g);
    const front = before(SHED, 0);
    site.near(SHED[0], SHED[2], drin(storeLoose), { seen: front });
    // In die Stube sieht man von vorn und durch das breite Fenster an der Schmalseite.
    site.near(SHED[0] + 5.4, SHED[2], drin(officeLoose), { seen: (e: Eye) => front(e) || e.x > SHED[0] + 6.5 });
    const seated = SEATS.flatMap(([name, [x, y, z], heading]) => {
      const p = site.world.people.list.find((q) => q.name === name);
      return p ? [{ id: p.id, figure: indoors(p, [SHED[0] + x, SHED[1] + y, SHED[2] + z], heading, 'sitz', 'brief') }] : [];
    });
    // So gedreht, dass zwischen den Hockern und der Theke ein Durchgang bleibt.
    for (const t of [TABLES.left, TABLES.right]) place(site, bistro, t.at, t.ry);
    place(site, raftGoods, onRaft(0, 0));

    place(site, nutHouse, NUT_HOUSE, 0, 'nuss');
    place(site, waitingBench, WAITING);
    place(site, breakBoard, BREAK_BOARD);
    place(site, fuseBox, FUSE_BOX);
    const brett = place(site, planke, EDGE);
    let aus = 0;
    const bag = site.part(suitcase);
    bag.position.set(...SUITCASE);

    const rest = craneAt(0);
    let last = rest, run = craneRuns(site.world) ? 1 : 0;
    return {
      figures: seated.map((s) => s.figure),
      update: (w, dt, eye) => {
        for (const { id, figure } of seated) {
          const p = w.people.list[id]!;
          figure.alpha = p.inside && p.awake ? 1 : 0;
        }
        // Zieht Sturm auf, schwenkt der Kran von dort, wo er gerade ist, sanft in die Ruhelage.
        aus = damp(aus, liegt(w.hour) === 'hafen' ? 1 : 0, 2.5, dt);
        brett.pose({ aus });
        run = damp(run, craneRuns(w) ? 1 : 0, SWING, dt);
        if (craneRuns(w)) last = craneAt(craneTime(w));
        const slew = lerp(rest.slew, last.slew, run), { amKran, nick } = würfel.update(w, dt, eye, slew);
        lift.pose({ slew, reach: lerp(rest.reach, last.reach, run), hook: lerp(rest.hook, last.hook, run), load: true, würfel: amKran, nick });
        gate = damp(gate, gateOpen(w) ? 1 : 0, 0.8, dt);
        bag.visible = waiting(w);
        store.pose({ gate, boat: Math.PI / 2 + Math.sin((w.time * TAU) / 17) * (0.15 + w.weather.wind * 0.6) });
      },
    };
  },
};

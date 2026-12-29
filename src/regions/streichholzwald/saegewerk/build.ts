import { clamp, damp, smooth } from '../../../core/math.ts';
import type { Level, Scene } from '../../contract.ts';
import { dusk, place } from '../../place.ts';
import { besetzt } from '../ablauf.ts';
import { DRY, WARE, inHänden } from '../kit.ts';
import { holzstapel, stammlager, warnschild } from '../kleinteile.ts';
import { werk as betrieb } from './life.ts';
import { LAGER, WERK } from './plan.ts';
import { halleFest, halleLicht, halleNah, saegewerk } from './saegewerk.ts';
import { schublade } from './schublade.ts';
import { taucherei } from './taucherei.ts';

/** Sekunden je Stamm */
const TAKT = 13;
/** Übliche Arbeitszeit, nur für den Füllstand der Lade. Ob das Gatter läuft, entscheidet Erna am Hebel. */
const SCHICHT = [6, 16] as const;
const offen: Level = (w) => (besetzt(w, 'streichholzwald/saegewerk:pult').length || besetzt(w, 'streichholzwald/saegewerk:helfen').length ? dusk(w) : 0);

/** Diese Teile laufen durch die Halle; das Sägerad dreht sich über dem Dach. */
const DRINNEN: ReadonlySet<string> = new Set(['stamm', 'leisten', 'gatter', 'stange']);

/** Sägewerk Span mit dem Holzlager Schublade */
export const scene: Scene = {
  build: (site) => {
    const halle = site.interior({ at: WERK, ...halleLicht });
    const model: typeof saegewerk = {
      ...saegewerk,
      base: (g) => { saegewerk.base(g); halle(halleFest)(g); }, detail: (g) => { saegewerk.detail(g); halle(halleNah)(g); },
      parts: saegewerk.parts.map((p) => (DRINNEN.has(p.name) ? { ...p, draw: halle(p.draw) } : p)),
    };
    const werk = place(site, model, WERK, 0, offen), lager = place(site, schublade, LAGER);
    const y = WERK[1];
    site.near(-243, 12, (g) => {
      g.at(-246, y, 12.6, 0, () => stammlager(g));
      g.at(-238.4, y, 12.9, 0, () => holzstapel(g));
      g.at(-250, y, 9.6, 0.2, () => warnschild(g, 'funke'));
    });
    const bündel = site.part((g) => {
      for (let i = 0; i < 2; i++) for (let k = 0; k < 3; k++) g.box(1.1, 0.09, 0.09, 0, i * 0.1, (k - 1) * 0.1, (i + k) % 2 ? WARE.holz : 0xe3a92c, DRY);
      for (const x of [-0.35, 0.35]) g.box(0.06, 0.22, 0.32, x, -0.01, 0, WARE.band, DRY);
    });
    const taucht = taucherei(site);
    let run = 0.3, tempo = 0;
    return {
      update: (w, dt, eye) => {
        taucht(w, dt, eye.calm);
        inHänden(bündel, betrieb(w).trägt);
        // Ohne Strom steht das Gatter mitten im Stamm.
        tempo = damp(tempo, betrieb(w).läuft ? w.power.level[site.q]! : 0, 1.4, dt);
        run += (tempo * dt) / TAKT;
        werk.pose({ run });
        // Bis der Warenlauf K1 rechnet: Die Schicht füllt die Lade, am Abend geht die Ladung hinaus.
        const h = w.hour, fill = 0.35 + 0.5 * (smooth(SCHICHT[0], SCHICHT[1], h) - smooth(17, 20, h));
        const open = smooth(6.4, 7, h) - smooth(20, 20.6, h);
        lager.pose({ open: clamp(open), fill });
      },
    };
  },
};

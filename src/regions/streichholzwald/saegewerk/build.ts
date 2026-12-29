import { clamp, damp, smooth } from '../../../core/math.ts';
import { späneberg, spitzt } from '../../../sim/altholz.ts';
import { griff } from '../../../sim/griffe.ts';
import type { Geo } from '../../../view/geo.ts';
import type { Level, Scene } from '../../contract.ts';
import { dusk, place } from '../../place.ts';
import { floorAt } from '../../../world/layout.ts';
import { C, DRY, inHänden } from '../kit.ts';
import { SPITZER } from '../land/lage.ts';
import { holzstapel, stammlager, warnschild } from '../kleinteile.ts';
import { drin, sägt, werk as betrieb } from './life.ts';
import { tauchtGroß } from './fertigung.ts';
import { GATTER, späneflug, zusätzlich } from './gatter.ts';
import { berg, spitzer } from './spitzer.ts';
import { LAGER, WERK } from './plan.ts';
import { KISTE, MAST, STAPEL } from './tauchen.ts';
import { LEER, bund, halleFest, halleLicht, halleNah, saegewerk } from './saegewerk.ts';
import { schublade } from './schublade.ts';
import { drinnen } from './zulauf.ts';
import { taucherei } from './taucherei.ts';

/** Sekunden je Stamm */
const TAKT = 13;
/** Übliche Arbeitszeit, nur für den Füllstand der Lade. Ob das Gatter läuft, entscheidet Erna am Hebel. */
const SCHICHT = [6, 16] as const;
/** Licht macht, wer da ist, oder wer die Säge weckt. */
const offen: Level = (w) => (drin(w) || griff(w, GATTER).seit < Infinity ? dusk(w) : 0);
/** Späne, die beim Antippen aus der Säge fliegen */
const SPÄNE = 40;

/** Diese Teile laufen durch die Halle; das Sägerad dreht sich über dem Dach. */
const DRINNEN: ReadonlySet<string> = new Set(['stamm', 'leisten', 'gatter', 'stange', 'licht']);

/** Sägewerk Span mit dem Holzlager Schublade */
export const scene: Scene = {
  build: (site) => {
    let licht = 0;
    const halle = site.interior({ at: WERK, ...halleLicht(offen) }), bau = saegewerk(() => licht);
    const model: typeof bau = {
      ...bau,
      base: (g) => { bau.base(g); halle(halleFest)(g); }, detail: (g) => { bau.detail(g); halle(halleNah)(g); },
      parts: bau.parts.map((p) => (DRINNEN.has(p.name) || drinnen(p.name) ? { ...p, draw: halle(p.draw) } : p)),
    };
    const werk = place(site, model, WERK, 0, offen), lager = place(site, schublade, LAGER);
    const y = WERK[1];
    site.near(-243, 12, (g) => {
      g.at(-246, y, 12.6, 0, () => stammlager(g));
      g.at(STAPEL[0], y, STAPEL[1], 0, () => holzstapel(g));
      g.at(-255.2, y, 9.8, 0.2, () => warnschild(g, 'funke'));
    });
    const bündel = site.part((g) => bund(g, 1.1, 0.13));
    const sy = floorAt(SPITZER.x, SPITZER.z);
    site.near(SPITZER.x, SPITZER.z, (g) => g.at(SPITZER.x, sy, SPITZER.z, 0, () => spitzer(g)));
    const haufen = site.part(berg);
    haufen.position.set(SPITZER.x + SPITZER.berg, floorAt(SPITZER.x + SPITZER.berg, SPITZER.z), SPITZER.z);
    const flug = [0xd9b678, C.span].map((farbe) => (g: Geo): void => void g.box(0.42, 0.05, 0.2, 0, -0.025, 0, farbe, DRY)), späne = Array.from({ length: SPÄNE }, (_, i) => site.part(flug[i % 2]!));
    const taucht = taucherei(site);
    let run = LEER, tempo = 0, stunde = -1, springt = -1e3, staubt = 0;
    return {
      update: (w, dt, eye) => {
        const { trägt, gebracht } = betrieb(w);
        inHänden(bündel, trägt);
        bündel.rotation.z = 0;
        // Abgestellt steht es bei den anderen in der Kiste, bis er das nächste holt.
        if (!bündel.visible && gebracht) {
          bündel.visible = true;
          bündel.position.set(MAST[0] + KISTE.x, y + 0.64, MAST[2] + KISTE.z);
          bündel.rotation.set(0, 0, Math.PI / 2);
        }
        // Ohne Strom steht das Gatter mitten im Stamm. Stellt Erna es ab, läuft der angefangene Stamm noch durch, und über Nacht ist die Säge leer.
        const läuft = sägt(w), rest = 1 - ((run - LEER + 1) % 1), sprang = Math.abs(w.hour - stunde) > 0.05, vorher = run;
        stunde = w.hour;
        if (!läuft && (sprang || rest > 1 - 1e-6)) (run = LEER), (tempo = 0);
        else {
          tempo = damp(tempo, w.power.level[site.q]! * (läuft ? 1 : clamp(rest * 9, 0.05)), 1.4, dt);
          run += läuft ? (tempo * dt) / TAKT : Math.min(rest, (tempo * dt) / TAKT);
        }
        // Mit jedem Stamm springt ein Hölzchen in den Topf, außer das große hat ihn gerade.
        if (läuft && Math.floor(run + 0.1) !== Math.floor(vorher + 0.1) && !tauchtGroß(w)) springt = w.time;
        taucht(w, dt, eye.calm, springt);
        licht = offen(w);
        const tipp = griff(w, GATTER), wild = späneflug(tipp, w.time);
        werk.pose({ run: run + zusätzlich(tipp, w.time, eye.calm), hell: licht > 0, flug: eye.calm ? 0 : Math.max(wild, clamp(tempo * 2.5)) });
        // Jeder Span fliegt nach vorn hinaus, fällt zu Boden und fängt von vorn an.
        späne.forEach((o, i) => {
          const t = (w.time + i * 0.137) % 1.1, a = i * 2.4, weit = 1.6 + (i % 5) * 0.85;
          o.visible = wild > (i % 9) / 9 && !eye.calm;
          if (!o.visible) return;
          o.position.set(WERK[0] + Math.cos(a) * weit * 1.5 * t, WERK[1] + Math.max(0.35, 2 + (4.2 + (i % 4) * 0.8) * t - 5.8 * t * t), WERK[2] + 0.6 + (0.6 + Math.abs(Math.sin(a))) * weit * 1.5 * t);
          o.rotation.set(t * 9 + i, i, t * 7);
        });
        // Am großen Spitzer
        const hoch = späneberg(w);
        haufen.visible = hoch > 0.02;
        haufen.scale.set(0.45 + 0.55 * hoch, Math.max(0.02, hoch), 0.45 + 0.55 * hoch);
        if (spitzt(w) && !eye.calm && (staubt += dt) > 0.22) {
          staubt = 0;
          site.puff(SPITZER.x + 1.15, sy + 0.5, SPITZER.z, 0.2, 1, 0.75, 0.45, 0.9, 0.1, 0.5);
        }
        // Bis der Warenlauf K1 rechnet: Die Schicht füllt die Lade, am Abend geht die Ladung hinaus.
        const h = w.hour, fill = 0.35 + 0.5 * (smooth(SCHICHT[0], SCHICHT[1], h) - smooth(17, 20, h));
        const open = smooth(6.4, 7, h) - smooth(20, 20.6, h);
        lager.pose({ open: clamp(open), fill });
      },
    };
  },
};

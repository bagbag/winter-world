import type { Person } from '../../../sim/people.ts';
import { griff } from '../../../sim/griffe.ts';
import { QUARTERS } from '../../../world/layout.ts';
import type { Griffe } from '../../contract.ts';
import { tauchtGroß } from './fertigung.ts';
import { GATTER, SEKUNDEN as SÄGT } from './gatter.ts';
import { drin } from './life.ts';
import { FLUG, MAST, SEKUNDEN, SPRITZT, TAUCHTOPF, TOPF, tauchgänge, type Tauchgang } from './tauchen.ts';

/** So weit spritzt es, und so lange bleibt der Klecks auf der Nase, in Sekunden */
const SPRITZWEITE = 5, ROT = 45;
/** Wen die Farbe trifft, dem wird die Nase rot. Sonst bleibt an ihm alles, wie es war. Beim zweiten Tauchgang trifft es den Nächsten, beim dritten alle. */
function kleckst(wer: readonly Person[], { start, stufe }: Tauchgang): Person | null {
  const nah = wer.filter((q) => Math.hypot(q.x - MAST[0] - TOPF.x, q.z - MAST[2] - TOPF.z) < SPRITZWEITE), von = start + SPRITZT(stufe)[0] + FLUG;
  for (const p of stufe === 2 ? nah : nah.slice(0, 1)) p.farbnase = { von: Math.min(von, p.farbnase && p.farbnase.bis > von ? p.farbnase.von : von), bis: Math.max(von + ROT, p.farbnase?.bis ?? 0) };
  return nah[0] ?? null;
}
export const griffe: Griffe = {
  [GATTER]: {
    sekunden: SÄGT, weit: 14, nein: (w) => (w.power.level[QUARTERS.indexOf('Streichholzwald')]! < 0.3 ? 'Kein Strom. Die Säge schläft, bis das Licht wiederkommt.' : null),
    sagt: (w, { mal }) => {
      const p = drin(w);
      if (mal % 3 === 1) return p ? 'Ritsch, ratsch! Ein dicker Zweig, vier dünne Hölzchen.' : 'Ritsch, ratsch! Niemand da, und trotzdem sägt es. Die Säge träumt.';
      if (mal % 3 === 2) return p ? `Noch einer! ${p.name} hält die Mütze fest.` : 'Noch einer! Hoffentlich fegt morgen jemand.';
      return 'Hatschi! Jetzt hat die Säge Späne in der Nase.';
    },
  },
  [TAUCHTOPF]: {
    sekunden: SEKUNDEN, weit: 12,
    sagt: (w, { wer }) => {
      const { tipps } = griff(w, TAUCHTOPF), g = tauchgänge(tipps).at(-1), jetzt = tipps.at(-1)?.nr;
      if (!g || g.nr !== jetzt) return 'Blubb! Der Topf hat noch den Mund voll.';
      if (g.stufe === 0) return tauchtGroß(w) ? 'Plopp! Daneben taucht auch noch ein kleines. Das ist die Probe.' : 'Plopp! Das Hölzchen hat einen roten Kopf.';
      const p = kleckst(wer, g);
      if (g.stufe === 1) return p ? `Platsch! Der Kopf wird dicker, und ${p.name} hat eine rote Nase.` : 'Platsch! Der Kopf wird dicker. Und der Schneemann hat endlich eine Nase.';
      return 'Oh, der Kopf ist zu dick! Er steckt fest, und der Topf will mit.';
    },
  },
};

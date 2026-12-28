import { BAUM, baumFuß, baumstand, type Kommt } from '../../sim/schuettelbaum.ts';
import { heightAt } from '../../world/layout.ts';
import type { Source } from '../cabin/types.ts';
import type { Folk } from '../folk/folk.ts';
import { schau, type Bühne } from './quelle.ts';

/** Baum schütteln: Man steht am Bach vor der großen Tanne, daneben ein Kind. Was herauskommt, steht in sim/schuettelbaum.ts. */
const WEG = { quer: 4.7, hoch: 5.1 } as const, AUGE = 1.1;

/** Was herauskommt, zum Vorlesen */
const KOMMT: Readonly<Record<Kommt, string>> = {
  eule: 'Eine Eule schaut heraus.', zapfen: 'Ein Eichhörnchen wirft einen Zapfen.', mütze: 'Eine Mütze fällt herunter.', eulenmütze: 'Jetzt hat die Eule die Mütze auf.', lawine: 'Der ganze Schnee rutscht herunter.',
};

export function amBaum(b: Bühne): Source {
  const kind: Folk = { x: BAUM.x + 1.45, y: 0, z: BAUM.z + 1.5, heading: 0, phase: 0.8, size: 0.7, coat: 0.95, hat: 0.55, name: 'Kind am Baum', kind: 'kind', pose: 'steh', hold: '', carry: false, alpha: 1 };
  let da = -1, gerufen = 0;
  return (w, out) => {
    if (da < 0) da = w.time;
    const f = baumFuß(), hoch = b.hoch(), x = f.x + 0.25, z = f.z + (hoch ? WEG.hoch : WEG.quer), y = Math.max(f.y, heightAt(x, z)) + AUGE, { kommt, seit, nr } = baumstand(w);
    schau(out, x, y, z, f.x + (hoch ? 0.12 : 0.2), f.y + (hoch ? 2 : 2.2), f.z);
    out.look = { side: 0.9, up: 0.6, down: 0.35 };
    out.veil = 0;
    out.after = { x: f.x, y: f.y + 1.6, z: f.z, yaw: 0.2, pitch: 0.24, dist: 20 };
    kind.x = f.x + (hoch ? 1.12 : 1.5);
    kind.z = f.z + (hoch ? 1.9 : 1.5);
    kind.y = heightAt(kind.x, kind.z);
    const los = nr > 0 && seit < 5, mich = Math.atan2(x - kind.x, z - kind.z), zu = Math.atan2(f.x - kind.x, f.z - kind.z);
    kind.pose = los ? (seit < 0.7 ? 'schreck' : seit < 2.2 && kommt !== 'lawine' ? 'hochschau' : seit < 3.8 ? 'jubel' : 'lach') : (w.time - da) % 8 < 2.6 ? 'wink' : 'steh';
    kind.mood = los ? 'lacht' : 'froh';
    kind.heading = los && seit < 2.2 ? zu * 0.4 + mich * 0.6 : mich;
    if (los && seit > 0.7 && gerufen !== nr) {
      gerufen = nr;
      b.stimme(kind, 'staunen');
    }
    b.leute([kind]);
    out.rat = 'Tipp auf den Baum.';
    out.ziel = { x: f.x, y: f.y + 1.9, z: f.z };
    out.tipp = () => {
      const a = b.bitte({ kind: 'baum', at: f }), { kommt } = baumstand(w);
      return a.ok ? { ...a, ...(kommt && { text: KOMMT[kommt] }) } : a;
    };
    return out;
  };
}

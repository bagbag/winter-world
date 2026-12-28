import type { Spot } from '../../contract.ts';
import { FERTIG, KOMMT, bau, dabei, glocke, haufen, helfer, häuschen, kugeln, nochEinen, pfosten } from '../../sim/schneebau.ts';
import { KUGELN, fuß, größe, grüßt } from '../../sim/schneemann.ts';
import type { Source, Strahl } from '../cabin/types.ts';
import type { Folk } from '../folk/folk.ts';
import { aufBoden, daneben, schau, type Bühne } from './quelle.ts';

/*
 * Schneemann bauen: Man steht vor einem Haufen Schnee, links und rechts ein Kind, und wirft. Geworfen wird mit demselben Schneeball wie überall (`Ask` „werfen“);
 * wie er wächst und was Glocke und Häuschen tun, steht in sim/schneebau.ts, der Hut des großen Schneemanns in sim/schneemann.ts.
 * Hier wohnen nur die beiden Kinder: Sie jubeln, bringen Möhre, Schal und Hut, und wer getroffen wird, wirft zurück.
 */
/** Flugzeit eines Balls wie in sim/port.ts */
const FLUG = 0.75;
/** Wer getroffen wird, lacht erst und wirft dann zurück: Sekunden nach dem Treffer bis zum Ausholen, vom Ausholen bis zum Loslassen, Flug bis zu uns */
const LACHT = 1.5, HOLT = 0.68, ZURÜCK = 0.8;
/** So oft winkt jemand, solange niemand wirft */
const WINKT = 7;
/** Steht er fertig da, zeigt der Finger höchstens so lange auf die Glocke. Danach und nie mitten im Werfen gibt es „Noch einen!“. */
const GLOCKE = 12, RUHE = 4.5;
/** Um diesen Winkel darf ein Tipp danebengehen und gilt doch */
const NACHSICHT = 0.13;
/** So nah am Haufen zählt ein Tipp auf den Boden für ihn. */
const UMKREIS = 1.7;
const QUER = { weit: 3.25, auge: 1.3, blick: 1.14 } as const, HOCHKANT = { weit: 4.35, auge: 1.4, blick: 1.2 } as const;

type Wurf = { readonly wen: 'haufen' | 'glocke' | 'haus' | 'mann' | 'schnee' | 0 | 1; readonly zeit: number; readonly nr: number };
type Rückwurf = { readonly wer: 0 | 1; readonly ab: number; los: boolean; da: boolean };

const kinder = (): Folk[] => [
  { x: 0, y: 0, z: 0, heading: 0, phase: 0.2, size: 0.74, coat: 0.13, hat: 0.95, name: 'Kind mit gelber Jacke', kind: 'kind', pose: 'wink', hold: '', carry: false, alpha: 1 },
  { x: 0, y: 0, z: 0, heading: 0, phase: 1.7, size: 0.66, coat: 0.58, hat: 0.02, name: 'Kind mit blauer Jacke', kind: 'kind', pose: 'steh', hold: '', carry: false, alpha: 1 },
];

export function amSchneemann(b: Bühne): Source {
  const leute = kinder(), rück: Rückwurf[] = [];
  /** Ankunft der Schneebälle, die noch zum Haufen fliegen */
  let fliegen: number[] = [];
  let da = -1, stand = false, wurf: Wurf | null = null, gegrüßt = 0, kopf = 0, niest = -1;
  return (w, out) => {
    if (da < 0) [da, stand] = [w.time, bau(w).da >= 0];
    dabei(w);
    const t = w.time, h = haufen(), calm = b.calm(), { weit, auge, blick } = b.hoch() ? HOCHKANT : QUER, x = h.x - 0.03 * weit, y = h.y + auge, z = h.z + weit, bild = bau(w), steht = pfosten(w);
    schau(out, x, y, z, h.x, h.y + blick, h.z);
    out.look = { side: 0.9, up: 0.7, down: 0.35 };
    out.veil = 0;
    out.after = { x: h.x - 1, y: h.y + 1.2, z: h.z, yaw: -0.15, pitch: 0.26, dist: 18 };

    leute.forEach((q, i) => {
      const wer = i as 0 | 1, s = i ? 1 : -1, weg = helfer(bild.da, wer), alt = q.pose;
      q.x = h.x + weg.x;
      q.z = h.z + weg.z;
      q.y = h.y;
      const mich = Math.atan2(x - q.x, z - q.z), ihn = Math.atan2(h.x - q.x, h.z - q.z), schräg = mich + s * -0.5;
      const r = rück.find((p) => p.wer === i && t >= p.ab && t < p.ab + 1.25), seit = wurf ? t - wurf.zeit : Infinity, treffer = seit - FLUG, neu = t - bild.stoß;
      let pose = 'steh', dreht = mich + s * -0.25;
      q.mood = 'froh';
      if (weg.hin !== null) [pose, dreht] = ['renn', weg.hin];
      else if (weg.trägt) [pose, dreht] = ['beugt', ihn];
      else if (bild.niest >= 0) [pose, dreht] = [bild.niest < 1.5 ? 'verdutzt' : 'lach', schräg];
      else if (bild.da >= 0 && bild.da < KOMMT.fertig + 3.4) [pose, dreht] = [bild.da < 1.2 || bild.da > KOMMT.hut ? 'jubel' : 'schau', schräg];
      else if (r) [pose, dreht] = ['wirf', mich];
      else if (wer && steht.kopf > 0 && steht.kopf <= 1) [pose, dreht] = [w.time % 1.6 < 0.8 ? 'lach' : 'verdutzt', mich];
      else if (wurf && wurf.wen === i && treffer < 1.5) [pose, dreht] = [treffer < 0 ? 'schreck' : 'lach', mich];
      else if (neu < 1.3) [pose, dreht] = [i === bild.n % 2 ? 'jubel' : 'klatscht', schräg];
      else if (wurf && treffer < 0) [pose, dreht] = ['schau', ihn];
      // Solange niemand wirft, zeigen sie abwechselnd auf den Haufen: Hier geht es los.
      else if (seit > 5 && (t - da + i * WINKT) % (2 * WINKT) < 2.6) [pose, dreht] = i ? ['wink', mich] : ['handlinks', mich];
      if (pose !== 'steh' && pose !== 'wink' && pose !== 'handlinks') q.mood = 'lacht';
      q.pose = pose;
      q.heading = dreht;
      if (alt === pose) return;
      if (pose === 'lach' || pose === 'jubel') b.stimme(q, 'staunen');
      else if (pose === 'schreck' || pose === 'wirf') b.stimme(q, 'ruf');
    });
    // Schnee auf dem Hut: Er plumpst hörbar und stäubt.
    if (steht.kopf > 0 && !kopf) for (let n = 0; n < 8; n++) b.puff(leute[1]!.x + Math.sin(n * 2.4) * 0.16, leute[1]!.y + 0.95, leute[1]!.z + Math.cos(n * 2.4) * 0.16, 0.12, 1, 0.8, 0.5, Math.sin(n * 2.4) * 0.5, Math.cos(n * 2.4) * 0.5, 0.55);
    kopf = steht.kopf;
    // Er niest, und alles stäubt.
    if (bild.niest >= 1.5 && niest < 1.5 && niest >= 0) {
      b.klang('bau-niest', h);
      for (let n = 0; n < (calm ? 6 : 22); n++) b.puff(h.x + Math.sin(n * 2.4) * 0.4, h.y + 0.2 + (n % 6) * 0.24, h.z + Math.cos(n * 2.4) * 0.3, 0.24, 1, 1.1, 0.7, Math.sin(n * 2.4) * 0.9, Math.cos(n * 2.4) * 0.9, 0.6);
    }
    niest = bild.niest;
    // Der große grüßt ab und zu herüber.
    const runde = Math.floor((t - da - 1.2) / WINKT);
    if (runde >= gegrüßt) {
      gegrüßt = runde + 1;
      if (!wurf || t - wurf.zeit > 5) grüßt(w);
    }
    for (const r of rück) {
      const q = leute[r.wer]!, s = r.wer ? 1 : -1, ziel = { x: x + s * (calm ? 0.7 : 0.16), y: y - 0.1, z: z - 0.55 };
      if (!r.los && t >= r.ab + HOLT) {
        r.los = true;
        w.people.fliegt({ x: q.x, y: q.y + 0.7, z: q.z + 0.3 }, ziel, ZURÜCK);
      }
      if (!r.da && t >= r.ab + HOLT + ZURÜCK - 0.05) {
        r.da = true;
        b.klang('schneeball', ziel);
        // Ein Bausch Schnee dicht vor der Nase. Bei weniger Bewegung geht er daneben.
        for (let n = 0; n < (calm ? 2 : 7); n++) b.puff(ziel.x + Math.sin(n * 2.4) * 0.11, ziel.y + Math.cos(n * 1.7) * 0.09, ziel.z - 0.12 * n / 7, 0.13, 1, 0.75, -0.25, Math.sin(n * 2.4) * 0.3, 0, 0.55);
      }
    }
    while (rück[0]?.da) rück.shift();
    b.leute(leute);

    // Steht er, gibt es noch mehr zu treffen.
    const fertig = bild.da > KOMMT.fertig + 2 && bild.niest < 0;
    if (bild.da < 0) stand = false;
    const geworfen = wurf && wurf.zeit > w.time - bild.da + KOMMT.fertig + 2, noch = fertig && (stand || geworfen || bild.da > KOMMT.fertig + 2 + GLOCKE) && (!wurf || t - wurf.zeit > RUHE);
    out.rat = noch ? 'Noch einen!' : fertig ? 'Triff die Glocke!' : 'Wirf auf den Haufen!';
    if (noch) out.taste = () => (nochEinen(w) ? { ok: true, when: 'sofort', text: 'Tschüss! Und jetzt du.' } : { ok: false, text: 'Gleich.' });
    out.ziel = fertig ? glocke() : { x: h.x, y: h.y + Math.max(0.3, kugeln(w)[1]!.y), z: h.z + 0.3 };
    out.tipp = (s) => {
      fliegen = fliegen.filter((q) => q > w.time);
      const [wen, at] = ziel(s), nach = bild.n + fliegen.length + 1;
      wurf = { wen, zeit: w.time, nr: (wurf?.nr ?? 0) + 1 };
      if ((wen === 0 || wen === 1) && !rück.some((r) => r.wer === wen)) rück.push({ wer: wen, ab: w.time + FLUG + LACHT, los: false, da: false });
      if (wen === 'haufen') fliegen.push(w.time + FLUG);
      const a = b.bitte({ kind: 'werfen', at, on: null });
      return a.ok ? { ...a, text: SAGT[wen] ?? (nach > FERTIG ? 'Er wackelt und lacht.' : WÄCHST[nach - 1]!) } : a;
    };
    return out;

    /** Jeder Tipp trifft etwas. Im Zweifel ist der Haufen gemeint, auch wenn man in den Himmel tippt. */
    function ziel(s: Strahl): readonly [Wurf['wen'], Spot] {
      const f = fuß(w), k = größe(w), winkel = (p: Spot, r: number): number => daneben(s, p.x, p.y, p.z, r);
      const kind = leute.map((q, i) => ({ i: i as 0 | 1, q, ab: winkel({ x: q.x, y: q.y + 0.45, z: q.z }, 0.26) })).sort((p, q) => p.ab - q.ab)[0]!, bauch = kugeln(w), er = Math.min(...bauch.map((q) => winkel({ x: h.x, y: h.y + q.y, z: h.z }, Math.max(0.34, q.r))));
      if (er < 0) return haufenAn();
      for (const [wen, p] of [['glocke', glocke()], ['haus', häuschen()]] as const) if (winkel(p, 0.36) < 0.03) return [wen, { ...p, z: p.z + 0.15 }];
      if (kind.ab < 0.02) return [kind.i, { x: kind.q.x, y: kind.q.y + 0.55, z: kind.q.z + 0.12 }];
      const kugel = KUGELN.map(([mitte, r]) => ({ y: f.y + mitte * k, r: r * k, ab: winkel({ x: f.x, y: f.y + mitte * k, z: f.z }, r * k) })).sort((p, q) => p.ab - q.ab)[0]!;
      if (kugel.ab < 0.02) return ['mann', { x: f.x, y: kugel.y, z: f.z + kugel.r * 0.95 }];
      const boden = er > NACHSICHT ? aufBoden(s, h.y + 0.05, weit + 3) : null;
      return boden && Math.hypot(boden.x - h.x, boden.z - h.z) > UMKREIS ? ['schnee', boden] : haufenAn();
    }
    /** Dorthin, wo er als Nächstes wächst */
    function haufenAn(): readonly ['haufen', Spot] {
      const oben = kugeln(w).findLast((q) => q.r > 0.02);
      return ['haufen', { x: h.x, y: h.y + (oben ? oben.y + oben.r * 0.3 : 0.25), z: h.z + (oben ? oben.r : 0.35) }];
    }
  };
}
/** Was ein Treffer bewirkt, der nicht dem Haufen gilt */
const SAGT: Partial<Record<Wurf['wen'], string>> = { glocke: 'Ding dong!', haus: 'Es klingelt und rutscht!', mann: 'Getroffen! Schau, sein Hut.', schnee: 'Plumps, in den Schnee.', 0: 'Getroffen! Gleich fliegt einer zurück.', 1: 'Getroffen! Gleich fliegt einer zurück.' };
/** Nach jedem Schneeball auf den Haufen */
const WÄCHST = ['Ein Bauch!', 'Der Bauch wächst.', 'Was für ein dicker Bauch!', 'Jetzt kommt die Mitte.', 'Er hat Arme!', 'Ein Kopf! Er schaut dich an.', 'Fertig! Schau, was er bekommt.'] as const;

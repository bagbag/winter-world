import assert from 'node:assert/strict';
import test from 'node:test';
import { Ablauf } from '../src/folge/ablauf.ts';
import { eiligsNacht } from '../src/folge/eilig.ts';
import { Vorlauf } from '../src/vorlauf.ts';

/** Spielt ein Kapitel und lässt darin alle winken, wenn wieder `je` Sekunden vergangen sind. 0: niemanden */
function spiele(id: string, je: number): { schnitte: string[]; gewinkt: number; lage: number[] } {
  const k = eiligsNacht.kapitel.find((q) => q.id === id)!, w = new Vorlauf(k.lage, 5).finish(), schnitte: string[] = [];
  let gewinkt = 0, nächstes = w.time + je;
  const a = new Ablauf(k, w, false, true, { bild: (b) => schnitte.push(`${b.e.id} ${w.time.toFixed(2)}`) });
  for (let i = 0; i < 120 * 30 && !a.fertig; i++) {
    if (je && w.time >= nächstes) {
      nächstes += je;
      for (const p of w.people.list) gewinkt += +w.people.winkt(p);
    }
    a.schritt(w);
    w.step(1 / 30);
  }
  return { schnitte, gewinkt, lage: w.people.list.flatMap((p) => [p.x, p.z, p.heading]) };
}

test('Wer im Film angetippt wird, winkt, und die Geschichte läuft auf die Sekunde gleich weiter', () => {
  const ohne = spiele('1', 0), mit = spiele('1', 2.5);
  assert.ok(mit.gewinkt > 20, `${mit.gewinkt} haben gewinkt`);
  assert.deepEqual(mit.schnitte, ohne.schnitte);
  assert.deepEqual(mit.lage, ohne.lage);
});

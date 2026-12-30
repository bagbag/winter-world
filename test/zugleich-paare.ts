import assert from 'node:assert/strict';
import { takeSeat } from '../src/ui/shell.ts';
import { LISTE } from '../src/view/mittendrin/ueberraschungen.ts';
import { spiel } from './ueberraschungen-welt.ts';

type Spiel = ReturnType<typeof spiel>;
const tippt = ({ port, view, kachel }: Spiel, bild: string) => takeSeat(port, view, kachel(bild));
const läuft = ({ w }: Spiel, bild: string): boolean => LISTE.find((q) => q.bild === bild)!.läuft(w);
const KATZE = ['katzenbesuch', 'tapp', 'tischgang'];
/** Der einzige Grund: Es gibt nur eine Katze. */
const DARF_SPERREN = (a: string, b: string): boolean => KATZE.includes(a) && KATZE.includes(b);

/** Jedes Paar geht zugleich, wenn es keinen Grund dagegen gibt, und nichts Laufendes verschwindet. Geprüft in Teilen, so viele Welten passen nicht in einen Lauf: `teil` von `teile`, nach der Überraschung, die schon läuft. */
export function paare(teil: number, teile: number): void {
  for (const [i, { bild: a }] of LISTE.entries()) for (const { bild: b } of LISTE) {
    if (a === b || i % teile !== teil) continue;
    const s = spiel(12);
    tippt(s, a);
    s.run(1);
    assert.ok(läuft(s, a), a);
    const vorher = s.kachel(b).later, uhr = s.port.uhr;
    tippt(s, b);
    s.run(1);
    assert.ok(läuft(s, a), `${a} verschwand durch ${b}`);
    if (vorher && 'why' in vorher) {
      assert.ok(DARF_SPERREN(a, b), `${a} sperrt ${b}: ${vorher.why}`);
      assert.ok(!läuft(s, b), `${a}, ${b}`);
      assert.ok(Math.abs(s.port.uhr - uhr) < 0.2, 'eine Absage stellt keine Uhr');
      assert.equal(s.view.zeigtVor, a);
    } else {
      assert.ok(läuft(s, b), `${b} neben ${a}`);
      assert.equal(s.view.zeigtVor, b);
      const { sichtbar } = LISTE.find((q) => q.bild === a)!, [von, bis] = sichtbar?.(s.w) ?? [0, 24], h = s.port.uhr;
      assert.ok(von < bis ? h >= von && h < bis : h >= von || h < bis, `${a} ist um ${h.toFixed(1)} nicht mehr zu sehen, wegen ${b}`);
    }
  }
}

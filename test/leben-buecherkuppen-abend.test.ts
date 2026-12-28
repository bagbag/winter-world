// Rechenzeit: 25 s, simuliert ganze Tage
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bibliothek } from '../src/regions/buecherkuppen/bibliothek/zustand.ts';
import { druckerei } from '../src/regions/buecherkuppen/druckerei/zustand.ts';
import { B, D, P, lauf, merke, waren, welt } from './leben-buecherkuppen-welt.ts';

test('Am Nachmittag wirft Fußnote zweimal ein, liest den Kindern vor, und Falz trifft das falsche Dach vor Agathes Augen', () => {
  const w = welt(12.2), da = new Set<string>(), d = druckerei(w), b = bibliothek(w), merk = merke(w, da), klappe = new Set<number>(), daecher = new Set<string>();
  lauf(w, 19.6, () => {
    merk();
    klappe.add(d.klappe);
    if (b.nummer) daecher.add(b.dach);
  });
  klappe.delete(-Infinity);
  assert.equal(klappe.size, 2, 'Brief und Berichtigung');
  assert.ok(daecher.size >= 2, `${b.nummer} Flieger auf ${[...daecher]}`);
  waren(da, ['Bruder Fußnote', `${D}:leserbrief`], ['Bruder Fußnote', `${B}:pult`], ['Schulkind Silbe', `${B}:kissen`], ['Fliegerkind Falz', `${B}:starten`], ['Redakteurin Agathe Letter', `${B}:interview`], ['Papiermüller Bütten', `${P}:leine`], ['Herr Nachwort', `${B}:sessel`]);
});

// Rechenzeit: 25 s, simuliert ganze Tage
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bibliothek } from '../src/regions/buecherkuppen/bibliothek/zustand.ts';
import { druckerei } from '../src/regions/buecherkuppen/druckerei/zustand.ts';
import { muehle } from '../src/regions/buecherkuppen/papiermuehle/zustand.ts';
import { B, D, P, lauf, merke, waren, welt } from './leben-buecherkuppen-welt.ts';

test('In der Nacht entsteht die Zeitung: Gedruckt wird nur zur festen Zeit und nur, wenn Agathe am Hebel steht', () => {
  const w = welt(2.9), da = new Set<string>(), d = druckerei(w), merk = merke(w, da);
  let von = 0, bis = 0;
  lauf(w, 6.4, () => {
    merk();
    if (!d.druckt) return;
    von ||= w.hour;
    bis = w.hour;
    assert.equal(w.people.visits.at(`${D}:presse`)[0]?.name, 'Redakteurin Agathe Letter');
  });
  assert.ok(Math.abs(von - 4.5) < 0.25 && Math.abs(bis - 5.75) < 0.2, `gedruckt von ${von} bis ${bis}`);
  waren(da, ['Redakteurin Agathe Letter', `${D}:redaktion`], ['Setzer Blocksatz', `${D}:setztisch`], ['Setzer Blocksatz', `${D}:bündel`], ['Zeitungsbote Zwiebelfisch', `${D}:ausrufen`]);
  assert.ok(d.ruf > 0 && d.arbeiten === 0, 'geläutet, danach ist das Licht aus');
});

test('Am Vormittag wird geschöpft, gepresst, gelernt und gewippt, auch nach einem Zeitsprung', () => {
  for (const start of [6.2, 9]) {
    const w = welt(start), da = new Set<string>(), m = muehle(w), b = bibliothek(w), merk = merke(w, da), bogen = m.bogen;
    let presse = 0, tief = 1, hoch = -1, schwung = 0;
    lauf(w, 11.1, () => {
      merk();
      presse = Math.max(presse, m.druck);
      [tief, hoch] = [Math.min(tief, b.wippe), Math.max(hoch, b.wippe)];
      schwung = Math.max(schwung, Math.abs(b.schaukel ?? 0));
    });
    assert.ok(m.bogen >= bogen + 3 && presse === 1, `ab ${start}: ${m.bogen - bogen} Bögen, Presse ${presse}`);
    assert.ok(tief < -0.8 && hoch > 0.8 && schwung > 0.5, `ab ${start}: Wippe ${tief}…${hoch}, Schaukel ${schwung}`);
    waren(da, ['Papiermüller Bütten', `${P}:bütte`], ['Verladerin Palette', `${P}:kran`], ['Bruder Fußnote', `${B}:pult`], ['Tante Kapitel', `${B}:lesetisch`], ['Fliegerkind Falz', `${B}:unterricht`], ['Fliegerkind Falz', `${B}:hüpfen`],
      ['Schulkind Komma', `${B}:wippe`], ['Schulkind Punkt', `${B}:wippe`], ['Schulkind Silbe', `${B}:schaukel`], ['Lehrerin Fibel', `${B}:aufsicht`]);
  }
});

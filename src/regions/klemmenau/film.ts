import type { World } from '../../sim/world.ts';
import { an, between, dabei, dolly, nurMit, type Shot } from '../shots.ts';
import { AUSGUCK, KORB, SCHUTZRAUM } from './katzenwarte/lage.ts';
import { PLATINE, punkt } from './lage.ts';
import { AM_TELEFON, LEITWARTE, SPULENHAUS, STROMKREIS } from './umspannwerk/lage.ts';

const warte = an(LEITWARTE, PLATINE), raum = an(SCHUTZRAUM), spulen = an(SPULENHAUS, PLATINE), DIENST = 'klemmenau/umspannwerk:dienst';
const [TX, TZ] = punkt(LEITWARTE, ...AM_TELEFON);
/** Um vier ruft die Katzenwarte an. */
const telefoniert = (w: World): boolean => between(w, 16, 17) && dabei(w, DIENST).some((p) => Math.hypot(p.x - TX, p.z - TZ) < 0.8);

export const shots: readonly Shot[] = [
  dolly('strom-fern', 17, [197, 30, 52], [212, 26, 56], [240, 8, -18], [242, 8, -16], (w) => (between(w, 16.5, 22) ? 1.6 : 1), { auftakt: true, about: 'region:klemmenau', ap: 0.3 }),
  dolly('strom-telefon', 16, warte(4.6, 3, 11), warte(3, 2.6, 8), warte(1.6, 1.9, 1), warte(1.9, 1.9, 1.1), nurMit(DIENST, 8, telefoniert), { free: true, about: 'person:ingenieurin-ohmke' }),
  dolly('strom-leitwarte', 17, warte(-5, 3.4, 13), warte(-1, 2.8, 10.5), warte(0, 2, 0.8), warte(0.3, 2, 0.8), nurMit(DIENST, 1.6, (w) => !telefoniert(w)), { free: true, about: 'person:ingenieurin-ohmke' }),
  // Zwei Kinder rennen im Kreis, und hoch über ihnen geht das Lämpchen an.
  dolly('strom-kinder', 17, [STROMKREIS.x + 5.7, PLATINE + 4.4, STROMKREIS.z - 5.6], [STROMKREIS.x + 6.6, PLATINE + 3, STROMKREIS.z - 6.4], [STROMKREIS.x, PLATINE + 0.6, STROMKREIS.z], [STROMKREIS.x, PLATINE + 6.2, STROMKREIS.z], nurMit('klemmenau/umspannwerk:stromkreis', 2.2), { about: 'ort:ringelsiedlung' }),
  // Nachts dreht sich das Spulenhaus. Umlauf wartet, bis seine Tür vorbeikommt.
  dolly('strom-spulenhaus', 18, spulen(12, 8, 26), spulen(5, 5.5, 25), spulen(0, 5, 0), spulen(-1, 4.5, 1), nurMit('klemmenau/umspannwerk:wartebank', 2.4), { about: 'person:herr-umlauf' }),
  dolly('strom-ausguck', 17, [371, 17, 29], [367, 15, 28], [AUSGUCK.x, KORB, AUSGUCK.z], [AUSGUCK.x, KORB + 1, AUSGUCK.z], nurMit('klemmenau/katzenwarte:ausguck', 1.8, (w) => dabei(w, 'klemmenau/katzenwarte:ausguck').some((p) => p.y > KORB - 1)), { about: 'person:katzenwart-schnurr' }),
  // Wenn die Katze kommt, ist die Tür zu.
  dolly('strom-schutzraum', 17, raum(1.6, 2, 11), raum(0.3, 1.7, 8.4), raum(0, 1.3, 0), raum(0, 1.2, -0.4), nurMit('klemmenau/katzenwarte:tee', 2.2, (w) => w.events.t.katze < 0), { free: true, about: 'ort:katzenwarte' }),
  // Eine Uhr mit Schwanz.
  dolly('strom-taktgeber', 17, [195, 6, 40], [189, 4.5, 35], [186, 6, 14.5], [186, 7, 14.5], () => 1.2, { about: 'ort:taktgeber' }),
];

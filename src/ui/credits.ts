import type { Credit, CreditGroup } from '../contract.ts';
import { t } from '../sprache/index.ts';
import { h, text } from './dom.ts';

/** Namen von Werken und Urhebern und Lizenztexte bleiben, wie sie sind. Nur was wir selbst beschreiben (`described`), wird übersetzt. */
const fremd = (s: string) => document.createTextNode(s);
/** Vorlesetext mit fremdem Titel, an `h` vorbei: Sonst würde aus dem Lied „Nachtwache“ der Beruf. */
const benannt = <E extends HTMLElement>(e: E, label: string): E => (e.setAttribute('aria-label', label), e);

const link = (href: string, word: string | Node, label: string) => benannt(h('a', { href, target: '_blank', rel: 'noopener noreferrer' }, word), `${label} (${t('neuer Tab')})`);
const entry = (c: Credit): HTMLElement => h('li', {},
  h('b', {}, fremd(c.title)), h('p', {}, c.described ? c.author : fremd(c.author)), h('small', {}, c.edit ? `Bearbeitet: ${c.edit}` : 'Unverändert übernommen'),
  h('div', {}, link(c.source, 'Quelle', `${t('Quelle')}: ${c.title}`), c.licenceUrl ? link(c.licenceUrl, fremd(c.licence), `${t('Lizenz')}: ${c.licence}`) : h('span', {}, fremd(c.licence))),
  c.notice ? h('details', {}, h('summary', {}, 'Lizenztext'), benannt(h('pre', { tabindex: '0' }, fremd(c.notice)), `${t('Lizenztext')}: ${c.title}`)) : null);

/** Aufklappblatt im Pult: wessen Töne, Schriften und Programme hier mitlaufen. Lädt erst beim Aufklappen. */
export function creditsSheet(load: () => Promise<readonly CreditGroup[]>): HTMLElement {
  const body = h('div', { class: 'mitwirkende', role: 'status' }), sheet = h('details', {}, h('summary', {}, 'Mitwirkende und Lizenzen'), body);
  let state: 'leer' | 'lädt' | 'da' = 'leer';
  sheet.addEventListener('toggle', async () => {
    if (!sheet.open || state !== 'leer') return;
    state = 'lädt';
    text(body, 'Einen Moment …');
    try {
      const groups = await load();
      body.removeAttribute('role'); // sonst läse ein Vorleser die ganze Liste vor
      body.replaceChildren(h('p', {}, 'Hier klingt und steht einiges, das andere gemacht und freigegeben haben. Danke dafür.'),
        ...groups.map((g) => h('details', {}, h('summary', {}, `${g.title} (${g.items.length})`), h('ul', {}, ...g.items.map(entry)))));
      state = 'da';
    } catch {
      text(body, 'Die Liste lässt sich gerade nicht laden. Klapp das Blatt später noch einmal auf.');
      state = 'leer';
    }
  });
  return sheet;
}

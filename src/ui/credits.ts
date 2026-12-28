import type { Credit, CreditGroup } from '../contract.ts';
import { h } from './dom.ts';

const link = (href: string, word: string, label: string) => h('a', { href, target: '_blank', rel: 'noopener noreferrer', 'aria-label': `${label} (neuer Tab)` }, word);
const entry = (c: Credit): HTMLElement => h('li', {},
  h('b', {}, c.title), h('p', {}, c.author), h('small', {}, c.edit ? `Bearbeitet: ${c.edit}` : 'Unverändert übernommen'),
  h('div', {}, link(c.source, 'Quelle', `Quelle: ${c.title}`), c.licenceUrl ? link(c.licenceUrl, c.licence, `Lizenz ${c.licence}`) : h('span', {}, c.licence)),
  c.notice ? h('details', {}, h('summary', {}, 'Lizenztext'), h('pre', { tabindex: '0', 'aria-label': `Lizenztext ${c.title}` }, c.notice)) : null);

/** Aufklappblatt im Pult: wessen Töne, Schriften und Programme hier mitlaufen. Lädt erst beim Aufklappen. */
export function creditsSheet(load: () => Promise<readonly CreditGroup[]>): HTMLElement {
  const body = h('div', { class: 'mitwirkende', role: 'status' }), sheet = h('details', {}, h('summary', {}, 'Mitwirkende und Lizenzen'), body);
  let state: 'leer' | 'lädt' | 'da' = 'leer';
  sheet.addEventListener('toggle', async () => {
    if (!sheet.open || state !== 'leer') return;
    state = 'lädt';
    body.textContent = 'Einen Moment …';
    try {
      const groups = await load();
      body.removeAttribute('role'); // sonst läse ein Vorleser die ganze Liste vor
      body.replaceChildren(h('p', {}, 'Hier klingt und steht einiges, das andere gemacht und freigegeben haben. Danke dafür.'),
        ...groups.map((g) => h('details', {}, h('summary', {}, `${g.title} (${g.items.length})`), h('ul', {}, ...g.items.map(entry)))));
      state = 'da';
    } catch {
      body.textContent = 'Die Liste lässt sich gerade nicht laden. Klapp das Blatt später noch einmal auf.';
      state = 'leer';
    }
  });
  return sheet;
}

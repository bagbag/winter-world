import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Mode, Order, ViewPort } from '../src/contract.ts';
import type { Ui } from '../src/ui/shell.ts';

/** So viel Browser, wie die Bedienung des Films anfasst: Elemente, die alles hinnehmen, und ein echter Verlauf mit der Seite davor. */
class Element extends EventTarget {
  readonly dataset: Record<string, string> = {};
  readonly classList = { toggle: () => false };
  readonly kids: unknown[] = [];
  readonly parentElement = null;
  textContent = '';
  hidden = false;
  offsetHeight = 0;
  innerHTML = '';
  get firstElementChild(): unknown { return this.kids[0] ?? null; }
  get lastElementChild(): unknown { return this.kids.at(-1) ?? null; }
  append(...k: unknown[]): void { this.kids.push(...k); }
  replaceChildren(...k: unknown[]): void { this.kids.splice(0, Infinity, ...k); }
  setAttribute(): void {}
  getAttribute(): null { return null; }
  removeAttribute(): void {}
  querySelector(): Element { return new Element(); }
  focus(): void {}
}
const fenster = new EventTarget(), verlauf: unknown[] = ['Seite davor', null];
let hier = 1;
const go = (n: number): void => {
  hier = Math.max(0, hier + n);
  fenster.dispatchEvent(Object.assign(new Event('popstate'), { state: verlauf[hier] }));
};
Object.assign(globalThis, {
  HTMLButtonElement: Element,
  document: { createElement: () => new Element(), createTextNode: (t: string) => t },
  addEventListener: fenster.addEventListener.bind(fenster),
  history: {
    get state() { return verlauf[hier]; },
    pushState: (s: unknown) => { verlauf.splice(++hier, Infinity, s); },
    back: () => go(-1), go,
  },
});
const { Folge } = await import('../src/ui/folge.ts');

const start = () => {
  verlauf.splice(0, Infinity, 'Seite davor', null);
  hier = 1;
  let mode: Mode = { kind: 'frei' };
  const kapitel = { id: 'a/1', title: 'Eins', picture: 'schuh' } as const, enden: boolean[] = [];
  const view = {
    mode: () => mode,
    episodes: () => [{ id: 'a', title: 'A', picture: 'schuh', chapters: [kapitel] }],
    order: (o: Order) => {
      if (o.kind === 'folge') mode = { kind: 'folge', chapter: o.chapter, state: 'läuft' };
      else if (o.kind === 'folge-halt') mode = { kind: 'folge', chapter: 'a/1', state: o.on ? 'hält' : 'läuft' };
      else if (o.kind === 'folge-ende') { enden.push(o.stay); mode = { kind: 'frei' }; }
    },
  } as unknown as ViewPort;
  const ui = { view, memory: { film: { words: true, begun: false, seen: [] }, setFilm: () => {} } } as unknown as Ui, signal = new AbortController();
  return { f: new Folge(ui, undefined, signal.signal), art: () => (mode.kind === 'folge' ? mode.state : mode.kind), enden, fort: () => verlauf[hier] === 'Seite davor', zu: () => signal.abort() };
};

test('Zurück am Handy: erst anhalten, dann hinaus in die eigene Welt, nie von der Seite', () => {
  const { f, art, enden, fort, zu } = start();
  f.start();
  go(-1);
  assert.equal(art(), 'hält');
  go(-1);
  assert.equal(fort(), false, 'die Seite ist weg');
  assert.equal(art(), 'frei');
  assert.deepEqual(enden, [true]);
  assert.equal(hier, 1, 'vom Film bleibt nichts im Verlauf');
  zu();
});

test('Zurück aus der Kapitelwand: zu den Filmen, Wand zu, hinaus', () => {
  const { f, art, fort, zu } = start();
  f.start();
  f.openWall();
  go(-1);
  assert.deepEqual([f.wall, art()], [false, 'hält']);
  f.flip();
  assert.equal(art(), 'läuft');
  go(-1);
  go(-1);
  assert.deepEqual([art(), fort(), hier], ['frei', false, 1]);
  // Ohne Film ist nur die Wand offen: Ein Zurück schließt sie.
  f.openWall();
  go(-1);
  assert.deepEqual([f.wall, fort(), hier], [false, false, 1]);
  zu();
});

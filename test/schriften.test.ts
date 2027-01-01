import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FRIST, ladeSchriften } from '../src/view/schriften.ts';

/** Der Start wartet auf die Schriften. Eine, die nie ankommt, darf ihn nicht für immer aufhalten, und eine kaputte gar nicht. */
test('eine hängende Schrift hält den Start höchstens bis zur Frist auf', async (t) => {
  const echt = Object.getOwnPropertyDescriptor(globalThis, 'document');
  t.after(() => (echt ? Object.defineProperty(globalThis, 'document', echt) : Reflect.deleteProperty(globalThis, 'document')));
  const mit = (...laden: (() => Promise<unknown>)[]): void => void Object.defineProperty(globalThis, 'document', { configurable: true, value: { fonts: laden.map((load) => ({ load })) } });
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const fertig = async (p: Promise<void>): Promise<boolean> => {
    let da = false;
    void p.then(() => (da = true));
    for (let i = 0; i < 20; i++) await Promise.resolve();
    return da;
  };

  mit(async () => 1, () => Promise.reject(new Error('fort')));
  assert.equal(await fertig(ladeSchriften()), true, 'geladen oder gescheitert: gleich weiter');

  mit(async () => 1, () => new Promise(() => {}));
  const hängt = ladeSchriften();
  assert.equal(await fertig(hängt), false);
  t.mock.timers.tick(FRIST);
  assert.equal(await fertig(hängt), true);
});

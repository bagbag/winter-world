import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FRIST, bestelleBoden } from '../src/boden.ts';

/** Bleibt der Helfer stumm, darf der Aufbau nicht ewig warten, und verspätet gilt er nicht mehr. */
test('ohne Antwort, mit Fehler und ohne Helfer rechnet die Seite selbst', async (t) => {
  let helfer!: Stumm;
  class Stumm {
    onmessage?: (e: { data: unknown }) => void;
    onerror?: () => void;
    beendet = false;
    constructor() { helfer = this; }
    terminate(): void { this.beendet = true; }
  }
  const echt = globalThis.Worker;
  t.after(() => void (globalThis.Worker = echt));
  globalThis.Worker = Stumm as unknown as typeof Worker;
  t.mock.timers.enable({ apis: ['setTimeout'] });

  const stumm = bestelleBoden();
  t.mock.timers.tick(FRIST);
  assert.equal(await stumm, null);
  assert.ok(helfer.beendet);

  const kaputt = bestelleBoden();
  helfer.onerror!();
  assert.equal(await kaputt, null);

  const gut = bestelleBoden(), boden = {};
  helfer.onmessage!({ data: boden });
  assert.equal(await gut, boden);
  assert.ok(helfer.beendet);

  globalThis.Worker = undefined as unknown as typeof Worker;
  assert.equal(await bestelleBoden(), null);
});

import type { Boden } from './view/table/boden.ts';

/** So lange darf der Helfer brauchen, in ms ab der Bestellung. Stockt sein Laden oder beendet ihn das Gerät ohne Meldung, käme sonst nie eine Antwort, und der Aufbau bliebe stehen. */
export const FRIST = 15_000;

/**
 * Rechnet den Boden auf einem zweiten Kern, schon während das große Programm noch lädt. Steht im Einstieg, deshalb hängt hier sonst nichts daran.
 * Null, wenn der Browser keinen Helfer zulässt oder der nicht in `FRIST` antwortet: Dann rechnet die Seite selbst.
 */
export const bestelleBoden = (): Promise<Boden | null> =>
  new Promise<Boden | null>((fertig) => {
    const helfer = new Worker(new URL('./view/table/boden-helfer.ts', import.meta.url), { type: 'module' }), ende = (b: Boden | null): void => {
      clearTimeout(uhr);
      helfer.terminate();
      fertig(b);
    }, uhr = setTimeout(() => ende(null), FRIST);
    helfer.onmessage = (e: MessageEvent<Boden>) => ende(e.data);
    helfer.onerror = helfer.onmessageerror = () => ende(null);
  }).catch(() => null);

/** So lange wartet der Start höchstens auf die Schriften, in ms. Kommt eine später, malt `malNach` ihre Tafeln neu. */
export const FRIST = 3000;
/** Lädt alle Schriften der Seite. Was danach auf eine Leinwand geschrieben wird, stimmt auf Anhieb. */
export const ladeSchriften = (): Promise<void> => Promise.race([Promise.allSettled([...document.fonts].map((f) => f.load())), new Promise((r) => setTimeout(r, FRIST))]).then(() => undefined);

/** Malt Beschriftetes noch einmal, falls eine Schrift beim ersten Mal noch fehlte. Sonst würde jede Tafel beim Start zweimal gemalt und hochgeladen. */
export function malNach(neu: () => void): void {
  if (document.fonts && [...document.fonts].some((f) => f.status !== 'loaded')) void document.fonts.ready.then(neu);
}

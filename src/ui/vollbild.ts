/**
 * Was dieses Gerät für ein Bild ohne Browserleisten bietet. `knopf`: Die Seite schaltet selbst um. `symbol`: Apples Telefone und Tablets, dort hilft nur das Symbol auf dem Home-Bildschirm.
 * Das iPhone kennt kein Vollbild für Seiten. Das iPad kennt es, beendet es aber, sobald ein Finger nach unten wischt, und so schiebt man hier die Welt.
 * `standalone` kennt nur Safari, auch am Mac. Erst mit Fingern (`maxTouchPoints`) ist es ein Telefon oder Tablet. `true` heißt, die Seite läuft schon vom Symbol aus.
 */
type Gerät = { readonly standalone?: boolean; readonly maxTouchPoints: number };
export const angebot = ({ standalone, maxTouchPoints }: Gerät, erlaubt: boolean | undefined): 'knopf' | 'symbol' | null =>
  standalone === undefined || !maxTouchPoints ? (erlaubt ? 'knopf' : null) : standalone ? null : 'symbol';
export const meinAngebot = () => angebot(navigator as Gerät, document.fullscreenEnabled);

/** Fragt immer den Browser: Escape und die Zurück-Geste beenden es an der Seite vorbei. */
export const istGroß = (): boolean => !!document.fullscreenElement;
/** Nur in einer Eingabe zu rufen. Die ganze Seite wird groß, nicht nur die Leinwand, sonst fehlten Bedienung und Messtafel. */
export const schalteGroß = (): Promise<void> => (istGroß() ? document.exitFullscreen() : document.documentElement.requestFullscreen({ navigationUI: 'hide' }));

/** Takt der Region: Was am Bau und am Rathaus dran ist, folgt allein aus dem Tag. Bauwerke, Bewohner und Bild lesen dieselben Zahlen. */
export const WORK = { from: 7, to: 16 } as const;
/** Am ersten Tag stehen vier Häuser, das fünfte bekommt gerade seine Wände. */
const AHEAD = 12;
export type Bautag = {
  /** Der wievielte Bau */
  readonly n: number;
  /** 0 Strich und Gerippe, 1 Wände und Dach, 2 Farbe und Einzug */
  readonly phase: 0 | 1 | 2;
};
export const bautag = (day: number): Bautag => ({ n: Math.floor((day + AHEAD) / 3), phase: ((day + AHEAD) % 3) as Bautag['phase'] });
/** Nur wenn am Bau nichts zu eröffnen ist, wird am Rathaus das Band selbst eröffnet. */
export const bandtag = (day: number): boolean => bautag(day).phase === 1;
/** So lange vergleicht Zirkel am Zeichentisch die Allee mit dem Plan. Danach ist es weit bis zur Schraubzwinge. */
export const TISCHZEIT = [13, 14.4] as const;
/** Jeden Abend zieht er sie ein Achtel nach, fährt im Fingerhut hinauf und zum Abendessen wieder herunter. */
export const ZWINGE = { dreh: [17, 17.3], auf: [17.5, 17.95], ab: [18.8, 19.25] } as const;
/** Um drei wird eingeweiht. So viele Stunden dauert der Schnitt. */
export const BAND = { at: 15, dauer: 0.22 } as const;
/**
 * Angebote, die `open` pünktlich schließt, bieten ihre Uhrzeit bis hierhin an: Nach einem Zeitsprung rechnet der Kern den Weg
 * vom Haus dazu, auch wenn die Person gleich am Platz erscheint, und ließe sonst nachmittags alle daheim.
 */
export const SPAET = 23.9;
/** Die Rathausglocke läutet dreimal am Tag, so viele Stunden lang. */
const GELAEUT = { at: [8, 12, 18], dauer: 0.3 } as const;
export const laeutet = (hour: number): boolean => GELAEUT.at.some((h) => hour >= h && hour < h + GELAEUT.dauer);
/** Ausschlag der Rathausglocke in rad */
export const glockenschwung = (hour: number, time: number): number => (laeutet(hour) ? 0.5 * Math.sin(time * 4.2) : 0);

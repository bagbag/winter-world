import { t } from '../../../sprache/index.ts';

/** Was auf dem Banner am Bahnsteig steht. Die Einstellungen der Besucher schreiben hier hinein. */
export const GRUSS = 'Frohe Weihnachten!';
export const gruss = { text: GRUSS };
/** Nur der vorgegebene Gruß wird übersetzt, ein eigener nie. */
export const grussText = (): string => (gruss.text === GRUSS ? t(GRUSS) : gruss.text);

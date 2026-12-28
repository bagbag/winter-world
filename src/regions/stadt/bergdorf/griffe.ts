import type { Griffe } from '../../contract.ts';

export const griffe: Griffe = {
  'ding:kapellenglocke': {
    sekunden: 7, weit: 14,
    sagt: (w, { mal }) =>
      mal > 5 ? 'Bim! Der Berg hat sich ein Kissen über den Gipfel gezogen.' : mal > 2 ? (w.hour < 7 || w.hour > 19 ? 'Bim, bim, bim! Der Berg ist wach. Die Ziegen auch.' : 'Bim, bim, bim! Der Berg ist wach. Die Ziegen hüpfen.')
      : mal > 1 ? 'Bim! Der Berg dreht sich auf die andere Seite.' : 'Bim. Ganz leise. Der Berg schnarcht weiter.',
  },
};

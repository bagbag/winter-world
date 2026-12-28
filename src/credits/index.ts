import barlow from '../../node_modules/@fontsource/barlow-semi-condensed/LICENSE?raw';
import oldStandard from '../../node_modules/@fontsource/old-standard-tt/LICENSE?raw';
import cook from '../../node_modules/@fontsource/unifrakturcook/LICENSE?raw';
import three from '../../node_modules/three/LICENSE?raw';
import type { Credit, CreditGroup } from '../contract.ts';
import { recordings } from './recordings.ts';

/** SIL OFL und MIT verlangen den vollen Text bei jeder Kopie; der Bau wirft Kommentare weg, deshalb steht er hier. */
const licensed = (title: string, source: string, licence: string, licenceUrl: string, notice: string): Credit => ({
  title, source, licence, licenceUrl, notice, edit: null, author: (notice.match(/^Copyright .+$/gm) ?? []).join(' '),
});
const font = (title: string, name: string, notice: string): Credit => licensed(title, `https://fontsource.org/fonts/${name}`, 'SIL OFL 1.1', 'https://openfontlicense.org/', notice);

export const credits: readonly CreditGroup[] = [
  ...recordings(),
  { title: 'Schriften', items: [font('Barlow Semi Condensed', 'barlow-semi-condensed', barlow), font('Old Standard TT', 'old-standard-tt', oldStandard), font('UnifrakturCook', 'unifrakturcook', cook)] },
  { title: 'Programm', items: [licensed('three.js', 'https://threejs.org/', 'MIT', 'https://opensource.org/license/mit', three)] },
];

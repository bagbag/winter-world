import type { Jetzt } from '../contract.ts';
import { tut } from '../dabei.ts';

export const jetzt: readonly Jetzt[] = [
  { id: 'glaskugel', text: 'In der Glasbläserei entsteht eine Kugel', at: 'ort:bläserei', weight: 3, when: tut('glutwinkel/glasblaeserei:pfeife') },
  { id: 'blasebalg', text: 'Das große Feuer bekommt Luft', at: 'ort:ofen', weight: 2, when: tut('glutwinkel/grosser-ofen:zugseil') },
  { id: 'amboss', text: 'In der Schmiede klingt der Hammer', at: 'ort:schmiede', weight: 2, when: tut('glutwinkel/grosser-ofen:amboss') },
];

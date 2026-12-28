import type { Plot } from '../contract.ts';
import { klein, mittel, plot } from '../plot.ts';

/** Grundstücke der Region: um die gebauten Modelle gelegt, geprüft gegen Nachbarn, Ring und Landstraßen. */
export const plots: readonly Plot[] = [
  plot('glutwinkel/grosser-ofen', 'Der Große Ofen', 'Glutwinkel', mittel, [[336, 355, -209, -191], [326, 367, -164, -138], [349, 353, -138, -132], [274, 330, -200, -160], [277, 330, -160, -145]], { ofenhof: [294, -145.4], hinterweg: [275.4, -165.4] }),
  plot('glutwinkel/glasblaeserei', 'Glasbläserei', 'Glutwinkel', mittel, [[259, 276, -158, -144], [232, 259, -157, -149], [249, 257, -166, -157], [313, 328, -126, -114], [327.5, 332.5, -121, -113.5]], { glashof: [275.4, -145], lager: [313.4, -116.2] }),
  plot('glutwinkel/mantelkoffer', 'Mantelkoffer', 'Glutwinkel', klein, [[213.2, 226.5, -124, -114]]),
];

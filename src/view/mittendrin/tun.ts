import type { BoardEntry, Order, Ref, WorldPort } from '../../contract.ts';

const nach = (to: Ref): Order => ({ kind: 'reisen', to });

/**
 * Was man in der Welt selbst anfassen kann, für die Spieltafel. Sie führt nur hin: Getippt wird dort, sonst wüsste ein Kind beim nächsten Mal nicht, wie es geht.
 * `zuletzt`: Wer gerade begleitet wird. Der nächste Tipp führt zu jemand anderem.
 */
export function zumTun(port: WorldPort, zuletzt: Ref | null): readonly BoardEntry[] {
  const jetzt = port.happenings(), mein = jetzt.find((q) => q.mein), katze = jetzt.find((q) => q.id === 'katze');
  const tun = (picture: BoardEntry['picture'], verb: string, order: Order, tip?: string): BoardEntry => ({ picture, name: verb, verb, group: 'tun', order, ...(tip && { tip }) });
  const leute = port.find('', 12).map((q) => q.ref).filter((r): r is `person:${string}` => r.startsWith('person:')), i = leute.findIndex((r) => r === zuletzt);
  // Nachts schlafen alle, der Winterexpress fährt trotzdem.
  const wer = leute[(i + 1) % (leute.length || 1)] ?? 'fahrzeug:zug-0';
  return [
    mein ? tun('geschenk', 'Mein Geschenk', nach(mein.at)) : tun('geschenk', 'Geschenk aussuchen', nach('ding:wunschrad'), 'Tipp auf das große Rad.'),
    tun('schneeball', 'Schneeball werfen', nach('ort:schneemann'), 'Tipp auf den Schnee.'),
    tun('baum', 'Baum schütteln', nach('ort:waldlichtung'), 'Tipp auf einen Baum.'),
    tun('weiche', 'Weiche stellen', nach('ding:weiche-bahnhof'), 'Tipp auf die Weiche.'),
    tun('begleiten', 'Jemanden begleiten', { kind: 'begleiten', who: wer }),
    katze ? tun('katze', 'Katze suchen', nach(katze.at), 'Da ist sie!') : tun('katze', 'Katze suchen', nach('ort:katzenwarte'), 'Hier schaut sie manchmal vorbei.'),
  ];
}

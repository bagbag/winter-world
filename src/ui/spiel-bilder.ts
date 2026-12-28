import type { BoardPicture } from '../contract.ts';

/** Bilder der Spieltafel und des Rundgangs, im Stil der Kapitelbilder: Raster 96 x 96, deckend, Umriss in Tinte. Wer nicht liest, findet hieran, was er sucht. */
const O = 'stroke="#23201b" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
const N = 'fill="none"';
const feld = (farbe: string, inhalt: string) => `<svg viewBox="0 0 96 96" focusable="false"><rect width="96" height="96" fill="${farbe}"/>${inhalt}</svg>`;
const schnee = (y: number) => `<path d="M0 ${y}c16-6 30-5 48-1s34 3 48-2v${98 - y}H0z" fill="#f6f4ea"/>`;
const tanne = (x: number, y: number, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M-4 0h8v9h-8z" fill="#7a4a2b" ${O}/><path d="M0-48l13 17h-6l12 15h-7L24 2h-48l12-18h-7l12-15h-6z" fill="#2f6b4a" ${O}/></g>`;
/** Kinderkopf mit Mütze, Mitte am Kinn */
const kind = (x: number, y: number, mütze: string) => `<g transform="translate(${x} ${y})"><circle cy="-10" r="11" fill="#f0c39c" ${O}/><path d="M-12-12c0-17 24-17 24 0z" fill="${mütze}" ${O}/><circle cy="-26" r="4" fill="#fffdf4" ${O}/><circle cx="-4" cy="-7" r="1.800" fill="#23201b"/><circle cx="4" cy="-7" r="1.800" fill="#23201b"/><path d="M-3-3c2 2 4 2 6 0" ${N} stroke="#23201b" stroke-width="2" stroke-linecap="round"/></g>`;

export const SPIELBILDER: Record<BoardPicture, string> = {
  // Dampflok von der Seite, vorn ein Kind am Fenster
  zug: feld('#9cc3cf', `${schnee(74)}<path d="M0 82h96" ${N} stroke="#23201b" stroke-width="4"/><path d="M68 20c-8-2-7-13 3-12 2-7 14-6 14 1 7 1 7 11-1 11z" fill="#fffdf4" ${O}/>
    <path d="M70 24h12v18H70z" fill="#23201b" ${O}/><path d="M38 40h50v30H38z" fill="#2f5d46" ${O}/><path d="M8 26h34v44H8z" fill="#c43a31" ${O}/><path d="M3 20h44v8H3z" fill="#eadfc4" ${O}/><path d="M14 33h22v20H14z" fill="#ffd98a" ${O}/>
    <circle cx="25" cy="46" r="7" fill="#f0c39c" ${O}/><path d="M17.500 44c0-11 15-11 15 0z" fill="#24487f" ${O}/><path d="M88 60l6 12H84z" fill="#c99a62" ${O}/><circle cx="20" cy="74" r="9" fill="#c43a31" ${O}/><circle cx="46" cy="74" r="9" fill="#c43a31" ${O}/><circle cx="70" cy="74" r="9" fill="#c43a31" ${O}/>`),
  // Die Stadt auf einem Tisch, und ein Pfeil führt hinein
  kleinewelt: feld('#9cc3cf', `<path d="M16 74v20M80 74v20" ${N} stroke="#23201b" stroke-width="9"/><path d="M6 66h84v10H6z" fill="#8a5631" ${O}/><path d="M10 66c10-9 22-11 38-11s28 2 38 11z" fill="#f6f4ea" ${O}/>
    <path d="M22 44h16v15H22z" fill="#eadfc4" ${O}/><path d="M18 45l12-12 12 12z" fill="#c43a31" ${O}/><path d="M58 44h16v15H58z" fill="#eadfc4" ${O}/><path d="M54 45l12-12 12 12z" fill="#24487f" ${O}/><path d="M27 49h6v6h-6zM63 49h6v6h-6z" fill="#ffb84a"/>
    ${tanne(84, 57, 0.36)}${tanne(12, 58, 0.36)}<path d="M43 6h10v26h9L48 49 34 32h9z" fill="#ffd98a" ${O}/>`),
  ballon: feld('#8fc0dc', `<path d="M4 26c0-6 8-8 11-3 5-3 11 1 9 6H6zM70 76c0-6 8-8 11-3 5-3 11 1 9 6H72z" fill="#fffdf4"/><path d="M48 6c22 0 32 16 28 32-3 12-14 18-18 24H38c-4-6-15-12-18-24C16 22 26 6 48 6z" fill="#c43a31" ${O}/>
    <path d="M48 6c10 10 12 40 5 56H43C36 46 38 16 48 6z" fill="#ffd98a" ${O}/><path d="M39 62l2 12M57 62l-2 12" ${N} ${O}/><path d="M38 74h20l-2 16H40z" fill="#c99a62" ${O}/><path d="M38 80h20" ${N} ${O}/>`),
  kirche: feld('#24375c', `<circle cx="80" cy="16" r="7" fill="#ffd98a"/><path d="M12 20h.1M50 12h.1M88 40h.1" stroke="#fffdf4" stroke-width="4" stroke-linecap="round"/>${schnee(80)}
    <path d="M38 48l27-16 25 16v36H38z" fill="#eadfc4" ${O}/><path d="M34 50l31-20 29 20" ${N} stroke="#23201b" stroke-width="10" stroke-linejoin="round" stroke-linecap="round"/><path d="M34 50l31-20 29 20" ${N} stroke="#fffdf4" stroke-width="4.500" stroke-linejoin="round" stroke-linecap="round"/>
    <path d="M12 42h28v42H12z" fill="#f4ecd8" ${O}/><path d="M8 43L26 12l18 31z" fill="#a5302b" ${O}/><path d="M26 12V3M22 6.500h8" ${N} stroke="#ffd98a" stroke-width="3" stroke-linecap="round"/><circle cx="26" cy="53" r="5" fill="#ffd98a" ${O}/>
    <path d="M20 84V71c0-8 12-8 12 0v13z" fill="#ffb84a" ${O}/><path d="M50 74V62c0-7 10-7 10 0v12zM70 74V62c0-7 10-7 10 0v12z" fill="#ffb84a" ${O}/>`),
  feuer: feld('#1d2a44', `<circle cx="48" cy="58" r="36" fill="#ffb84a" opacity=".28"/>${schnee(78)}<path d="M48 18c4 14 21 21 18 39-2 12-10 18-18 18s-17-6-18-18c-1-9 6-12 8-21 4 3 5 6 6 10 6-8 6-18 4-28z" fill="#e8662b" ${O}/>
    <path d="M48 44c2 8 10 12 9 20-1 7-5 10-9 10s-9-3-9-10c0-6 7-10 9-20z" fill="#ffd98a"/><path d="M22 78l52 12M74 78L22 90" ${N} stroke="#23201b" stroke-width="13" stroke-linecap="round"/><path d="M22 78l52 12M74 78L22 90" ${N} stroke="#8a5631" stroke-width="7" stroke-linecap="round"/>`),
  zipper: feld('#b9cdd6', `<path d="M0 96V70L62 8l34 20v68z" fill="#f6f4ea" ${O}/><path d="M8 92L76 22" ${N} stroke="#23201b" stroke-width="17"/><path d="M8 92L76 22" ${N} stroke="#c9a23c" stroke-width="11" stroke-dasharray="5 4"/>
    <g transform="rotate(-46 46 52)"><path d="M20 28h50v27H20z" fill="#c43a31" ${O}/><path d="M16 23h58v7H16z" fill="#eadfc4" ${O}/><path d="M26 34h10v11H26zM41 34h10v11H41zM56 34h9v11h-9z" fill="#ffd98a" ${O}/><path d="M20 55h50v7H20z" fill="#ffc34f" ${O}/></g>`),
  gondel: feld('#a9cbd9', `<path d="M0 96V74l24-22 20 18 22-30 30 34v22z" fill="#f6f4ea" ${O}/><path d="M0 28L96 8" ${N} stroke="#23201b" stroke-width="4"/><path d="M46 19v16" ${N} ${O}/><circle cx="46" cy="18" r="4.500" fill="#c99a62" ${O}/>
    <path d="M26 35h40c5 0 6 4 6 9v20c0 6-3 9-8 9H28c-5 0-8-3-8-9V44c0-5 1-9 6-9z" fill="#c43a31" ${O}/><path d="M25 42h18v16H25zM49 42h18v16H49z" fill="#ffd98a" ${O}/>`),
  // Ein Päckchen mit Augen fährt übers Band
  paket: feld('#e3b04f', `<path d="M22 28h52v42H22z" fill="#c99a62" ${O}/><path d="M42 28h12v42H42z" fill="#c43a31" ${O}/><path d="M48 27C38 8 20 10 22 20c1 7 14 9 26 7zM48 27C58 8 76 10 74 20c-1 7-14 9-26 7z" fill="#c43a31" ${O}/>
    <circle cx="33" cy="46" r="5.500" fill="#fffdf4" ${O}/><circle cx="63" cy="46" r="5.500" fill="#fffdf4" ${O}/><circle cx="34" cy="47" r="2" fill="#23201b"/><circle cx="62" cy="47" r="2" fill="#23201b"/><path d="M4 71h88v8H4z" fill="#35423d" ${O}/><circle cx="16" cy="85" r="6" fill="#aeb5a4" ${O}/><circle cx="37" cy="85" r="6" fill="#aeb5a4" ${O}/><circle cx="59" cy="85" r="6" fill="#aeb5a4" ${O}/><circle cx="80" cy="85" r="6" fill="#aeb5a4" ${O}/>`),
  bus: feld('#cfdde2', `${schnee(74)}<path d="M8 26c0-5 3-8 8-8h58c8 0 14 10 14 24v32H8z" fill="#f2b632" ${O}/><path d="M8 54h80v7H8z" fill="#23201b"/><path d="M14 27h15v18H14zM34 27h15v18H34zM54 27h15v18H54zM74 28c5 2 8 8 9 17h-9z" fill="#dff0f5" ${O}/>
    <circle cx="26" cy="75" r="9" fill="#35423d" ${O}/><circle cx="70" cy="75" r="9" fill="#35423d" ${O}/><circle cx="26" cy="75" r="3" fill="#eadfc4"/><circle cx="70" cy="75" r="3" fill="#eadfc4"/><path d="M36 66h16" ${N} stroke="#23201b" stroke-width="3"/>`),
  // Kind am Zaun, der Zug kommt
  gleis: feld('#9cc3cf', `${schnee(60)}<path d="M96 14H56c-8 0-12 6-12 14v28h52z" fill="#c43a31" ${O}/><path d="M56 24h14v14H56zM78 24h14v14H78z" fill="#ffd98a" ${O}/><circle cx="50" cy="48" r="4.500" fill="#ffd98a" ${O}/><path d="M36 60h60" ${N} stroke="#23201b" stroke-width="4"/>
    <path d="M12 60h24v34H12z" fill="#24487f" ${O}/>${kind(24, 60, '#2f6b4a')}<path d="M34 64l12-14" ${N} stroke="#23201b" stroke-width="10" stroke-linecap="round"/><path d="M34 64l12-14" ${N} stroke="#24487f" stroke-width="5" stroke-linecap="round"/>
    <path d="M0 76h96M0 88h96" ${N} stroke="#23201b" stroke-width="8"/><path d="M0 76h96M0 88h96" ${N} stroke="#c99a62" stroke-width="3"/><path d="M8 94V70M48 94V70M70 94V70M90 94V70" ${N} stroke="#23201b" stroke-width="9"/><path d="M8 94V70M48 94V70M70 94V70M90 94V70" ${N} stroke="#c99a62" stroke-width="4"/>`),
  // Das Wunschrad mit seinem Zeiger
  geschenk: feld('#2f5d46', `<path d="M42 58h12v34H42z" fill="#8a5631" ${O}/><circle cx="48" cy="48" r="33" fill="#fffdf4" ${O}/><path d="M48 48V15a33 33 0 0 1 28.600 16.500zM48 48l28.600 16.500A33 33 0 0 1 48 81zM48 48L19.400 64.500a33 33 0 0 1 0-33z" fill="#c43a31" ${O}/><path d="M48 48L19.400 31.500A33 33 0 0 1 48 15zM48 48v33a33 33 0 0 1-28.600-16.500z" fill="#ffd98a" ${O}/>
    <circle cx="48" cy="48" r="7" fill="#c9a23c" ${O}/><path d="M40 4h16l-8 15z" fill="#23201b" ${O}/>`),
  // Ein Schneemann wächst, ein Schneeball ist unterwegs.
  schneeball: feld('#8fb6c9', `${schnee(80)}<circle cx="58" cy="66" r="21" fill="#fffdf4" ${O}/><circle cx="58" cy="36" r="14" fill="#fffdf4" ${O}/><path d="M46 24h24M50 24V11h16v13" fill="#24487f" ${O}/><path d="M53 34h.1M63 34h.1" stroke="#23201b" stroke-width="5" stroke-linecap="round"/><path d="M58 38l-11 4 11 1z" fill="#e58a2e" ${O}/><path d="M58 58h.1M58 68h.1" stroke="#23201b" stroke-width="5" stroke-linecap="round"/><path d="M4 62l9-5M6 74l10-5" ${N} stroke="#fffdf4" stroke-width="4" stroke-linecap="round"/><circle cx="24" cy="54" r="9" fill="#fffdf4" ${O}/>`),
  baum: feld('#cfdde2', `${schnee(80)}${tanne(48, 76, 1.35)}<path d="M26 40c4-3 7-1 9 1M61 41c3-3 6-2 9 0M20 66c5-4 9-2 12 1M64 67c4-4 8-3 12-1" ${N} stroke="#fffdf4" stroke-width="7" stroke-linecap="round"/><path d="M12 30c-5 8-5 16 0 24M84 30c5 8 5 16 0 24" ${N} ${O}/><circle cx="18" cy="70" r="3" fill="#fffdf4"/><circle cx="80" cy="72" r="3.500" fill="#fffdf4"/>`),
  // Sie schaut über den Tischrand.
  katze: feld('#24375c', `<path d="M16 12h.1M82 10h.1M48 8h.1" stroke="#ffd98a" stroke-width="4" stroke-linecap="round"/><path d="M18 78V20l18 15c7-3 17-3 24 0l18-15v58z" fill="#d88a3a" ${O}/><path d="M44 36v10M52 36v10M20 56h8M68 56h8" ${N} stroke="#8a4a1b" stroke-width="4" stroke-linecap="round"/>
    <ellipse cx="35" cy="54" rx="8" ry="9" fill="#d6e36b" ${O}/><ellipse cx="61" cy="54" rx="8" ry="9" fill="#d6e36b" ${O}/><path d="M35 48v12M61 48v12" ${N} stroke="#23201b" stroke-width="4" stroke-linecap="round"/><path d="M44 65h8l-4 5z" fill="#e58a72" ${O}/><path d="M0 76h96v20H0z" fill="#8a5631" ${O}/><ellipse cx="26" cy="77" rx="10" ry="7" fill="#fffdf4" ${O}/><ellipse cx="70" cy="77" rx="10" ry="7" fill="#fffdf4" ${O}/>`),
  weiche: feld('#dfe7ea', `<path d="M30 96V0M30 74C30 46 74 40 74 0" ${N} stroke="#23201b" stroke-width="24"/><path d="M30 96V0M30 74C30 46 74 40 74 0" ${N} stroke="#c99a62" stroke-width="17" stroke-dasharray="6 6"/><path d="M24 96V0M36 96V0M24 74C24 44 68 36 68 0M36 74C36 52 80 44 80 0" ${N} stroke="#35423d" stroke-width="3.500"/>
    <path d="M62 86h26" ${N} stroke="#23201b" stroke-width="9" stroke-linecap="round"/><path d="M74 84l10-26" ${N} stroke="#23201b" stroke-width="8" stroke-linecap="round"/><circle cx="85" cy="55" r="8" fill="#c43a31" ${O}/>`),
  begleiten: feld('#e9d9a8', `${schnee(82)}<path d="M18 58h26v30H18z" fill="#c43a31" ${O}/><path d="M54 62h24v26H54z" fill="#24487f" ${O}/><path d="M44 66l10 4" ${N} stroke="#23201b" stroke-width="10" stroke-linecap="round"/><path d="M44 66l10 4" ${N} stroke="#f0c39c" stroke-width="5" stroke-linecap="round"/>${kind(31, 58, '#2f6b4a')}${kind(66, 62, '#c99a62')}`),
};
export const FOTOBILD = feld('#d98a6a', `<path d="M34 24l5-9h18l5 9z" fill="#35423d" ${O}/><path d="M10 26c0-2 1-3 3-3h70c2 0 3 1 3 3v50c0 2-1 3-3 3H13c-2 0-3-1-3-3z" fill="#35423d" ${O}/><path d="M10 38h76v24H10z" fill="#c99a62" ${O}/><circle cx="48" cy="51" r="21" fill="#fffdf4" ${O}/><circle cx="48" cy="51" r="13" fill="#24487f" ${O}/><circle cx="43" cy="46" r="4" fill="#fffdf4"/><circle cx="76" cy="31" r="3.500" fill="#ffd98a"/>`);
/** Der ganze Tisch von oben, und ein Auge fliegt darüber */
export const RUNDGANGBILD = feld('#24375c', `<path d="M8 62l40-24 40 24-40 26z" fill="#8a5631" ${O}/><path d="M8 56l40-24 40 24-40 26z" fill="#f6f4ea" ${O}/><ellipse cx="48" cy="57" rx="25" ry="12" ${N} stroke="#23201b" stroke-width="4" stroke-dasharray="5 4"/>
    <path d="M40 48h12v10H40z" fill="#eadfc4" ${O}/><path d="M37 49l9-9 9 9z" fill="#c43a31" ${O}/>${tanne(24, 54, 0.3)}${tanne(71, 54, 0.32)}${tanne(60, 68, 0.28)}
    <path d="M12 30C26 8 70 8 84 30" ${N} stroke="#ffd98a" stroke-width="4" stroke-dasharray="1 8" stroke-linecap="round"/><path d="M85 20l1 14-13-4z" fill="#ffd98a" ${O}/><path d="M33 17c7-9 23-9 30 0-7 9-23 9-30 0z" fill="#fffdf4" ${O}/><circle cx="48" cy="17" r="5" fill="#23201b"/>`);
/** Zifferblatt mit Zeigern auf dieser Stunde: sagt ohne Worte, dass es an der Uhr liegt. */
export function zifferblatt(hour: number): string {
  const zeiger = (u: number, r: number) => `L${(12 + Math.sin(u * 2 * Math.PI) * r).toFixed(1)} ${(12 - Math.cos(u * 2 * Math.PI) * r).toFixed(1)}`;
  return `<svg viewBox="0 0 24 24" focusable="false"><circle cx="12" cy="12" r="10.500" fill="#fffdf4" stroke="#23201b" stroke-width="2"/><path d="M12 12${zeiger((Math.round(hour) % 12) / 12, 5)}M12 12L12 4.500" fill="none" stroke="#23201b" stroke-width="2.200" stroke-linecap="round"/></svg>`;
}

import type { FolgeBild } from '../contract.ts';

/** Kapitelbilder der Folge: farbig und groß, damit ein Kind sie ohne Lesen findet. Raster 96 x 96, deckend, Umriss in Tinte. */
const O = 'stroke="#23201b" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
const N = 'fill="none"';
const feld = (farbe: string, inhalt: string) => `<svg viewBox="0 0 96 96" focusable="false"><rect width="96" height="96" fill="${farbe}"/>${inhalt}</svg>`;
export const KAPITELBILDER: Record<FolgeBild, string> = {
  schuh: feld('#cfdde2', `<path d="M0 74h96v22H0z" fill="#f6f4ea"/>
    <path d="M22 18h28v28c4 7 14 9 24 12 8 2.500 10 7 10 15H20c-2-14 3-22 2-55z" fill="#7a4a2b" ${O}/><path d="M17 73h69v8H17z" fill="#23201b" ${O}/><path d="M22 18h28v8H22z" fill="#c99a62" ${O}/>
    <path d="M40 34l14 2M41 43l14 1M46 52l13-2" ${N} stroke="#a5302b" stroke-width="4.500" stroke-linecap="round"/>
    <path d="M57 41c8-15 24-13 21-3-2 7-13 6-21 3zM57 41c13 0 21 7 15 12-5 4-12-4-15-12zM57 41c-2 12 4 18-1 27-3 6-10 5-13 11" ${N} stroke="#a5302b" stroke-width="4.500" stroke-linecap="round" stroke-linejoin="round"/>`),
  brief: feld('#e3b04f', `<g transform="rotate(-7 48 52)"><path d="M20 12h56v52H20z" fill="#fffdf4" ${O}/>
    <path d="M28 40V25h13v7h15a6 6 0 0 1 6 6v2z" fill="#c43a31" ${O}/><circle cx="36" cy="42" r="5" fill="#23201b"/><circle cx="53" cy="42" r="5" fill="#23201b"/><path d="M53 31v-8" ${N} ${O}/>
    <path d="M10 40l38 26 38-26v44H10z" fill="#eadfc4" ${O}/><path d="M10 84l28-25M86 84L58 59" ${N} ${O}/></g>`),
  schleife: feld('#2f5d46', `<path d="M27 52h42v34H27z" fill="#eadfc4" ${O}/><path d="M43 52h10v34H43z" fill="#c43a31" ${O}/>
    <path d="M48 44C34 14 8 8 7 28c-1 19 22 23 41 16zM48 44C62 14 88 8 89 28c1 19-22 23-41 16z" fill="#c43a31" ${O}/><path d="M22 27c7 2 13 7 19 13M74 27c-7 2-13 7-19 13" ${N} ${O}/>
    <path d="M44 48L22 72l13-1 5 9 11-30zM52 48l22 24-13-1-5 9-11-30z" fill="#c43a31" ${O}/><rect x="39" y="34" width="18" height="18" rx="5" fill="#dd5a4e" ${O}/>`),
  // Eilig, nicht der Weihnachtsmann: Brille, Schnurrbart, roter Schal, und die Mütze ist blau.
  schlafmütze: feld('#5b8790', `<path d="M74 14h10L74 25h10M85 33h6.500l-6.500 7h6.500" ${N} stroke="#ffd98a" stroke-width="3.500" stroke-linejoin="round" stroke-linecap="round"/>
    <circle cx="46" cy="58" r="24" fill="#f0c39c" ${O}/><circle cx="29" cy="67" r="4.500" fill="#e58a72"/><circle cx="63" cy="67" r="4.500" fill="#e58a72"/>
    <path d="M22 78c8 5 40 5 48 0l3 9c-12 7-42 7-54 0z" fill="#c43a31" ${O}/><path d="M56 82l13-1 4 15H57z" fill="#c43a31" ${O}/>
    <path d="M31 59c3 3.500 7 3.500 10 0M51 59c3 3.500 7 3.500 10 0" ${N} ${O}/><g ${N} stroke="#23201b" stroke-width="4.600"><circle cx="36" cy="58" r="8.500"/><circle cx="56" cy="58" r="8.500"/><path d="M44.500 57h3"/></g><g ${N} stroke="#ffc34f" stroke-width="2.800"><circle cx="36" cy="58" r="8.500"/><circle cx="56" cy="58" r="8.500"/><path d="M44.500 57h3"/></g>
    <path d="M32 73c5-5 11-4 14-1 3-3 9-4 14 1-5 4-11 3-14 1-3 2-9 3-14-1z" fill="#6b4025" ${O}/>
    <path d="M22 44C20 17 44 5 62 13c10 5 14 14 15 25-7-10-13-12-18-11 6 4 10 9 11 17z" fill="#24487f" ${O}/><path d="M29 24c12 0 26 5 34 12M44 11c8 2 14 6 18 12" ${N} stroke="#dfe7ea" stroke-width="5"/>
    <rect x="18" y="38" width="56" height="11" rx="5.500" fill="#dfe7ea" ${O}/><circle cx="78" cy="42" r="7.500" fill="#ffb84a" ${O}/>`),
  pfote: feld('#e9eef0', `<path d="M48 45c13 0 25 13 25 25 0 9-7 12-13 11-5-1-8-2-12-2s-7 1-12 2c-6 1-13-2-13-11 0-12 12-25 25-25z" fill="#23201b"/>
    <ellipse cx="18" cy="43" rx="9" ry="12.500" transform="rotate(-24 18 43)" fill="#23201b"/><ellipse cx="37" cy="25" rx="9.500" ry="13.500" transform="rotate(-7 37 25)" fill="#23201b"/><ellipse cx="60" cy="25" rx="9.500" ry="13.500" transform="rotate(7 60 25)" fill="#23201b"/><ellipse cx="79" cy="43" rx="9" ry="12.500" transform="rotate(24 79 43)" fill="#23201b"/>`),
  zug: feld('#17233f', `<path d="M0 78h96v18H0z" fill="#cfdde2"/><path d="M0 80h96" ${N} stroke="#23201b" stroke-width="4"/>
    <path d="M66 34L96 20v44L70 54z" fill="#ffb84a" opacity=".55"/><path d="M5 25h54c10 0 17 12 17 26v18H5z" fill="#c43a31" ${O}/><path d="M3 18h58v8H3z" fill="#eadfc4" ${O}/><path d="M5 54h71v7H5z" fill="#eadfc4"/>
    <path d="M12 33h12v14H12zM30 33h12v14H30zM48 33h10c5 2 8 8 9 14H48z" fill="#ffd98a" ${O}/><circle cx="71" cy="64" r="4.500" fill="#ffd98a" ${O}/>
    <circle cx="22" cy="73" r="8.500" fill="#4a4a48" ${O}/><circle cx="56" cy="73" r="8.500" fill="#4a4a48" ${O}/>`),
  // Ein Schaf mit Mütze: schläft auf einer Seite, schaut auf der anderen
  perle: feld('#e9eef0', `<path d="M10 10v76M86 10v76" ${N} stroke="#8a5a34" stroke-width="9" stroke-linecap="round"/><path d="M10 32h76M10 66h76" ${N} stroke="#23201b" stroke-width="4"/>
    <circle cx="74" cy="32" r="9" fill="#c43a31" ${O}/><circle cx="56" cy="32" r="9" fill="#2f8a86" ${O}/><circle cx="38" cy="32" r="9" fill="#6a3f9a" ${O}/><circle cx="74" cy="66" r="9" fill="#e8588c" ${O}/>
    <circle cx="29" cy="66" r="15" fill="#f6d94a" ${O}/>`),
  boing: feld('#2f5d46', `<path d="M0 96C8 74 30 70 48 80c18-10 40-6 48 16z" fill="#f6efdd" ${O}/><path d="M22 72c-6-8-6-14-2-22M76 72c6-8 6-14 2-22" ${N} stroke="#f6efdd" stroke-width="4" stroke-linecap="round"/>
    <path d="M32 52l-9 9M42 56l-3 11M56 56l3 11M66 52l9 9" ${N} stroke="#23201b" stroke-width="5" stroke-linecap="round"/><circle cx="48" cy="36" r="23" fill="#f6d94a" ${O}/>
    <ellipse cx="60" cy="34" rx="12" ry="14" fill="#3b322e" ${O}/><circle cx="56" cy="30" r="4" fill="#fffdf4"/><circle cx="65" cy="30" r="4" fill="#fffdf4"/><circle cx="57" cy="30" r="1.800" fill="#23201b"/><circle cx="65" cy="30" r="1.800" fill="#23201b"/>`),
  bommeln: feld('#5b8790', `<path d="M0 96V74c20-14 76-14 96 0v22z" fill="#2f8a86" ${O}/><path d="M0 84c22-12 74-12 96 0" ${N} stroke="#f6efdd" stroke-width="6"/>
    <circle cx="26" cy="48" r="20" fill="#c43a31" ${O}/><path d="M61 56v13M77 56v13" ${N} stroke="#23201b" stroke-width="5" stroke-linecap="round"/><circle cx="69" cy="40" r="20" fill="#f6d94a" ${O}/>
    <ellipse cx="69" cy="40" rx="11" ry="12" fill="#3b322e" ${O}/><circle cx="65" cy="37" r="3.500" fill="#fffdf4"/><circle cx="74" cy="37" r="3.500" fill="#fffdf4"/><circle cx="65" cy="37" r="1.600" fill="#23201b"/><circle cx="74" cy="37" r="1.600" fill="#23201b"/>`),
  danke: feld('#cfdde2', `<path d="M0 82h96v14H0z" fill="#f6f4ea"/><path d="M60 86V58M72 86V58" ${N} stroke="#5a4030" stroke-width="8" stroke-linecap="round"/><path d="M80 62C82 40 62 26 44 30l-8 20c14 0 24 6 28 14z" fill="#f2e8d2" ${O}/>
    <path d="M40 42l28 16" ${N} stroke="#b5652f" stroke-width="4"/><circle cx="28" cy="40" r="13" fill="#e0a57c" ${O}/><path d="M10 34l24-16 8 18-22 15z" fill="#a8855a" ${O}/><path d="M4 46L36 16" ${N} stroke="#a8855a" stroke-width="7" stroke-linecap="round"/>
    <circle cx="44" cy="68" r="12" fill="#f6d94a" ${O}/><circle cx="34" cy="68" r="7" fill="#3b322e" ${O}/>`),
  hügel: feld('#2f5d46', `<path d="M4 96C-2 60 14 26 34 24c8-12 26-12 34 1 20 3 34 34 26 71z" fill="#f6efdd" ${O}/>
    <path d="M27 50C14 44 4 50 5 60c8 6 18 4 25-2zM69 50c13-6 23 0 22 10-8 6-18 4-25-2z" fill="#54433f" ${O}/><path d="M25 52c0-18 10-26 23-26s23 8 23 26c0 22-8 38-23 38S25 74 25 52z" fill="#54433f" ${O}/>
    <ellipse cx="48" cy="72" rx="19" ry="14" fill="#7a635b" ${O}/><circle cx="42" cy="67" r="2.500" fill="#23201b"/><circle cx="54" cy="67" r="2.500" fill="#23201b"/><path d="M38 75c5 6 15 6 20 0" ${N} ${O}/>
    <circle cx="38" cy="49" r="6.500" fill="#fffdf4" ${O}/><circle cx="39" cy="48" r="3" fill="#23201b"/><path d="M53 49c3 4 8 4 11 0" ${N} stroke="#fffdf4" stroke-width="3.500" stroke-linecap="round"/>
    <path d="M22 40C22 18 38 8 54 12c16 3 26 14 30 27-8-6-12-8-14-3l2 6c-16-7-34-8-50-2z" fill="#2c5a63" ${O}/><path d="M26 27c14-5 30-4 44 4" ${N} stroke="#dda236" stroke-width="6"/><circle cx="83" cy="43" r="8.500" fill="#c43a31" ${O}/>`),
  // Der Teddy im Fach, hellwach
  teddy: feld('#5a3a1f', `<path d="M8 8h80v74H8z" fill="#3b2412" ${O}/><circle cx="31" cy="24" r="9" fill="#a5622c" ${O}/><circle cx="65" cy="24" r="9" fill="#a5622c" ${O}/><circle cx="31" cy="24" r="4" fill="#e0ab66"/><circle cx="65" cy="24" r="4" fill="#e0ab66"/>
    <path d="M27 82c-6-26 6-34 21-34s27 8 21 34z" fill="#a5622c" ${O}/><ellipse cx="48" cy="38" rx="24" ry="21" fill="#a5622c" ${O}/><ellipse cx="48" cy="46" rx="11" ry="9" fill="#e0ab66" ${O}/><path d="M43 42h10l-5 6z" fill="#23201b"/><path d="M48 48v3" ${N} ${O}/>
    <circle cx="37" cy="34" r="5" fill="#23201b"/><circle cx="59" cy="34" r="5" fill="#23201b"/><circle cx="38.500" cy="32.500" r="1.700" fill="#fffdf4"/><circle cx="60.500" cy="32.500" r="1.700" fill="#fffdf4"/>
    <path d="M48 63L32 55v16zM48 63l16-8v16z" fill="#c43a31" ${O}/><circle cx="48" cy="63" r="4.500" fill="#dd5a4e" ${O}/><path d="M2 82h92v12H2z" fill="#b8794a" ${O}/>`),
  // Steht schief auf der Spitze und fällt nicht
  kreisel: feld('#2f5d46', `<path d="M0 82h96v14H0z" fill="#5f9a62" ${O}/><g transform="rotate(27 44 84)"><path d="M41 14h7v20h-7z" fill="#a5302b" ${O}/><circle cx="44.500" cy="12" r="6.500" fill="#c43a31" ${O}/>
    <path d="M12 46c0-9 14-15 32-15s32 6 32 15c0 10-20 20-32 38C32 66 12 56 12 46z" fill="#e3b04f" ${O}/><path d="M12 46c4 9 60 9 64 0-1 6-8 11-15 17H27C20 57 13 52 12 46z" fill="#c43a31" ${O}/><circle cx="29" cy="40" r="3.500" fill="#fffdf4"/><circle cx="44" cy="42" r="3.500" fill="#fffdf4"/><circle cx="59" cy="40" r="3.500" fill="#fffdf4"/></g>
    <path d="M18 20l-7-6M14 31H5M24 11l-3-8" ${N} stroke="#fffdf4" stroke-width="4" stroke-linecap="round"/>`),
  lehnstuhl: feld('#e0823c', `<path d="M0 78h96v18H0z" fill="#7a4a2b"/><path d="M22 84v8M74 84v8" ${N} stroke="#23201b" stroke-width="7" stroke-linecap="round"/><path d="M20 58V26c0-12 10-18 28-18s28 6 28 18v32z" fill="#c43a31" ${O}/>
    <circle cx="38" cy="26" r="2.500" fill="#23201b"/><circle cx="58" cy="26" r="2.500" fill="#23201b"/><circle cx="48" cy="40" r="2.500" fill="#23201b"/><path d="M24 58c0-7 48-7 48 0v14H24z" fill="#f0c39c" ${O}/>
    <path d="M8 50c0-10 18-10 18 0v34H12c-3 0-4-2-4-5zM88 50c0-10-18-10-18 0v34h14c3 0 4-2 4-5z" fill="#a5302b" ${O}/><path d="M26 70h44v14H26z" fill="#c43a31" ${O}/>`),
  laterne: feld('#17233f', `<circle cx="48" cy="56" r="38" fill="#ffb84a" opacity=".22"/><circle cx="48" cy="56" r="28" fill="#ffb84a" opacity=".3"/><path d="M34 24c0-22 28-22 28 0" ${N} stroke="#23201b" stroke-width="5"/><path d="M34 34h28l4 42H30z" fill="#ffd98a" ${O}/>
    <path d="M48 46c9 10 9 22 0 22s-9-12 0-22z" fill="#e0823c" ${O}/><path d="M26 35c4-10 12-14 22-14s18 4 22 14z" fill="#4a4a48" ${O}/><path d="M26 76h44v9H26z" fill="#4a4a48" ${O}/>`),
  // Die Katze von ganz nah: eine rosa Nase, darauf die Flocke
  nase: feld('#d9772f', `<path d="M48 8c14 26 40 34 48 62v26H0V70C8 42 34 34 48 8z" fill="#f6efdd"/>
    <path d="M24 38c5-8 43-8 48 0 3 10-14 24-24 24S21 48 24 38z" fill="#e58a86" ${O}/><path d="M48 62v12M48 74c-5 10-20 10-25 2M48 74c5 10 20 10 25 2" ${N} ${O}/>
    <path d="M18 66L-2 60M18 74l-20 3M78 66l20-6M78 74l20 3" ${N} stroke="#23201b" stroke-width="2.500" stroke-linecap="round"/>
    <path d="M48 14v38M31.500 23.500l33 19M64.500 23.500l-33 19" ${N} stroke="#24487f" stroke-width="7" stroke-linecap="round"/><path d="M48 14v38M31.500 23.500l33 19M64.500 23.500l-33 19" ${N} stroke="#fffdf4" stroke-width="3.500" stroke-linecap="round"/>`),
  // Riesig, und oben gucken zwei Ohren heraus.
  socke: feld('#23415c', `<circle cx="28" cy="17" r="10" fill="#a18a74" ${O}/><circle cx="28" cy="17" r="5" fill="#dca79a"/><circle cx="50" cy="17" r="10" fill="#a18a74" ${O}/><circle cx="50" cy="17" r="5" fill="#dca79a"/><path d="M24 34c0-9 6-14 15-14s15 5 15 14v6H24z" fill="#a18a74" ${O}/><circle cx="34" cy="29" r="2.500" fill="#23201b"/><circle cx="44" cy="29" r="2.500" fill="#23201b"/>
    <path d="M20 46h38v14c10 4 28 6 30 18 1 8-6 11-14 11H36c-10 0-16-6-16-16z" fill="#c9574b" ${O}/><path d="M20 58h38M20 68h46" ${N} stroke="#f6f1e4" stroke-width="5"/><path d="M17 36h44v11H17z" fill="#f6f1e4" ${O}/>`),
  // Weiß mit blauem Rand, an einem Zipfel gehalten.
  taschentuch: feld('#c9574b', `<path d="M48 8c10 8 26 14 38 34-6 20-22 36-40 48C30 78 14 62 9 44 20 26 36 16 48 8z" fill="#f6f1e4" ${O}/><path d="M22 40c8 14 18 26 29 35M31 33c8 14 18 25 29 33M75 40C66 53 55 65 43 75M66 32C58 45 46 57 34 67" ${N} stroke="#2f62a8" stroke-width="4.500"/><path d="M42 3c4-2 9-2 12 1l-2 12c-3 2-6 2-8 0z" fill="#f0c39a" ${O}/>`),
  // Das gestreifte Tuch bläht sich über der Nussschale.
  segel: feld('#6fb4c9', `<path d="M0 74h96v22H0z" fill="#2f7f96"/><path d="M46 14v58" ${O}/><path d="M20 12c22-6 44-6 62 2 8 16 6 32-4 44-18-7-38-7-56-1C14 42 14 26 20 12z" fill="#f6f1e4" ${O}/>
    <path d="M18 22c22-6 46-5 67 2M16 47c22-6 46-5 66 1M32 10c-5 14-5 30-1 45M70 11c5 14 5 31 0 45" ${N} stroke="#2f62a8" stroke-width="4.500"/><path d="M16 68h64c-3 14-15 21-32 21S19 82 16 68z" fill="#a5673a" ${O}/>`),
  // Unter dem gestreiften Tuch guckt jemand hervor.
  zelt: feld('#7a5a3a', `<path d="M0 80h96v16H0z" fill="#d9d1bd" ${O}/><circle cx="33" cy="52" r="13" fill="#a18a74" ${O}/><circle cx="33" cy="52" r="7" fill="#dca79a"/><circle cx="63" cy="52" r="13" fill="#a18a74" ${O}/><circle cx="63" cy="52" r="7" fill="#dca79a"/>
    <path d="M48 6C36 30 14 48 5 82h86C82 48 60 30 48 6z" fill="#f6f1e4" ${O}/><path d="M36 24h24M31 33h34M13 66h70M10 74h76" ${N} stroke="#2f62a8" stroke-width="5"/>
    <path d="M26 84c0-17 10-26 22-26s22 9 22 26z" fill="#a18a74" ${O}/><circle cx="39" cy="71" r="3.500" fill="#23201b"/><circle cx="57" cy="71" r="3.500" fill="#23201b"/><circle cx="48" cy="77" r="4" fill="#e58a86" ${O}/><path d="M36 79l-15-3M36 82l-14 2M60 79l15-3M60 82l14 2" ${N} stroke="#23201b" stroke-width="2"/>`),
  fenster: feld('#17233f', `<path d="M14 14h68v66H14z" fill="#ffc765" ${O}/><path d="M48 14v36M14 40h68" ${N} stroke="#2f5d46" stroke-width="5"/>
    <path d="M26 66V51h13v6h17a7 7 0 0 1 7 7v2z" fill="#c43a31" ${O}/><path d="M53 57v-8" ${N} ${O}/><circle cx="34" cy="68" r="5" fill="#23201b"/><circle cx="53" cy="68" r="5" fill="#23201b"/><path d="M18 74h60" ${N} stroke="#23201b" stroke-width="3"/>
    <path d="M14 14h68v66H14z" ${N} stroke="#2f5d46" stroke-width="7"/><path d="M8 80h80v8H8z" fill="#fffdf4" ${O}/><path d="M6 6h84v9H6z" fill="#fffdf4" ${O}/>`),
  zeichnung: feld('#b8794a', `<g transform="rotate(-4 48 50)"><path d="M8 12h80v74H8z" fill="#fffdf4" ${O}/>
    <path d="M23 66l4-22h10l4 22z" fill="#e8742a" ${O}/><path d="M28 66v13M36 66v13M27 48l-11 7" ${N} ${O}/><circle cx="32" cy="34" r="9.500" fill="#f0c39c" ${O}/><path d="M22 30c1-11 19-11 20 0z" fill="#3f8a92" ${O}/><circle cx="28.5" cy="35" r="1.600" fill="#23201b"/><circle cx="35.5" cy="35" r="1.600" fill="#23201b"/><path d="M55 66l4-22h10l4 22z" fill="#c2256f" ${O}/><path d="M60 66v13M68 66v13M69 48l11 7" ${N} ${O}/><circle cx="64" cy="34" r="9.500" fill="#b97a50" ${O}/><path d="M54 30c1-11 19-11 20 0z" fill="#3f8a4a" ${O}/><circle cx="60.5" cy="35" r="1.600" fill="#23201b"/><circle cx="67.5" cy="35" r="1.600" fill="#23201b"/><path d="M37 48l11 9 11-9" ${N} ${O}/><circle cx="48" cy="57" r="3.500" fill="#f0c39c" ${O}/></g>`),
  hut: feld('#5b8790', `<circle cx="48" cy="80" r="22" fill="#f0c39c" ${O}/><path d="M24 60c0-34 48-34 48 0z" fill="#23201b" ${O}/><path d="M14 60c14 7 54 7 68 0v7c-14 7-54 7-68 0z" fill="#23201b" ${O}/><path d="M25 55c12 4 34 4 46 0" ${N} stroke="#c43a31" stroke-width="5"/>
    <g ${N} stroke="#23201b" stroke-width="3.500"><circle cx="39" cy="80" r="7"/><circle cx="57" cy="80" r="7"/></g>
    <path d="M10 27L88 8 58 38 46 31z" fill="#fffdf4" ${O}/><path d="M46 31l42-23-37 34z" fill="#dfe7ea" ${O}/>`),
  leuchtturm: feld('#17233f', `<path d="M58 26L96 12v34L58 36z" fill="#ffb84a" opacity=".6"/><path d="M0 82c16-6 32 5 48 0s32 5 48 0v14H0z" fill="#24487f"/><path d="M34 42h24l7 44H27z" fill="#fffdf4" ${O}/><path d="M32 54h28l2 11H30z" fill="#c43a31" ${O}/><path d="M28 76h36l1 10H27z" fill="#c43a31" ${O}/>
    <path d="M36 24h20v18H36z" fill="#ffd98a" ${O}/><path d="M28 42h36" ${N} stroke="#23201b" stroke-width="5" stroke-linecap="round"/><path d="M32 24l14-14 14 14z" fill="#c43a31" ${O}/>`),
  lampe: feld('#17233f', `<circle cx="48" cy="56" r="37" fill="#ffb84a" opacity=".35"/><path d="M34 26c0-20 28-20 28 0" ${N} ${O}/><path d="M34 26c0-20 28-20 28 0" ${N} stroke="#eadfc4" stroke-width="1.500"/><path d="M30 36l6-12h24l6 12z" fill="#c43a31" ${O}/><path d="M32 36h32v38H32z" fill="#ffd98a" ${O}/><path d="M27 74h42v10H27z" fill="#c43a31" ${O}/>
    <path d="M48 44c10 10 7 22 0 22s-10-12 0-22z" fill="#e8742a" ${O}/>`),
};
/** Die Bilder am Schluss, dieselbe Machart */
export const SCHLUSSBILDER = {
  nochmal: feld('#ffb84a', `<path d="M73 30A32 32 0 1 0 80 52" ${N} stroke="#23201b" stroke-width="15" stroke-linecap="round"/><path d="M73 30A32 32 0 1 0 80 52" ${N} stroke="#fffdf4" stroke-width="9" stroke-linecap="round"/><path d="M84 12v28H56z" fill="#fffdf4" ${O}/>`),
  welt: feld('#24487f', `<circle cx="76" cy="19" r="8" fill="#ffd98a"/><path d="M12 72h9v24h-9zM75 72h9v24h-9z" fill="#7a4a2b" ${O}/><path d="M4 60h88v13H4z" fill="#b8794a" ${O}/><path d="M8 60c6-9 74-9 80 0z" fill="#fffdf4" ${O}/>
    <path d="M44 54V36l13-12 13 12v18z" fill="#c43a31" ${O}/><path d="M40 38l17-16 17 16" ${N} stroke="#23201b" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/><path d="M40 38l17-16 17 16" ${N} stroke="#fffdf4" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/><path d="M53 41h9v13h-9z" fill="#ffd98a" ${O}/>
    <path d="M25 14L15 31h5l-8 13h6l-7 11h28l-7-11h6l-8-13h5z" fill="#2f5d46" ${O}/>`),
};

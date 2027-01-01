import type { Look, Sign } from '../contract.ts';

/** Zeichen der Bedienung und der Welt, ein Raster 24 x 24, eine Strichstärke. `f` füllt mit der Schriftfarbe. */
const F = 'fill="currentColor" stroke="none"';
const PATHS = {
  /* Leiste */
  karte: `<path d="M2.500 16.500h19M6.500 16.500l8.500-9h6.500"/><circle cx="6.500" cy="16.500" r="2" ${F}/><circle cx="15" cy="7.500" r="2" ${F}/>`,
  filme: `<path d="M4 4h6.500v6.500H4zM13.500 4H20v6.500h-6.500zM4 13.500h6.500V20H4zM13.500 13.500H20V20h-6.500z" fill="currentColor"/>`,
  film: `<path d="M3.500 7h11.500v10.500H3.500zM15 11l5.500-3v9L15 14"/><circle cx="7.200" cy="4.500" r="1.700"/><circle cx="12" cy="4.500" r="1.700"/>`,
  tour: `<path d="M8 5.500H5.500L3 15M16 5.500h2.500L21 15M10 9h4M10 12.500h4"/><path d="M8 5.500h2V15M16 5.500h-2V15"/><circle cx="6.500" cy="16" r="3.700" fill="currentColor"/><circle cx="17.500" cy="16" r="3.700" fill="currentColor"/>`,
  heft: `<path d="M12 6.500C9.500 4.700 6.500 4.500 3.500 5v13.500c3-.5 6-.3 8.500 1.500 2.500-1.800 5.500-2 8.500-1.500V5c-3-.5-6-.3-8.500 1.500zM12 6.500V20"/>`,
  foto: `<path d="M3.500 8h4L9 5.500h6L16.500 8h4v11h-17z"/><circle cx="12" cy="13.200" r="3.500"/>`,
  ton: `<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z" fill="currentColor"/><path d="M15.200 9a4.200 4.200 0 0 1 0 6M17.800 6.300a8 8 0 0 1 0 11.400"/>`,
  stumm: `<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z" fill="currentColor"/><path d="M15.500 9.500l5 5M20.500 9.500l-5 5"/>`,
  groß: `<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>`,
  klein: `<path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5"/>`,
  pult: `<path d="M4 19.500h16M8 19.500l-2.500-10M16 19.500l2.500-10"/><circle cx="5" cy="7" r="2.500" ${F}/><circle cx="19" cy="7" r="2.500" ${F}/><path d="M12 19.500V8"/><circle cx="12" cy="5.500" r="2.500" ${F}/>`,
  geschenk: `<path d="M4 11h16v9.500H4zM3 7.500h18V11H3zM12 7.500v13"/><path d="M12 7.500C9 7.500 6.500 6 7.500 4s4 0 4.500 3.500c.5-3.500 3.500-5.500 4.500-3.500s-1.500 3.500-4.500 3.500z" fill="currentColor"/>`,
  /* Himmel */
  wechselhaft: `<path d="M8 4.500a5 5 0 0 0-3.300 8.700M8 2v0M2.500 9H2M4 4.700l-.4-.4M11.700 5.200l.5-.5"/><path d="M9.500 19.500a4 4 0 0 1 .4-8 5 5 0 0 1 9.200 1.300 3.400 3.400 0 0 1-.6 6.700z"/>`,
  klar: `<circle cx="12" cy="12" r="4.200" fill="currentColor"/><path d="M12 2.500v2.800M12 18.700v2.800M2.500 12h2.800M18.700 12h2.800M5.300 5.300l2 2M16.700 16.700l2 2M18.700 5.300l-2 2M7.300 16.700l-2 2"/>`,
  wolken: `<path d="M7 18a4.600 4.600 0 0 1 .5-9.200A6 6 0 0 1 18.600 10.500 3.800 3.800 0 0 1 18 18z" fill="currentColor"/>`,
  schnee: `<path d="M12 3v18M4.200 7.500l15.600 9M19.800 7.500l-15.600 9M9.500 4.500L12 7l2.500-2.500M9.500 19.500L12 17l2.500 2.500M4 11l3.500-1L6.600 6.600M20 13l-3.500 1 .9 3.400M4 13l3.500 1-.9 3.400M20 11l-3.500-1 .9-3.400"/>`,
  sturm: `<path d="M3 9h11.500a2.700 2.700 0 1 0-2.600-3.500M3 13h15.500a2.600 2.600 0 1 1-2.500 3.400M3 17h7.500a2 2 0 1 1-1.900 2.700"/>`,
  nebel: `<path d="M5 7h11M3 11h15M7 15h14M4 19h11M19.500 7h.5M21 11h0M3.500 15h.5M18.500 19h1.500"/>`,
  morgen: `<path d="M3 18.500h18M6.500 15a5.500 5.500 0 0 1 11 0M12 3.500V7M9.500 6L12 3.500 14.500 6M4 10.500l1.700 1M20 10.500l-1.700 1"/>`,
  abend: `<path d="M3 18.500h18M6.500 15a5.500 5.500 0 0 1 11 0M12 3.500V7M9.500 4.700L12 7.200l2.500-2.500M4 10.500l1.700 1M20 10.500l-1.700 1"/>`,
  nacht: `<path d="M19.500 14.500A8.300 8.300 0 0 1 9.500 4.500a8.300 8.300 0 1 0 10 10z" fill="currentColor"/><path d="M17 4v3M15.500 5.500h3"/>`,
  läuft: `<path d="M8 5l10 7-10 7z" fill="currentColor"/>`,
  eilt: `<path d="M4 5.500l8 6.500-8 6.500zM12.500 5.500l8 6.500-8 6.500z" fill="currentColor"/>`,
  steht: `<path d="M8 5.500v13M16 5.500v13" stroke-width="3.600"/>`,
  /* Tun */
  begleiten: `<ellipse cx="7.500" cy="13" rx="2.700" ry="4" transform="rotate(-8 7.500 13)" ${F}/><ellipse cx="8.200" cy="19.500" rx="1.800" ry="1.800" ${F}/><ellipse cx="16" cy="6.500" rx="2.700" ry="4" transform="rotate(8 16 6.500)" ${F}/><ellipse cx="15.300" cy="13" rx="1.800" ry="1.800" ${F}/>`,
  loslassen: `<path d="M7.500 12.500V6.300a1.500 1.500 0 0 1 3 0V11M10.500 11V4.500a1.500 1.500 0 0 1 3 0V11M13.500 11V5.800a1.500 1.500 0 0 1 3 0v7M16.500 12v-3a1.500 1.500 0 0 1 3 0v5.500c0 4-2.700 6.500-6.300 6.500-3 0-4.700-1.300-6.200-3.700L4 13.200c-.9-1.600 1.200-2.900 2.400-1.500l1.100 1.400"/>`,
  merken: `<path d="M12 20S3.500 15 3.500 9.200A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 8.500 2.200C20.500 15 12 20 12 20z"/>`,
  gemerkt: `<path d="M12 20S3.500 15 3.500 9.200A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 8.500 2.200C20.500 15 12 20 12 20z" fill="currentColor"/>`,
  mehr: `<path d="M5 9l7 7 7-7"/>`,
  weniger: `<path d="M5 15.500l7-7 7 7"/>`,
  zu: `<path d="M5.500 5.500l13 13M18.500 5.500l-13 13"/>`,
  hin: `<path d="M12 21.500s-6.500-6.700-6.500-11.500a6.500 6.500 0 0 1 13 0c0 4.800-6.500 11.500-6.500 11.500z"/><circle cx="12" cy="10" r="2.300" ${F}/>`,
  zurück: `<path d="M9.500 5.500L4 11l5.500 5.500M4 11h10.500a5.500 5.500 0 0 1 0 11"/>`,
  nächstes: `<path d="M5 5.500l9 6.500-9 6.500z" fill="currentColor"/><path d="M18 5.500v13" stroke-width="3"/>`,
  spielen: `<path d="M7 3.500h10A3.500 3.500 0 0 1 20.500 7v10a3.500 3.500 0 0 1-3.500 3.500H7A3.500 3.500 0 0 1 3.500 17V7A3.500 3.500 0 0 1 7 3.500z"/><g fill="currentColor" stroke="none"><circle cx="8.300" cy="8.300" r="1.600"/><circle cx="15.700" cy="8.300" r="1.600"/><circle cx="12" cy="12" r="1.600"/><circle cx="8.300" cy="15.700" r="1.600"/><circle cx="15.700" cy="15.700" r="1.600"/></g>`,
  einsteigen: `<path d="M10 3.500h9.500v17H10M3 12h11M10.500 8l4 4-4 4"/>`,
  aussteigen: `<path d="M14 3.500H4.500v17H14M9 12h11.500M17 8l4 4-4 4"/>`,
  warten: `<path d="M6.500 3h11M6.500 21h11M7.500 3c0 5 3 6.500 4.500 9-1.500 2.500-4.500 4-4.500 9M16.500 3c0 5-3 6.500-4.500 9 1.500 2.500 4.500 4 4.500 9"/><path d="M9.500 19.500c.5-1.500 1.500-2 2.500-2.700 1 .7 2 1.200 2.500 2.700z" ${F}/>`,
  wach: `<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="3" ${F}/>`,
  suchen: `<circle cx="10.500" cy="10.500" r="6"/><path d="M15 15l5.500 5.500"/>`,
  tisch: `<path d="M2.500 9.500L7 5h10l4.500 4.500zM2.500 9.500h19V12h-19zM5 12v8M19 12v8"/>`,
  auslöser: `<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5.500" ${F}/>`,
  fertig: `<path d="M4.500 12.500l5 5L19.500 7"/>`,
  einfrieren: `<path d="M12 3v18M4.200 7.500l15.600 9M19.800 7.500l-15.600 9"/>`,
  scharf: `<path d="M12 3L4 20h16z" fill="currentColor"/>`,
  weich: `<path d="M12 3L4 20h16z" stroke-dasharray="1.500 3"/><path d="M12 10l-3.500 7h7z" ${F}/>`,
  messing: `<path d="M12 4v3M5.500 17.500c1.500-1.500 1.500-3 1.500-5a5 5 0 0 1 10 0c0 2 0 3.500 1.500 5z"/><path d="M10.500 20a1.600 1.600 0 0 0 3 0" fill="currentColor"/><path d="M3.500 6.500L5 8M20.500 6.500L19 8"/>`,
  ausblenden: `<path d="M4 4l16 16M9.700 6A9 9 0 0 1 12 5.500c6 0 9.500 6.500 9.500 6.500a16 16 0 0 1-3 3.700M6 8a16 16 0 0 0-3.500 4S6 18.500 12 18.500a9 9 0 0 0 3.500-.7"/>`,
  schneeball: `<circle cx="14.500" cy="10" r="5.500" fill="currentColor"/><path d="M3 20c1.500-1.500 3-2.700 5-3.800M3.500 14.500l3-1.500M9 20.500l3-2.500"/>`,
  tippen: `<path d="M9 12.500V6.700a1.700 1.700 0 0 1 3.400 0V12l5 1.200c1.300.3 2 1.200 1.800 2.500l-.7 4.800H11l-4.300-5.300c-.9-1.200.6-2.600 1.800-1.700z"/><path d="M5.500 7a5.200 5.200 0 0 1 10.400 0"/>`,
  ziehen: `<path d="M3 12h18M6.500 8.500L3 12l3.500 3.500M17.500 8.500L21 12l-3.500 3.500M12 3v3M12 18v3"/>`,
  musik: `<path d="M9 17.500V5.500l10-2v12"/><ellipse cx="6.500" cy="17.500" rx="2.700" ry="2.200" ${F}/><ellipse cx="16.500" cy="15.500" rx="2.700" ry="2.200" ${F}/>`,
  umgebung: `<path d="M3 19.500h18M8 19.500v-3M8 4.500L4 11h2l-2.500 5.500h9L10 11h2z"/><path d="M15 9.500c1.200-1 2.500-1 3.500 0M15.500 14c1.800-1.300 3.800-1.300 5.500 0"/>`,
  teilen: `<path d="M9.500 14.500l5-5M8 11l-2.500 2.500a3.900 3.900 0 0 0 5.500 5.500L13.500 16.500M10.500 7.500L13 5a3.900 3.900 0 0 1 5.500 5.500L16 13"/>`,
  tasse: `<path d="M4 8.500h12.500v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM16.500 10h1.300a2.700 2.700 0 0 1 0 5.500h-1.500"/><path d="M10.250 16.300s-3-1.900-3-3.900a1.600 1.600 0 0 1 3-.7 1.600 1.600 0 0 1 3 .7c0 2-3 3.900-3 3.900z" ${F}/><path d="M8 3v2.500M12.500 3v2.500"/>`,
  leeren: `<path d="M4.500 7h15M9.500 7V4.500h5V7M6.500 7l1 13h9l1-13M10.500 11v5.500M13.500 11v5.500"/>`,
  zeitung: `<path d="M3.500 5h13.500v14H5.500a2 2 0 0 1-2-2zM17 9h3.500v8a2 2 0 0 1-2 2H15"/><path d="M6.500 8.500h7.500v3.500H6.500z" ${F}/><path d="M6.500 15h7.500"/>`,
  geschichten: `<path d="M4 5h16v11h-9l-4.500 4v-4H4z"/><path d="M8 9h8M8 12h5"/>`,
  vor: `<path d="M4 12h15M12.500 5l7 7-7 7" stroke-width="3"/>`,
  anderer: `<circle cx="8.500" cy="8" r="3.500" fill="currentColor"/><path d="M2.500 19.500c0-4.500 2.500-6.500 6-6.500s6 2 6 6.500"/><path d="M16.500 4.500l5 5-5 5" stroke-width="3"/>`,
  bekannte: `<circle cx="8.500" cy="8.500" r="3.500" fill="currentColor"/><path d="M2.500 19.500c0-4 2.500-6 6-6s6 2 6 6"/><path d="M15 5.200a3.500 3.500 0 0 1 0 6.600M17 14c2.700.8 4.500 2.600 4.500 5.500"/>`,
  funde: `<path d="M3 4.500h18M7 4.500V9M17 4.500V9"/><circle cx="7" cy="13" r="4"/><path d="M13.500 9h7v8h-7z"/>`,
  kalender: `<path d="M4 6h16v14H4zM4 10.500h16M8 3.500v4M16 3.500v4"/><path d="M12 12.500l1 2 2 .3-1.500 1.400.4 2.100-1.900-1-1.900 1 .4-2.100-1.500-1.400 2-.3z" ${F}/>`,
  platz: `<path d="M7.500 4.500v9h8.500v7M7.500 13.500v7M7.500 17h8.500"/><path d="M11.500 6.500h8M17 4l2.500 2.500L17 9"/>`,
  mitfahrt: `<path d="M4 17V8.500h8v-3h5V17zM2.500 17h19"/><circle cx="7.500" cy="19" r="2" ${F}/><circle cx="14.500" cy="19" r="2" ${F}/>`,
} as const;

const SIGNS: Record<Sign, string> = {
  stadt: `<path d="M3 20.500V12l4-3.500L11 12v8.500M11 20.500v-14L15 2l4 4.500v14M2 20.500h20"/><path d="M6 14.500h2M14 9h2M14 13h2"/>`,
  schiff: `<path d="M3 14.500h18l-2.500 5h-13zM11.500 14.500V3.500M11.500 4l7 8h-7"/><path d="M9.500 6.500L5 12h4.500z" fill="currentColor"/>`,
  windmühle: `<path d="M9.500 11.500L8 21h8l-1.500-9.500M12 9L5 3.500M12 9l7-5.500M12 9l-6.500 6M12 9l6.500 6"/><path d="M12 9L6.500 2.500 4 5.200zM12 9l5.500-6.500L20 5.200z" fill="currentColor"/>`,
  streichholz: `<path d="M8.500 21L13 9.500"/><path d="M14 9.500c-2.700-.8-3-3.800-1-6.500 2.300 1.700 3.500 4.500 1 6.500z" fill="currentColor"/><path d="M4 21l1.700-9M5.500 9.500v.5"/><circle cx="5.900" cy="8" r="1.700" ${F}/>`,
  buch: `<path d="M3.500 16.500h17v4h-17zM5.500 12h13.500v4.500H5.500zM4 7.500h14V12H4zM8 7.500V12M9 16.500v4"/><path d="M7 3.500h12v4H7z" fill="currentColor"/>`,
  berg: `<path d="M2 20L9.500 5l4 7.500L16 9l6 11z"/><path d="M9.500 5L7 10l2 1.300 1.500-1.500 1.700.7z" fill="currentColor"/>`,
  flamme: `<path d="M12 2.500c1 4 5.800 6 5.800 11.500a5.800 5.800 0 0 1-11.600 0c0-2.500 1.300-4 2.500-5.500.5 1.500 1 2 1.800 2.500C10 8 11 5 12 2.500z"/><path d="M12 13c1.500 1.500 2.300 2.500 2.300 4a2.300 2.300 0 0 1-4.600 0c0-1.500 1-2.500 2.300-4z" fill="currentColor"/>`,
  blitz: `<path d="M13.500 2.500L5 13.500h5.500L9 21.500l9.500-12H13z" fill="currentColor"/>`,
  zwinge: `<path d="M6 21V3.500h11V8M6 8.500h3.500M6 21h4M17 8v3M17 13.500V21M14.500 21h5M14.500 11h5v2.500h-5z"/>`,
  haus: `<path d="M3.500 11.500L12 4l8.500 7.500M5.500 10v10.500h13V10M16.500 5v3"/><path d="M10 14.500h4v6h-4z" fill="currentColor"/>`,
  kirche: `<path d="M8 21V10.500L12 5l4 5.500V21M4 21v-6l4-2M20 21v-6l-4-2M2.500 21h19M12 5V1.500M10.500 3h3"/><path d="M10.500 21v-4.500a1.500 1.500 0 0 1 3 0V21z" fill="currentColor"/>`,
  tanne: `<path d="M12 2.500L7 9.500h2.500L5.500 15H9l-4 4.500h14L15 15h3.500l-4-5.500H17zM12 19.500V22"/>`,
  stand: `<path d="M4 10v11M20 10v11M4 14.500h16M2.500 10L5 4.500h14L21.500 10z"/><path d="M8.800 4.500L8 10M15.200 4.500L16 10"/>`,
  bahnhof: `<path d="M2 20.500h20M4 20.500V11h16v9.500M3 11l3-4h12l3 4M9 7V3.500h6V7"/><circle cx="12" cy="14" r="2.200"/>`,
  geschenk: PATHS.geschenk,
  leuchtturm: `<path d="M9.500 9L8 21h8L14.500 9M8 9h8M9.500 9V5.500L12 3l2.500 2.500V9M8.800 15h6.400"/><path d="M8 6.500L2.500 5v3.500zM16 6.500L21.500 5v3.500z" fill="currentColor"/>`,
  brücke: `<path d="M2 9h20M2 12h20M4 12v8M20 12v8M4 18c0-3.500 3.500-6 8-6s8 2.500 8 6"/>`,
  garn: `<circle cx="11" cy="12" r="8"/><path d="M4.500 8c5 0 9 3.500 10.500 11M7.500 4.800c5.500.7 9.700 4.700 11 10.200M3.200 13c3.500.3 6.500 2.700 7.800 7M17 17.500c1.500 2.500 3 3 5 2.500"/>`,
  säge: `<path d="M3 16.500l12-9 3 4-12 6.500zM15 7.500l2.500-3.500 4.500 6-4 1.500"/><path d="M5 18.500l1.500-1M8 17l1.500-1M11 15.500l1.500-1"/>`,
  stern: `<path d="M12 2.500l2.800 6.200 6.700.7-5 4.500 1.400 6.600L12 17.100l-5.900 3.400 1.400-6.600-5-4.500 6.700-.7z" fill="currentColor"/>`,
  kugel: `<circle cx="12" cy="14" r="7.500"/><path d="M10.500 6.500V4.200h3v2.300M12 4.200V2M7.500 13a4.700 4.700 0 0 1 3-3.500"/>`,
  brot: `<path d="M3.500 14c0-4.500 3.500-7 8.500-7s8.500 2.500 8.500 7c0 2.500-1.500 4-3.500 4H7c-2 0-3.500-1.500-3.500-4zM8.500 9l2 3.500M12 8.500l2 3.500M15.500 9.500l1.500 2.500"/>`,
  eis: `<path d="M8.500 3v9.500l9.500 1.500c1.700.3 2.500 1.200 2.500 3H6V3M4 20.500h18M8 17v3.500M17 17v3.500"/>`,
  wetter: `<path d="M5 21V3.500M5 4.500l10-1.500v8L5 9.500M8.500 4v6M12 3.500v7"/><path d="M15 3l4.500 2v4L15 11z" fill="currentColor"/>`,
  zug: `<path d="M3 17V6.500h7V10h7.500a3 3 0 0 1 3 3v4zM14 10V6M12.500 6h3M5 9.500h3M2 17h19.500"/><circle cx="7" cy="18.500" r="2.200" fill="currentColor"/><circle cx="12.500" cy="19" r="1.700" fill="currentColor"/><circle cx="17.500" cy="19" r="1.700" fill="currentColor"/>`,
  auto: `<path d="M3 16.500V11h11V5.500h4l3 5.500v5.500zM14 11h7"/><circle cx="7.500" cy="17.500" r="2.200" fill="currentColor"/><circle cx="17" cy="17.500" r="2.200" fill="currentColor"/>`,
  ballon: `<path d="M12 2.500a6.500 6.500 0 0 1 6.500 6.500c0 3.500-3 5.500-4.500 8h-4C8.500 14.500 5.500 12.500 5.500 9A6.500 6.500 0 0 1 12 2.500z"/><path d="M12 2.500c-3.500 4-3 10-1 14.500M12 2.500c3.500 4 3 10 1 14.500"/><path d="M9.500 18.500h5v3.500h-5z" fill="currentColor"/>`,
  gondel: `<path d="M2 6l20-3.500M12 4.500V10M6 10h12v8.500a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2zM6 15h12M12 10v5"/>`,
  boot: `<path d="M2.500 13h19c-1 4-4 6-9.500 6s-8.500-2-9.500-6zM12 13V5M12 5.500h5v4h-5"/>`,
  glocke: `<path d="M12 2.500V5M5 17.500c1.700-1.700 1.700-3.500 1.700-6a5.300 5.300 0 0 1 10.600 0c0 2.500 0 4.300 1.700 6z"/><path d="M10 20a2 2 0 0 0 4 0" fill="currentColor"/>`,
  hebel: `<path d="M5 20.500h14M8 20.500v-3.500h8v3.500M12 17l4-9.500"/><circle cx="17" cy="5.500" r="3" fill="currentColor"/>`,
  weiche: `<path d="M9 21.500V3M9 14c0-5 6-5 6-11"/><path d="M15 1.500l2.500 4h-5z" fill="currentColor"/>`,
  laterne: `<path d="M12 21.500V11M8.500 21.500h7M8.500 4.500h7L14.500 11h-5zM12 4.500V2"/><path d="M10.700 6.500h2.600l-.5 2.500h-1.600z" fill="currentColor"/><path d="M5.500 6H4M20 6h-1.500M6 9.500L4.800 10M18 9.500l1.200.5"/>`,
  brief: `<path d="M3 6h18v12.500H3zM3 6.500l9 7 9-7"/>`,
  kurbel: `<circle cx="8" cy="14" r="5"/><circle cx="8" cy="14" r="1.500" ${F}/><path d="M8 14l8.500-7.500V3"/><path d="M15 2h3.500v4.500H15z" fill="currentColor"/>`,
  pinzette: `<path d="M12 2.500C9.500 8 8 14 7.500 21.500M12 2.500C14.500 8 16 14 16.500 21.500M10 8h4M7.500 21.500l2-1.500M16.500 21.500l-2-1.500"/>`,
  schneemann: `<circle cx="12" cy="16" r="5.500"/><circle cx="12" cy="7.500" r="3.500"/><path d="M8.500 4.500h7M10 4.500V2h4v2.500M6.500 14L3 11.500M17.500 14l3.500-2.500"/><path d="M12 7.500l3 .8M12 14v.01M12 17v.01"/>`,
  schal: `<path d="M5 4.500c4 3 10 3 14 0v4.500c-4 3-10 3-14 0zM13.500 10.800V20h4.500V9.700M14.500 20v2M17 20v2M13.500 15H18"/>`,
  knopf: `<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="6"/><path d="M10 10v.01M14 10v.01M10 14v.01M14 14v.01" stroke-width="2.600"/>`,
  zwerg: `<path d="M12 2L7.500 10h9zM8 10v3.500M16 10v3.500M8 13c0 5 1.500 7 4 7.500 2.500-.5 4-2.500 4-7.500"/><path d="M12 2L7.500 10h9z" fill="currentColor"/><path d="M12 13v1"/>`,
  uhr: `<circle cx="12" cy="13" r="7.500"/><path d="M12 9v4l2.500 2M10 2.500h4M12 2.500v3"/>`,
  wurst: `<path d="M4 9c-1.700 1.700-1 4.500 1 6 5 3.700 9.500 3.700 14.500 0 2-1.500 2.200-4.300.5-6-1.500-1.300-3-1-4.500 0-2.500 1.700-4.500 1.700-7 0C7 8 5.500 7.700 4 9zM9 14.500l1-2M13 15l.7-2"/>`,
  schild: `<path d="M8 3c4 2 2 5 4 7"/><path d="M5 10h14l1.500 5L19 20H5zM9 15h7"/><circle cx="12" cy="10" r="0" /><circle cx="7.500" cy="12.500" r=".8" ${F}/>`,
};
export type IconName = keyof typeof PATHS;

const wrap = (body: string) => `<svg viewBox="0 0 24 24" focusable="false">${body}</svg>`;
export const icon = (k: IconName): string => wrap(PATHS[k]);
export const sign = (k: Sign): string => wrap(SIGNS[k] ?? SIGNS.schild);

const HEX = /^#[0-9a-f]{6}$/i;
const colour = (c: string, d: string) => (HEX.test(c) ? c : d);
/** Kopf und Schultern im Stil der gedrechselten Figuren, Farben wie in der Welt */
export function head(l: Look): string {
  const coat = colour(l.coat, '#7a4a3a'), hat = colour(l.hat, '#a5302b'), skin = '#efc9a2', ink = '#23201b';
  const eyes = (y: number, d = 3.4) => `<g fill="${ink}"><circle cx="${20 - d}" cy="${y}" r="1.300"/><circle cx="${20 + d}" cy="${y}" r="1.300"/></g>`;
  const body = `<path d="M6 41c0-9 6-13 14-13s14 4 14 13z" fill="${coat}"/>`;
  const art = {
    mensch: `${body}<circle cx="20" cy="20" r="9" fill="${skin}"/><path d="M10.500 18.500C10.500 11 14.500 8 20 8s9.500 3 9.500 10.500c-6-2.500-13-2.500-19 0z" fill="${hat}"/><circle cx="20" cy="7" r="2.800" fill="#f4efe4"/>${eyes(21.500)}`,
    kind: `<path d="M9 41c0-7 5-10 11-10s11 3 11 10z" fill="${coat}"/><circle cx="20" cy="22" r="10" fill="${skin}"/><path d="M9.500 20.500C9.500 12.500 14 9.500 20 9.500s10.500 3 10.500 11c-6.500-3-14.500-3-21 0z" fill="${hat}"/><circle cx="20" cy="8" r="3.600" fill="#f4efe4"/>${eyes(24)}<path d="M17.500 27.500q2.500 2 5 0" fill="none" stroke="${ink}" stroke-width="1.100" stroke-linecap="round"/>`,
    wichtel: `${body}<circle cx="20" cy="22" r="8.500" fill="${skin}"/><path d="M10.500 20L22 2.500 29.500 20c-6-2.500-13-2.500-19 0z" fill="${hat}"/><path d="M12.500 25c1 7 14 7 15 0-4 2-11 2-15 0z" fill="#f4efe4"/>${eyes(22.500)}`,
    fuchs: `<path d="M9 41c0-7 5-11 11-11s11 4 11 11z" fill="#c8642c"/><path d="M8 7l7 5h10l7-5-1.500 14L20 32 9.500 21z" fill="#d8732f"/><path d="M9.500 21L20 32l10.500-11-6 1.500L20 28l-4.500-5.500z" fill="#f4efe4"/>${eyes(19, 4.600)}<circle cx="20" cy="29.500" r="1.900" fill="${ink}"/>`,
    katze: `<path d="M8 41c0-8 5-12 12-12s12 4 12 12z" fill="${coat}"/><path d="M8.500 7l6.500 5h10l6.500-5 .5 13c0 7-5 11-12 11S8 27 8 20z" fill="${coat}"/>${eyes(20, 4.600)}<path d="M18.500 24.500h3L20 26z" fill="#f0a9a0"/><path d="M4 23l6 1M4 27l6-1M36 23l-6 1M36 27l-6-1" stroke="#f4efe4" stroke-width=".9"/>`,
    schaf: `<g fill="${coat}"><circle cx="12" cy="30" r="8"/><circle cx="28" cy="30" r="8"/><circle cx="20" cy="33" r="9"/><circle cx="13" cy="15" r="5.500"/><circle cx="27" cy="15" r="5.500"/><circle cx="20" cy="12" r="6"/></g><ellipse cx="20" cy="21" rx="6.500" ry="8.500" fill="#3b342d"/><g fill="#f4efe4"><circle cx="17.500" cy="20" r="1.400"/><circle cx="22.500" cy="20" r="1.400"/></g>`,
  }[l.form];
  return `<svg viewBox="0 0 40 40" class="kopf" focusable="false">${art}</svg>`;
}
export const picture = (p: Look | Sign): string => (typeof p === 'string' ? sign(p) : head(p));

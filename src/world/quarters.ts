/** Stromviertel, die eine Stelle für Zahl und Reihenfolge. Die ersten sechs gehören der Stadt, danach hat jede Region ihr eigenes. */
export const QUARTERS = ['Nordstadt', 'Weststadt', 'Marktviertel', 'Ostufer', 'Bergdorf', 'Werkstatt', 'Streichholzwald', 'Klemmenau', 'Gipsgebirge', 'Bücherkuppen', 'Glutwinkel', 'Wollweiden', 'Vorläufig', 'Harzmeer'] as const;
export type Quarter = (typeof QUARTERS)[number];

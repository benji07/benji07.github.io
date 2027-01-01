// Saisie du wrapped et contenu des écrans qui en découle.

export interface Row {
  name: string;
  count: number;
}

export interface WrappedData {
  year: number;
  films: Row[];
  cameras: Row[];
  /** Total saisi à la main ; sinon, la somme des pellicules listées. */
  total?: number;
  /** Pellicules encore dans un appareil. */
  ongoing?: number;
  /** Réglages du fond de chaque écran. */
  backgrounds?: Partial<Record<Screen['id'], Background>>;
}

export interface Background {
  /** Numéro de la disposition des lumières ; à défaut, la première. */
  layout?: number;
  /** Teinte libre, de 0 à 360 ; à défaut, la palette d'origine. */
  hue?: number;
}

export interface Brand {
  name: string;
  films: string[];
}

export type Screen =
  | { id: 'couverture'; year: number }
  | { id: 'pellicules'; total: number; ongoing: number }
  | { id: 'les-plus-utilisees'; rows: Row[] }
  | { id: 'appareils'; rows: Row[] }
  | { id: 'emulsions'; total: number; brands: Brand[] };

export const MAX_FILMS = 7;
export const MAX_CAMERAS = 5;

const clean = (text: string) => text.trim().replace(/\s+/g, ' ');

// Le premier mot est la marque, sauf pour ces exceptions.
const BRANDS: [start: RegExp, brand: string][] = [
  [/^(fuji|fujifilm|fujicolor)(?=\s|$)/i, 'Fujifilm'],
  [/^film washi(?=\s|$)/i, 'Film Washi'],
  [/^flic film(?=\s|$)/i, 'Flic Film'],
  [/^kosmo foto(?=\s|$)/i, 'Kosmo Foto'],
  [/^optik oldschool(?=\s|$)/i, 'Optik Oldschool'],
  [/^original wolfen(?=\s|$)/i, 'Original Wolfen'],
];

/** Marque d'une pellicule connue saisie sans elle : « Portra 400 » -> « Kodak ». */
function guessBrand(name: string): string | undefined {
  // « 400 » seul existe chez plusieurs marques.
  if (!/\p{L}{2}/u.test(name)) return undefined;
  const start = `${name.toLowerCase()} `;
  const brands = new Set<string>();
  for (const film of FILM_SUGGESTIONS) {
    const [brand, ...rest] = film.split(' ');
    if (start.startsWith(`${brand.toLowerCase()} `)) return undefined;
    if (`${rest.join(' ').toLowerCase()} `.startsWith(start)) brands.add(brand);
  }
  return brands.size === 1 ? [...brands][0] : undefined;
}

/** « Kodak Gold 200 » -> marque « Kodak », pellicule « Gold 200 ». */
export function splitFilm(text: string): { brand: string; name: string } {
  const full = clean(text);
  for (const [start, brand] of BRANDS) {
    if (start.test(full)) return { brand, name: full.replace(start, '').trim() };
  }
  const guess = guessBrand(full);
  if (guess) return { brand: guess, name: full };
  const [brand, ...rest] = full.split(' ');
  return { brand, name: rest.join(' ') };
}

/** Réunit aussi les pellicules saisies avec et sans leur marque. */
const mergeFilms = (rows: Row[]) =>
  mergeRows(
    rows.map((row) => {
      const { brand, name } = splitFilm(row.name);
      return { ...row, name: `${brand} ${name}` };
    }),
  );

/**
 * Nom court pour les grandes listes : sans la marque, sauf si ce qui reste ne
 * suffit pas à reconnaître la pellicule (« Lucky C200 », « CineStill 400D »).
 */
export function shortName(text: string): string {
  const { brand, name } = splitFilm(text);
  return /\p{L}{3}/u.test(name) ? name : clean(`${brand} ${name}`);
}

/** Retire les lignes vides et réunit les doublons. */
export function mergeRows(rows: Row[]): Row[] {
  const merged = new Map<string, Row>();
  for (const row of rows) {
    const name = clean(row.name);
    if (!name || !(row.count > 0)) continue;
    const key = name.toLowerCase();
    const known = merged.get(key);
    if (known) known.count += row.count;
    else merged.set(key, { name, count: row.count });
  }
  return [...merged.values()];
}

export const sum = (rows: Row[]) => rows.reduce((total, row) => total + row.count, 0);

// Tri stable : à égalité, l'ordre de saisie est gardé.
const byCount = (rows: Row[]) => rows.toSorted((a, b) => b.count - a.count);

function groupByBrand(films: Row[]): Brand[] {
  const brands = new Map<string, Brand>();
  for (const film of films) {
    const { brand, name } = splitFilm(film.name);
    const key = brand.toLowerCase();
    if (!brands.has(key)) brands.set(key, { name: brand, films: [] });
    if (name) brands.get(key)!.films.push(name);
  }
  return [...brands.values()].sort((a, b) => b.films.length - a.films.length || a.name.localeCompare(b.name, 'fr'));
}

/** Les écrans à dessiner. Un écran sans données n'apparaît pas. */
export function buildScreens(data: WrappedData): Screen[] {
  const films = mergeFilms(data.films);
  const cameras = mergeRows(data.cameras);
  const total = data.total ?? sum(films);
  const top = byCount(films).filter((film) => film.count > 1).slice(0, MAX_FILMS);

  const screens: Screen[] = [{ id: 'couverture', year: data.year }];
  if (total > 0) screens.push({ id: 'pellicules', total, ongoing: data.ongoing ?? 0 });
  if (top.length) {
    screens.push({ id: 'les-plus-utilisees', rows: top.map((film) => ({ ...film, name: shortName(film.name) })) });
  }
  if (cameras.length) screens.push({ id: 'appareils', rows: byCount(cameras).slice(0, MAX_CAMERAS) });
  if (films.length) screens.push({ id: 'emulsions', total: films.length, brands: groupByBrand(films) });
  return screens;
}

const plural = (count: number, word: string) => `${count} ${word}${count > 1 ? 's' : ''}`;

/** Description d'un écran, pour le texte alternatif de son aperçu. */
export function describe(screen: Screen): string {
  switch (screen.id) {
    case 'couverture':
      return `${screen.year} en argentique`;
    case 'pellicules':
      return plural(screen.total, 'pellicule') + (screen.ongoing ? `, dont ${screen.ongoing} en cours` : '');
    case 'les-plus-utilisees':
      return `Les plus utilisées : ${screen.rows.map((row) => `${row.name}, ${row.count}`).join(' ; ')}`;
    case 'appareils':
      return `Appareils les plus utilisés : ${screen.rows.map((row) => `${row.name}, ${row.count}`).join(' ; ')}`;
    case 'emulsions':
      return `${plural(screen.total, 'émulsion')} : ${screen.brands
        .map((brand) => [brand.name, brand.films.join(', ')].filter(Boolean).join(' '))
        .join(' ; ')}`;
  }
}

/** Montré tant que rien n'est saisi. */
export const EXAMPLE: Omit<WrappedData, 'year'> = {
  films: [
    { name: 'Kodak Gold 200', count: 8 },
    { name: 'Ilford HP5 Plus', count: 5 },
    { name: 'Kodak Portra 400', count: 3 },
    { name: 'CineStill 800T', count: 2 },
    { name: 'Kodak Tri-X 400', count: 2 },
    { name: 'Fujifilm Superia 400', count: 1 },
    { name: 'Ilford Delta 3200', count: 1 },
    { name: 'Kodak Ektar 100', count: 1 },
    { name: 'Foma Fomapan 100', count: 1 },
  ],
  cameras: [
    { name: 'Nikon FM2', count: 15 },
    { name: 'Mamiya RB67', count: 6 },
    { name: 'Pentax K1000', count: 3 },
  ],
  ongoing: 1,
};

/** Suggestions de saisie : pellicules courantes, la marque en premier. */
export const FILM_SUGGESTIONS = [
  'Adox CHS 100 II', 'Adox CMS 20 II', 'Adox Color Mission 200', 'Adox HR-50', 'Adox Scala 50',
  'Adox Silvermax 100',
  'Agfa APX 100', 'Agfa APX 200', 'Agfa APX 400', 'Agfa Color 400', 'Agfa Vista 200',
  'Bergger Pancro 400',
  'Candido 200', 'Candido 400', 'Candido 800',
  'CatLABS X Film 80', 'CatLABS X Film 100 Color', 'CatLABS X Film 320',
  'CineStill 50D', 'CineStill 400D', 'CineStill 800T', 'CineStill BwXX', 'CineStill Red Rum',
  'Dubblefilm Apollo', 'Dubblefilm Bubblegum', 'Dubblefilm Daily Color', 'Dubblefilm Jelly',
  'Dubblefilm Pacific', 'Dubblefilm Solar', 'Dubblefilm Stereo',
  'Ferrania Orto', 'Ferrania P30', 'Ferrania P33',
  'Film Washi E', 'Film Washi F', 'Film Washi K', 'Film Washi P', 'Film Washi S', 'Film Washi W',
  'Film Washi X', 'Film Washi Y', 'Film Washi Z',
  'Flic Film Aurora 400', 'Flic Film Aurora 800', 'Flic Film Elektra 100', 'Flic Film UltraPan 100',
  'Flic Film UltraPan 200', 'Flic Film UltraPan 400',
  'Foma Fomapan 100', 'Foma Fomapan 200', 'Foma Fomapan 400', 'Foma Fomapan R100', 'Foma Ortho 400',
  'Foma Retropan 320',
  'Fujifilm 200', 'Fujifilm 400', 'Fujifilm Acros 100 II', 'Fujifilm C200', 'Fujifilm Fujicolor 100',
  'Fujifilm Natura 1600', 'Fujifilm NPH 400', 'Fujifilm Pro 160S', 'Fujifilm Pro 400H', 'Fujifilm Provia 100F',
  'Fujifilm Reala 100', 'Fujifilm Superia 100', 'Fujifilm Superia 200', 'Fujifilm Superia 400',
  'Fujifilm Superia 1600', 'Fujifilm Superia Premium 400', 'Fujifilm Superia X-TRA 400',
  'Fujifilm Superia X-TRA 800', 'Fujifilm Velvia 50', 'Fujifilm Velvia 100', 'Fujifilm Venus 800',
  'Harman Phoenix 125', 'Harman Phoenix 200', 'Harman Phoenix II 200', 'Harman Red 125',
  'Harman Switch Azure 125',
  'Holga 400',
  'Ilford Delta 100', 'Ilford Delta 400', 'Ilford Delta 3200', 'Ilford FP4 Plus', 'Ilford HP5 Plus',
  'Ilford Ilfocolor 400', 'Ilford Ortho Plus', 'Ilford Pan 100', 'Ilford Pan 400', 'Ilford Pan F Plus',
  'Ilford SFX 200', 'Ilford XP2 Super',
  'JCH StreetPan 400',
  'Kentmere Pan 100', 'Kentmere Pan 200', 'Kentmere Pan 400',
  'Kodak ColorPlus 200', 'Kodak Double-X 5222', 'Kodak Ektachrome E100', 'Kodak Ektar 100', 'Kodak Gold 200',
  'Kodak GT 800', 'Kodak Kodacolor 100', 'Kodak Kodacolor 200', 'Kodak Portra 160', 'Kodak Portra 400',
  'Kodak Portra 800', 'Kodak ProImage 100', 'Kodak T-Max 100', 'Kodak T-Max 400', 'Kodak T-Max P3200',
  'Kodak Tri-X 400', 'Kodak UltraMax 400', 'Kodak UltraMax 800', 'Kodak Vision3 50D', 'Kodak Vision3 200T',
  'Kodak Vision3 250D', 'Kodak Vision3 500T',
  'Kono Alien 200', 'Kono Donau 6', 'Kono Katz 200', 'Kono Kolorit 125 Tungsten', 'Kono Kolorit 400 Tungsten',
  'Kono Liebe 200', 'Kono Luft 200', 'Kono Monolit 64', 'Kono Rekorder 100-200', 'Kono Rotwild 400',
  'Kono UFO 200',
  'Kosmo Foto Agent Shadow', 'Kosmo Foto Mono',
  'Leica Monopan 50',
  'Lomography Babylon 13', 'Lomography Berlin 400', 'Lomography Classicolor 200', "Lomography Color '92",
  "Lomography Color '92 Sun-kissed", 'Lomography Color Negative 100', 'Lomography Color Negative 400',
  'Lomography Color Negative 800', 'Lomography Color Tiger 200', 'Lomography Earl Grey 100',
  'Lomography Fantôme 8', 'Lomography Lady Grey 400', 'Lomography Lobster Redscale',
  'Lomography LomoChrome Metropolis', 'Lomography LomoChrome Purple', 'Lomography LomoChrome Turquoise',
  'Lomography Mirage 12', 'Lomography München 400', 'Lomography Orca 100', 'Lomography Potsdam 100',
  'Lomography Redscale XR',
  'Lucky C200', 'Lucky C400', 'Lucky SHD 100', 'Lucky SHD 400',
  'Optik Oldschool OptiColour 200', 'Optik Oldschool OptiMono 100',
  'Oriental Seagull 100', 'Oriental Seagull 400',
  'Original Wolfen NC400', 'Original Wolfen NC500', 'Original Wolfen NP100', 'Original Wolfen P400',
  'Original Wolfen UN54',
  'Rera Pan 100S', 'Rera Pan 400',
  'Revolog Kolor', 'Revolog Kosmos', 'Revolog Laser', 'Revolog Nebula', 'Revolog Plexus', 'Revolog Rasp',
  'Revolog Streak', 'Revolog Tesla I', 'Revolog Tesla II', 'Revolog Texture', 'Revolog Volvox',
  'Rollei Blackbird', 'Rollei Crossbird', 'Rollei Infrared 400', 'Rollei Ortho 25 Plus', 'Rollei Redbird',
  'Rollei Retro 80S', 'Rollei Retro 400S', 'Rollei RPX 25', 'Rollei RPX 100', 'Rollei RPX 400',
  'Rollei Superpan 200',
  'Shanghai GP3 100', 'Shanghai GP3 400',
  'Yodica Andromeda', 'Yodica Antares', 'Yodica Atlas', 'Yodica Pegasus', 'Yodica Polaris', 'Yodica Sirio',
  'Yodica Vega',
];

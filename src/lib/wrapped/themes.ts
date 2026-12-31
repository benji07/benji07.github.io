// Fonds et couleurs des écrans. Chaque écran a sa palette d'origine, qu'une
// teinte libre peut remplacer, et trois dispositions de lumières. Une à trois
// grandes lumières, jamais de motif répété, et le centre du cadre laissé
// sombre sous le texte.

import { parseHex, toHex, vividest } from './color';
import type { Background, Screen } from './data';
import type { Light, Recipe, Sun } from './lumiere';

export interface Theme {
  recipe: Recipe;
  /** Texte, sauf l'année de la couverture. */
  color: string;
  glow: string;
  /** Filets des listes. */
  line: string;
}

/** Couleurs d'un écran ; celles du fond vont du plus sombre au plus clair. */
interface Palette {
  colors: string[];
  color: string;
  glow: string;
  line: string;
}

type Layout = Pick<Recipe, 'lights' | 'sun'>;

/** Positions et tailles en pixels, pour un cadre de 1080 x 1920. */
const light = (x: number, y: number, rx: number, ry: number, angle: number, power: number): Light =>
  ({ x: x / 1080, y: y / 1920, rx, ry, angle, power });

const sun = (x: number, y: number, radius: number, blur: number, halo: number): Sun =>
  ({ x: x / 1080, y: y / 1920, radius, blur, halo });

const WHITE_LINE = 'rgb(255 255 255 / 35%)';

const PALETTES: Record<Screen['id'], Palette> = {
  couverture: {
    colors: ['#120f12', '#4a1414', '#c23a1d', '#f77f33', '#ffbd6b', '#ffe2b0'],
    color: '#ffd5a8', glow: 'rgb(255 120 40 / 75%)', line: WHITE_LINE,
  },
  pellicules: {
    colors: ['#141213', '#16224f', '#2a49d8', '#5f8ff5', '#a5d4f2', '#e4eef0'],
    color: '#a9cdfb', glow: 'rgb(60 120 255 / 85%)', line: WHITE_LINE,
  },
  'les-plus-utilisees': {
    colors: ['#151210', '#4a2a05', '#b87206', '#f0ab16', '#ffd766', '#fff3cf'],
    color: '#ffd873', glow: 'rgb(255 170 20 / 70%)', line: 'rgb(255 240 210 / 45%)',
  },
  appareils: {
    colors: ['#101311', '#0d3a2c', '#13805a', '#4fc98c', '#b4efc4', '#eefbe9'],
    color: '#bff3cf', glow: 'rgb(50 210 130 / 70%)', line: WHITE_LINE,
  },
  emulsions: {
    colors: ['#121116', '#2a1a5c', '#5b3bd0', '#9a83f5', '#cfc4fb', '#f1ecff'],
    color: '#d3c8ff', glow: 'rgb(130 95 255 / 80%)', line: WHITE_LINE,
  },
};

/** La première disposition est celle de la maquette d'origine. */
const LAYOUTS: Record<Screen['id'], Layout[]> = {
  couverture: [
    { sun: sun(540, 880, 395, 42, 0.42) },
    // Disque haut, coupé par le bord du cadre.
    { sun: sun(540, 430, 470, 60, 0.4) },
    // Disque qui sort par la droite.
    { sun: sun(930, 860, 470, 55, 0.36) },
  ],
  pellicules: [
    { lights: [light(20, -80, 860, 520, 18, 0.98), light(1150, 1960, 640, 620, -35, 1.05), light(250, 1980, 800, 240, 0, 0.5)] },
    { lights: [light(540, -200, 1000, 520, 0, 1), light(1180, 1960, 560, 440, -30, 0.8)] },
    { lights: [light(-80, 1980, 900, 620, 28, 0.95), light(1140, -60, 480, 380, -25, 0.7)] },
  ],
  'les-plus-utilisees': [
    { lights: [light(1140, -60, 760, 520, -22, 1), light(-60, 1930, 620, 560, 30, 0.9), light(-80, 250, 260, 400, 0, 0.3)] },
    { lights: [light(540, 2150, 1150, 460, 0, 1.05)] },
    { lights: [light(-80, -60, 720, 560, 30, 0.85), light(1180, 1920, 760, 560, -25, 0.95)] },
  ],
  appareils: [
    { lights: [light(-60, -60, 860, 560, 24, 0.95), light(1160, 1960, 520, 420, -30, 0.8)] },
    { lights: [light(540, -190, 1050, 560, 0, 1)] },
    { lights: [light(1140, 1990, 980, 700, -30, 1)] },
  ],
  emulsions: [
    { lights: [light(1140, -80, 760, 480, -20, 0.95), light(-60, 1980, 700, 430, 25, 0.9)] },
    { lights: [light(-60, -80, 760, 480, 20, 0.95), light(1140, 1980, 700, 430, -25, 0.9)] },
    { lights: [light(540, 2160, 1300, 380, 0, 1.1)] },
  ],
};

export const layoutCount = (id: Screen['id']) => LAYOUTS[id].length;

/** Une disposition en miniature : le cadre et la place de ses lumières. */
export function layoutIcon(id: Screen['id'], layout: number): string {
  const { sun: disc, lights = [] } = LAYOUTS[id][layout] ?? LAYOUTS[id][0];
  // Les lumières sont grossies : à cette taille, on ne verrait que leur bord.
  const spots = disc ? [{ x: disc.x, y: disc.y, rx: disc.radius, ry: disc.radius, angle: 0 }] : lights.map((spot) => ({ ...spot, rx: spot.rx * 1.35, ry: spot.ry * 1.35 }));
  const shapes = spots.map(({ x, y, rx, ry, angle = 0 }) => {
    const [cx, cy] = [Math.round(x * 1080), Math.round(y * 1920)];
    return `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" transform="rotate(${angle} ${cx} ${cy})"/>`;
  });
  return `<svg viewBox="0 0 1080 1920" fill="currentColor" aria-hidden="true">${shapes.join('')}` +
    '<rect x="40" y="40" width="1000" height="1840" fill="none" stroke="currentColor" stroke-width="80"/></svg>';
}

/** Clarté maximale de la lumière : au-delà, le texte ne se lit plus. */
const LIGHTEST = 0.76;
/** Sur la couverture, l'année est posée sur le disque : il reste plus sombre. */
const LIGHTEST_COVER = 0.7;

/** Fond et texte tirés d'une seule teinte. */
function tintedPalette(h: number, lightest: number): Palette {
  const { l: main, c } = vividest(h, lightest);
  const shade = (l: number, chroma: number) => toHex({ l, c: c * chroma, h });
  return {
    colors: [
      shade(0.18, 0.04), shade(0.28, 0.4), shade(main - 0.18, 0.95),
      shade(main, 1), shade((main + 1) / 2, 0.55), shade(0.96, 0.15),
    ],
    color: toHex({ l: 0.9, c: Math.min(c, 0.13), h }),
    glow: `${shade(0.65, 1)}bf`,
    line: WHITE_LINE,
  };
}

/** Couleurs et lumières d'un écran, selon ses réglages. */
export function themeOf(id: Screen['id'], { layout = 0, hue }: Background = {}): Theme {
  const shape = LAYOUTS[id][layout] ?? LAYOUTS[id][0];
  const palette = hue === undefined ? PALETTES[id] : tintedPalette(hue, shape.sun ? LIGHTEST_COVER : LIGHTEST);
  const { colors, ...text } = palette;
  // Sans ses nuances claires, le disque laisse l'année lisible partout. Seul
  // celui d'origine, centré derrière elle, les garde.
  const isDark = shape.sun && (layout > 0 || hue !== undefined);
  return { recipe: { ...shape, colors: isDark ? colors.slice(0, 4) : colors, contrast: shape.sun ? 1 : undefined }, ...text };
}

/** Teinte de la palette d'origine d'un écran, de 0 à 360. */
export const defaultHue = (id: Screen['id']) => Math.round(parseHex(PALETTES[id].colors[3]).h);

/** Couleur vive d'une teinte, telle qu'elle apparaît sur le fond. */
export const hueColor = (hue: number) => toHex(vividest(hue, LIGHTEST));

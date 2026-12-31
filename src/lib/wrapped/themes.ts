// Fonds et couleurs des écrans : trois variantes chacun, la première étant
// celle de la maquette d'origine. Une ou deux grandes lumières, jamais de
// motif répété, et le centre du cadre laissé sombre sous le texte.

import { parseHex, toHex } from './color';
import type { Background, Screen } from './data';
import type { Light, Recipe } from './lumiere';

export interface Theme {
  recipe: Recipe;
  /** Texte, sauf l'année de la couverture. */
  color: string;
  glow: string;
  /** Filets des listes. */
  line: string;
}

/** Positions et tailles en pixels, pour un cadre de 1080 x 1920. */
const light = (x: number, y: number, rx: number, ry: number, angle: number, power: number): Light =>
  ({ x: x / 1080, y: y / 1920, rx, ry, angle, power });

const sun = (x: number, y: number, radius: number, blur = 42, halo = 0.42) =>
  ({ x: x / 1080, y: y / 1920, radius, blur, halo });

const WHITE_LINE = 'rgb(255 255 255 / 35%)';

// Couleurs des fonds, du plus sombre au plus clair.
const RAMPS = {
  braise: ['#120f12', '#4a1414', '#c23a1d', '#f77f33', '#ffbd6b', '#ffe2b0'],
  bleu: ['#141213', '#16224f', '#2a49d8', '#5f8ff5', '#a5d4f2', '#e4eef0'],
  or: ['#151210', '#4a2a05', '#b87206', '#f0ab16', '#ffd766', '#fff3cf'],
  vert: ['#101311', '#0d3a2c', '#13805a', '#4fc98c', '#b4efc4', '#eefbe9'],
  violet: ['#121116', '#2a1a5c', '#5b3bd0', '#9a83f5', '#cfc4fb', '#f1ecff'],
  aube: ['#121214', '#1f2847', '#8a4a5c', '#ee7f45', '#ffb878', '#ffe6c8'],
  rouge: ['#120f0f', '#3f0708', '#a80f10', '#ee2b1c', '#ff7a56', '#ffc4a8'],
  turquoise: ['#101315', '#0c3a48', '#10869a', '#4fcbd0', '#b0f0e6', '#f0fdf6'],
  corail: ['#141113', '#4a1836', '#c23a6b', '#fb7d8b', '#ffc0b5', '#ffeae0'],
  rose: ['#141013', '#4d0f3a', '#c42479', '#f56aae', '#ffb9d6', '#ffe6f0'],
  orange: ['#161211', '#4a150c', '#b5330f', '#f2701c', '#ffab55', '#ffe0b8'],
};

const TEXT = {
  braise: { color: '#ffd5a8', glow: 'rgb(255 120 40 / 75%)', line: WHITE_LINE },
  bleu: { color: '#a9cdfb', glow: 'rgb(60 120 255 / 85%)', line: WHITE_LINE },
  or: { color: '#ffd873', glow: 'rgb(255 170 20 / 70%)', line: 'rgb(255 240 210 / 45%)' },
  vert: { color: '#bff3cf', glow: 'rgb(50 210 130 / 70%)', line: WHITE_LINE },
  violet: { color: '#d3c8ff', glow: 'rgb(130 95 255 / 80%)', line: WHITE_LINE },
  aube: { color: '#ffcfa3', glow: 'rgb(238 127 69 / 70%)', line: WHITE_LINE },
  rouge: { color: '#ffb8a3', glow: 'rgb(238 43 28 / 75%)', line: WHITE_LINE },
  turquoise: { color: '#b4f0ea', glow: 'rgb(40 180 200 / 75%)', line: WHITE_LINE },
  corail: { color: '#ffc6bd', glow: 'rgb(240 90 120 / 70%)', line: WHITE_LINE },
  rose: { color: '#ffc0da', glow: 'rgb(235 60 150 / 75%)', line: WHITE_LINE },
  orange: { color: '#ffc48f', glow: 'rgb(242 112 28 / 70%)', line: WHITE_LINE },
};

type Hue = keyof typeof RAMPS;

const lit = (hue: Hue, ...lights: Light[]): Theme => ({ recipe: { colors: RAMPS[hue], lights }, ...TEXT[hue] });
/** `shades` écarte les teintes les plus claires, où l'année ne se lirait plus. */
const disc = (hue: Hue, shape: Recipe['sun'], shades = 6): Theme =>
  ({ recipe: { colors: RAMPS[hue].slice(0, shades), sun: shape, contrast: 1 }, ...TEXT[hue] });

export const THEMES: Record<Screen['id'], Theme[]> = {
  couverture: [
    disc('braise', sun(540, 880, 395)),
    // Lune haute, coupée par le haut du cadre.
    disc('bleu', sun(540, 430, 470, 60, 0.4), 4),
    // Grand disque qui sort par la droite.
    disc('rose', sun(930, 860, 470, 55, 0.36), 4),
  ],
  pellicules: [
    lit('bleu', light(20, -80, 860, 520, 18, 0.98), light(1150, 1960, 640, 620, -35, 1.05), light(250, 1980, 800, 240, 0, 0.5)),
    lit('turquoise', light(540, -200, 1000, 520, 0, 1), light(1180, 1960, 560, 440, -30, 0.8)),
    lit('corail', light(-80, 1980, 900, 620, 28, 0.95), light(1140, -60, 480, 380, -25, 0.7)),
  ],
  'les-plus-utilisees': [
    lit('or', light(1140, -60, 760, 520, -22, 1), light(-60, 1930, 620, 560, 30, 0.9), light(-80, 250, 260, 400, 0, 0.3)),
    lit('orange', light(540, 2150, 1150, 460, 0, 1.05)),
    lit('rouge', light(-80, -60, 720, 560, 30, 0.85), light(1180, 1920, 760, 560, -25, 0.95)),
  ],
  appareils: [
    lit('vert', light(-60, -60, 860, 560, 24, 0.95), light(1160, 1960, 520, 420, -30, 0.8)),
    lit('aube', light(540, -190, 1050, 560, 0, 1)),
    lit('turquoise', light(1140, 1990, 980, 700, -30, 1)),
  ],
  emulsions: [
    lit('violet', light(1140, -80, 760, 480, -20, 0.95), light(-60, 1980, 700, 430, 25, 0.9)),
    lit('rose', light(-60, -80, 760, 480, 20, 0.95), light(1140, 1980, 700, 430, -25, 0.9)),
    lit('bleu', light(540, 2160, 1300, 380, 0, 1.1)),
  ],
};

/** La couleur choisie donne la lumière ; les autres nuances s'en déduisent. */
function customTheme(base: Theme, color: string): Theme {
  const { l, c, h } = parseHex(color);
  const isCover = Boolean(base.recipe.sun);
  // Bornée : trop sombre, il n'y a plus de lumière ; trop claire, plus de texte.
  const main = Math.min(isCover ? 0.7 : 0.82, Math.max(0.55, l));
  const shade = (lightness: number, chroma: number) => toHex({ l: lightness, c: c * chroma, h });
  const colors = [
    shade(0.18, 0.04), shade(0.28, 0.4), shade(main - 0.18, 0.95),
    shade(main, 1), shade((main + 1) / 2, 0.55), shade(0.96, 0.15),
  ];
  return {
    // Sur la couverture, l'année est posée sur le disque : pas de nuance claire.
    recipe: { ...base.recipe, colors: isCover ? colors.slice(0, 4) : colors },
    color: toHex({ l: 0.9, c: Math.min(c, 0.13), h }),
    glow: `${shade(0.65, 1)}bf`,
    line: WHITE_LINE,
  };
}

/** Couleurs et lumières d'un écran, selon le fond choisi. */
export function themeOf(id: Screen['id'], { variant = 0, color }: Background = {}): Theme {
  const base = THEMES[id][variant] ?? THEMES[id][0];
  return color && /^#[0-9a-f]{6}$/i.test(color) ? customTheme(base, color) : base;
}

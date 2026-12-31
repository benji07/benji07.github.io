// Dessine un écran du wrapped dans un canvas de 1080 px de large.
// Les mesures (px) sont celles de la maquette d'origine.

import type { Brand, Row, Screen } from './data';
import { presets, renderLumiere, type PresetName, type Recipe } from './lumiere';

export const FORMATS = {
  story: { width: 1080, height: 1920 },
  publication: { width: 1080, height: 1350 },
} as const;

export type Format = keyof typeof FORMATS;

/** Archivo à sa largeur maximale, déclarée dans la page. */
const FAMILY = '"Archivo Wide"';
const BOLD = 800;
const MEDIUM = 500;
/** Interlettrage des titres, en fraction du corps. Les listes n'en ont pas. */
const TRACKING = -0.035;
const W = 1080;
const MARGIN = 100;

const THEMES: Record<Screen['id'], { preset: PresetName; color: string; glow: string; line?: string }> = {
  couverture: { preset: 'soleil', color: '#ffd5a8', glow: 'rgb(255 120 40 / 75%)' },
  pellicules: { preset: 'bleu', color: '#a9cdfb', glow: 'rgb(60 120 255 / 85%)' },
  'les-plus-utilisees': { preset: 'or', color: '#ffd873', glow: 'rgb(255 170 20 / 70%)', line: 'rgb(255 240 210 / 45%)' },
  appareils: { preset: 'vert', color: '#bff3cf', glow: 'rgb(50 210 130 / 70%)', line: 'rgb(255 255 255 / 35%)' },
  emulsions: { preset: 'violet', color: '#d3c8ff', glow: 'rgb(130 95 255 / 80%)' },
};

/** Charge les graisses utilisées, pour les caractères de ces textes. */
export async function loadFonts(text: string): Promise<void> {
  await Promise.all([BOLD, MEDIUM].map((weight) => document.fonts.load(`${weight} 100px ${FAMILY}`, text)));
}

const newCanvas = (width: number, height: number) => Object.assign(document.createElement('canvas'), { width, height });

/* ---------- texte ---------- */

type Ctx = CanvasRenderingContext2D;

const setFont = (ctx: Ctx, size: number, weight: number) => {
  ctx.font = `${weight} ${size}px ${FAMILY}, sans-serif`;
};

// Interlettrage à la main : `ctx.letterSpacing` manque à plusieurs navigateurs.
// Mesurer le début du texte plutôt que chaque lettre garde le crénage.
function layout(ctx: Ctx, text: string, spacing: number) {
  const chars = [...text];
  let start = '';
  const glyphs = chars.map((char, i) => {
    const x = ctx.measureText(start + char).width - ctx.measureText(char).width + i * spacing;
    start += char;
    return { char, x };
  });
  return { glyphs, width: ctx.measureText(text).width + chars.length * spacing };
}

function widthOf(ctx: Ctx, text: string, size: number, weight: number, tracking = 0): number {
  setFont(ctx, size, weight);
  return layout(ctx, text, tracking * size).width;
}

interface TextStyle {
  size: number;
  weight?: number;
  tracking?: number;
  align?: 'left' | 'center' | 'right';
  /** Au-delà de cette largeur, le corps est réduit. */
  maxWidth?: number;
}

/** Écrit une ligne centrée en hauteur sur `middle`. */
function write(ctx: Ctx, text: string, x: number, middle: number, style: TextStyle): void {
  const { weight = BOLD, tracking = TRACKING, align = 'left', maxWidth = Infinity } = style;
  const size = style.size * Math.min(1, maxWidth / widthOf(ctx, text, style.size, weight, tracking));
  setFont(ctx, size, weight);
  const { glyphs, width } = layout(ctx, text, tracking * size);
  const left = align === 'center' ? x - width / 2 : align === 'right' ? x - width : x;
  // Archivo : 0,878 au-dessus de la ligne de base, 0,21 au-dessous.
  const baseline = middle + ((0.878 - 0.21) / 2) * size;
  for (const glyph of glyphs) ctx.fillText(glyph.char, left + glyph.x, baseline);
}

/* ---------- écrans ---------- */

interface Frame {
  ctx: Ctx;
  height: number;
  format: Format;
  theme: (typeof THEMES)[Screen['id']];
}

/**
 * Dessine du texte puis le pose avec un halo. Passer par un calque évite que
 * les halos de deux lettres voisines s'additionnent.
 */
function glowing({ ctx, height, theme }: Frame, blur: number, draw: (layer: Ctx) => void): void {
  const layer = newCanvas(W, height);
  const layerCtx = layer.getContext('2d')!;
  layerCtx.fillStyle = theme.color;
  draw(layerCtx);
  ctx.save();
  ctx.shadowColor = theme.glow;
  ctx.shadowBlur = blur;
  ctx.drawImage(layer, 0, 0);
  ctx.restore();
}

function drawCover(frame: Frame, year: number): void {
  const story = frame.format === 'story';
  frame.ctx.fillStyle = '#fff3df';
  write(frame.ctx, String(year), W / 2, story ? 888 : 588, { size: 300, align: 'center', maxWidth: 920 });
  glowing(frame, 12, (ctx) => write(ctx, 'en argentique', W / 2, story ? 1483 : 1183, { size: 84, align: 'center' }));
}

function drawTotal(frame: Frame, total: number, ongoing: number): void {
  const top = frame.format === 'story' ? 560 : 260;
  glowing(frame, 88, (ctx) => write(ctx, String(total), W / 2, top + 295, { size: 620, align: 'center', maxWidth: 940 }));
  glowing(frame, 14, (ctx) =>
    write(ctx, total > 1 ? 'pellicules' : 'pellicule', W / 2, top + 683, { size: 104, align: 'center' }));
  if (ongoing > 0) {
    glowing(frame, 10, (ctx) => write(ctx, `dont ${ongoing} en cours`, W / 2, top + 797, { size: 52, align: 'center' }));
  }
}

/** Un titre puis des lignes « nom, nombre » entre des filets. */
function drawList(frame: Frame, title: string, rows: Row[]): void {
  const { ctx, height, format, theme } = frame;
  const story = format === 'story';
  const many = rows.length > 5;
  const rowHeight = many ? (story ? 150 : 145) : 190;
  const headHeight = many && !story ? 135 : 180;
  const top = Math.round(height * 0.49 - (headHeight + rows.length * rowHeight) / 2);
  const listTop = top + headHeight;
  const width = W - 2 * MARGIN;

  // Un seul corps pour tous les noms : celui qui laisse tenir le plus long.
  const countSize = many ? 64 : 58;
  const countWidth = Math.max(...rows.map((row) => widthOf(ctx, String(row.count), countSize, MEDIUM)));
  const nameWidth = width - countWidth - 36;
  const longest = Math.max(...rows.map((row) => widthOf(ctx, row.name, 100, BOLD)));
  const nameSize = Math.max(56, Math.min(many ? 92 : 86, (100 * nameWidth) / longest));

  glowing(frame, 10, (layer) => write(layer, title, W / 2, top + 30, { size: 58, align: 'center' }));
  glowing(frame, 16, (layer) => {
    rows.forEach((row, i) => {
      const middle = listTop + (i + 0.5) * rowHeight + 1;
      write(layer, row.name, MARGIN, middle, { size: nameSize, tracking: 0, maxWidth: nameWidth });
      write(layer, String(row.count), W - MARGIN, middle, { size: countSize, weight: MEDIUM, tracking: 0, align: 'right' });
    });
  });
  ctx.fillStyle = theme.line!;
  for (let i = 0; i <= rows.length; i++) ctx.fillRect(MARGIN, listTop + i * rowHeight, width, 2);
}

function drawEmulsions(frame: Frame, total: number, brands: Brand[]): void {
  const { ctx, format } = frame;
  const story = format === 'story';
  const word = total > 1 ? 'émulsions' : 'émulsion';

  if (story) {
    glowing(frame, 35, (layer) => write(layer, String(total), W / 2, 293, { size: 250, align: 'center' }));
    glowing(frame, 12, (layer) => write(layer, word, W / 2, 468, { size: 84, align: 'center' }));
  } else {
    // Nombre et mot sur la même ligne de base.
    const numberWidth = widthOf(ctx, String(total), 190, BOLD, TRACKING);
    const wordWidth = widthOf(ctx, word, 96, BOLD, TRACKING);
    const left = (W - numberWidth - 26 - wordWidth) / 2;
    glowing(frame, 28, (layer) => write(layer, String(total), left, 167, { size: 190 }));
    glowing(frame, 13, (layer) => write(layer, word, left + numberWidth + 26, 198, { size: 96 }));
  }

  // Corps, hauteurs de ligne et écart entre deux marques, à l'échelle 1.
  const m = story
    ? { top: 570, bottom: 1690, title: 50, titleLine: 62, film: 40, filmLine: 51, gap: 20 }
    : { top: 300, bottom: 1310, title: 46, titleLine: 56, film: 37, filmLine: 46, gap: 16 };

  // Les marques se lisent de haut en bas, puis dans la seconde colonne : la
  // coupure retenue est celle qui donne les colonnes les plus courtes.
  const heightOf = (list: Brand[]) =>
    list.reduce((height, brand) => height + m.titleLine + brand.films.length * m.filmLine + m.gap, 0);
  const tallest = (cut: number) => Math.max(heightOf(brands.slice(0, cut)), heightOf(brands.slice(cut)));
  let cut = brands.length;
  for (let i = brands.length - 1; i > 0; i--) if (tallest(i) <= tallest(cut)) cut = i;
  const columns = brands.length === 1 ? [brands] : [brands.slice(0, cut), brands.slice(cut)];

  // Agrandit une liste courte, réduit une liste longue, sans déborder.
  const gutter = 48;
  const widths = columns.map((list) =>
    Math.max(
      ...list.map((brand) => widthOf(ctx, brand.name, m.title, BOLD)),
      ...list.flatMap((brand) => brand.films.map((film) => widthOf(ctx, film, m.film, MEDIUM))),
    ));
  const room = W - MARGIN - 60 - gutter * (columns.length - 1);
  const scale = Math.min(
    1.35,
    room / widths.reduce((total, width) => total + width, 0),
    ...columns.map((list) => (m.bottom - m.top) / heightOf(list)),
  );

  const align = columns.length === 1 ? 'center' : 'left';
  let lefts = [W / 2];
  if (columns.length === 2) {
    // La seconde colonne part du milieu, décalée si l'une des deux est large.
    const nearest = MARGIN + widths[0] * scale + gutter;
    const farthest = W - 60 - widths[1] * scale;
    lefts = [MARGIN, Math.max(nearest, Math.min(W / 2, farthest))];
  }

  glowing(frame, 12, (layer) => {
    columns.forEach((list, i) => {
      let y = m.top;
      for (const brand of list) {
        write(layer, brand.name, lefts[i], y + (m.titleLine * scale) / 2, { size: m.title * scale, tracking: 0, align });
        y += m.titleLine * scale;
        for (const film of brand.films) {
          write(layer, film, lefts[i], y + (m.filmLine * scale) / 2, { size: m.film * scale, weight: MEDIUM, tracking: 0, align });
          y += m.filmLine * scale;
        }
        y += m.gap * scale;
      }
    });
  });
}

/* ---------- fond ---------- */

// Les fonds ne dépendent que du format : chacun n'est calculé qu'une fois.
const backgrounds = new Map<string, HTMLCanvasElement>();

function background(preset: PresetName, format: Format): HTMLCanvasElement {
  const key = `${preset}-${format}`;
  let canvas = backgrounds.get(key);
  if (!canvas) {
    const { width, height } = FORMATS[format];
    canvas = newCanvas(width, height);
    const recipe: Recipe = { ...presets[preset] };
    // Le soleil reste derrière l'année.
    if (recipe.sun && format === 'publication') recipe.sun = { ...recipe.sun, y: 580 / height };
    renderLumiere(canvas, recipe);
    backgrounds.set(key, canvas);
  }
  return canvas;
}

/** Dessine l'écran et renvoie le JPEG à publier. */
export function drawScreen(screen: Screen, format: Format): Promise<Blob> {
  const { width, height } = FORMATS[format];
  const theme = THEMES[screen.id];
  const canvas = newCanvas(width, height);
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(background(theme.preset, format), 0, 0);
  const frame: Frame = { ctx, height, format, theme };

  switch (screen.id) {
    case 'couverture':
      drawCover(frame, screen.year);
      break;
    case 'pellicules':
      drawTotal(frame, screen.total, screen.ongoing);
      break;
    case 'les-plus-utilisees':
      drawList(frame, 'Les plus utilisées', screen.rows);
      break;
    case 'appareils':
      drawList(frame, 'Appareils les plus utilisés', screen.rows);
      break;
    case 'emulsions':
      drawEmulsions(frame, screen.total, screen.brands);
      break;
  }

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Image refusée'))), 'image/jpeg', 0.94);
  });
}

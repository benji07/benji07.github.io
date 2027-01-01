// Dessine un écran du wrapped dans un canvas de 1080 px de large.
// Les mesures (px) sont celles de la maquette d'origine.

import type { Background, Brand, Row, Screen } from './data';
import { renderLumiere } from './lumiere';
import type { Texts } from './texts';
import { themeOf, type Theme } from './themes';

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
  theme: Theme;
  texts: Texts;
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
  glowing(frame, 12, (ctx) => write(ctx, frame.texts.onFilm, W / 2, story ? 1483 : 1183, { size: 84, align: 'center' }));
}

function drawTotal(frame: Frame, total: number, ongoing: number): void {
  const top = frame.format === 'story' ? 560 : 260;
  glowing(frame, 88, (ctx) => write(ctx, String(total), W / 2, top + 295, { size: 620, align: 'center', maxWidth: 940 }));
  glowing(frame, 14, (ctx) =>
    write(ctx, frame.texts.rolls(total), W / 2, top + 683, { size: 104, align: 'center' }));
  if (ongoing > 0) {
    glowing(frame, 10, (ctx) => write(ctx, frame.texts.stillOngoing(ongoing), W / 2, top + 797, { size: 52, align: 'center' }));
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
  ctx.fillStyle = theme.line;
  for (let i = 0; i <= rows.length; i++) ctx.fillRect(MARGIN, listTop + i * rowHeight, width, 2);
}

/** Coupe une liste en `count` suites, celles dont le coût est le plus bas. */
function split<T>(list: T[], count: number, cost: (parts: T[][]) => number): T[][] {
  if (count === 1) return [list];
  let best: T[][] = [];
  for (let i = 1; i <= list.length - count + 1; i++) {
    const parts = [list.slice(0, i), ...split(list.slice(i), count - 1, cost)];
    if (!best.length || cost(parts) < cost(best)) best = parts;
  }
  return best;
}

function drawEmulsions(frame: Frame, total: number, brands: Brand[]): void {
  const { ctx, format } = frame;
  const story = format === 'story';
  const word = frame.texts.emulsions(total);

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

  const heightOf = (list: Brand[]) =>
    list.reduce((height, brand) => height + m.titleLine + brand.films.length * m.filmLine + m.gap, 0);
  const widthOfColumn = (list: Brand[]) =>
    Math.max(
      ...list.map((brand) => widthOf(ctx, brand.name, m.title, BOLD)),
      ...list.flatMap((brand) => brand.films.map((film) => widthOf(ctx, film, m.film, MEDIUM))),
    );
  const right = W - 60;

  // Les marques se lisent de haut en bas, puis dans la colonne suivante : la
  // répartition retenue est celle qui donne les colonnes les plus courtes.
  // L'échelle agrandit une liste courte et réduit une liste longue.
  const arrange = (count: number) => {
    const columns = split(brands, count, (lists) => Math.max(...lists.map(heightOf)));
    const widths = columns.map(widthOfColumn);
    const left = count > 2 ? 60 : MARGIN;
    const gutter = count > 2 ? 36 : 48;
    const room = right - left - gutter * (count - 1);
    const scale = Math.min(
      1.35,
      room / widths.reduce((total, width) => total + width, 0),
      ...columns.map((list) => (m.bottom - m.top) / heightOf(list)),
    );
    return { columns, widths, left, gutter, scale };
  };

  // Une troisième colonne seulement si le texte y gagne nettement en taille.
  let arrangement = arrange(Math.min(2, brands.length));
  if (brands.length > 2) {
    const three = arrange(3);
    if (three.scale > arrangement.scale * 1.1) arrangement = three;
  }
  const { columns, widths, left, gutter, scale } = arrangement;

  const align = columns.length === 1 ? 'center' : 'left';
  let lefts = [W / 2];
  if (columns.length === 2) {
    // La seconde colonne part du milieu, décalée si l'une des deux est large.
    const nearest = left + widths[0] * scale + gutter;
    const farthest = right - widths[1] * scale;
    lefts = [left, Math.max(nearest, Math.min(W / 2, farthest))];
  } else if (columns.length === 3) {
    // Même espace entre les trois colonnes.
    const [first, second, third] = widths.map((width) => width * scale);
    const space = (right - left - first - second - third) / 2;
    lefts = [left, left + first + space, right - third];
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

// Le dernier fond de chaque écran est gardé : la saisie ne change que le texte.
const backgrounds = new Map<Screen['id'], { key: string; canvas: HTMLCanvasElement }>();

function background(id: Screen['id'], theme: Theme, format: Format): HTMLCanvasElement {
  const key = JSON.stringify([format, theme.recipe]);
  const known = backgrounds.get(id);
  if (known?.key === key) return known.canvas;
  const { width, height } = FORMATS[format];
  const canvas = newCanvas(width, height);
  const { sun } = theme.recipe;
  // En publication, l'année remonte de 300 px : le disque la suit.
  const recipe = sun && format === 'publication'
    ? { ...theme.recipe, sun: { ...sun, y: (sun.y * FORMATS.story.height - 300) / height } }
    : theme.recipe;
  renderLumiere(canvas, recipe);
  backgrounds.set(id, { key, canvas });
  return canvas;
}

/** Dessine l'écran sur l'un de ses fonds et renvoie le JPEG à publier. */
export function drawScreen(screen: Screen, format: Format, texts: Texts, choice?: Background): Promise<Blob> {
  const { width, height } = FORMATS[format];
  const theme = themeOf(screen.id, choice);
  const canvas = newCanvas(width, height);
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(background(screen.id, theme, format), 0, 0);
  const frame: Frame = { ctx, height, format, theme, texts };

  switch (screen.id) {
    case 'couverture':
      drawCover(frame, screen.year);
      break;
    case 'pellicules':
      drawTotal(frame, screen.total, screen.ongoing);
      break;
    case 'les-plus-utilisees':
      drawList(frame, texts.topFilms, screen.rows);
      break;
    case 'appareils':
      drawList(frame, texts.topCameras, screen.rows);
      break;
    case 'emulsions':
      drawEmulsions(frame, screen.total, screen.brands);
      break;
  }

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Image refusée'))), 'image/jpeg', 0.94);
  });
}

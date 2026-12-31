// Nuances d'une couleur libre, calculées en OKLCH : à clarté égale, un jaune
// et un bleu y paraissent aussi lumineux l'un que l'autre.

export interface Oklch {
  /** Clarté, 0 à 1. */
  l: number;
  /** Saturation, 0 à 0,32 environ. */
  c: number;
  /** Teinte, en degrés. */
  h: number;
}

const toLinear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const toGamma = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);

export function parseHex(hex: string): Oklch {
  const [r, g, b] = [1, 3, 5].map((k) => toLinear(parseInt(hex.slice(k, k + 2), 16) / 255));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return { l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, c: Math.hypot(A, B), h: ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360 };
}

function toRgb({ l, c, h }: Oklch): number[] {
  const A = c * Math.cos((h * Math.PI) / 180);
  const B = c * Math.sin((h * Math.PI) / 180);
  const L = (l + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const M = (l - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const S = (l - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return [
    4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S,
    -1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S,
    -0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S,
  ];
}

const fits = (color: Oklch) => toRgb(color).every((v) => v > -0.0005 && v < 1.0005);

/** La couleur la plus vive de cette teinte, entre deux clartés. */
export function vividest(h: number, lightest: number): Oklch {
  let best: Oklch = { l: lightest, c: 0, h };
  for (let l = 0.58; l <= lightest + 0.001; l += 0.02) {
    while (fits({ l, c: best.c + 0.004, h })) best = { l, c: best.c + 0.004, h };
  }
  return best;
}

/** Au format #rrggbb ; une couleur trop vive pour l'écran est désaturée. */
export function toHex(color: Oklch): string {
  let { c } = color;
  while (c > 0 && !fits({ ...color, c })) c = Math.max(0, c - 0.004);
  return `#${toRgb({ ...color, c })
    .map((v) => Math.round(toGamma(Math.min(1, Math.max(0, v))) * 255).toString(16).padStart(2, '0'))
    .join('')}`;
}

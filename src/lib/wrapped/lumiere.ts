/**
 * Fonds « Lumière » : sombres, une ou deux grandes lumières floues, grain
 * argentique. Dessinés en WebGL2, sans dépendance.
 *
 * Les positions sont des fractions du cadre (0 à 1, et au-delà pour en sortir).
 * Les tailles sont en pixels, pour un cadre de 1080 x 1920.
 */

/** Une lumière floue. `angle` en degrés. */
export interface Light {
  x: number;
  y: number;
  rx: number;
  ry: number;
  angle?: number;
  power: number;
}

/** Un disque net au bord flou, avec son halo : le soleil de la couverture. */
export interface Sun {
  x: number;
  y: number;
  radius: number;
  /** Largeur du flou au bord du disque. */
  blur: number;
  /** Force du halo, 0 à 1. */
  halo: number;
}

export interface Recipe {
  /** Du plus sombre au plus clair, #rrggbb, 2 à 8 couleurs. */
  colors: string[];
  /** 4 lumières au maximum. */
  lights?: Light[];
  sun?: Sun;
  /** Plus haut = plus de noir. 1.75 pour les lumières, 1 pour le soleil. */
  contrast?: number;
}

export interface Options {
  width?: number;
  height?: number;
  /** 0 = aucun grain, 1 = grain d'origine. */
  grain?: number;
  /** 0 = ellipses parfaites, 1 = déformation d'origine. */
  warp?: number;
  /** Change la forme des lumières et le tirage du grain. 0 = forme d'origine. */
  seed?: number;
}

const L = (x: number, y: number, rx: number, ry: number, angle: number, power: number): Light =>
  ({ x: x / 1080, y: y / 1920, rx, ry, angle, power });

export const presets = {
  soleil: {
    colors: ["#120f12", "#4a1414", "#c23a1d", "#f77f33", "#ffbd6b", "#ffe2b0"],
    sun: { x: 0.5, y: 880 / 1920, radius: 395, blur: 42, halo: 0.42 },
    contrast: 1,
  },
  bleu: {
    colors: ["#141213", "#16224f", "#2a49d8", "#5f8ff5", "#a5d4f2", "#e4eef0"],
    lights: [L(20, -80, 860, 520, 18, 0.98), L(1150, 1960, 640, 620, -35, 1.05), L(250, 1980, 800, 240, 0, 0.5)],
  },
  or: {
    colors: ["#151210", "#4a2a05", "#b87206", "#f0ab16", "#ffd766", "#fff3cf"],
    lights: [L(1140, -60, 760, 520, -22, 1), L(-60, 1930, 620, 560, 30, 0.9), L(-80, 250, 260, 400, 0, 0.3)],
  },
  vert: {
    colors: ["#101311", "#0d3a2c", "#13805a", "#4fc98c", "#b4efc4", "#eefbe9"],
    lights: [L(-60, -60, 860, 560, 24, 0.95), L(1160, 1960, 520, 420, -30, 0.8)],
  },
  violet: {
    colors: ["#121116", "#2a1a5c", "#5b3bd0", "#9a83f5", "#cfc4fb", "#f1ecff"],
    lights: [L(1140, -80, 760, 480, -20, 0.95), L(-60, 1980, 700, 430, 25, 0.9)],
  },
} satisfies Record<string, Recipe>;

export type PresetName = keyof typeof presets;

type Wave = [amplitude: number, fx: number, fy: number, phase: number];

/** Déformation d'origine, relevée dans le script Python (graine 5). */
const WAVES: Wave[] = [
  [20, 0.000651084, 0.0036467, 1.2982], [20, 0.00261994, -0.00148034, 3.8418],
  [20, 0.000298284, -0.00304924, 1.8639], [20, 0.000866272, 0.00209606, 4.6374],
  [20, -0.00224587, 0.000871532, 5.526], [8, -0.000947906, 0.00625216, 1.8594],
  [8, -0.00483102, -0.00504635, 3.7676], [8, -0.000571184, 0.00577724, 1.5925],
  [8, -0.00245053, 0.00463544, 1.04], [8, 0.00828412, -0.00193706, 1.1832],
];

function wavesFor(seed: number, warp: number): Wave[] {
  let waves = WAVES;
  if (seed) {
    let s = seed >>> 0;
    const rnd = () => { // mulberry32
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    waves = WAVES.map(([a], i) => {
      const dir = rnd() * Math.PI * 2;
      const f = ((i < 5 ? 1 : 2.2) * (0.7 + 0.6 * rnd())) / 330;
      return [a, Math.cos(dir) * f, Math.sin(dir) * f, rnd() * Math.PI * 2];
    });
  }
  return waves.map(([a, x, y, p]) => [a * warp, x, y, p]);
}

const hex = (h: string) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16));

function resolve(recipe: PresetName | Recipe, o: Options) {
  const r: Recipe = typeof recipe === "string" ? presets[recipe] : recipe;
  if (!r) throw new Error(`Fond inconnu : ${String(recipe)}`);
  if (r.colors.length < 2 || r.colors.length > 8) throw new Error("Il faut 2 à 8 couleurs");
  if (r.colors.some((c) => !/^#[0-9a-f]{6}$/i.test(c))) throw new Error("Couleurs attendues au format #rrggbb");
  if ((r.lights?.length ?? 0) > 4) throw new Error("4 lumières au maximum");
  const { width = 1080, height = 1920, grain = 1, warp = 1, seed = 0 } = o;
  // Même surface = même taille de lumière, quel que soit le format. Le soleil,
  // lui, suit la largeur : il garde sa taille derrière l'année.
  const scale = r.sun ? width / 1080 : Math.sqrt((width * height) / (1080 * 1920));
  return {
    width, height, grain, seed, scale,
    colors: r.colors.map(hex),
    lights: r.lights ?? [],
    sun: r.sun,
    contrast: r.contrast ?? 1.75,
    waves: wavesFor(seed, warp),
  };
}

const VERT = `#version 300 es
void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,0.,1.);}`;

const FRAG = `#version 300 es
precision highp float;
precision highp int;
uniform vec2 size;
uniform float scale, contrast, grain;
uniform uint seed;
uniform vec4 waves[10];
uniform int nLights, nColors;
uniform vec4 place[4];   // x, y, rx, ry
uniform vec2 turn[4];    // angle, puissance
uniform vec3 colors[8];
uniform vec4 sun;        // x, y, rayon, flou
uniform float halo;      // < 0 : pas de soleil
out vec4 color;

uvec3 pcg(uvec3 v){
  v=v*1664525u+1013904223u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y;
  v^=v>>16u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; return v;
}
float gauss(ivec2 p){
  vec3 u=vec3(pcg(uvec3(p+1,seed)))/4294967296.;
  return sqrt(-2.*log(max(u.x,1e-7)))*cos(6.2831853*u.y);
}
void main(){
  ivec2 px=ivec2(gl_FragCoord.x,size.y-gl_FragCoord.y);
  vec2 p=vec2(px)/scale, box=size/scale;
  float I=0.;
  if(halo>=0.){
    vec2 q=p-sun.xy*box; float d=length(q);
    float disc=1./(1.+exp((d-sun.z)/sun.w));
    I=disc*(.62+.38*clamp((q.y+400.)/800.,0.,1.))+halo*exp(-pow(d/640.,2.))*(1.-disc);
  }
  float w=0.;
  for(int i=0;i<10;i++) w+=waves[i].x*sin(dot(p,waves[i].yz)+waves[i].w);
  for(int i=0;i<nLights;i++){
    vec2 q=p+w-place[i].xy*box; float c=cos(turn[i].x), s=sin(turn[i].x);
    vec2 e=vec2(q.x*c+q.y*s,q.y*c-q.x*s)/place[i].zw;
    I+=turn[i].y*exp(-pow(dot(e,e)+1e-9,.8));
  }
  I=pow(clamp(I,0.,1.),contrast);
  float t=I*float(nColors-1); int k=min(int(t),nColors-2);
  vec3 c=mix(colors[k],colors[k+1],t-float(k));
  float g=(gauss(px)+.5*gauss(px-ivec2(0,1))+.5*gauss(px-ivec2(1,0)))/1.22;
  c+=grain*g*(5.+8.*clamp(I*2.,0.,1.));
  color=vec4(clamp(c/255.,0.,1.),1.);
}`;

let shared: { gl: WebGL2RenderingContext; program: WebGLProgram } | undefined;

/** Un seul contexte WebGL pour toute la page : les navigateurs en limitent le nombre. */
function context() {
  if (shared && !shared.gl.isContextLost()) return shared;
  const gl = document.createElement("canvas").getContext("webgl2", { preserveDrawingBuffer: true });
  if (!gl) throw new Error("WebGL2 indisponible");
  const program = gl.createProgram()!;
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    gl.attachShader(program, s);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(program) || "Shader refusé");
  }
  gl.useProgram(program);
  return (shared = { gl, program });
}

/**
 * Dessine le fond dans un canvas. Sans `width` ni `height`, garde la taille du canvas.
 */
export function renderLumiere(canvas: HTMLCanvasElement, recipe: PresetName | Recipe, options: Options = {}): void {
  const r = resolve(recipe, { ...options, width: options.width ?? canvas.width, height: options.height ?? canvas.height });
  const { gl, program } = context();
  gl.canvas.width = canvas.width = r.width;
  gl.canvas.height = canvas.height = r.height;
  gl.viewport(0, 0, r.width, r.height);
  const u = (n: string) => gl.getUniformLocation(program, n);
  gl.uniform2f(u("size"), r.width, r.height);
  gl.uniform1f(u("scale"), r.scale);
  gl.uniform1f(u("contrast"), r.contrast);
  gl.uniform1f(u("grain"), r.grain);
  gl.uniform1ui(u("seed"), r.seed);
  gl.uniform4fv(u("waves"), r.waves.flat());
  gl.uniform1i(u("nColors"), r.colors.length);
  gl.uniform3fv(u("colors"), r.colors.flat());
  gl.uniform1i(u("nLights"), r.lights.length);
  if (r.lights.length) {
    gl.uniform4fv(u("place"), r.lights.flatMap((l) => [l.x, l.y, l.rx, l.ry]));
    gl.uniform2fv(u("turn"), r.lights.flatMap((l) => [((l.angle ?? 0) * Math.PI) / 180, l.power]));
  }
  gl.uniform1f(u("halo"), r.sun ? r.sun.halo : -1);
  if (r.sun) gl.uniform4f(u("sun"), r.sun.x, r.sun.y, r.sun.radius, r.sun.blur);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  canvas.getContext("2d")!.drawImage(gl.canvas, 0, 0);
}

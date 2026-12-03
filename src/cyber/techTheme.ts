/**
 * 科技版（cyber）整套配色：青色（主色）、洋紅（干擾／警示）、深海軍藍（底）、近白（高光）。
 *
 * 跟 editorial 的 fireTheme.ts 一樣：顏色是 0..1 的 RGB，在 shader 建立時直接寫進字串。
 * - 全頁特效層（techBurn.ts、eyeBeam.ts）不做色彩空間轉換 → 數值就是畫面上的 sRGB 顏色
 * - 人像（shaders.ts）會經過 ACES tone mapping → 寫的是「線性值」，看起來會比數字亮
 */
type Rgb = [number, number, number]

type TechPalette = {
  // ── 全頁特效層（sRGB 直接輸出） ──
  /** 主青色、深青、洋紅、近白、深底色 */
  cyan: Rgb
  cyanDeep: Rgb
  magenta: Rgb
  white: Rgb
  navy: Rgb
  /** 掃描區（崩解外圈）的半透明底色 */
  scanFilm: Rgb
  // ── 人像（線性值，會經過 tone mapping） ──
  /** HUD 虹膜：底色漸層（內 → 外）、線條、掃描扇形 */
  irisInner: Rgb
  irisOuter: Rgb
  irisLine: Rgb
  irisSweep: Rgb
  /** 眼周電路紋 */
  circuit: Rgb
  /** 輪廓光、掃描光帶 */
  rimLight: Rgb
  scanBand: Rgb
  /** 全像氣場：內 → 外 */
  auraInner: Rgb
  auraMid: Rgb
  auraOuter: Rgb
  /** 頭髮全像染色：暗部、亮部、掃描光澤 */
  hairDark: Rgb
  hairLight: Rgb
  hairSheen: Rgb
}

const PALETTE: TechPalette = {
  cyan: [0.0, 0.9, 1.0],
  cyanDeep: [0.0, 0.42, 0.72],
  magenta: [1.0, 0.17, 0.84],
  white: [0.9, 1.0, 1.0],
  navy: [0.02, 0.04, 0.09],
  scanFilm: [0.02, 0.08, 0.16],

  irisInner: [0.0, 0.35, 0.75],
  irisOuter: [0.0, 0.03, 0.1],
  irisLine: [0.2, 1.4, 2.2],
  irisSweep: [0.0, 0.6, 1.2],
  circuit: [0.0, 0.85, 1.6],
  rimLight: [0.0, 0.7, 1.4],
  scanBand: [0.0, 0.5, 1.0],
  auraInner: [0.2, 1.2, 2.0],
  auraMid: [0.0, 0.3, 0.7],
  auraOuter: [0.6, 0.02, 0.5],
  hairDark: [0.0, 0.02, 0.06],
  hairLight: [0.0, 0.35, 0.7],
  hairSheen: [0.3, 1.2, 2.0],
}

const glsl = (v: Rgb) => `vec3(${v.map((n) => n.toFixed(3)).join(', ')})`

/** 給 shader 字串內嵌用的 GLSL 常值 */
export const TECH = Object.fromEntries(Object.entries(PALETTE).map(([k, v]) => [k, glsl(v)])) as Record<
  keyof TechPalette,
  string
>

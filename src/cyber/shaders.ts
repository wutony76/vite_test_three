import { TECH } from './techTheme'

/**
 * 科技版人像 shader（交給 EditorialPortrait 的第二個參數）。
 * uniform 名稱、意義都跟 editorial/shaders.ts 一樣（uPower、uSmirk、uCharge、uSpin…），
 * 只換「畫出來的樣子」：
 * - 寫輪眼 → HUD 準星虹膜（分段旋轉環、雷達掃描扇形、十字刻度）
 * - 黑紫血管紋 → 從眼睛往外長的電路走線，有光點往外流
 * - 黑焰氣場 → 全像投影場（掃描線、方格、洋紅外緣）
 * - 頭髮染紫 → 全像青色＋往下掃的光帶，臉上多一層掃描線與偶發的橫向訊號干擾
 */

const NOISE = /* glsl */ `
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
`

/**
 * 底圖。結構同 editorial：先算位移（壞笑、眉毛、頭髮、訊號干擾）→ 反向取樣 → 發動效果疊色。
 */
export const techBaseFragment = /* glsl */ `
uniform sampler2D uMap;
uniform sampler2D uSil;
uniform float uMaskPad;
uniform float uSmirk;
uniform float uPower;
uniform float uTime;
uniform vec2 uTexSize;
uniform vec2 uCornerL;
uniform vec2 uCornerR;
uniform vec2 uEyeL;
uniform vec2 uEyeR;
uniform vec2 uBrowInL;
uniform vec2 uBrowInR;
uniform vec2 uBrowOutL;
uniform vec2 uBrowOutR;
varying vec2 vUv;

${NOISE}

vec2 pointShift(vec2 px, vec2 at, vec2 radius, vec2 move) {
  vec2 d = (px - at) / radius;
  return move * exp(-dot(d, d) * 1.6);
}

/**
 * 電路走線：把眼睛周圍切成 7px 方格，
 * - 某些「列」整列畫水平線、某些「行」整行畫垂直線（hash 決定），線段長短再用方格 hash 斷開
 * - 少數方格畫一顆方形節點（焊點）
 * 只保留眼眶外、半徑 start..reach 之間（reach 隨發動強度長出去）。
 * 回傳 x = 線條遮罩、y = 往外流的光點（0..1）。
 */
vec2 circuit(vec2 px, vec2 eye, float power) {
  vec2 d = px - eye;
  d.y *= 1.7;
  float r = length(d);
  float start = 44.0;
  float reach = start + power * 95.0;
  if (r < start || r > reach) return vec2(0.0);
  const float G = 7.0;
  vec2 cell = floor(px / G);
  vec2 f = fract(px / G) - 0.5;
  // 整列／整行的開關：約 1/3 的列有水平線、1/3 的行有垂直線
  float rowOn = step(hash(vec2(cell.y, 3.7)), 0.33) * step(0.3, hash(cell + 11.0));
  float colOn = step(hash(vec2(cell.x, 9.1)), 0.33) * step(0.3, hash(cell + 23.0));
  float w = 0.11;
  float line = max(rowOn * step(abs(f.y), w), colOn * step(abs(f.x), w));
  // 焊點：方形，比線粗
  float node = step(0.93, hash(cell + 5.0)) * step(max(abs(f.x), abs(f.y)), 0.28);
  float t = (r - start) / max(reach - start, 1.0);
  float alive = 1.0 - smoothstep(0.75, 1.0, t);
  float mask = max(line, node) * alive * smoothstep(start, start + 5.0, r);
  // 光點：沿半徑往外跑的亮段（每 40px 一段）
  float pulse = step(0.82, fract(r / 40.0 - uTime * 1.8));
  return vec2(mask, mask * pulse);
}

vec2 maskUv(vec2 px) {
  vec2 mp = (px + uMaskPad) / (uTexSize + 2.0 * uMaskPad);
  return vec2(mp.x, 1.0 - mp.y);
}

vec3 sampleMap(vec2 src) {
  return texture2D(uMap, vec2(src.x / uTexSize.x, 1.0 - src.y / uTexSize.y)).rgb;
}

void main() {
  vec2 px = vec2(vUv.x, 1.0 - vUv.y) * uTexSize;

  vec2 shift = pointShift(px, uCornerR, vec2(26.0, 16.0), vec2(3.0, -10.0)) * uSmirk
             + pointShift(px, uCornerL, vec2(26.0, 16.0), vec2(-1.0, -3.0)) * uSmirk;
  shift += (pointShift(px, uBrowInL, vec2(30.0, 18.0), vec2(2.0, 7.0))
          + pointShift(px, uBrowInR, vec2(30.0, 18.0), vec2(-2.0, 7.0))
          + pointShift(px, uBrowOutL, vec2(34.0, 18.0), vec2(0.0, -3.0))
          + pointShift(px, uBrowOutR, vec2(34.0, 18.0), vec2(0.0, -3.0))) * uPower;

  // 訊號干擾（glitch）：畫面切成 12px 高的橫條，每 1/14 秒重抽一次，
  // 約 4% 的橫條整條往左右錯開 ±14px → 像訊號不穩的螢幕
  float rowId = floor(px.y / 12.0);
  float tick = floor(uTime * 14.0);
  float glitchOn = step(0.96, hash(vec2(rowId, tick))) * step(0.3, uPower);
  shift.x += glitchOn * (hash(vec2(rowId + 7.0, tick)) - 0.5) * 28.0 * uPower;

  vec2 src = px - shift;
  // 色差（RGB split）：發動時 R、B 通道往左右各偏 2px，邊緣出現紅藍鬼影。
  // 沒發動時偏移是 0，三次取樣結果一模一樣 → 只取樣一次。
  // 人像畫布在 Retina 上是 2 倍解析度、每個像素都跑一次，平常狀態省下 2/3 的貼圖讀取。
  float split = 2.0 * uPower + glitchOn * 4.0;
  vec3 col;
  if (split > 0.01) {
    col = vec3(
      sampleMap(src + vec2(split, 0.0)).r,
      sampleMap(src).g,
      sampleMap(src - vec2(split, 0.0)).b
    );
  } else {
    col = sampleMap(src);
  }

  vec2 crease = (px - (uCornerR + vec2(6.0, -10.0))) / vec2(4.0, 8.0);
  col *= 1.0 - 0.22 * uSmirk * exp(-dot(crease, crease));
  col = mix(col, vec3(0.008, 0.01, 0.012), 0.06);

  if (uPower > 0.001) {
    vec3 sil = texture2D(uSil, maskUv(px)).rgb;
    // 打光：整體壓暗、偏冷（藍青）、暗角
    vec2 c = (px - vec2(uTexSize.x * 0.5, uTexSize.y * 0.42)) / uTexSize.y;
    float vignette = 1.0 - smoothstep(0.12, 0.5, length(c));
    col *= mix(1.0, 0.14 + 0.5 * vignette, uPower);
    col = mix(col, col * vec3(0.55, 0.9, 1.25), uPower * 0.8);

    // 頭髮：全像青色，依原本明暗上色，再加一道道往下掃的細光澤
    float hair = texture2D(uSil, maskUv(src)).a;
    if (hair > 0.01) {
      float lum = dot(col, vec3(0.299, 0.587, 0.114));
      vec3 dye = mix(${TECH.hairDark}, ${TECH.hairLight}, smoothstep(0.0, 0.12, lum));
      float sheen = step(0.9, fract(px.y / 22.0 - uTime * 1.5));
      dye += ${TECH.hairSheen} * sheen * 0.25 * smoothstep(0.02, 0.1, lum + 0.03);
      col = mix(col, dye, hair * uPower);
    }

    // 電路紋（畫在打光之後 → 不會被壓暗）
    vec2 cl = circuit(px, uEyeL, uPower);
    vec2 cr = circuit(px, uEyeR, uPower);
    float lines = max(cl.x, cr.x);
    float glow = max(cl.y, cr.y);
    col = mix(col, ${TECH.circuit} * (0.45 + 0.55 * glow), lines * 0.9);

    // 掃描線：每 3px 一條暗線（螢幕感）
    col *= 1.0 - 0.22 * uPower * step(2.0, mod(px.y, 3.0));
    // 掃描光帶：一條亮青色橫帶由上往下掃過人物（只在人物身上）
    float scanY = mod(uTime * 420.0, uTexSize.y + 300.0) - 150.0;
    float band = exp(-pow((px.y - scanY) / 14.0, 2.0)) * sil.r;
    col += ${TECH.scanBand} * band * uPower * 0.8;

    // 輪廓光：人物內緣一圈青色
    float rim = smoothstep(0.5, 0.62, sil.b) * (1.0 - smoothstep(0.62, 0.92, sil.b)) * sil.r;
    col += ${TECH.rimLight} * rim * uPower * 1.2;
  }

  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

/**
 * 全像投影場：畫在比照片大一圈的平面上，只出現在人物外面。
 * - 8px 方格，範圍 = 離輪廓遠近 + 緩慢雜訊（不往上竄，而是像能量場一樣呼吸）
 * - 內圈實心青、中段深青、外緣只畫方格邊框（洋紅）→ 一格格的數位感
 * - 每 4px 留一條空白掃描線 → 全像投影的條紋
 */
export const techAuraFragment = /* glsl */ `
uniform sampler2D uSil;
uniform float uPower;
uniform float uTime;
uniform vec2 uMaskSize;
uniform float uMaskPad;
uniform vec2 uTexSize;
uniform float uOutsideCutY;
varying vec2 vUv;

${NOISE}

void main() {
  if (uPower < 0.001) discard;
  vec2 px = vec2(vUv.x, 1.0 - vUv.y) * uMaskSize;
  if (texture2D(uSil, vUv).r >= 0.5) discard;
  vec2 srcPx = px - uMaskPad;
  bool outside = srcPx.x < 0.0 || srcPx.x > uTexSize.x || srcPx.y < 0.0 || srcPx.y > uTexSize.y;
  if (outside && srcPx.y > uOutsideCutY) discard;
  // 掃描線：每 4px 空 1.5px
  if (mod(px.y, 4.0) < 1.5) discard;

  const float CELL = 8.0;
  vec2 cell = floor(px / CELL);
  vec2 cellUv = ((cell + 0.5) * CELL) / uMaskSize;
  float near = min(texture2D(uSil, vec2(cellUv.x, 1.0 - cellUv.y)).g, 0.5);
  // 雜訊不拉長、緩慢流動：能量場一明一暗地呼吸，而不是火舌往上竄
  float flick = vnoise(vec2(cell.x * 0.3 + uTime * 0.8, cell.y * 0.3 - uTime * 0.6));
  // 每格偶爾閃一下（數位雜訊）
  float blink = step(0.97, hash(cell + floor(uTime * 10.0)));
  float reach = near * 5.0 + (flick - 0.5) * 1.2 + blink * 0.6;
  float threshold = 0.7 + (1.0 - uPower) * 3.0;
  if (reach <= threshold) discard;

  vec2 f = fract(px / CELL);
  float border = step(max(abs(f.x - 0.5), abs(f.y - 0.5)), 0.38); // 1 = 格子內部，0 = 邊框
  vec3 col;
  if (reach > threshold + 0.9) col = ${TECH.auraInner};
  else if (reach > threshold + 0.35) col = ${TECH.auraMid};
  else {
    // 最外緣：只畫方格框線
    if (border > 0.5) discard;
    col = ${TECH.auraOuter};
  }
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

/**
 * HUD 準星虹膜（取代寫輪眼）。q：以虹膜中心為原點、半徑為 1 的座標。
 * 由外到內：分段外環（順轉）→ 刻度環（逆轉）→ 雷達掃描扇形 → 十字刻度 → 發光瞳孔。
 */
export const techEyeFragment = /* glsl */ `
uniform sampler2D uMap;
uniform sampler2D uMask;
uniform vec2 uOffset;
uniform float uCharge;
uniform vec2 uIrisUv;
uniform vec2 uRectPx;
uniform float uTime;
uniform float uSpin;
uniform float uIrisR;
varying vec2 vUv;

const float TAU = 6.28318;

/** 環帶：半徑 r 在 center ± halfW 之內為 1（帶一點反鋸齒） */
float ring(float r, float center, float halfW) {
  return 1.0 - smoothstep(halfW - 0.02, halfW + 0.02, abs(r - center));
}

/** 角度分段：把一圈切成 n 段，每段只有前 duty 比例亮 → 虛線環 */
float dashes(float a, float n, float duty) {
  return step(fract(a / TAU * n), duty);
}

void main() {
  vec2 irisUv = vUv - uOffset;
  vec4 col = texture2D(uMap, irisUv);
  float inside = step(0.0, irisUv.x) * step(irisUv.x, 1.0) * step(0.0, irisUv.y) * step(irisUv.y, 1.0);
  float mask = texture2D(uMask, vUv).r;

  if (uCharge > 0.001) {
    vec2 q = (irisUv - uIrisUv) * uRectPx / uIrisR;
    float r = length(q);
    float a = atan(q.y, q.x);

    // 底色：中間偏亮的藍、往外變深
    vec3 base = mix(${TECH.irisInner}, ${TECH.irisOuter}, smoothstep(0.2, 0.95, r));
    float lines = 0.0;
    // 外環：6 段，跟著 uSpin 轉
    lines = max(lines, ring(r, 0.86, 0.06) * dashes(a + uSpin, 6.0, 0.72));
    // 刻度環：32 格細刻度，反方向轉
    lines = max(lines, ring(r, 0.66, 0.04) * dashes(a - uSpin * 0.6, 32.0, 0.4));
    // 十字刻度：上下左右四條短線（0.3～0.5）
    float ticks = max(step(abs(q.x), 0.045), step(abs(q.y), 0.045)) * step(0.3, r) * step(r, 0.5);
    lines = max(lines, ticks);
    // 瞳孔外的細圈
    lines = max(lines, ring(r, 0.22, 0.025));

    // 雷達掃描扇形：從掃描線往後 1.2 弧度漸暗
    float behind = mod(uSpin * 1.7 - a + TAU * 4.0, TAU);
    float sweep = (1.0 - smoothstep(0.0, 1.2, behind)) * step(r, 0.82) * step(0.22, r);

    vec3 hud = base + ${TECH.irisSweep} * sweep * 0.8;
    hud = mix(hud, ${TECH.irisLine}, lines);
    // 瞳孔：黑底＋中間一顆會呼吸的亮點
    float pupil = 1.0 - smoothstep(0.17, 0.2, r);
    hud = mix(hud, vec3(0.002, 0.004, 0.01), pupil);
    float core = 1.0 - smoothstep(0.0, 0.09 + 0.03 * sin(uTime * 12.0), r);
    hud = mix(hud, ${TECH.irisLine}, core * uCharge);

    // 保留原本眼睛的高光反射
    float lum = dot(col.rgb, vec3(0.299, 0.587, 0.114));
    hud = max(hud, col.rgb * smoothstep(0.35, 0.7, lum));
    float inIris = 1.0 - smoothstep(0.95, 1.08, r);
    col.rgb = mix(col.rgb, hud, uCharge * inIris);
  }

  float a = col.a * mask * inside;
  if (a < 0.01) discard;
  gl_FragColor = vec4(col.rgb, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

import { TECH } from './techTheme'

/**
 * 全頁「數位崩解」顯示 shader（取代 editorial 的卡通燒痕）。
 *
 * 燒灼遮罩（BurnMask：R 燒灼量、G 熱度、B 自燃火線）完全沿用，只換顯示方式：
 *   外圈：半透明深藍「掃描膜」＋青色格線＋掃描線，最外緣一圈青色像素邊
 *   中段：深色底上一格格閃爍的資料方塊（青／深青，偶爾洋紅）
 *   中心：崩解穿透 → 露出下一頁
 *   發射中：洞口一圈 青＋白 的高熱邊；自燃時：洋紅干擾帶 → 青色 → 白色的掃描前緣往外推
 *
 * 像素化的關鍵：取樣遮罩時先把座標量化到 BLOCK px 的方格中心
 * → 同一格裡所有像素拿到同一個值，邊緣自然變成一格格的鋸齒（數位感），也不需要 fwidth 反鋸齒。
 *
 * 洞的形狀必須跟 burn.ts 的 clipFragment（下一頁 iframe 的露出範圍）大致吻合：
 * 所以沿用同一套「雜訊扭曲＋門檻」的 nb 計算，只是在量化後的座標上算。
 * 量化只差幾 px，而 clip 的露出門檻（nb ≥ 0.3）比洞（nb ≥ 1）寬很多，不會露出破綻。
 *
 * uniform 名稱跟 burn.ts 的 burnFragment 完全一樣（PageFire 會照同一套名稱餵值）。
 */
export const techBurnFragment = /* glsl */ `
uniform sampler2D uMask;
uniform sampler2D uNoise;
uniform vec2 uMaskSize;
uniform float uTime;
uniform float uUnit;
uniform vec2 uScroll;
uniform float uDpr;
uniform float uViewH;
uniform float uSparks;
uniform sampler2D uReveal;
uniform vec2 uRevealSize;
uniform float uHasReveal;
uniform vec2 uView;
uniform float uLive;

const float BLOCK = 6.0;

float h21(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 15731.743); }

vec4 maskAt(vec2 page) {
  return texture2D(uMask, vec2(page.x / uMaskSize.x, 1.0 - page.y / uMaskSize.y));
}

vec3 revealColor(vec2 page) {
  vec2 client = page - uScroll;
  float scale = max(uView.x / uRevealSize.x, uView.y / uRevealSize.y);
  vec2 drawn = uRevealSize * scale;
  vec2 offset = vec2((uView.x - drawn.x) * 0.5, 0.0);
  vec2 uv = (client - offset) / drawn;
  return texture2D(uReveal, vec2(uv.x, 1.0 - uv.y)).rgb;
}

/**
 * 自燃時沿著掃描前緣往上飄的「位元」：方形小點（不是火花的菱形），
 * 寫法同 editorial 的 sparkAt：畫面切 24px 格子，約 40% 的格子有一顆，
 * 只有起點在前緣附近（B ≥ 0.2、還沒穿透）才出現。
 */
vec4 bitAt(vec2 page) {
  const float CELL = 24.0;
  vec2 base = floor(page / CELL);
  for (int j = 0; j < 3; j++) {
    vec2 cell = base + vec2(0.0, float(j));
    float rnd = h21(cell);
    if (rnd > 0.4) continue;
    float period = 0.6 + rnd * 1.6;
    float t = fract(uTime / period + rnd * 7.0);
    vec2 origin = (cell + vec2(h21(cell + 3.1), h21(cell + 7.7))) * CELL;
    vec4 o = maskAt(origin);
    if (o.b < 0.2 || o.r >= 1.0) continue;
    // 往上直直飄（不左右晃），到一半時「跳」一格：數位訊號感
    vec2 pos = origin + vec2(step(0.5, t) * 6.0 * (rnd - 0.2), -t * 48.0);
    float size = mix(4.0, 1.5, t);
    vec2 d = abs(page - pos);
    if (max(d.x, d.y) < size) {
      return vec4(t < 0.4 ? ${TECH.white} : ${TECH.cyan}, 1.0);
    }
  }
  return vec4(0.0);
}

void main() {
  vec2 page = vec2(gl_FragCoord.x / uDpr, uViewH - gl_FragCoord.y / uDpr) + uScroll;

  // 訊號干擾：每 8 個方格高的一整列，偶爾（每 1/12 秒重抽）整列往左右錯開 1～2 格
  float row = floor(page.y / (BLOCK * 3.0));
  float tick = floor(uTime * 12.0);
  float glitch = step(0.95, h21(vec2(row, tick))) * (floor(h21(vec2(row + 5.0, tick)) * 5.0) - 2.0) * BLOCK;
  vec2 gp = page + vec2(glitch, 0.0);

  // 量化到方格中心再取樣 → 一格一個值（像素化邊緣）
  vec2 cellId = floor(gp / BLOCK);
  vec2 bp = (cellId + 0.5) * BLOCK;
  vec2 q = bp / uUnit;
  vec4 nz = texture2D(uNoise, q * 1.3);
  vec2 warped = bp + (nz.rg - 0.5) * 0.12 * uUnit;
  vec4 m = maskAt(warped);
  float nb = m.r * (0.55 + 0.9 * nz.b);
  float front = m.b;

  vec4 bit = uSparks > 0.5 ? bitAt(page) : vec4(0.0);
  if (bit.a > 0.5 && m.r < 1.0) {
    gl_FragColor = bit;
    return;
  }
  if (nb < 0.2 && front < 0.18) discard;

  // 每格自己的亂數、每格自己的閃爍節奏（同一格裡所有像素一致 → 方塊閃爍）
  float rnd = h21(cellId);
  float flick = h21(cellId + floor(uTime * (4.0 + rnd * 10.0)));

  // ── 1. 外圈掃描膜（0.2 ≤ nb < 0.55）──
  vec3 col = ${TECH.scanFilm};
  // 青色格線：24px 一格、1px 細線（用未量化座標才會是細線）
  vec2 gm = mod(page, 24.0);
  float grid = max(step(gm.x, 1.0), step(gm.y, 1.0));
  col = mix(col, ${TECH.cyanDeep}, grid * 0.8);
  // 最外緣一圈像素邊（nb 剛超過 0.2 的那一格）
  float edge = step(nb, 0.26);
  col = mix(col, ${TECH.cyan}, edge);

  // ── 2. 中段資料方塊（0.55 ≤ nb < 1）──
  float core = step(0.55, nb);
  vec3 data = ${TECH.navy};
  data = mix(data, ${TECH.cyanDeep}, step(0.55, flick) * 0.7);
  data = mix(data, ${TECH.cyan}, step(0.9, flick));
  data = mix(data, ${TECH.magenta}, step(0.985, flick));
  // 方塊之間留 1px 黑縫，看起來才是一格一格的
  vec2 inCell = mod(gp, BLOCK);
  float gap = max(step(BLOCK - 1.0, inCell.x), step(BLOCK - 1.0, inCell.y));
  data = mix(data, ${TECH.navy}, gap);
  col = mix(col, data, core);

  // ── 3. 穿透 → 下一頁 ──
  float hole = step(1.0, nb);
  vec3 under = uHasReveal > 0.5 ? revealColor(page) : ${TECH.navy};
  col = mix(col, under, hole);

  // ── 4. 發射中的高熱邊：洞口一圈 青（外）＋白（內），逐格閃爍 ──
  float hot = step(0.3, m.g);
  float jitter = flick * 0.06;
  float rim = step(0.84 + jitter, nb) * (1.0 - hole) * hot;
  float rimCore = step(0.94 + jitter, nb) * (1.0 - hole) * hot;
  col = mix(col, ${TECH.cyan}, rim);
  col = mix(col, ${TECH.white}, rimCore);

  // ── 5. 自燃前緣：洋紅干擾帶（最外）→ 青 → 白，跟著擴散往外推 ──
  float fChar = step(0.2, front + (rnd - 0.5) * 0.12) * (1.0 - hole);
  // 干擾帶不是實心：一半的格子亮洋紅、一半是深底 → 像雜訊
  col = mix(col, mix(${TECH.navy}, ${TECH.magenta}, step(0.5, flick)), fChar);
  float fOuter = step(0.35, front + jitter) * (1.0 - hole);
  float fInner = step(0.8, front + jitter) * (1.0 - hole);
  col = mix(col, ${TECH.cyan}, fOuter);
  col = mix(col, ${TECH.white}, fInner);

  // 透明度：外圈掃描膜是半透明（底下的字看得到，像蓋了一層螢幕），其他都不透明。
  // 下一頁 iframe 顯示後掃描膜改成不透明：那圈底下已經是 iframe，不能透出下一頁的字
  float film = step(0.2, nb) * (1.0 - core) * (1.0 - edge);
  float a = mix(1.0, mix(0.7, 1.0, uLive), film);
  a *= 1.0 - hole * uLive * (1.0 - max(rim, max(fChar, max(fOuter, fInner))));
  a = nb < 0.2 ? max(fChar, fOuter) : a;
  gl_FragColor = vec4(col, a);
}
`

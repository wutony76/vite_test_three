/**
 * 技能發動演出（科技版）：「系統覆寫」畫面。
 *
 * 時間軸（要跟 style.scss 的 cyber-splash 動畫一致，總長 SPLASH_MS）：
 *   0 ～ 30%：深色面板＋青色格線蓋住畫面，中間 SYSTEM OVERRIDE 文字閃爍（訊號干擾）
 *   30 ～ 80%：一條青色掃描線由上往下掃，掃過的地方面板被「切掉」（clip-path）露出原本畫面
 *   80 ～ 100%：剩下的部分淡出
 *
 * 跟 editorial 的 skillSplash 一樣只用 DOM ＋ CSS 動畫（transform／opacity／clip-path），
 * 底下頁面完全不動，動畫結束就把整個元素移除。
 */
export const SPLASH_MS = 700

/** 掃描線開始往下掃的時間點（毫秒）：雷射在這之後才射出 → 光束從被掃開的畫面裡出現 */
export const SPLASH_REVEAL_MS = Math.round(SPLASH_MS * 0.3)

export function playCyberSplash() {
  if (document.querySelector('.cyber-splash')) return
  const root = document.createElement('div')
  root.className = 'cyber-splash'
  root.setAttribute('aria-hidden', 'true')
  root.innerHTML =
    '<div class="cyber-splash__panel">' +
    '<p class="cyber-splash__title" data-text="SYSTEM OVERRIDE">SYSTEM OVERRIDE</p>' +
    '<p class="cyber-splash__sub">NEURAL LINK · INTRUSION</p>' +
    '</div>' +
    '<div class="cyber-splash__scan"></div>'
  document.body.appendChild(root)
  setTimeout(() => root.remove(), SPLASH_MS + 50)
}

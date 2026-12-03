import './style.scss'
import { bootPortraitPage } from '../editorial/bootPortraitPage'
import { techAuraFragment, techBaseFragment, techEyeFragment } from './shaders'
import { techBurnFragment } from './techBurn'
import { EyeBeam } from './eyeBeam'
import { playCyberSplash, SPLASH_REVEAL_MS } from './splash'

/**
 * Cyber Portrait：editorial.html 的科技感版本。
 *
 * 互動流程（按住 3 秒發射、拖動軌跡、超過 10% 自燃、燒光進下一頁、雙擊還原）在
 * editorial/bootPortraitPage.ts，兩頁共用；這裡只把「外觀」換掉：
 * - 人像 shader → HUD 虹膜、電路紋、全像氣場（shaders.ts）
 * - 全頁特效層 → 數位崩解顯示（techBurn.ts）、電路入侵走線（eyeBeam.ts、circuitTrace.ts）
 * - 發動演出 → 系統覆寫畫面（splash.ts）
 */
bootPortraitPage({
  rootSelector: '.cyber',
  stageWrapSelector: '.cyber__stage-wrap',
  shaders: { base: techBaseFragment, aura: techAuraFragment, eye: techEyeFragment },
  pageFire: { burnFragment: techBurnFragment, createEffect: () => new EyeBeam() },
  playSplash: playCyberSplash,
  // 覆寫畫面開始被掃描線掃開時才發射 → 走線從被掃開的畫面裡長出來
  fireDelayMs: SPLASH_REVEAL_MS,
  readyStatus: '移動滑鼠 · 眼神追蹤 · 按住 3 秒發動電路入侵 · 放開停止 · 雙擊還原（崩解擴散中無法操作）',
  // 同 editorial：/happyfat 代理過來的介紹站 about 頁（同來源 → 軟跳轉不閃）
  nextPageUrl:
    import.meta.env.VITE_CYBER_NEXT_URL ||
    import.meta.env.VITE_EDITORIAL_NEXT_URL ||
    `${import.meta.env.BASE_URL}happyfat/about`,
  revealImage: `${import.meta.env.BASE_URL}images/editorial/about-preview.webp`,
})

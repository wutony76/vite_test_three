import './style.scss'
import { bootPortraitPage } from './bootPortraitPage'
import { playSkillSplash } from './skillSplash'

/**
 * Editorial Portrait：互動流程在 bootPortraitPage.ts（與 cyber.html 共用），這裡只放本頁的外觀與文案。
 * 人像 shader、火焰層都用預設值（寫輪眼、黑焰，見 shaders.ts、fireTheme.ts）。
 */
bootPortraitPage({
  rootSelector: '.editorial',
  stageWrapSelector: '.editorial__stage-wrap',
  playSplash: playSkillSplash,
  /**
   * 黑幕被劃開、裂縫開始露出畫面的時間點（毫秒，對應 style.scss 的 skill-half 動畫 18%＋一點點）。
   * 雷射等到這時才發射 → 雷射從裂縫裡透出來，演出比較有層次。
   */
  fireDelayMs: 180,
  readyStatus: '移動滑鼠 · 眼神跟隨 · 按住 3 秒發射雷射眼 · 放開停止 · 雙擊還原（自燃中無法操作）',
  /**
   * 燒穿後露出下一頁（另一個專案的 about 頁，http://localhost:5191/about），
   * 洞裡先畫它的截圖（public/images/editorial/about-preview.webp）。
   * 可用環境變數 VITE_EDITORIAL_NEXT_URL 換成別的網址（例如部署後的正式網址）；
   * 換成同來源的網址時，會自動改回 pushState 軟跳轉（完全不重新載入）。
   */
  nextPageUrl: import.meta.env.VITE_EDITORIAL_NEXT_URL || 'http://localhost:5191/about',
  revealImage: `${import.meta.env.BASE_URL}images/editorial/about-preview.webp`,
})

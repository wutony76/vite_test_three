# Proposal

## 變更名稱

add-cyber-portrait：新增 Cyber Portrait 頁（editorial.html 的科技感版本）

## 背景

- 使用者要求：參考 `/editorial.html` 新增一個同樣的頁面，把效果改成科技感。

## 目標

- 新頁 `/cyber.html`：版面、互動流程與 editorial 完全相同，視覺全部換成科技風。
- 不複製燒灼遮罩、自燃、下一頁等核心邏輯，避免兩份程式碼分岔。

## 範圍

- 包含：
  - `cyber.html`、`src/cyber/*`（shader、光束、演出、樣式、進入點）
  - `src/editorial/EditorialPortrait.ts`、`PageFire.ts` 新增可選的注入參數（預設行為不變）
  - `vite.config.ts` 加入 build input、`index.html` 加入口連結
- 不包含：
  - 新的人像素材（沿用 `public/images/portrait/`）
  - 下一頁網址與截圖（沿用 about 頁；可用 `VITE_CYBER_NEXT_URL` 覆寫）

## 影響面

- 場景 / 物件：人像三組 fragment shader、全頁特效層顯示 shader、光束粒子 class 改由參數提供
- 互動 / 輸入：與 editorial 相同
- 資源：無新增

## 風險與對策

- 改到 editorial 共用模組 → 只加可選參數、預設值為原本實作；回歸測試 editorial 截圖比對。
- 像素化崩解的洞形與 iframe clip-path 不一致 → 沿用同一套 nb 計算，只量化 6px，clip 門檻（0.3）遠寬於洞（1.0）。

## 驗證方式

- 功能：headless Chromium 跑 待機／蓄力／發動演出／發射拖曳／小面積還原／大面積自行擴散／擴散中雙擊鎖定。
- 視覺：各狀態截圖。
- 回歸：editorial.html 同流程截圖、console 無錯誤、`npm run build`。

## 成功標準

- [x] 功能符合需求且行為正確
- [x] 畫面呈現符合預期
- [x] 無新增 console / WebGL error
- [x] `npm run build` 通過（含 tsc 型別檢查）

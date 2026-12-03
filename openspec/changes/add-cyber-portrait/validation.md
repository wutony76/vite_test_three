# Validation

## 驗證範圍

- 對應變更：add-cyber-portrait
- 驗證環境：本機 Vite dev、Playwright 1.62 headless Chromium（SwiftShader）、1400×900

## 功能驗證

- [x] 待機：深色 HUD 版面、人像正常顯示 — `assets/cyber-idle.png`
- [x] 蓄力 2.6s：HUD 虹膜、電路紋、全像氣場、頭髮全像色、掃描線 — `assets/cyber-charge.png`
- [x] 發動演出：120ms 面板蓋滿、360ms 掃描線掃到一半、光束從切開處射出 — `assets/cyber-splash.png`
- [x] 發射拖曳：青色資料光束、準星、鎖定框、像素碎片，沿路像素化崩解並露出下一頁截圖 — `assets/cyber-trail.png`
- [x] 小面積（0.8%）放開 → 不擴散；雙擊 → coverage 0
- [x] 大面積（16.2%）放開 → 2s 內 spreading = true；擴散中雙擊無效（coverage 0.528、仍 spreading）— `assets/cyber-spread.png`
- [x] console 無 error（僅 SwiftShader 的 ReadPixels 效能 warning，editorial 原本就有）

## 回歸驗證

- [x] editorial.html 同流程：黑焰、紫色雷射、燒痕外觀不變，console 無 error
- [x] `tsc`、`npm run build` 通過（dist 產出 cyber.html）

## 問題與修正紀錄

- 發動演出標題在 0～6% 透明，截圖時看不到 → 起始改為可見，只保留中段閃爍。
- 第一次大面積測試只到 9.3%（未達 10%）→ 測試改為多繞兩圈，屬測試腳本問題，非程式問題。

## 結論

- 是否通過：是
- 已知限制：與 editorial 相同（觸控無長按發射、燒光後跳轉的下一頁預設是 localhost:5191/about，需另一個專案的 dev server）。

## 第二版：電路入侵（取代雷射）

- [x] 發射：兩眼各長出一條 PCB 走線（只走水平／垂直、45° 斜角轉角），有支線、焊點、導孔、往目標流的資料光點；眼睛改為晶片 — `assets/cyber-circuit.png`
- [x] 拖動：走線依固定轉折比例平滑變形、跟著游標走，沿路崩解 — `assets/cyber-circuit-trail.png`
- [x] 放開：走線淡出（0.18 秒）；console 無 error；tsc、`npm run build` 通過
- 問題：第一次只看得到焊點、看不到線 → 長方形頂點是順時針，被背面剔除 → 材質改 `DoubleSide`。
- 問題：線太細太暗，存在感不足 → 總寬 0.026 → 0.034 unit，本體與光暈加強。

## 第三版：效能與結構優化

- [x] 人像待機不重畫：`renderer.info.render.frame` 待機每秒 0 幀；移動滑鼠 300ms 內有重畫、停下約 1 秒後回到 0；放開發射後等發動效果退完才停（cyber、editorial 皆同）
- [x] 走線到達才崩解：cyber 發射後走線到達前遮罩維持空白（`burnedBeforeReach: false`），到達後開始崩解；editorial 不受影響（一發射就燒）
- [x] 目標與眼睛同高時，右眼走線先往上繞開，兩條走線不重疊 — `assets/cyber-circuit-level.png`
- [x] cyber：小面積不擴散、雙擊還原；18.7% 自行擴散、擴散中雙擊無效
- [x] editorial（改用共用 bootPortraitPage、ParticlePool、_portrait-layers.scss 後）：小面積不擴散、雙擊還原；18.4% 自燃、自燃中雙擊無效，外觀不變
- [x] console 無 error；tsc、`npm run build` 通過
- 問題：editorial 回歸腳本等待 `.cyber-splash` 逾時 → 測試腳本沿用 cyber 的選擇器，改為 `.skill-splash` 後通過（非程式問題）。

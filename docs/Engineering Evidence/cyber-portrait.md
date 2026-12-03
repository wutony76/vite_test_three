# Engineering Evidence：Cyber Portrait

## 變更摘要

- 對應變更：add-cyber-portrait（新增 `/cyber.html`，editorial 的科技感版本）
- 變更檔案清單：
  - `cyber.html`、`vite.config.ts`、`index.html`
  - `src/cyber/main.ts`、`shaders.ts`、`techBurn.ts`、`eyeBeam.ts`、`circuitTrace.ts`、`techTheme.ts`、`splash.ts`、`style.scss`
  - `src/editorial/PageFire.ts`（`PageFireOptions`、`BeamEffect`、`reached` 延後開燒）
  - `src/editorial/EditorialPortrait.ts`（`PortraitShaders`、待機不重畫）
  - `src/editorial/bootPortraitPage.ts`、`particlePool.ts`、`_portrait-layers.scss`（新增，共用）
  - `src/editorial/main.ts`、`eyeFire.ts`、`style.scss`（改用共用模組）
- Commit / PR 參考：（待 commit）

## 驗證佐證

- 對應 `validation.md` 結論：通過
- 佐證附件：
  - `assets/cyber-idle.png`、`assets/cyber-charge.png`、`assets/cyber-splash.png`、`assets/cyber-trail.png`、`assets/cyber-spread.png`、`assets/cyber-circuit.png`、`assets/cyber-circuit-trail.png`、`assets/cyber-circuit-level.png`

## 風險與後續追蹤

- 已知風險：editorial 共用模組之後若改 uniform 名稱或 `EyeFire` 公開介面，cyber 的 shader／`EyeBeam` 要同步（`BeamEffect` 型別會在 tsc 時擋下介面不一致）。
- 待機不重畫依賴「畫面只由 isAnimating 列出的狀態決定」；之後若在 shader 加入與時間相關、待機也會動的效果，要一併加進 isAnimating。
- 後續追蹤：可為 cyber 準備專屬的下一頁截圖與網址（`VITE_CYBER_NEXT_URL`）。

## 封存前檢查

- [x] validation.md 已完成且結論為「通過」
- [x] 變更檔案與風險說明已整理完成
- [x] `npm run dev` / `npm run build` 已確認正常
- [x] 已產出本文件並更新 `docs/Architecture/README.md`
- [ ] 可執行 `openspec archive`

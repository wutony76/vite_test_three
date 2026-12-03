# Design

## 架構：共用邏輯、注入外觀

```
cyber/main.ts（互動流程，同 editorial/main.ts）
 ├─ EditorialPortrait(stage, { base, aura, eye })   ← cyber/shaders.ts
 ├─ PageFire({ burnFragment, createEffect })         ← cyber/techBurn.ts、cyber/eyeBeam.ts
 │    └─ BurnMask（燒灼遮罩、自燃、面積、眼睛探測、clip）── 原封共用
 ├─ NextPage（下一頁 iframe）── 原封共用
 └─ playCyberSplash()                                ← cyber/splash.ts
```

- `PageFire` 新增 `BeamEffect` 型別（`Pick<EyeFire, ...>`）與 `PageFireOptions`；不傳時 `new EyeFire()`、`burnFragment`。
- `EditorialPortrait` 新增 `PortraitShaders`；不傳時用原本 `shaders.ts`。
- 新 shader 的 uniform 名稱與原版一致（`uPower`、`uCharge`、`uSpin`…），所以 JS 端完全不用改。

## 視覺對照

| editorial（黑焰） | cyber（科技） |
| --- | --- |
| 寫輪眼（勾玉） | HUD 虹膜：分段外環、反轉刻度環、雷達掃描扇形、十字刻度、呼吸亮點 |
| 眼周血管紋 | 電路走線（7px 方格，整列／整行開關＋焊點），光點往外流 |
| 黑焰氣場 | 全像投影場：8px 方格、掃描線、外緣只畫洋紅框線 |
| 頭髮染紫 | 頭髮全像青色＋往下掃的光澤；臉上掃描線、掃描光帶、RGB 色差、橫向訊號干擾 |
| 卡通雷射 | 電路入侵（第二版，`circuitTrace.ts`）：曼哈頓 PCB 走線從眼睛爬到落點，45° 斜角、支線、焊點、導孔、資料光點 |
| 眼睛星芒／菱形衝擊波 | 眼睛晶片（四邊接腳、核心閃爍）／方形鎖定角框 |
| 火苗方塊／菱形火星 | 像素碎片（半數空心，偶爾橫向跳格）／8 方向直線飛散的位元 |
| 焦痕燒穿 | 數位崩解：座標量化到 6px 格 → 掃描膜（半透明＋格線）→ 閃爍資料方塊 → 穿透 |
| 火線＋火花 | 洋紅干擾帶 → 青 → 白 的像素前緣＋往上飄的方形位元 |
| 黑幕劃開 | SYSTEM OVERRIDE 面板，掃描線由上往下切開（clip-path） |

## 時序

- 發動演出 700ms；掃描線在 30%（210ms）開始往下掃，雷射延遲 `SPLASH_REVEAL_MS` 後射出。

## 效能

- 崩解層每像素仍只讀 1 次雜訊貼圖＋1 次遮罩（量化後同一格取樣位置相同，快取命中更好）。
- 人像底圖多 2 次貼圖取樣（RGB 色差），僅在發動時有意義；粒子數量與 editorial 相同。

## 電路入侵走線（第二版）

- 每幀把折線拆成長方形寫進同一個 BufferGeometry（每眼最多 64 個 quad、一個 draw call），材質 DoubleSide。
- 轉折位置 = 眼睛到目標距離的比例（f1、f2、f3），每次發射重抽一次 → 拖動時平滑變形、不跳動。
- `aDist`（沿線距離）同時控制生長（> uHead 不畫）與資料光點流動。

## 第三版：優化

- 共用流程抽成 `editorial/bootPortraitPage.ts`，兩頁 main.ts 只剩設定；粒子池抽成 `editorial/particlePool.ts`；共用圖層樣式抽成 `editorial/_portrait-layers.scss`。
- `EditorialPortrait`：`isAnimating()` 為 false 且沒有 dirty 時跳過 render（resize、載入、恢復暫停會標 dirty）；power／smirk 小於 1e-3 時歸零。
- `techBaseFragment`：色差偏移為 0 時只取樣一次。
- `CircuitTrace`：暫存向量重複使用（每幀不 new）；眼睛、目標、單位都沒變時跳過重建；lane 1 先垂直出發，與眼睛同高時先往上繞 0.07 unit。
- `BeamEffect.reached`（可選）：`PageFire` 只在 `firing && reached` 時燒；`EyeBeam` 在走線到達後才噴碎片、放鎖定框。

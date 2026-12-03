# Architecture

本文件是 `vite_test_three` 專案架構的單一事實來源。變更影響目錄結構、技術棧或開發規範時，需同步更新本文件。

## 1. 技術棧

| 類別 | 套件 | 版本 |
| --- | --- | --- |
| Build tool | `vite` | ^8.3.0 |
| 語言 | `typescript` | ~6.0.2（僅型別檢查，`noEmit`） |
| 3D | `three` / `@types/three` | ^0.186.1 / ^0.186.0 |
| 樣式 | `sass-embedded` | SCSS |
| 物理 | `cannon-es` | ^0.20.0（drive 頁） |
| Runtime | Node.js | 22.22.2 |
| GLB 貼圖後處理（devDependencies） | `@gltf-transform/core`／`extensions`／`functions`、`sharp`、`meshoptimizer` | ^4.5（Blender 匯出後轉 WebP） |

## 2. 目錄結構

```
vite_test_three/
├─ index.html                 方塊練習頁，載入 /src/main.ts
├─ cinema.html                電影院選位範例頁，載入 /src/cinema/main.ts
├─ product.html               商品 3D 展示頁，載入 /src/product/main.ts
├─ diorama.html               3D 店面導覽頁，載入 /src/diorama/main.ts
├─ house.html                 house 場景頁（由 diorama 複製後改造：雞排底座、狸貓），載入 /src/house/main.ts
├─ web.html                   互動粒子網頁範例（作品入口），載入 /src/web/main.ts
├─ market.html                夜市燈光範例，載入 /src/market/main.ts
├─ lights.html                燈光互動網頁（光的五種樣子），載入 /src/lights/main.ts
├─ drive.html                 開車逛小島（作品集互動入口），載入 /src/drive/main.ts
├─ cyber.html                 科技感互動人像（editorial.html 的科技外觀版），載入 /src/cyber/main.ts
├─ vite.config.ts             多頁面 build 設定（新增頁面要加進 input）
├─ public/                    靜態資源（以 /xxx 絕對路徑引用）
│  ├─ favicon.svg
│  └─ models/
│     ├─ shoe/                商品模型 shoe.glb（meshopt + WebP 壓縮）與授權說明
│     ├─ project_room/        world 場景的 Blender 小屋
│     ├─ lowpoly_house/       lowpoly_kit 產生的驗收用小屋（tools/blender/scripts/build_house.py）
│     ├─ test01_shop/         Test A 店面，依 plans/test01_shop.plan.json 產生（build_from_plan.py）
│     ├─ test02_cottage/      Test B 第二種建築（童話石屋），依 plans/test02_cottage.plan.json 產生
│     ├─ sample_town/         Test B 小鎮場景，依 plans/sample_town.scene.json 組裝（build_scene.py）
│     ├─ lamp_post/、crate_pile/  小鎮的裝飾物（街燈、木箱堆）
│     ├─ neon_shop/           world 的 Gamehall 外觀：電波町霓虹小店（plans/neon_shop.plan.json，招牌 decal 由 scripts/make_neon_shop_decals.py 產生）
│     ├─ mushroom_arcade/     GameHall 的外觀：「電 • 波 • 町」香菇電子遊樂中心（plans/mushroom_arcade.plan.json，零件在 lowpoly_kit/components/mushroom_arcade.py）
│     ├─ retro_arcade/        遊樂中心左邊的復古街機（plans/retro_arcade.plan.json，零件在 lowpoly_kit/components/retro_arcade.py）
│     ├─ dance_machine/       GameHall 右下方的跳舞機「電波 STEP!」（plans/dance_machine.plan.json，零件在 lowpoly_kit/components/dance_machine.py）
│     ├─ pineapple_bun/       浮在畫面左側番茄醬海上的菠蘿麵包＋木牌「Welcome / HFYY world.」（plans/pineapple_bun.plan.json，零件在 lowpoly_kit/components/pineapple_bun.py，字由 scripts/make_pineapple_bun_decals.py 產生）
│     ├─ earth_mamas/         world 綠球上的街角小店「Happy Fat」（參考圖 tools/img/earth_mamas.jpg；半弧面屋頂、有弧度的牆；零件在 lowpoly_kit/components/earth_mamas.py）
│     ├─ mushroom_house/      world 的 mainHall 外觀：奇幻香菇屋（三層、粉紅菇傘＋兔耳、門口陽台；門可在面板調大小）（參考圖 tools/img/mushroom_house.jpg；plans/mushroom_house.{reference,plan}.json；零件在 lowpoly_kit/components/mushroom_house.py）
│     ├─ treasure_chest/      world 綠球上的寶箱（plans/treasure_chest.plan.json，零件在 lowpoly_kit/components/chest.py）；裡面的漢堡由 src/world/objects/treasureChest.ts 用 burger.glb 堆出來
│     ├─ shiitake/            world 綠球上的香菇（plans/shiitake.plan.json，零件在 lowpoly_kit/components/fungi.py；菇傘、菇柄是獨立節點，src/world/objects/shiitake.ts 分別調大小與高低）
│     ├─ pig/、pig_v2/        world 綠球上的小豬：pig 是第一版（備用）；pig_v2 是粉紅色存錢筒造型（plans/pig_v2.plan.json，零件在 lowpoly_kit/components/animals.py，櫻花 decal 由 scripts/make_pig_v2_decals.py 產生；四腳、耳朵、尾巴是獨立節點，src/world/objects/pigRig.ts 做走路動作）
│     │  （每個模型旁都有 <name>.manifest.json；GLB 以 meshopt 壓縮）
│     └─ tree_round/          小鎮用樹（organic + Voxel Remesh 示範）
├─ tools/
│  ├─ img/                    建模用參考圖（test01.jpg = Test A 店面、test02.jpg = 童話石屋）
│  └─ blender/                Blender 建模工具（Python，不參與 Vite build）
│     ├─ WORKFLOW.md          AI 建模流程的單一來源（Cursor rule、Claude Code skill 都指向它）
│     ├─ lowpoly_kit/         Low Poly 建模 + 拓撲驗證函式庫，透過 MCP 的 execute_blender_code 載入
│     │  ├─ pipeline/         plan JSON 的 schema 與驗證（不依賴 bpy）
│     │  ├─ shapes.py         幾何產生器 grid_slab／prism／loft／lathe／sweep／blob（不依賴 bpy）
│     │  ├─ components/       零件庫：kind → builder（不依賴 bpy）
│     │  ├─ build/            依 plan 建模的 orchestrator、材質、wobble、bevel（Blender）
│     │  ├─ appearance/       palette atlas 色格配置（不依賴 bpy）
│     │  ├─ surface/          Surface Engine：程序手繪貼圖、provider（含本機 ComfyUI）、UV、材質、Bake、Decal
│     │  ├─ scene/            場景組裝：terrain（不依賴 bpy）、assembly（Blender）
│     │  └─ qa/               Geometry、Visual、Scene、Texture QA（Blender）；metrics、surface_metrics（不依賴 bpy）
│     ├─ mcp_server/          lowpoly MCP server（背景 Blender 執行建模、匯出、測試；host 端生成外部貼圖）
│     ├─ textures/            貼圖快取（provider 產出，進版控）、圖庫、ComfyUI workflow 樣板；baked/ 不進版控
│     ├─ plans/               ReferenceSpec／AssetPlan／ScenePlan JSON
│     ├─ scripts/             背景模式產生模型、參考圖疊圖校正的腳本
│     └─ tests/               headless Blender 測試 + Three.js 載入檢查
├─ src/
│  ├─ editorial/              互動人像共用核心（editorial.html 與 cyber.html 共用）
│  │  ├─ bootPortraitPage.ts  共用互動流程：眼神跟隨、按住發射、拖動燒、自燃、下一頁、雙擊還原（各頁只給外觀與文案）
│  │  ├─ EditorialPortrait.ts 人像渲染（可注入 shader；待機時不重畫）
│  │  ├─ PageFire.ts          全頁特效層（可注入燒痕 shader 與光束特效；光束可用 reached 延後開燒）
│  │  ├─ particlePool.ts      共用粒子池（環狀覆寫、單一 Points）
│  │  └─ _portrait-layers.scss 共用圖層樣式（特效層、下一頁 iframe、震動），兩頁 @use
│  ├─ cyber/                  Cyber Portrait：共用 src/editorial 的人像、燒灼遮罩、自燃、下一頁邏輯，只換外觀
│  │  ├─ main.ts              進入點：呼叫 bootPortraitPage，傳入科技版 shader、崩解層、走線特效
│  │  ├─ shaders.ts           人像 shader：HUD 虹膜、電路紋、全像氣場、掃描線與訊號干擾
│  │  ├─ techBurn.ts          全頁「數位崩解」顯示 shader（取代卡通燒痕）
│  │  ├─ eyeBeam.ts           眼睛晶片／鎖定框／像素碎片（介面同 editorial/eyeFire.ts）
│  │  ├─ circuitTrace.ts      電路入侵走線（取代雷射）：曼哈頓 PCB 路徑、支線、焊點
│  │  ├─ techTheme.ts         配色
│  │  ├─ splash.ts            發動演出「SYSTEM OVERRIDE」
│  │  └─ style.scss           深色 HUD 版面
│  ├─ main.ts                 方塊練習：方陣、Raycaster 點擊變色、波浪動畫、效能面板
│  ├─ style.scss              方塊練習頁樣式
│  ├─ cinema/
│  │  ├─ main.ts              電影院選位：狀態共用材質、選位流程、模擬訂位 API
│  │  └─ style.scss           選位面板樣式
│  ├─ product/
│  │  ├─ main.ts              商品頁進入點：狀態、UI、載入流程、購物車
│  │  ├─ ProductViewer.ts     可重用 3D 檢視器 class（不含商品業務邏輯）
│  │  ├─ loadProduct.ts       GLTFLoader + MeshoptDecoder、KHR_materials_variants
│  │  ├─ products.ts          商品資料（名稱、價格、尺寸、配色、授權）
│  │  └─ style.scss           商品頁樣式（RWD）
│  ├─ diorama/
│  │  ├─ main.ts              導覽頁進入點：狀態、UI、射線檢測、標籤、介紹卡
│  │  ├─ Stage.ts             renderer、後製（Bloom / Outline）、相機、飛行動畫
│  │  ├─ World.ts             組裝場景、日夜 / 雨過渡、動畫、開場搭建
│  │  ├─ hotspots.ts          12 個物品的故事內容
│  │  ├─ ambience.ts          Web Audio 合成環境音
│  │  ├─ style.scss
│  │  └─ world/               textures / materials / helpers / buildShop / buildStreet / buildProps / buildSky / effects
│  ├─ house/                  與 diorama/ 相同結構的獨立副本（兩者互不影響）
│  ├─ web/
│  │  ├─ main.ts              段落設定、捲動 → 變形、指標 → 推開 / 漣漪、導覽點
│  │  ├─ ParticleField.ts     Points + ShaderMaterial；4 組形狀 attribute
│  │  ├─ shapes.ts            球體 / 環面結（MeshSurfaceSampler）/ 波浪 / 文字（Canvas 取樣）
│  │  ├─ shaders.ts           vertex（變形、波浪、推開、漣漪）/ fragment（圓點、配色）
│  │  └─ style.scss
│  ├─ drive/
│  │  ├─ main.ts              狀態、UI、每幀流程（操作 → 物理 → 同步 → 區域 → 鏡頭）
│  │  ├─ Car.ts               RaycastVehicle 車輛 + 玩具車模型、跳躍、重置
│  │  ├─ world.ts             小島、邊界、樹、跳台、可撞物件（大字、球瓶、木箱）
│  │  ├─ zones.ts             作品區域資料與圓台
│  │  ├─ Grass.ts             草（InstancedMesh + onBeforeCompile 風與車子推倒）
│  │  ├─ Input.ts / CameraRig.ts / Dust.ts / audio.ts
│  │  └─ style.scss
│  ├─ lights/
│  │  ├─ main.ts              段落設定（光源權重、主燈、偏移、Bloom）、捲動混合、指標、點擊換色
│  │  ├─ LightStage.ts        雕塑、五種光源與可見燈具（燈泡、光束 Shader、發光面板、霓虹環、追逐燈）
│  │  └─ style.scss           沿用 web 版型，主色改暖色
│  ├─ market/
│  │  ├─ main.ts              狀態、燈光控制台、情境預設、點擊攤位
│  │  ├─ Stage.ts             renderer、Bloom、controls；RectAreaLightUniformsLib.init()
│  │  ├─ Stall.ts / stalls.ts 攤位建模與資料（霓虹、燈箱、燈條、工作燈、道具）
│  │  ├─ neon.ts / neonIcons.ts  霓虹燈管（核心 + 外暈）、點亮閃爍 PowerSwitch、圖示筆畫
│  │  ├─ LedStrip.ts          燈條 Shader（5 種模式、LED 顆粒）+ RectAreaLight
│  │  ├─ StringLights.ts      街道串燈（InstancedMesh + instanceColor）
│  │  ├─ Gate.ts              牌樓跑馬燈（貼圖 offset 捲動）+ 追逐燈泡
│  │  ├─ Crowd.ts             人潮（InstancedMesh）
│  │  ├─ Street.ts            水泥地面、大樓、熱氣
│  │  └─ textures.ts / ambience.ts / style.scss
│  └─ world/
│     ├─ main.ts              綠球場景進入點：renderer、鏡頭、燈光、lil-gui 面板、拖曳、每 0.5 秒 styleGrade.scan()
│     ├─ styleGrade.ts        畫面風格統一：onBeforeCompile 注入全場色調（陰影偏淡紫、整體往粉色）＋寫實貼圖降對比，共用 uniform 即時調整
│     ├─ softLayerPass.ts     柔邊圖層：浮空小星球（layer 2）單獨畫到 RenderTarget → 兩趟高斯模糊 → 輪廓用模糊版合成回畫面（天空背景之後、主場景之前）
│     ├─ foregroundBlur.ts    前景模糊（移軸）：主場景畫完後複製畫面 → 半解析度高斯模糊 → 依畫面高度疊回（底部最糊，主要是前景番茄醬）
│     ├─ debug/               surfaceDrag（貼球面拖曳）、cameraPlaneDrag（鏡頭座標拖曳）、groundPathEditor（在綠球上編輯小徑路點）
│     ├─ godRays.ts          畫面上方的森林光束：全螢幕疊加、平行左上往右下的光（每幀最後畫）
│     └─ objects/             obj.ts 組裝；ketchup（醬汁質感：清漆、亮邊、接觸陰影、流動高光、氣泡、小豬漣漪）、house、pig／pigCloud／pigRig（存錢筒小豬的腳、耳朵、尾巴動作）、campfire、shiitake、treasureChest（寶箱＋滿出來的漢堡＋金色閃光）、retroArcade（GameHall 左邊的復古街機）、danceMachine（跳舞機「電波 STEP!」：可複製、箭頭跟著 BPM 閃）、pineappleBun（菠蘿麵包：跟著鏡頭定位，固定浮在畫面左側的番茄醬海上、載浮載沉）、critters（島上生物：蝴蝶、蜜蜂、蜻蜓、蚱蜢、小蜘蛛，輪流出現）、happyFatShop（Happy Fat 小店：厚度、換色、煙囪冒煙）、pond（小水潭：程式產生，水面 shader 漣漪＋岸邊石頭、荷葉、香蒲；草叢用遮罩避開）、mainHallSlide（龍兔的家三樓 → 水潭的溜滑梯，終點跟著水潭走；getRide 給小豬滑）、pigAdventure（小豬溜滑梯冒險：進門 → 溜滑梯 → 水潭濺水花、噴魚排、撿魚排）、projectRoomStyle（projectRoom 的香菇屋風格：換色＋圓塔、凸窗、背面窗、石台，可開關）、beeSwarm（香菇 shiitake_3 的蜜蜂巢蜂群：小豬經過 80% 機率追牠、小豬 1.2 倍速）、pigHouse（綠球上的豬屋：原本豬豬樹屋上的豬造型小屋獨立出來，可拖曳複製，佈局在 pigHouseLayout.ts）、partBucket（程式建模共用：可重現亂數、同材質零件合併）、floatingIsland、groundDetail（綠球斑塊／陰影帶／草叢／小徑／小道具；自訂小徑存在 groundPathsLayout.ts）、各種食物
├─ openspec/
│  ├─ project.md              專案規範（改程式前必讀）
│  ├─ config.yaml             OpenSpec CLI 設定（schema: spec-driven）
│  ├─ templates/              六階段文件範本
│  ├─ changes/                進行中的 change（封存至 changes/archive/）
│  └─ specs/                  已確立的規格
└─ docs/
   ├─ Architecture/README.md  本文件
   └─ Engineering Evidence/   每個變更的交付佐證
```

預計擴充的 `src/` 分層（新增程式時依此放置）：`core/`（renderer、camera、loop）、`scene/`（場景物件）、`interaction/`（輸入處理）、`utils/`、`styles/`。

## 3. 頁面

採 Vite 多頁面：每個頁面一個 HTML 進入點，build 時列在 `vite.config.ts` 的 `build.rolldownOptions.input`。

### 3.1 方塊練習（`/`）

1. 建立 `Scene`、`PerspectiveCamera`、`WebGLRenderer`（pixelRatio 上限 2），canvas append 到 `#app`
2. 迴圈建立 `GRID_SIZE²` 個方塊：共用 geometry、各自一份 material，放入 `Group`
3. Raycaster（`intersectObjects`）點擊變色，以按下 / 放開距離區分點擊與拖曳
4. `setAnimationLoop` 以 `THREE.Timer` 計算時間，做波浪動畫並每 0.5 秒更新效能面板（FPS、draw calls、三角形）

### 3.2 電影院選位（`/cinema.html`）

1. 影廳：地板、階梯、銀幕、8 × 12 座位（`mergeGeometries` 合併椅墊 + 椅背，全部共用）
2. 4 個狀態材質（available / hover / selected / sold）共用；改外觀一律替換 `mesh.material` 參考
3. 座位資料 `SeatInfo` 與 Mesh 分離，以 `Map` 由 Raycaster 結果反查
4. 送出訂位走 `_actions.submitBooking`（loading / success / error），API 以 `fakeBookingApi` 模擬

### 3.3 商品 3D 展示（`/product.html`）

1. `ProductViewer`：透明背景 renderer + CSS 漸層、RoomEnvironment（PMREM）環境照明、`NeutralToneMapping`、平行光只投陰影到 `ShadowMaterial` 地面
2. `loadProduct`：`loadAsync` 回報進度；`parser.associations` + `parser.getDependency('material')` 實作 `KHR_materials_variants` 配色切換（不分大小寫、只採最後一次請求）
3. 模型依包圍盒置中貼地，依包圍球半徑自動取景、設定陰影範圍與縮放限制
4. 按需渲染：只有 controls `change`、配色切換、resize、重設動畫時才重畫
5. UI：載入進度 / 錯誤重試 / WebGL 不支援、`?variant=` 可分享連結、尺寸與加入購物車（模擬 API）、toast
6. `product.html` 以 `<link rel="preload">` 提早下載模型

### 3.4 3D 店面導覽（`/diorama.html`）

1. 全部物件由程式產生：Canvas 2D 貼圖、共用材質、InstancedMesh（串燈、道路虛線）、Points（星星）、LineSegments（雨）、Sprite（煙、月亮）
2. `Stage`：EffectComposer（Render → Bloom → Outline → Output）；HalfFloat + MSAA；陰影貼圖按需更新
3. `World`：nightness / rain 朝目標值平滑插值，統一更新天空 Shader、霧、光源、發光材質、霓虹亮度、Bloom 強度
4. 互動：Raycaster 找 `userData.hotspot` → OutlinePass 外框 + 投影到螢幕的 HTML 標籤；點擊 → 介紹卡、`flyTo`、網址 `#id`
5. 開場搭建動畫以實際時間計算；`prefers-reduced-motion` 直接完成

### 3.5 互動粒子網頁（`/web.html`）

1. 固定背景 canvas（alpha）+ 一般捲動的 HTML 段落；滑鼠事件由 window 統一處理
2. 24,000（手機 12,000）粒子，單一 `Points` = 1 次 draw call；每顆粒子存 4 組形狀座標
3. Vertex shader 以 `uMorph` 分段 smoothstep 混合形狀（亂數錯開）、計算波浪、滑鼠推開、點擊漣漪
4. 捲動位置（可為小數）決定 morph、配色、群組位置與透明度，CPU 端以指數平滑追蹤
5. 範例清單段落連到所有範例頁

### 3.6 夜市燈光（`/market.html`）

1. 8 個攤位：霓虹圖示（TubeGeometry 核心 + 外暈）、招牌燈箱（Canvas 自發光）、LED 燈條（Shader）+ RectAreaLight、工作燈 PointLight
2. `PowerSwitch`：開燈時依「持續時間、亮度」步驟播放閃爍，模擬霓虹 / 日光燈點亮
3. 燈條共用 uniform（時間、速度、模式）；RectAreaLight 顏色由 CPU 以相同公式計算代表色
4. 串燈與牌樓燈泡為 InstancedMesh，每幀改 instanceColor（HDR 值 > 1 產生 Bloom）；跑馬燈以貼圖 offset 捲動
5. 地面：霧面水泥（程式產生貼圖 + bumpMap、roughness 1），不反光
6. 基本光：HemisphereLight + 補光 DirectionalLight，強度由「環境光」滑桿控制
7. 控制台 state → `apply()` 同步 3D；情境預設一次設定多項；手動調整即清除情境標示

### 3.7 燈光互動網頁（`/lights.html`）

1. 中央白色霧面球、鉻金屬環面結、石材方塊：分別用來看光的顏色、反光、陰影
2. 五種光源同時存在，以「權重」控制亮度；權重由捲動位置在相鄰段落之間混合，並平滑追蹤
3. 滑鼠射線打到垂直平面（游標光、面光源）或地面（聚光燈照射點）；RGB 轉速跟著滑鼠 x
4. 光束：加法混合的開口圓柱 + 自訂 Shader（沿長度與面向淡出）；注意 `pow(0, y)` 在 Metal 為 NaN
5. 手機：不開陰影、降低解析度

### 3.8 開車逛小島（`/drive.html`）

1. cannon-es：重力 -15、SAPBroadphase、allowSleep；固定步長 `step(1/60, dt, 3)`
2. 車：方塊底盤 + RaycastVehicle（四條射線懸吊），四輪驅動、速度相關轉向限制、跳躍為向上衝量
3. 可撞物件：剛體 + Mesh 配對，每幀複製位置；大字為多個 Box 組成的複合剛體；一開始睡眠
4. 作品區域：車子水平距離 < 半徑即顯示卡片，Enter 導向
5. 草：數萬根 instance，vertex shader 依「根部位置 + 時間」計算陣風與抖動、依車子距離推倒；沿用 MeshStandardMaterial 保留光照 / 陰影 / 霧
6. 鏡頭固定俯角跟車（看向車前方），滑鼠拖曳改方位角、滾輪縮放；太陽陰影相機跟著鏡頭焦點
7. ⚠️ cannon-es 注意：設定 position 後要 `aabbNeedsUpdate`；`updateWheelTransform` 會重設 `isInContact`

### 3.9 科技感互動人像（`/cyber.html`）

1. 與 `editorial.html` 同版面、同互動（按住 3 秒發射、拖動軌跡、>10% 自行擴散、燒光進下一頁、雙擊還原）
2. 共用方式：兩頁的 main.ts 都只呼叫 `bootPortraitPage({...})`；外觀透過 `shaders`、`pageFire: { burnFragment, createEffect }`、`playSplash` 注入，不給時就是 editorial 的預設外觀
3. 新頁只需提供 uniform 名稱相同的 shader 與實作 `BeamEffect` 介面的光束 class
4. 燒光後的下一頁是 `/happyfat/about`（vite.config.ts 代理到介紹站）：同來源 → pushState 軟跳轉，不重新載入、不閃

## 4. 指令

| 指令 | 用途 |
| --- | --- |
| `npm run dev` | 啟動 Vite dev server（http://localhost:5173/ 、/cinema.html、/product.html、/diorama.html、/house.html、/web.html、/lights.html、/market.html、/drive.html） |
| `npm run build` | `tsc` 型別檢查 + `vite build` 輸出至 `dist/` |
| `HAPPYFAT_DEV_ORIGIN=http://localhost:5191 npm run dev` | dev server 會把 `/happyfat/*` 代理到介紹站（react_happyfat_introduce，`base: '/happyfat/'`）；editorial／cyber 燒光後的下一頁 `/happyfat/about` 需要它同時在跑。預設 5191，換 port 時用此變數覆寫 |
| `npm run preview` | 預覽 build 結果 |
| `Blender --background --factory-startup --python-exit-code 1 --python tools/blender/tests/run.py` | lowpoly_kit 測試（詳見 `tools/blender/README.md`） |
| `python3 -m unittest discover -s tools/blender/tests -p "test_plan_schema.py"` | plan 驗證測試（不需要 Blender） |
| `python3 -m unittest discover -s tools/blender/tests -p "test_shapes.py"` | 幾何產生器與零件庫拓撲測試（不需要 Blender） |
| `python3 -m unittest discover -s tools/blender/tests -p "test_visual_metrics.py"` | Visual QA 計算與 atlas 配置測試（不需要 Blender） |
| `python3 -m unittest discover -s tools/blender/tests -p "test_surface_pure.py"` | Surface Engine 純 Python 測試：貼圖、PNG、provider（含 ComfyUI mock） |
| `python3 tools/blender/scripts/prepare_textures.py <plan>` | 建模前生成外部 provider（本機 ComfyUI）的貼圖快取 |
| `node tools/blender/tests/threejs_plan_check.mjs <plan.json>` | 依 plan 檢查 GLB 在 Three.js 的結構、射線、draw call |
| `node tools/blender/tests/threejs_scene_check.mjs` | 檢查場景 GLB：群組、每棟建築的門、InstancedMesh、draw call |
| `python3 tools/blender/tests/e2e.py` | Test A／B 端到端驗收（19 條條件，輸出在暫存目錄） |
| `uv run --no-project --with "mcp>=2,<3" python tools/blender/tests/mcp_smoke.py` | lowpoly MCP server 煙霧測試 |

## 4.1 Blender 建模流程

AI 透過 MCP for Blender 建模時，一律使用 `tools/blender/lowpoly_kit`：Custom Mesh／Extrude／Inset／Boolean Union 建出連續拓撲，依 12 種 profile（`building_shell`、`roof`、`trim`、`opening`、`glass`、`decoration`、`vegetation`、`tile_array`、`organic`、`terrain`、`road`、`water_surface`）以程式驗證拓撲指標（含 Connected Components、自我交叉、島數／三角面上限、縮放），並以 Geometry QA 對照 plan 檢查位置與懸空，全部通過才匯出 GLB。每棟建築一個根 Empty，需要點擊或動畫的零件保留為獨立 Object。

建模前先規劃：AI 分析參考圖後輸出 `ReferenceSpec`，再輸出 `AssetPlan`／`ScenePlan` JSON（`tools/blender/plans/`）。每個欄位都標示 observed／inferred；用 `api.validate_plan` 驗證，使用者確認後才建模。細節程度由 `DetailConfig` 的 10 個參數分別控制（含 Surface Engine 的 `surface_quality`、`surface_detail`、`bake`）。流程寫在 `tools/blender/WORKFLOW.md`，`.cursor/rules/blender-modeling.mdc` 與 `.claude/skills/blender-modeling/SKILL.md` 都指向它。Phase 路線見 `openspec/changes/add-asset-plan-schema/design.md` §0。

建模由 `api.build_asset_from_plan` 依 plan 確定性產生：

- 零件庫（`components/`）的每個 kind 都用 `shapes.py` 的產生器建出封閉流形，不用 primitive 堆疊。
- orchestrator 依序：建立 Object → 編輯 parent（屋頂、磚面）→ Boolean Union（煙囪）→ wobble（手繪感）→ bevel（稜角高光）→ Surface Engine（palette atlas + vertex color、貼圖、UV、AO bake、decal）→ profile 驗證 → Geometry QA → Texture QA → 預算檢查 → 匯出 GLB → 貼圖轉 WebP → GLB 貼圖檢查。
- Surface Engine（`lowpoly_kit/surface/`，OpenSpec `add-texture-surface-engine`）：plan 材質的 `surface` 決定材質類別、圖樣、色票、圖樣尺寸、UV 策略、解析度等級與來源。貼圖由 numpy 程序手繪產生（色票鎖定、無縫平鋪；可換成圖庫、手繪或本機 ComfyUI 的快取），UV 以公尺為單位投影；AO 用 Cycles 烘到 TEXCOORD_1；Material Builder 只產生 glTF 匯得出的節點並設定 color space。沒有 surface 的材質維持 palette atlas。
- Visual QA（`api.validate_visual`）和正面參考圖比較輪廓 IoU、元件位置 IoU、色差，以及 reference `surfaces[]` 的材質區域（色彩分布、細節密度、紋理比例、風格；只 warn），並輸出疊圖給 AI 寫評語；判定只看數字。
- 匯出：meshopt 壓縮（頁面要設定 MeshoptDecoder）、貼圖轉 WebP（GLTFLoader 原生支援），每個 GLB 旁有 manifest（可點擊節點、動畫群組、場景燈光、貼圖統計）。
- `lowpoly` MCP server（`.mcp.json`、`.cursor/mcp.json`）把建模流程包成正式工具，在背景 Blender 執行。
- 場景由 `api.build_scene_from_plan` 依 ScenePlan 組裝：資產只建一次，擺放是共用 mesh 的複本；地形在建築與道路周圍自動整平；樹用 GPU instancing。Scene QA 檢查重疊、壓道路、地面不平、階層與預算。

## 5. 開發規範重點

- 完整規範見 `openspec/project.md`
- 單一 `state` 物件；`click` / `_actions` / `_handlers` 分層；非同步三段狀態
- SCSS 巢狀、`@use` / `@forward`，禁止 `@import`
- Three.js：loop 用 `THREE.Timer`（`THREE.Clock` 已棄用）、移除物件要 `dispose()`
- 材質：有幾種外觀就建幾個材質，改外觀用「換材質參考」而非 `material.color.set()`

## 6. 已知事項

- `market` 使用 RectAreaLight，`RectAreaLightUniformsLib` 的查表資料約 250 KB，使該頁 JS 較大

- 商品模型 MaterialsVariantsShoe 為 © 2021 Shopify、CC BY 4.0，頁面必須保留出處標示

- build 產出的 JS 約 555 KB（gzip 約 138 KB），超過 Vite 500 KB 提醒門檻，主因為 Three.js 本體；需要時再以動態 `import()` 拆分

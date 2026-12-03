import { EditorialPortrait, type PortraitShaders } from './EditorialPortrait'
import { computeEyeOffsets } from './eyeFollow'
import { PageFire, type PageFireOptions } from './PageFire'
import { NextPage } from './NextPage'
import type { PortraitManifest } from './types'
import { PORTRAIT_ASSET_BASE } from './types'

/**
 * 互動人像頁的共用流程（editorial.html、cyber.html 共用）：
 * 眼神跟隨 → 按住 3 秒蓄力發射 → 拖動燒出軌跡 → 放開後超過 10% 自燃 → 燒光進下一頁 → 雙擊還原。
 *
 * 各頁只需要提供「外觀」：人像 shader、燒痕顯示 shader、光束特效、發動演出、文案。
 * 以前兩頁各有一份幾乎一樣的 main.ts（約 250 行），改一邊很容易忘了另一邊；集中在這裡就只有一份。
 */
export type PortraitPageOptions = {
  /** 頁面最外層（燒光後要隱藏）與人像區外框（決定載入後預設的視線方向）的選擇器 */
  rootSelector: string
  stageWrapSelector: string
  /** 人像 shader（不給 = editorial 的寫輪眼／黑焰） */
  shaders?: PortraitShaders
  /** 全頁特效層的外觀（不給 = 卡通火） */
  pageFire?: PageFireOptions
  /** 發動演出（黑幕、系統覆寫畫面…） */
  playSplash: () => void
  /** 演出開始後多久才真的發射（毫秒）：等演出把畫面「打開」，光束才從裡面出現 */
  fireDelayMs: number
  /** 載入完成後的狀態列文字 */
  readyStatus: string
  /** 燒光後要前往的下一頁、以及燒穿洞裡先顯示的截圖 */
  nextPageUrl: string
  revealImage: string
}

/** 燒光後等多久才切到下一頁（讓最後的角落燒完） */
const SWITCH_DELAY_MS = 600
/**
 * 按住發射：
 * 1. 按住滑鼠左鍵 HOLD_MS（3 秒）→ 發射，落點開始燒（整頁都能燒）
 *    最後 CHARGE_MS 眼睛逐漸變化（蓄力）；不到 3 秒放開 → 取消
 * 2. 發射中必須一直按住；拖動時光束跟著走、沿路燒出軌跡，停在原地範圍越燒越大
 * 3. 放開 → 光束立刻消失，接著「自然判定」：燒黑面積 > 畫面 10% 就開始自燃
 */
const HOLD_MS = 3000
const CHARGE_MS = 1000

export function bootPortraitPage(options: PortraitPageOptions) {
  const stage = document.querySelector<HTMLElement>('[data-ref="stage"]')!
  const statusEl = document.querySelector<HTMLElement>('[data-ref="status"]')!
  const errorEl = document.querySelector<HTMLElement>('[data-ref="error"]')!

  if (!EditorialPortrait.isWebGLAvailable()) {
    errorEl.hidden = false
    throw new Error('WebGL unavailable')
  }

  // ── 1. 人像與全頁特效層 ──
  const portrait = new EditorialPortrait(stage, options.shaders)
  /** 全頁特效層：光束與燒痕畫在整頁最上層，標題、文字、照片都燒得到 */
  const pageFire = new PageFire(options.pageFire)
  // 開發模式掛到 window，方便在 console／自動化測試裡看 coverage、isSpreading
  if (import.meta.env.DEV) Object.assign(window, { __pageFire: pageFire, __portrait: portrait })

  // ── 2. 燒穿後露出下一頁 ──
  /**
   * 1. 發射期間：洞裡畫下一頁的截圖，不必先載入真頁面
   * 2. 開始自燃：偷偷把真的下一頁載進 iframe（clip-path 只露出燒穿的地方）；
   *    頁面載入完成後，洞裡的截圖淡出、改看真的頁面
   * 3. 燒光：iframe 先切成全畫面，再真的換頁過去。
   *    下一頁若在另一個 port（不同來源），瀏覽器不允許用 pushState 把網址換成別的來源，
   *    所以改成「先蓋滿、再跳轉」：跳轉那一刻畫面本來就長得一樣，看起來不會跳。
   *    同來源的網址會自動改回 pushState 軟跳轉（完全不重新載入），見 NextPage。
   */
  pageFire.setRevealImage(options.revealImage)
  let nextPage: NextPage | null = null

  pageFire.onSpreadStart = () => {
    const next = new NextPage(options.nextPageUrl)
    nextPage = next
    pageFire.onClip = (data, w, h, cell) => next.setClip(data, w, h, cell)
    void next.ready.then(() => {
      if (nextPage === next) pageFire.showLive()
    })
  }

  pageFire.onSpreadDone = () => {
    const next = nextPage
    if (!next) return
    // 等下一頁真的準備好（通常早就好了），再多等一下讓最後的角落燒完
    void next.ready.then(() =>
      setTimeout(() => {
        next.activate()
        // 3D 人像與特效層都用不到了：停掉並釋放 GPU 資源，本頁內容也隱藏
        portrait.dispose()
        pageFire.dispose()
        // 用 style 而不是 hidden 屬性：根元素有 display: grid，會蓋掉 [hidden] 的 display: none
        const root = document.querySelector<HTMLElement>(options.rootSelector)
        if (root) root.style.display = 'none'
      }, SWITCH_DELAY_MS),
    )
  }

  pageFire.bindPortrait(
    () => portrait.getEyePagePositions(),
    () => portrait.pxPerUnit,
  )
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  const setStatus = (text: string) => {
    statusEl.textContent = text
  }

  // ── 3. 載入素材 ──
  const onPointer = (clientX: number, clientY: number) => {
    const manifest = portrait.getManifest()
    if (!manifest) return
    const { left, right } = computeEyeOffsets(
      clientX,
      clientY,
      portrait.getInteractionRect(),
      manifest,
      portrait.getLookLayout(),
      reducedMotion,
    )
    portrait.setLook(left, right)
  }

  const load = async () => {
    try {
      const manifestUrl = `${PORTRAIT_ASSET_BASE}/portrait.manifest.json`
      const res = await fetch(manifestUrl)
      if (!res.ok) throw new Error(`manifest ${res.status}`)
      const manifest = (await res.json()) as PortraitManifest
      await portrait.loadAssets(manifest, PORTRAIT_ASSET_BASE)
      setStatus(reducedMotion ? '靜態展示 · 減少動態偏好' : options.readyStatus)
      const wrap = document.querySelector<HTMLElement>(options.stageWrapSelector)
      if (wrap) {
        const r = wrap.getBoundingClientRect()
        onPointer(r.left + r.width * 0.65, r.top + r.height * 0.42)
      }
    } catch (err) {
      console.error(err)
      errorEl.hidden = false
      setStatus('載入失敗')
    }
  }
  void load()

  // ── 4. 按住發射 ──
  const hold = {
    /** 左鍵是否按著、從什麼時候開始按 */
    down: false,
    since: 0,
    /** 最新的指標位置（client 座標） */
    x: 0,
    y: 0,
    firing: false,
    /** 剛發射過：放開時瀏覽器會補送一個 click，要吞掉（不然按著連結 3 秒放開會跳頁） */
    swallowNextClick: false,
  }

  /** client 座標 → 頁面座標（含捲動）：燒痕存頁面座標，捲動時才會黏在內容上 */
  const toPage = (clientX: number, clientY: number) => ({ x: clientX + window.scrollX, y: clientY + window.scrollY })

  /** 自燃中、還沒燒光：這段期間所有點擊無效，也不能發射（火停不下來） */
  const isLocked = () => pageFire.isSpreading && !pageFire.spreadDone

  let fireTimer = 0

  /**
   * 畫面震動：光束射出時整頁輕震約 0.25 秒（CSS 動畫，見 _portrait-layers.scss .is-shaking）。
   * 先移除 class、強制瀏覽器重新計算一次樣式（讀 offsetWidth），再加回去 → 連續觸發也會重播動畫。
   */
  const shakeScreen = () => {
    const body = document.body
    body.classList.remove('is-shaking')
    void body.offsetWidth
    body.classList.add('is-shaking')
    window.setTimeout(() => body.classList.remove('is-shaking'), 300)
  }

  const startFire = () => {
    options.playSplash()
    // 先進入「發動中」狀態：之後的放開、拖動都照發射中處理（放開會取消還沒射出的光束）
    hold.firing = true
    hold.swallowNextClick = true
    portrait.setFiring(true)
    // 發射中禁止反白文字：拖動時不然會一路把文字選起來
    document.documentElement.classList.add('is-lasering')
    window.getSelection()?.removeAllRanges()
    // 演出把畫面打開後才真的發射；從「那時候」的指標位置開始
    fireTimer = window.setTimeout(() => {
      if (!hold.firing) return
      pageFire.start(toPage(hold.x, hold.y))
      shakeScreen()
    }, options.fireDelayMs)
  }

  /** 放開（或視窗失焦、指標被取消）：停止發射、取消蓄力，並馬上做一次自燃判定 */
  const release = () => {
    hold.down = false
    portrait.setCharge(0)
    if (!hold.firing) return
    hold.firing = false
    // 演出中就放開：還沒射出的光束直接取消
    clearTimeout(fireTimer)
    pageFire.stop()
    portrait.setFiring(false)
    document.documentElement.classList.remove('is-lasering')
    pageFire.evaluateSpreadSoon()
  }

  const tickHold = () => {
    requestAnimationFrame(tickHold)
    // 自燃中、或已經整頁燒光（等雙擊還原）：都不能蓄力發射
    if (pageFire.isSpreading || reducedMotion || !hold.down || hold.firing || !portrait.getManifest()) return
    const held = performance.now() - hold.since
    portrait.setCharge((held - (HOLD_MS - CHARGE_MS)) / CHARGE_MS)
    if (held >= HOLD_MS) startFire()
  }
  requestAnimationFrame(tickHold)

  // ── 5. 輸入事件 ──
  window.addEventListener(
    'pointerdown',
    (event) => {
      onPointer(event.clientX, event.clientY)
      hold.x = event.clientX
      hold.y = event.clientY
      // 只認左鍵（右鍵、中鍵不觸發）；自燃中按了也沒用
      if (event.button !== 0 || isLocked()) return
      hold.down = true
      hold.since = performance.now()
    },
    { passive: true },
  )

  window.addEventListener(
    'pointermove',
    (event) => {
      onPointer(event.clientX, event.clientY)
      hold.x = event.clientX
      hold.y = event.clientY
      // 發射中：光束跟著指標走
      if (hold.firing) pageFire.moveTo(toPage(event.clientX, event.clientY))
    },
    { passive: true },
  )

  // 放開的各種情況：正常放開、指標被系統取消（例如觸控被當成捲動）、切走視窗
  window.addEventListener('pointerup', release)
  window.addEventListener('pointercancel', release)
  window.addEventListener('blur', release)

  // 按著連結拖動會觸發瀏覽器原生的拖放，拖放一開始就不再送 pointermove → 蓄力或發射中禁止拖放
  document.addEventListener('dragstart', (event) => {
    if (hold.down) event.preventDefault()
  })

  // 捲動時指標在頁面上的位置其實變了：發射中要更新落點
  window.addEventListener(
    'scroll',
    () => {
      if (hold.firing) pageFire.moveTo(toPage(hold.x, hold.y))
    },
    { passive: true },
  )

  const swallow = (event: Event) => {
    event.preventDefault()
    event.stopPropagation()
  }

  /**
   * 點擊規則（capture 階段攔截，點到連結時不要順便跳頁）：
   * - 自燃中：點擊完全無效
   * - 剛發射完放開的那一下 click：吞掉
   */
  document.addEventListener(
    'click',
    (event) => {
      if (isLocked()) return swallow(event)
      if (!hold.swallowNextClick) return
      hold.swallowNextClick = false
      swallow(event)
    },
    { capture: true },
  )
  // 放開後如果瀏覽器沒有補送 click（例如放開時已經在別的元素上），下一次正常的點擊不能被吞掉
  window.addEventListener(
    'pointerdown',
    () => {
      if (!hold.firing) hold.swallowNextClick = false
    },
    { capture: true },
  )

  document.addEventListener('dblclick', (event) => {
    // 自燃中雙擊也無效；整頁燒光之後才能雙擊還原
    if (isLocked()) return swallow(event)
    pageFire.clear()
    nextPage?.dispose()
    nextPage = null
    // 雙擊會順便反白文字，還原時一起取消
    window.getSelection()?.removeAllRanges()
  })

  document.addEventListener('visibilitychange', () => {
    portrait.setPaused(document.hidden)
  })

  window.addEventListener('beforeunload', () => {
    portrait.dispose()
    pageFire.dispose()
  })
}

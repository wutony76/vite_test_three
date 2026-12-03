import * as THREE from 'three'
import { TECH } from './techTheme'

/**
 * 電路入侵走線（取代雷射）：從眼睛到落點長出一條「電路板走線」。
 *
 * 走線長相：
 * - 只走水平／垂直（曼哈頓路徑），轉角切成 45° 斜角 → 像 PCB 上的銅線
 * - 轉角中間有一顆小導孔（via），旁邊冒出幾條短支線，末端是方形焊點
 * - 線上有一顆顆資料光點往目標流（主線快、支線慢）
 * - 發射時走線從眼睛「爬」到目標（前端白色亮點）；放開時淡出
 *
 * 為什麼每幀重建幾何、而不是用一張長方形旋轉（雷射的做法）：
 * 走線是折線，形狀隨目標位置改變。每幀把折線拆成一個個小長方形（quad）寫進同一個 BufferGeometry，
 * 頂點數很少（最多 MAX_QUADS × 4），一個 draw call 畫完，成本跟雷射差不多；
 * 眼睛與目標都沒動時直接沿用上一幀的幾何。
 *
 * 路徑穩定的關鍵：轉折位置用「眼睛到目標距離的比例」（f1、f2、f3）決定，每次發射才重抽一次。
 * 拖動時比例不變 → 走線跟著平滑變形；若每幀重抽，走線會瘋狂跳動。
 *
 * 座標系：頁面 CSS px，x 向右、y 向上（= −pageY），跟 EyeBeam 一致。
 */

/** 一隻眼睛最多幾個長方形（主線約 10 段＋導孔＋支線＋焊點，留餘裕） */
const MAX_QUADS = 64
/** 主線總寬（含外圈光暈，unit = 照片高度）：約 26px，實心線本體約 10px */
const TRACE_WIDTH = 0.034
/** 支線寬度比例 */
const BRANCH_SCALE = 0.55
/** 轉角斜切長度（px 上限） */
const CHAMFER = 14
/** 走線生長速度（unit／秒）：約 0.15 秒爬過一張照片的高度 */
const GROW_SPEED = 6
/** 放開後淡出時間（秒） */
const FADE_OUT = 0.18
/** 每條主線的支線數 */
const BRANCHES = 4

/** aKind：0 = 主線、1 = 支線、2 = 焊點／導孔 */
const MAIN = 0
const BRANCH = 1
const PAD = 2

const vertex = /* glsl */ `
attribute float aDist;
attribute vec2 aUv;
attribute float aKind;
varying float vDist;
varying vec2 vUv;
varying float vKind;
void main() {
  vDist = aDist;
  vUv = aUv;
  vKind = aKind;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

/**
 * 線段的 aUv.y = 橫切面位置（−1..1，0 = 中心線）；焊點的 aUv = 方塊內座標（−1..1）。
 * aDist = 這個點沿著走線離眼睛多遠（px）：用來做「生長」（超過 uHead 不畫）與「光點流動」。
 */
const fragment = /* glsl */ `
uniform float uHead;
uniform float uGrowing;
uniform float uTime;
uniform float uFade;
varying float vDist;
varying vec2 vUv;
varying float vKind;

void main() {
  if (vDist > uHead) discard;
  vec3 col;
  float a;

  if (vKind > 1.5) {
    // 焊點：方框＋中心實心小方塊（中間挖空一圈）
    vec2 q = abs(vUv);
    float d = max(q.x, q.y);
    float ring = step(0.55, d);
    float dotC = step(d, 0.28);
    if (ring < 0.5 && dotC < 0.5) discard;
    col = dotC > 0.5 ? ${TECH.white} : ${TECH.cyan};
    a = 1.0;
  } else {
    float y = abs(vUv.y);
    float aa = fwidth(y) * 1.2 + 1e-4;
    float body = 1.0 - smoothstep(0.38 - aa, 0.38 + aa, y);
    float core = 1.0 - smoothstep(0.14 - aa, 0.14 + aa, y);
    float glow = pow(1.0 - clamp(y, 0.0, 1.0), 1.5) * 0.55;
    bool branch = vKind > 0.5;
    // 資料光點：主線每 70px 一顆、每秒跑 1100px；支線每 40px、每秒 450px
    float period = branch ? 40.0 : 70.0;
    float speed = branch ? 450.0 : 1100.0;
    float packet = step(0.7, fract((vDist - uTime * speed) / period));
    vec3 bodyCol = mix(${TECH.cyanDeep}, ${TECH.cyan}, packet);
    if (branch) bodyCol *= 0.85;
    col = mix(${TECH.cyan}, bodyCol, body);
    col = mix(col, ${TECH.white}, core * packet);
    a = max(glow, body);
  }

  // 生長中：前端 24px 是白色亮點（電流正在往前爬）
  float tip = (1.0 - smoothstep(0.0, 24.0, uHead - vDist)) * uGrowing;
  col = mix(col, ${TECH.white}, tip);
  gl_FragColor = vec4(col, a * uFade);
}
`

type Branch = { at: number; side: number; len1: number; len2: number }
type Seed = { f1: number; f2: number; f3: number; branches: Branch[] }

/** 主線折線最多幾個點：6 個轉折點，中間 4 個切斜角各變 2 點 → 10 點 */
const MAX_LINE_POINTS = 10
/** lane 1（先垂直出發）在目標跟眼睛差不多高時，先往上繞開的距離（unit） */
const DETOUR = 0.07

/**
 * 效能重點：update() 每幀都會跑，這裡不 new 任何物件。
 * 所有點、方向、法線都寫進建構時就配好的暫存 Vector2（scratch），
 * 不然每幀會產生上百個暫時物件，累積起來觸發垃圾回收，拖曳時偶爾會頓一下。
 */
export class CircuitTrace {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>

  private readonly pos = new Float32Array(MAX_QUADS * 4 * 3)
  private readonly dist = new Float32Array(MAX_QUADS * 4)
  private readonly uv = new Float32Array(MAX_QUADS * 4 * 2)
  private readonly kind = new Float32Array(MAX_QUADS * 4)
  private quads = 0
  /** 已經長出去的長度（px） */
  private head = 0
  /** 淡出進度：1 = 完全顯示、0 = 看不見 */
  private fade = 0
  private on = false
  private seed: Seed
  private readonly lane: number
  private mainLength = 0

  // ── 暫存（重複使用，不在每幀 new） ──
  private readonly raw = Array.from({ length: 6 }, () => new THREE.Vector2())
  private readonly pts: THREE.Vector2[] = []
  private readonly line = Array.from({ length: MAX_LINE_POINTS }, () => new THREE.Vector2())
  private lineCount = 0
  private readonly cum = new Float32Array(MAX_LINE_POINTS)
  private readonly tA = new THREE.Vector2()
  private readonly tB = new THREE.Vector2()
  private readonly tC = new THREE.Vector2()
  private readonly tD = new THREE.Vector2()
  private readonly tN = new THREE.Vector2()
  private readonly corners = Array.from({ length: 4 }, () => new THREE.Vector2())
  private readonly segUv = [0, -1, 0, 1, 0, 1, 0, -1]
  private readonly padUv = [-1, -1, -1, 1, 1, 1, 1, -1]
  private readonly dists = [0, 0, 0, 0]
  /** 上一次建幾何時的輸入：完全沒變就不必重建（光點流動是 shader 用時間算的） */
  private readonly lastEye = new THREE.Vector2(NaN, NaN)
  private readonly lastTarget = new THREE.Vector2(NaN, NaN)
  private lastU = NaN

  /** lane：第幾隻眼睛（0／1）。lane 0 先水平出發、lane 1 先垂直出發，兩條線才不會疊在一起 */
  constructor(lane: number) {
    this.lane = lane
    this.seed = this.makeSeed()
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage))
    geo.setAttribute('aDist', new THREE.BufferAttribute(this.dist, 1).setUsage(THREE.DynamicDrawUsage))
    geo.setAttribute('aUv', new THREE.BufferAttribute(this.uv, 2).setUsage(THREE.DynamicDrawUsage))
    geo.setAttribute('aKind', new THREE.BufferAttribute(this.kind, 1).setUsage(THREE.DynamicDrawUsage))
    // 索引固定：每個長方形 = 兩個三角形 (0,1,2)、(0,2,3)
    const index: number[] = []
    for (let q = 0; q < MAX_QUADS; q++) {
      const o = q * 4
      index.push(o, o + 1, o + 2, o, o + 2, o + 3)
    }
    geo.setIndex(index)
    geo.setDrawRange(0, 0)
    this.mesh = new THREE.Mesh(
      geo,
      new THREE.ShaderMaterial({
        uniforms: {
          uHead: { value: 0 },
          uGrowing: { value: 0 },
          uTime: { value: 0 },
          uFade: { value: 0 },
        },
        vertexShader: vertex,
        fragmentShader: fragment,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        // 長方形四角的頂點順序會隨走線方向變成順時針或逆時針；
        // 預設只畫正面（逆時針）→ 一半的線段會被當成背面剔除掉。雙面畫就不用管順序
        side: THREE.DoubleSide,
      }),
    )
    // 頂點每幀都可能變，包圍盒算不準 → 關掉視錐剔除
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 9
    this.mesh.visible = false
  }

  /** 走線已經長到目標（發射中）：外層用它決定「什麼時候才開始崩解」 */
  get reached() {
    return this.on && this.mainLength > 0 && this.head >= this.mainLength
  }

  /** 每次發射重抽一次轉折比例與支線（拖動中不變，走線才會平滑變形） */
  private makeSeed(): Seed {
    const r = Math.random
    return {
      f1: 0.15 + r() * 0.2,
      f2: 0.3 + r() * 0.4,
      f3: 0.55 + r() * 0.25,
      branches: Array.from({ length: BRANCHES }, (_, k) => ({
        at: (k + 0.3 + r() * 0.5) / BRANCHES,
        side: r() < 0.5 ? -1 : 1,
        len1: 0.02 + r() * 0.035,
        len2: 0.012 + r() * 0.025,
      })),
    }
  }

  /**
   * 每幀更新。on = 這隻眼睛目前在發射；eye／target 為頁面 px（y 向上）；u = 1 unit 幾 px。
   */
  update(dt: number, time: number, on: boolean, eye: THREE.Vector2 | undefined, target: THREE.Vector2, u: number) {
    if (on && !this.on) {
      // 剛開始發射：重抽路徑、從眼睛重新長出去，並強制重建幾何
      this.seed = this.makeSeed()
      this.head = 0
      this.lastU = NaN
    }
    this.on = on
    this.fade = on ? 1 : Math.max(0, this.fade - dt / FADE_OUT)
    this.mesh.visible = this.fade > 0 && !!eye
    if (!this.mesh.visible || !eye) return

    if (on) this.head += GROW_SPEED * u * dt
    // 眼睛、目標、單位都沒變 → 幾何不用重建（按住不動時 CPU 幾乎不用做事）
    if (!eye.equals(this.lastEye) || !target.equals(this.lastTarget) || u !== this.lastU) {
      this.build(eye, target, u)
      this.lastEye.copy(eye)
      this.lastTarget.copy(target)
      this.lastU = u
    }

    const uni = this.mesh.material.uniforms
    uni.uHead.value = this.head
    uni.uTime.value = time
    uni.uFade.value = this.fade
    uni.uGrowing.value = on && this.head < this.mainLength ? 1 : 0
  }

  /** 依照目前眼睛與目標位置重建整條走線的頂點 */
  private build(eye: THREE.Vector2, target: THREE.Vector2, u: number) {
    this.quads = 0
    const { f1, f2, f3, branches } = this.seed
    const dx = target.x - eye.x
    const dy = target.y - eye.y
    const raw = this.raw

    // ── 1. 曼哈頓折線 ──
    if (this.lane === 0) {
      // 先水平：水平 → 垂直 → 水平 → 垂直 → 水平進目標
      raw[0].copy(eye)
      raw[1].set(eye.x + dx * f1, eye.y)
      raw[2].set(raw[1].x, eye.y + dy * f2)
      raw[3].set(eye.x + dx * f3, raw[2].y)
      raw[4].set(raw[3].x, target.y)
      raw[5].copy(target)
    } else {
      // 先垂直：垂直 → 水平 → 垂直 → 水平 → 垂直進目標。
      // 目標跟眼睛差不多高時，垂直段幾乎是 0、又會跟 lane 0 疊在同一條水平線上 → 先往上繞開一段
      const y1 = Math.abs(dy) < DETOUR * u * 1.5 ? eye.y + DETOUR * u : eye.y + dy * f1
      raw[0].copy(eye)
      raw[1].set(eye.x, y1)
      raw[2].set(eye.x + dx * f2, y1)
      raw[3].set(raw[2].x, y1 + (target.y - y1) * f3)
      raw[4].set(target.x, raw[3].y)
      raw[5].copy(target)
    }
    // 長度幾乎為 0 的段落拿掉（例如目標剛好在眼睛正右方時，垂直段長度是 0）
    const pts = this.pts
    pts.length = 0
    pts.push(raw[0])
    for (let i = 1; i < raw.length; i++) if (raw[i].distanceTo(pts[pts.length - 1]) > 0.5) pts.push(raw[i])
    if (pts.length < 2) pts.push(this.tA.set(eye.x + 0.01, eye.y))

    // ── 2. 轉角切 45°：每個中間點換成兩個點（往前一段、往後一段） ──
    const line = this.line
    let n = 0
    line[n++].copy(pts[0])
    for (let i = 1; i < pts.length - 1; i++) {
      const p = pts[i]
      const a = pts[i - 1]
      const b = pts[i + 1]
      const c = Math.min(CHAMFER, p.distanceTo(a) / 2, p.distanceTo(b) / 2)
      line[n++].copy(a).sub(p).normalize().multiplyScalar(c).add(p)
      line[n++].copy(b).sub(p).normalize().multiplyScalar(c).add(p)
    }
    line[n++].copy(pts[pts.length - 1])
    this.lineCount = n

    // ── 3. 主線：每段一個長方形，記下沿線累積距離 ──
    const w = TRACE_WIDTH * u
    const cum = this.cum
    cum[0] = 0
    for (let i = 1; i < n; i++) cum[i] = cum[i - 1] + line[i].distanceTo(line[i - 1])
    this.mainLength = cum[n - 1]
    for (let i = 1; i < n; i++) this.pushSegment(line[i - 1], line[i], cum[i - 1], w, MAIN)

    // 導孔：每個斜角（line 的第 1-2、3-4…點）中點放一顆小焊點，出現時機 = 走線長到那裡
    for (let i = 1; i + 1 < n - 1; i += 2) {
      const mid = this.tA.copy(line[i]).add(line[i + 1]).multiplyScalar(0.5)
      this.pushPad(mid, w * 0.4, (cum[i] + cum[i + 1]) / 2)
    }

    // ── 4. 支線：從主線某處垂直伸出，再 45° 轉一下，末端焊點 ──
    const bw = w * BRANCH_SCALE
    for (const br of branches) {
      const s = br.at * this.mainLength
      const point = this.tA
      const dir = this.tB
      this.pointAt(s, point, dir)
      const nrm = this.tN.set(-dir.y, dir.x).multiplyScalar(br.side)
      const l1 = br.len1 * u
      const l2 = br.len2 * u
      const b1 = this.tC.copy(nrm).multiplyScalar(l1).add(point)
      // 45° 方向 = (法線 + 前進方向) / √2，借用 dir 暫存
      const b2 = this.tD.copy(nrm).add(dir).normalize().multiplyScalar(l2).add(b1)
      this.pushSegment(point, b1, s, bw, BRANCH)
      this.pushSegment(b1, b2, s + l1, bw, BRANCH)
      this.pushPad(b2, bw * 0.75, s + l1 + l2)
    }

    const geo = this.mesh.geometry
    geo.setDrawRange(0, this.quads * 6)
    geo.attributes.position.needsUpdate = true
    geo.attributes.aDist.needsUpdate = true
    geo.attributes.aUv.needsUpdate = true
    geo.attributes.aKind.needsUpdate = true
  }

  /** 折線上離起點 s px 的位置與該段方向，寫進 outPoint／outDir */
  private pointAt(s: number, outPoint: THREE.Vector2, outDir: THREE.Vector2) {
    const { line, cum, lineCount: n } = this
    for (let i = 1; i < n; i++) {
      if (s <= cum[i] || i === n - 1) {
        const segLen = Math.max(cum[i] - cum[i - 1], 1e-3)
        const t = THREE.MathUtils.clamp((s - cum[i - 1]) / segLen, 0, 1)
        outDir.copy(line[i]).sub(line[i - 1]).normalize()
        outPoint.copy(line[i - 1]).lerp(line[i], t)
        return
      }
    }
    outPoint.copy(line[0])
    outDir.set(1, 0)
  }

  /**
   * 一段線 = 一個長方形：沿法線方向往兩側各撐開 width/2。
   * 兩端各多延伸一點（width × 0.25），轉角接縫處才不會露出缺口。
   * 注意 p、q 可能就是暫存向量 → 這裡只讀、不改它們。
   */
  private pushSegment(p: THREE.Vector2, q: THREE.Vector2, startDist: number, width: number, kind: number) {
    if (this.quads >= MAX_QUADS) return
    const len = p.distanceTo(q)
    if (len < 1e-3) return
    const dx = (q.x - p.x) / len
    const dy = (q.y - p.y) / len
    const nx = -dy * (width / 2)
    const ny = dx * (width / 2)
    const ex = dx * width * 0.25
    const ey = dy * width * 0.25
    const [c0, c1, c2, c3] = this.corners
    c0.set(p.x - ex - nx, p.y - ey - ny)
    c1.set(p.x - ex + nx, p.y - ey + ny)
    c2.set(q.x + ex + nx, q.y + ey + ny)
    c3.set(q.x + ex - nx, q.y + ey - ny)
    const d0 = startDist - width * 0.25
    const d1 = startDist + len + width * 0.25
    const d = this.dists
    d[0] = d0
    d[1] = d0
    d[2] = d1
    d[3] = d1
    this.writeQuad(this.segUv, kind)
  }

  /** 方形焊點：中心 c、半邊長 half */
  private pushPad(c: THREE.Vector2, half: number, at: number) {
    if (this.quads >= MAX_QUADS) return
    const [c0, c1, c2, c3] = this.corners
    c0.set(c.x - half, c.y - half)
    c1.set(c.x - half, c.y + half)
    c2.set(c.x + half, c.y + half)
    c3.set(c.x + half, c.y - half)
    this.dists.fill(at)
    this.writeQuad(this.padUv, PAD)
  }

  /** 把 this.corners／this.dists 寫進頂點陣列 */
  private writeQuad(uvs: number[], kind: number) {
    const base = this.quads * 4
    for (let k = 0; k < 4; k++) {
      const i = base + k
      const c = this.corners[k]
      // z 稍微往前；焊點在線之後寫入，同一個 draw call 內後畫的蓋在上面
      this.pos[i * 3] = c.x
      this.pos[i * 3 + 1] = c.y
      this.pos[i * 3 + 2] = 0.005
      this.uv[i * 2] = uvs[k * 2]
      this.uv[i * 2 + 1] = uvs[k * 2 + 1]
      this.dist[i] = this.dists[k]
      this.kind[i] = kind
    }
    this.quads++
  }

  dispose() {
    this.mesh.geometry.dispose()
    this.mesh.material.dispose()
  }
}

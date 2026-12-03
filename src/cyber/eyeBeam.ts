import * as THREE from 'three'
import { TECH } from './techTheme'
import { ParticlePool } from '../editorial/particlePool'
import { CircuitTrace } from './circuitTrace'

/**
 * 科技版光束特效（取代 editorial 的 EyeFire；介面一樣，交給 PageFire 的 createEffect）。
 * 結構照抄 eyeFire.ts，只換外觀與粒子運動：
 * - 電路入侵：眼睛長出 PCB 走線一路爬到落點（circuitTrace.ts），取代雷射
 * - 眼睛：方形晶片（四邊接腳、中心閃爍）
 * - 命中：往外擴的方形角框（鎖定框）
 * - 粒子：方形像素碎片（直直往上飄、偶爾「跳格」）與直線飛散的位元（不受重力）
 *
 * 粒子池大小。用環狀覆寫（最舊的先被重用），所以要大於「每秒產生數 × 最長壽命」。
 */
const MAX = 600

/** 粒子種類：像素碎片（往上飄）、位元（直線四散）。沿用 FLAME／SPARK 的名稱方便對照 eyeFire.ts */
const FLAME = 1
const SPARK = 2

/** 每秒產生數：像素碎片、位元 */
const FLAME_RATE = 60
const SPARK_RATE = 45

/** 眼睛晶片大小（unit） */
const FLARE_SIZE = 0.06
/** 命中衝擊波：多久擴散一個、每個活多久（秒）、最大尺寸（unit） */
const RING_INTERVAL = 0.12
const RING_LIFE = 0.4
const RING_MAX = 0.24
const RING_POOL = 8

const quadVertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

/**
 * 眼睛晶片：走線的起點。方形晶片外框＋四邊各 3 根接腳＋中心會閃的核心。
 * uTime 讓核心一明一暗（像晶片在運算）。
 */
const flareFragment = /* glsl */ `
uniform float uTime;
varying vec2 vUv;

void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  vec2 ap = abs(p);
  float d = max(ap.x, ap.y);
  // 晶片本體：0.55 內，外框 0.45～0.55
  float frame = step(0.45, d) * step(d, 0.55);
  float body = step(d, 0.45);
  // 接腳：本體外 0.6～0.95，沿著邊每 0.3 一根，寬 0.1
  float along = ap.x > ap.y ? p.y : p.x;
  float pin = step(0.6, d) * step(d, 0.95) * step(abs(fract(along / 0.3 + 0.5) - 0.5), 0.17) * step(abs(along), 0.4);
  float coreOn = step(0.0, sin(uTime * 14.0));
  float core = step(d, 0.2);
  if (frame + body + pin < 0.5) discard;
  vec3 col = ${TECH.navy};
  col = mix(col, ${TECH.cyan}, max(frame, pin));
  col = mix(col, mix(${TECH.cyanDeep}, ${TECH.white}, coreOn), core);
  gl_FragColor = vec4(col, 1.0);
}
`

/** 命中鎖定框：方形四個角的 L 形，往外擴、變細、白轉青、淡出 */
const ringFragment = /* glsl */ `
uniform float uAge;
varying vec2 vUv;
void main() {
  vec2 p = abs(vUv - 0.5) * 2.0;
  float d = max(p.x, p.y);
  float th = mix(0.16, 0.05, uAge);
  float aa = fwidth(d) * 1.2 + 1e-4;
  float frame = smoothstep(1.0 - th - aa, 1.0 - th + aa, d) * (1.0 - smoothstep(1.0 - aa, 1.0, d));
  // 只留角落：兩個方向都離中心夠遠（> 0.6）
  float corner = step(0.6, min(p.x, p.y));
  float ring = frame * corner;
  if (ring < 0.01) discard;
  gl_FragColor = vec4(mix(${TECH.white}, ${TECH.cyan}, uAge), ring * (1.0 - uAge));
}
`

const vertex = /* glsl */ `
attribute float aAge;
attribute float aSize;
attribute float aKind;
uniform float uPxPerWorld;
varying float vAge;
varying float vKind;
/** 每顆粒子固定的亂數（0..1）：決定碎片是實心還是空心。藏在 z 座標裡傳進來（正交相機不影響畫面） */
varying float vSeed;

void main() {
  vAge = aAge;
  vKind = aKind;
  vSeed = position.z * 10.0;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  // 前段保持大小、最後 40% 縮小到消失
  float grow = 1.0 - smoothstep(0.6, 1.0, aAge);
  // 正交相機沒有透視縮放，粒子大小（CSS px）× devicePixelRatio = 繪圖緩衝區像素
  gl_PointSize = aAge < 0.0 ? 0.0 : aSize * grow * uPxPerWorld;
}
`

/**
 * 像素碎片與位元：point sprite 本身就是正方形。
 * - 碎片（FLAME）：白 → 青 → 深青，一半的碎片是「空心方框」，看起來像 UI 元件碎掉
 * - 位元（SPARK）：小實心方塊，白芯青邊
 */
const fragment = /* glsl */ `
varying float vAge;
varying float vKind;
varying float vSeed;

vec3 ramp(vec3 a, vec3 b, vec3 c, float t) {
  return t < 0.5 ? mix(a, b, t / 0.5) : mix(b, c, (t - 0.5) / 0.5);
}

void main() {
  if (vAge < 0.0) discard;
  vec2 sq = abs(gl_PointCoord - 0.5);
  float d = max(sq.x, sq.y);

  if (vKind < 1.5) {
    // 空心方框：只留外圈 0.32～0.5
    if (vSeed > 0.5 && d < 0.32) discard;
    gl_FragColor = vec4(ramp(${TECH.white}, ${TECH.cyan}, ${TECH.cyanDeep}, vAge), 1.0);
    return;
  }
  gl_FragColor = vec4(d < 0.25 ? ${TECH.white} : ${TECH.cyan}, 1.0);
}
`

/**
 * 眼睛光束粒子系統（CPU 更新、一個 Points 畫完）。
 * 座標系：頁面 CSS px，x 向右、y 向上（= −pageY）。
 */
export class EyeBeam {
  /** 加進場景的根節點：像素碎片粒子＋兩條雷射＋眼睛準星＋命中鎖定框 */
  readonly object = new THREE.Group()
  /** 粒子池（共用 ParticlePool）：位置、速度、年齡都存在裡面 */
  private readonly particles: ParticlePool
  /** 兩隻眼睛各一條電路走線 */
  private readonly traces = [new CircuitTrace(0), new CircuitTrace(1)]
  /** 眼睛晶片出現的進度 0..1（剛發射時從小放大） */
  private readonly extend = [0, 0]
  private readonly flares: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>[]
  private readonly rings: { mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>; age: number }[]
  private ringTimer = 0
  private ringCursor = 0

  private active = false
  /**
   * 每隻眼睛的雷射開關：眼睛被燒掉 → 那隻眼睛的雷射自動關掉；
   * 眼睛燒掉的狀態由外層記住，重新開火時燒掉的眼睛也不會再射。
   */
  private readonly eyeBeam = [true, true]
  private readonly eyeDisabled = [false, false]
  private readonly target = new THREE.Vector2()
  private eyes: THREE.Vector2[] = []
  /**
   * 長度單位：1 unit = 人像照片在螢幕上的高度（CSS px）。
   * 粒子座標是頁面像素，所以下面所有距離、速度、大小常數都要乘上它。
   */
  private u = 800

  constructor() {
    this.particles = new ParticlePool(MAX, vertex, fragment)

    // 雷射、光芒、衝擊波都是 1×1 長方形（共用幾何），每幀用位置／旋轉／縮放擺到定位。
    // 每個都有自己的材質：uniform（長度、伸出進度、年齡）各自不同
    const quad = new THREE.PlaneGeometry(1, 1)
    const makeMesh = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>, order: number) => {
      const m = new THREE.Mesh(
        quad,
        new THREE.ShaderMaterial({
          uniforms,
          vertexShader: quadVertex,
          fragmentShader,
          transparent: true,
          depthTest: false,
          depthWrite: false,
        }),
      )
      m.frustumCulled = false
      m.renderOrder = order
      m.visible = false
      return m
    }
    // 畫的順序：鎖定框 8 → 雷射 9 → 粒子 10 → 眼睛準星 11
    this.flares = [0, 1].map(() => makeMesh(flareFragment, { uTime: { value: 0 } }, 11))
    this.rings = Array.from({ length: RING_POOL }, () => ({
      mesh: makeMesh(ringFragment, { uAge: { value: 0 } }, 8),
      age: 1,
    }))
    this.object.add(...this.rings.map((r) => r.mesh), ...this.traces.map((t) => t.mesh), this.particles.points, ...this.flares)
  }

  setPxPerWorld(px: number) {
    this.particles.setPxPerWorld(px)
  }

  start(target: THREE.Vector2) {
    this.target.copy(target)
    this.active = true
    this.eyeBeam[0] = !this.eyeDisabled[0]
    this.eyeBeam[1] = !this.eyeDisabled[1]
  }

  /** 這隻眼睛被燒掉了：立刻關掉它的雷射，之後重新開火也不再射 */
  disableEye(i: number) {
    this.eyeDisabled[i] = true
    this.eyeBeam[i] = false
  }

  /** 還原頁面時，眼睛也恢復 */
  resetEyes() {
    this.eyeDisabled[0] = false
    this.eyeDisabled[1] = false
  }

  /**
   * 走線已經爬到目標：PageFire 等這個變成 true 才開始崩解，碎片與鎖定框也這時才出現。
   * 沒有能發射的眼睛（兩眼都被燒掉）時直接當作到達，崩解照常（跟 editorial 的行為一致）。
   */
  get reached() {
    if (!this.active) return false
    let any = false
    for (let i = 0; i < 2; i++) {
      if (!this.eyeBeam[i] || !this.eyes[i]) continue
      any = true
      if (this.traces[i].reached) return true
    }
    return !any
  }

  get hasBeam() {
    return this.active && (this.eyeBeam[0] || this.eyeBeam[1])
  }

  /** 發射中移動落點（光束跟著滑鼠走） */
  setTarget(target: THREE.Vector2) {
    this.target.copy(target)
  }

  stop() {
    this.active = false
  }

  get isActive() {
    return this.active
  }

  /** 還有活著的粒子（停火後碎片還在飄）；全部消失才能讓外層跳過繪製 */
  get hasLive() {
    // 走線放開後還在淡出，也算「還有東西要畫」
    return this.particles.live > 0 || this.traces.some((t) => t.mesh.visible)
  }

  /**
   * 每幀更新。
   * eyes = 兩眼目前的位置（頁面 px，y 向上為正，會跟著虹膜移動）
   * burnRadius = 落點燒痕半徑（px）、unit = 1 unit 幾 px
   */
  update(dt: number, _time: number, eyes: THREE.Vector2[], burnRadius: number, unit: number) {
    this.eyes = eyes
    this.u = unit
    const u = unit
    // 走線到達目標才開始噴碎片（崩解也是這時才開始）
    if (this.reached) this.emit(dt, burnRadius)
    this.updateTraces(dt, _time)
    this.updateRings(dt)

    const { pos, vel, kind } = this.particles
    this.particles.step(dt, (i, j) => {
      if (kind[i] === FLAME) {
        // 碎片直直往上飄、不左右晃；偶爾（每秒約 3 次）橫向「跳」一格 → 數位訊號的不連續感
        vel[j + 1] += 0.12 * u * dt
        if (Math.random() < 3 * dt) pos[j] += (Math.random() < 0.5 ? -1 : 1) * 0.012 * u
      } else if (kind[i] === SPARK) {
        // 位元：沒有重力，直線飛出、慢慢減速
        vel[j] *= 1 - 2.5 * dt
        vel[j + 1] *= 1 - 2.5 * dt
      }
    })
  }

  /**
   * 產生一顆粒子。preAge = 這顆粒子「其實在這一幀裡早一點就出生了」的秒數，
   * 直接把它往前推進那段時間 → 同一幀生的粒子會沿路平均分布。
   * 少了這步，每幀生的粒子擠在同一點，幀率低時火柱會變成一串斷開的點點。
   */
  /**
   * 電路走線＋眼睛晶片：走線從瞳孔長到目標（跟著虹膜移動），晶片蓋在瞳孔上。
   */
  private updateTraces(dt: number, time: number) {
    this.traces.forEach((trace, i) => {
      const eye = this.eyes[i]
      const on = this.active && this.eyeBeam[i] && !!eye
      // 走線自己管生長與淡出（放開後還會淡出一下，所以 off 時也要更新）
      trace.update(dt, time, on, eye, this.target, this.u)

      const flare = this.flares[i]
      flare.visible = on
      if (!on || !eye) {
        this.extend[i] = 0
        return
      }
      // 晶片：剛發射時從小放大（0.1 秒），之後固定大小、不旋轉（晶片是正的）
      this.extend[i] = Math.min(1, this.extend[i] + dt / 0.1)
      const size = FLARE_SIZE * this.u * this.extend[i]
      flare.position.set(eye.x, eye.y, 0.02)
      flare.scale.set(size, size, 1)
      flare.material.uniforms.uTime.value = time
    })
  }

  /** 命中衝擊波：發射中每 0.12 秒在目標點放一個，往外擴散、變細、淡出 */
  private updateRings(dt: number) {
    if (this.reached && (this.eyeBeam[0] || this.eyeBeam[1])) {
      this.ringTimer += dt
      if (this.ringTimer >= RING_INTERVAL) {
        this.ringTimer = 0
        const ring = this.rings[this.ringCursor]
        this.ringCursor = (this.ringCursor + 1) % RING_POOL
        ring.age = 0
        ring.mesh.position.set(this.target.x, this.target.y, 0.004)
      }
    }
    for (const ring of this.rings) {
      if (ring.age >= 1) {
        ring.mesh.visible = false
        continue
      }
      ring.age = Math.min(1, ring.age + dt / RING_LIFE)
      // 先快後慢地擴散（ease-out）
      const k = 1 - (1 - ring.age) * (1 - ring.age)
      const size = (0.03 + (RING_MAX - 0.03) * k) * this.u
      ring.mesh.visible = true
      ring.mesh.rotation.z = 0
      ring.mesh.scale.set(size, size, 1)
      ring.mesh.material.uniforms.uAge.value = ring.age
    }
  }

  private spawn(kind: number, x: number, y: number, vx: number, vy: number, life: number, size: number, preAge = 0) {
    this.particles.spawn(kind, x, y, vx, vy, life, size, preAge, Math.random() * 0.1)
  }

  private take(key: 'flame' | 'spark', rate: number, dt: number) {
    return this.particles.take(key, rate, dt)
  }

  private emit(dt: number, burnRadius: number) {
    const rand = Math.random
    const u = this.u
    const { x: tx, y: ty } = this.target

    // 落點碎片：崩解範圍還小時在中心冒，變大後沿著邊緣冒（看起來是邊緣在瓦解）
    const flames = this.take('flame', FLAME_RATE, dt)
    for (let k = 0; k < flames; k++) {
      const ang = rand() * Math.PI * 2
      const r = burnRadius > 0.03 * u ? burnRadius * (0.65 + rand() * 0.45) : Math.sqrt(rand()) * 0.02 * u
      const x = tx + Math.cos(ang) * r
      const y = ty + Math.sin(ang) * r
      const big = 1 + Math.min((burnRadius / u) * 2, 0.5)
      this.spawn(FLAME, x, y, 0, (0.06 + rand() * 0.14) * u, 0.5 + rand() * 0.5, (0.014 + rand() * 0.022) * big * u, rand() * dt)
    }

    // 位元：從落點往四面八方直線飛出（只走 8 個方向：水平、垂直、45°，像電路板上的走線）
    const sparks = this.take('spark', SPARK_RATE, dt)
    for (let k = 0; k < sparks; k++) {
      const ang = (Math.floor(rand() * 8) * Math.PI) / 4
      const sp = (0.5 + rand() * 0.6) * u
      this.spawn(SPARK, tx, ty, Math.cos(ang) * sp, Math.sin(ang) * sp, 0.5 + rand() * 0.5, (0.008 + rand() * 0.008) * u, rand() * dt)
    }
  }

  dispose() {
    this.particles.dispose()
    // 長方形幾何是共用的，丟一次就好；材質每個都要丟
    this.flares[0].geometry.dispose()
    for (const m of [...this.flares, ...this.rings.map((r) => r.mesh)]) m.material.dispose()
    this.traces.forEach((t) => t.dispose())
  }
}

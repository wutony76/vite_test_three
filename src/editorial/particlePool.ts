import * as THREE from 'three'

/**
 * 共用粒子池（EyeFire 的火苗／火星、EyeBeam 的像素碎片／位元都用它）。
 *
 * 做法：固定大小的 Float32Array（位置、速度、年齡、壽命、大小、種類），一個 THREE.Points 畫完。
 * - 環狀覆寫：新粒子永遠寫在 cursor，滿了就覆蓋最舊的 → 不會配置新記憶體、不會觸發垃圾回收
 * - 運動規則（往上竄、受重力、直線減速…）每個特效不同，由 step() 的 accelerate 回呼決定
 * - 外觀由各特效自己的 vertex／fragment shader 決定；shader 會收到 aAge（0..1，−1 = 死掉）、aSize、aKind
 *
 * 粒子座標：頁面 CSS px，x 向右、y 向上（= −pageY）。position.z 可塞一個每顆固定的小數值給 shader 用（例如亂數種子）。
 */
export class ParticlePool {
  readonly points: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>
  readonly max: number
  /** 開放給 accelerate 回呼直接改：pos / vel 以 i * 3 為起點（x, y, z） */
  readonly pos: Float32Array
  readonly vel: Float32Array
  readonly kind: Float32Array

  private readonly age: Float32Array
  private readonly life: Float32Array
  private readonly size: Float32Array
  private readonly ageNorm: Float32Array
  private cursor = 0
  private liveCount = 0
  /** 小數累加器：每幀產生數不是整數，餘數留到下一幀，粒子流量才會穩定 */
  private readonly carry = new Map<string, number>()

  constructor(max: number, vertexShader: string, fragmentShader: string) {
    this.max = max
    this.pos = new Float32Array(max * 3)
    this.vel = new Float32Array(max * 3)
    this.kind = new Float32Array(max)
    this.age = new Float32Array(max).fill(-1)
    this.life = new Float32Array(max).fill(1)
    this.size = new Float32Array(max)
    this.ageNorm = new Float32Array(max).fill(-1)

    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage))
    geo.setAttribute('aAge', new THREE.BufferAttribute(this.ageNorm, 1).setUsage(THREE.DynamicDrawUsage))
    geo.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage))
    geo.setAttribute('aKind', new THREE.BufferAttribute(this.kind, 1).setUsage(THREE.DynamicDrawUsage))
    const mat = new THREE.ShaderMaterial({
      uniforms: { uPxPerWorld: { value: 1 } },
      vertexShader,
      fragmentShader,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    })
    this.points = new THREE.Points(geo, mat)
    // 粒子到處飛，包圍盒算不準 → 關掉視錐剔除，不然整組粒子可能被誤判在畫面外
    this.points.frustumCulled = false
    this.points.renderOrder = 10
  }

  /** CSS px → 繪圖緩衝區像素的倍率（gl_PointSize 用的是緩衝區像素） */
  setPxPerWorld(px: number) {
    this.points.material.uniforms.uPxPerWorld.value = px
  }

  /** 還有活著的粒子 */
  get live() {
    return this.liveCount
  }

  /**
   * 這一幀要生幾顆（每秒 rate 顆）。key 區分不同的粒子流，各自累積小數餘數。
   */
  take(key: string, rate: number, dt: number) {
    const n = (this.carry.get(key) ?? 0) + rate * dt
    const count = Math.floor(n)
    this.carry.set(key, n - count)
    return count
  }

  /**
   * 產生一顆粒子。preAge = 這顆粒子「其實在這一幀裡早一點就出生了」的秒數，
   * 直接把它往前推進那段時間 → 同一幀生的粒子會沿路平均分布。
   * 少了這步，每幀生的粒子擠在同一點，幀率低時會變成一串斷開的點點。
   */
  spawn(kind: number, x: number, y: number, vx: number, vy: number, life: number, size: number, preAge = 0, z = 0.01) {
    const i = this.cursor
    this.cursor = (this.cursor + 1) % this.max
    const j = i * 3
    this.pos[j] = x + vx * preAge
    this.pos[j + 1] = y + vy * preAge
    this.pos[j + 2] = z
    this.vel[j] = vx
    this.vel[j + 1] = vy
    this.age[i] = preAge
    this.ageNorm[i] = preAge / life
    this.life[i] = life
    this.size[i] = size
    this.kind[i] = kind
  }

  /**
   * 每幀推進：年齡 +dt、壽命到了就死掉；活著的先呼叫 accelerate(i, j) 改速度（或直接改位置），再依速度移動。
   * i = 粒子編號、j = i * 3（pos／vel 的起點）。
   */
  step(dt: number, accelerate: (i: number, j: number) => void) {
    let live = 0
    for (let i = 0; i < this.max; i++) {
      if (this.age[i] < 0) continue
      live++
      this.age[i] += dt
      if (this.age[i] >= this.life[i]) {
        this.age[i] = -1
        this.ageNorm[i] = -1
        continue
      }
      const j = i * 3
      accelerate(i, j)
      this.pos[j] += this.vel[j] * dt
      this.pos[j + 1] += this.vel[j + 1] * dt
      this.ageNorm[i] = this.age[i] / this.life[i]
    }
    this.liveCount = live

    const geo = this.points.geometry
    geo.attributes.position.needsUpdate = true
    geo.attributes.aAge.needsUpdate = true
    geo.attributes.aSize.needsUpdate = true
    geo.attributes.aKind.needsUpdate = true
  }

  dispose() {
    this.points.geometry.dispose()
    this.points.material.dispose()
  }
}

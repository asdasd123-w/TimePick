<template>
  <div ref="wrap" class="labsky">
    <canvas ref="cv" class="labsky-canvas" />

    <!-- 科学标注：只在角落说明"这是什么"，绝不压在星体上（星上不写字） -->
    <div class="labsky-tag" aria-hidden="true">
      <span class="labsky-tag-k">太阳系 · 粒子模拟</span>
      <span class="labsky-tag-v">
        {{ items.length }} 个观测目标<i v-if="orbits.length"> · {{ orbits.length }} 条轨道</i>
      </span>
    </div>
    <div class="labsky-hint" aria-hidden="true">
      <span class="labsky-hint-desk">拖拽旋转 · 滚轮缩放 · 点行星定位</span>
      <span class="labsky-hint-touch">拖动旋转 · 点行星定位</span>
    </div>

    <div v-if="!ready" class="labsky-boot">
      <i class="labsky-orbit" aria-hidden="true" />
      <span>{{ failed ? '3D 场景没能启动，已回退到星图' : '正在生成 12 月的星系…' }}</span>
    </div>
  </div>
</template>

<script setup>
/**
 * 12 月专用：三维粒子太阳系（对齐「NOBOOK 实验室」的粒子舞台）
 *
 * 为什么只有 12 月用它：这一页的星座是射手座，主题本来就是"宇宙/观测"，
 * 换成真正的三维粒子太阳系才立得住；其余月份仍是 SVG 星座图（不动）。
 *
 * 场景构成（全部是 GPU 粒子，没有贴图模型）：
 *   背景星野（两层） + 星云 + 银河带 → 恒定的深空底
 *   太阳（内核/本体/日冕/耀斑射线） + 行星（按字数长大小） + 轨道环 + 小行星带 + 柯伊伯带
 *
 * 每个记忆 = 一颗绕太阳公转的行星（越早写的越靠内圈），星体上不写任何文字；
 * 文字只在右侧清单和底部信息条上出现。
 *
 * 交互：
 *   拖拽 → 转整个星系（带惯性）；滚轮 → 推拉镜头
 *   指针移动 → 镜头视差 + 星野/星云轻微反向位移（这是"在空间里"的关键）
 *   划过侧栏一行 / 划过一颗行星 → 该行星发光并放大，轨道环提亮
 *   点行星 → 选中（父组件同步侧栏选中态）；双击行星 → 直接打开那条记忆
 *
 * 可调参数：COUNT_*（各层粒子数）、SPIN（自转速度）、FOCUS_Z（选中时镜头距离）
 */
import { ref, onMounted, onBeforeUnmount, watch } from 'vue'

const props = defineProps({
  items: { type: Array, default: () => [] },
  selectedId: { type: [String, Number], default: null },
  hoverId: { type: [String, Number], default: null },
  low: { type: Boolean, default: false },
})
const emit = defineEmits(['pick', 'open', 'hover', 'fail'])

const wrap = ref(null)
const cv = ref(null)
const ready = ref(false)
const failed = ref(false)

/* 粒子规模：手机直接砍半，不然发热（这里不降画质，只降采样密度） */
const narrow = () => window.innerWidth < 768
const C = {
  starFar: () => (narrow() ? 3400 : 7600),
  starNear: () => (narrow() ? 520 : 1200),
  nebula: () => (narrow() ? 3600 : 7000),
  band: () => (narrow() ? 1600 : 3200),
  sun: () => (narrow() ? 3200 : 5200),
  planet: () => (narrow() ? 620 : 1100),
  ring: () => (narrow() ? 240 : 420),
  belt: () => (narrow() ? 2400 : 4600),
  kuiper: () => (narrow() ? 1400 : 2600),
}

/* 行星配色：直接沿用实验室那套"真实天体色" */
const PALETTE = [
  ['#9fb0c6', '#e8eef8'], // 灰（水星气质）
  ['#ffd166', '#fff3c4'], // 金
  ['#22c55e', '#7dd3fc'], // 地球
  ['#ef4444', '#fca5a5'], // 火星
  ['#f59e0b', '#fde68a'], // 木星
  ['#fcd34d', '#fff8e1'], // 土星
  ['#22d3ee', '#a5f3fc'], // 天王
  ['#3b82f6', '#93c5fd'], // 海王
  ['#7c83f7', '#d4c8ff'], // 富勒烯紫
  ['#52f588', '#e0ffea'], // 生物绿
]

let ctx = null
let disposed = false

/* ---------------- 小工具 ---------------- */
const TAU = Math.PI * 2
const clamp = (v, a, b) => Math.min(Math.max(v, a), b)
const lerp = (a, b, t) => a + (b - a) * t

function rng(seed) {
  let s = seed >>> 0
  return () => ((s = (s * 1664525 + 1013904223) >>> 0), s / 4294967296)
}

/* 轨道半径：模板里要显示"几条轨道"，必须是响应式的 */
const orbits = ref([])

async function boot() {
  let THREE
  try {
    THREE = await import('three')
  } catch (e) {
    failed.value = true
    emit('fail')
    return
  }
  if (disposed) return
  try {
    build(THREE)
  } catch (e) {
    console.warn('[labsky] 初始化失败', e)
    failed.value = true
    emit('fail')
  }
}

onMounted(boot)

onBeforeUnmount(() => {
  disposed = true
  teardown()
})

/* ---------------- 着色器（点精灵：光核 + 光晕 + 呼吸） ---------------- */
function pointMaterial(THREE, { size = 1.6, colorA = '#ffffff', colorB = '#dbe4ff', opacity = 0.9, useCol = false, toneMap = true }) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: 1 },
      uSize: { value: size },
      uOpacity: { value: opacity },
      uColorA: { value: new THREE.Color(colorA) },
      uColorB: { value: new THREE.Color(colorB) },
      uUseCol: { value: useCol ? 1 : 0 },
      uToneMap: { value: toneMap ? 1 : 0 },
    },
    vertexShader: /* glsl */ `
      attribute float aPhase;
      attribute float aTone;
      attribute vec3 aCol;
      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uSize;
      uniform float uUseCol;
      varying float vPhase;
      varying float vTone;
      varying float vTw;
      varying vec3 vCol;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        vPhase = aPhase;
        vTone = aTone;
        vCol = aCol;
        // 逐颗错拍呼吸：同屏不能有几千个点一起闪，那样像噪点
        vTw = 0.82 + 0.18 * sin(uTime * (0.7 + aPhase * 1.6) + aPhase * 31.4159);
        gl_PointSize = clamp(uSize * (0.6 + aPhase * 0.95) * (7.5 / -mv.z) * uPixelRatio, 0.6, 24.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      uniform float uOpacity;
      uniform float uUseCol;
      uniform float uToneMap;
      varying float vPhase;
      varying float vTone;
      varying float vTw;
      varying vec3 vCol;
      void main() {
        vec2 d = gl_PointCoord - 0.5;
        float dist = length(d);
        if (dist > 0.5) discard;
        float halo = pow(1.0 - smoothstep(0.0, 0.5, dist), 2.0);
        float core = 1.0 - smoothstep(0.0, 0.15, dist);
        vec3 base = mix(uColorA, uColorB, smoothstep(0.08, 0.86, vTone));
        vec3 col = mix(base, vCol, uUseCol);
        float alpha = (halo * 0.34 + core * 0.62) * uOpacity * vTw * (0.55 + 0.45 * vPhase);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  })
}

/* ---------------- 建场景 ---------------- */
function build(THREE) {
  const el = wrap.value
  const canvas = cv.value
  if (!el || !canvas) return

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6))
  renderer.setClearColor(0x000000, 0)

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(40, 1, 0.05, 60)
  camera.position.set(0, 0, 4.5)

  const bg = new THREE.Group() // 背景：不参与星系倾斜
  const sys = new THREE.Group() // 太阳系：整体倾斜 + 自转
  scene.add(bg, sys)

  const clocks = []
  const mk = (geo, mat) => {
    const pts = new THREE.Points(geo, mat)
    pts.frustumCulled = false
    clocks.push({ mat })
    return pts
  }

  /* ---- 背景星野 ---- */
  const starField = (count, R, size, seed, toneRange = 0.5) => {
    const pos = new Float32Array(count * 3)
    const ph = new Float32Array(count)
    const tn = new Float32Array(count)
    const cl = new Float32Array(count * 3)
    const r = rng(seed)
    for (let i = 0; i < count; i++) {
      const u = r() * 2 - 1
      const th = r() * TAU
      const s = Math.sqrt(1 - u * u)
      const d = R * (0.35 + r() * 0.65)
      pos[i * 3] = Math.cos(th) * s * d
      pos[i * 3 + 1] = u * d * 0.72
      pos[i * 3 + 2] = Math.sin(th) * s * d
      ph[i] = r()
      tn[i] = r() * toneRange
      const t = r()
      const c = t > 0.86 ? new THREE.Color('#ffd9a0') : t > 0.62 ? new THREE.Color('#cfe0ff') : new THREE.Color('#ffffff')
      cl[i * 3] = c.r
      cl[i * 3 + 1] = c.g
      cl[i * 3 + 2] = c.b
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('aPhase', new THREE.BufferAttribute(ph, 1))
    g.setAttribute('aTone', new THREE.BufferAttribute(tn, 1))
    g.setAttribute('aCol', new THREE.BufferAttribute(cl, 3))
    const m = pointMaterial(THREE, { size, colorA: '#8fa6d8', colorB: '#ffffff', opacity: 0.95, useCol: true })
    return { obj: mk(g, m), mat: m, phase: ph }
  }
  const far = starField(C.starFar(), 16, 2.35, 20261209, 0.35)
  const near = starField(C.starNear(), 9.2, 3.3, 7712, 0.5)
  far.obj.renderOrder = 0
  near.obj.renderOrder = 1
  bg.add(far.obj, near.obj)

  /* ---- 星云：蓝紫雾团，慢慢转 ---- */
  const nebula = (() => {
    const count = C.nebula()
    const pos = new Float32Array(count * 3)
    const ph = new Float32Array(count)
    const tn = new Float32Array(count)
    const r = rng(8123)
    for (let i = 0; i < count; i++) {
      // 球壳 + 两次聚集，堆出"团"的感觉，而不是均匀撒盐
      const p = r() * TAU
      const u = r() * 2 - 1
      const s = Math.sqrt(1 - u * u)
      const d = 3.4 + Math.pow(r(), 0.6) * 4.2
      pos[i * 3] = Math.cos(p) * s * d * 1.25
      pos[i * 3 + 1] = u * d * 0.55
      pos[i * 3 + 2] = Math.sin(p) * s * d
      ph[i] = r()
      tn[i] = r()
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('aPhase', new THREE.BufferAttribute(ph, 1))
    g.setAttribute('aTone', new THREE.BufferAttribute(tn, 1))
    const m = pointMaterial(THREE, { size: 14, colorA: '#4a5ad0', colorB: '#d8ccff', opacity: 0.15 })
    const o = mk(g, m)
    o.renderOrder = 0
    return { obj: o, mat: m }
  })()
  bg.add(nebula.obj)

  /* ---- 银河带：一条斜铺的盘状粒子流 ---- */
  const band = (() => {
    const count = C.band()
    const pos = new Float32Array(count * 3)
    const ph = new Float32Array(count)
    const tn = new Float32Array(count)
    const r = rng(4491)
    for (let i = 0; i < count; i++) {
      const a = r() * TAU
      const rr = 2.2 + Math.pow(r(), 0.55) * 6.4
      const y = (r() + r() + r() - 1.5) * 0.55
      pos[i * 3] = Math.cos(a) * rr
      pos[i * 3 + 1] = y
      pos[i * 3 + 2] = Math.sin(a) * rr * 0.42
      ph[i] = r()
      tn[i] = r()
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('aPhase', new THREE.BufferAttribute(ph, 1))
    g.setAttribute('aTone', new THREE.BufferAttribute(tn, 1))
    const m = pointMaterial(THREE, { size: 3.4, colorA: '#6d63b8', colorB: '#e6dcff', opacity: 0.2 })
    const o = mk(g, m)
    o.rotation.set(0.42, 0.6, -0.28)
    o.renderOrder = 0
    return { obj: o, mat: m }
  })()
  bg.add(band.obj)

  // 共用一张径向渐变贴图：太阳的辉光、行星选中时的光环都靠它
  const glowTex = glowTexture(THREE)

  /* ---- 太阳 ---- */
  const sun = (() => {
    const r = rng(9021)
    const pos = []
    const col = []
    const cls = []
    const push = (x, y, z, c) => {
      pos.push(x, y, z)
      col.push(c.r, c.g, c.b)
    }
    const sphere = (rad, n, fn) => {
      for (let i = 0; i < n; i++) {
        const u = r() * 2 - 1
        const th = r() * TAU
        const s = Math.sqrt(1 - u * u)
        push(Math.cos(th) * s * rad, u * rad, Math.sin(th) * s * rad, fn(u, th))
      }
    }
    const c1 = new THREE.Color()
    sphere(0.22, Math.round(C.sun() * 0.34), () => c1.set('#fffdf0').lerp(new THREE.Color('#fef08a'), r() * 0.5).clone())
    sphere(0.30, Math.round(C.sun() * 0.44), (u) => {
      const k = clamp(0.5 + Math.sin(u * 17) * 0.25, 0, 1)
      return c1.set('#fb8500').lerp(new THREE.Color('#ffd166'), k).clone()
    })
    sphere(0.36, Math.round(C.sun() * 0.18), () => c1.set('#ff9e00').lerp(new THREE.Color('#ff5e00'), r()).clone())
    // 耀斑射线
    for (let i = 0; i < 64; i++) {
      const phi = Math.acos(1 - (2 * (i + 0.5)) / 64)
      const th = Math.PI * (1 + Math.sqrt(5)) * i
      const dx = Math.sin(phi) * Math.cos(th)
      const dy = Math.sin(phi) * Math.sin(th)
      const dz = Math.cos(phi)
      const len = 0.16 + r() * 0.34
      for (let j = 0; j < 14; j++) {
        const t = j / 13
        const rr = 0.34 + t * len
        const c = t < 0.4 ? c1.set('#fff6d8').lerp(new THREE.Color('#ffb703'), t / 0.4) : c1.set('#ffb703').lerp(new THREE.Color('#ff4d00'), (t - 0.4) / 0.6)
        push(dx * rr, dy * rr, dz * rr, c.clone())
      }
    }
    // 日冕散点
    for (let i = 0; i < Math.round(C.sun() * 0.14); i++) {
      const rr = 0.38 * (1.02 + r() * 0.72)
      const th = r() * TAU
      const u = Math.acos(r() * 2 - 1)
      push(rr * Math.sin(u) * Math.cos(th), rr * Math.sin(u) * Math.sin(th), rr * Math.cos(u), c1.set('#ffd166').lerp(new THREE.Color('#ff9e00'), r()).clone())
    }

    const n = pos.length / 3
    const pg = new Float32Array(pos)
    const pc = new Float32Array(col)
    const ph = new Float32Array(n)
    const tn = new Float32Array(n)
    for (let i = 0; i < n; i++) {
      ph[i] = r()
      tn[i] = r()
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pg, 3))
    g.setAttribute('aCol', new THREE.BufferAttribute(pc, 3))
    cls.push(pc)
    g.setAttribute('aPhase', new THREE.BufferAttribute(ph, 1))
    g.setAttribute('aTone', new THREE.BufferAttribute(tn, 1))
    const m = pointMaterial(THREE, { size: 1.9, colorA: '#ffcf66', colorB: '#ffffff', opacity: 1, useCol: true })
    const o = mk(g, m)
    o.renderOrder = 3
    return { obj: o, mat: m }
  })()
  sys.add(sun.obj)

  // 两层外辉光：粒子太阳没有 bloom，靠两张加色 sprite 把"亮"撑出来
  const sunGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: glowTex, color: 0xffc477, transparent: true, opacity: 0.62, blending: THREE.AdditiveBlending, depthWrite: false }),
  )
  sunGlow.scale.setScalar(2.3)
  sunGlow.renderOrder = 1
  sys.add(sunGlow)
  const sunHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: glowTex, color: 0xff8f4d, transparent: true, opacity: 0.26, blending: THREE.AdditiveBlending, depthWrite: false }),
  )
  sunHalo.scale.setScalar(3.6)
  sys.add(sunHalo)

  /* ---- 行星 + 轨道环 ---- */
  const N = Math.max(1, props.items.length)
  const minOrb = 0.56
  const maxOrb = 2.2
  const step = N > 1 ? (maxOrb - minOrb) / (N - 1) : 0
  const planets = []

  // 底色：最外圈一圈淡淡的光晕盘，让"黄道面"看得见
  const disc = (() => {
    const count = narrow() ? 1200 : 2200
    const pos = new Float32Array(count * 3)
    const ph = new Float32Array(count)
    const tn = new Float32Array(count)
    const r = rng(6060)
    for (let i = 0; i < count; i++) {
      const a = r() * TAU
      const rr = 0.45 + Math.pow(r(), 0.5) * 2.4
      pos[i * 3] = Math.cos(a) * rr
      pos[i * 3 + 1] = (r() - 0.5) * 0.05
      pos[i * 3 + 2] = Math.sin(a) * rr
      ph[i] = r()
      tn[i] = r()
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('aPhase', new THREE.BufferAttribute(ph, 1))
    g.setAttribute('aTone', new THREE.BufferAttribute(tn, 1))
    const m = pointMaterial(THREE, { size: 3.6, colorA: '#1b2a63', colorB: '#5f7fd6', opacity: 0.28 })
    const o = mk(g, m)
    o.rotation.x = 0
    return { obj: o, mat: m }
  })()
  sys.add(disc.obj)

  props.items.forEach((it, i) => {
    const [ca, cb] = PALETTE[i % PALETTE.length]
    const orbitR = minOrb + step * i
    orbits.value.push(orbitR)
    const len = Number(it.len) || 0
    // 写得越长，天体越大（0.048 ~ 0.105）
    const pr = 0.082 + clamp(len / 900, 0, 1) * 0.062 + (it.hero ? 0.022 : 0)
    const a0 = (i * 2.399) % TAU // 黄金角撒开，初始位置不会挤在一侧

    /* 行道环：虚线粒子环 */
    const seg = C.ring()
    const rp = new Float32Array(seg * 3)
    const rh = new Float32Array(seg)
    const rt = new Float32Array(seg)
    const rr = rng(1000 + i * 37)
    for (let k = 0; k < seg; k++) {
      const a = (k / seg) * TAU
      const gap = (k % 5) === 0 || (k % 7) === 0 ? 0.55 : 1 // 断续，像观测数据
      rp[k * 3] = Math.cos(a) * orbitR
      rp[k * 3 + 1] = 0
      rp[k * 3 + 2] = Math.sin(a) * orbitR
      rh[k] = rr() * 0.5 + gap * 0.5
      rt[k] = rr()
    }
    const rg = new THREE.BufferGeometry()
    rg.setAttribute('position', new THREE.BufferAttribute(rp, 3))
    rg.setAttribute('aPhase', new THREE.BufferAttribute(rh, 1))
    rg.setAttribute('aTone', new THREE.BufferAttribute(rt, 1))
    const rm = pointMaterial(THREE, { size: 1.6, colorA: '#2f7fbf', colorB: '#bae6fd', opacity: 0.55 })
    const rObj = mk(rg, rm)
    rObj.renderOrder = 2
    sys.add(rObj)

    // 连续细线：光靠粒子点，眼角扫过去像"一串珠子"，补一条 1px 的淡线才成环
    const lg = new THREE.BufferGeometry().setFromPoints(
      Array.from({ length: 160 }, (_, k) => {
        const a = (k / 160) * TAU
        return new THREE.Vector3(Math.cos(a) * orbitR, 0, Math.sin(a) * orbitR)
      }),
    )
    const lm = new THREE.LineBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false })
    const line = new THREE.Line(lg, lm)
    line.renderOrder = 2
    sys.add(line)

    /* 行星本体：球面采样 + 纬向色带 */
    const cnt = C.planet()
    const pp = new Float32Array(cnt * 3)
    const pph = new Float32Array(cnt)
    const ptn = new Float32Array(cnt)
    const prr = rng(4400 + i * 91)
    for (let k = 0; k < cnt; k++) {
      const u = prr() * 2 - 1
      const th = prr() * TAU
      const s = Math.sqrt(1 - u * u)
      pp[k * 3] = Math.cos(th) * s * pr
      pp[k * 3 + 1] = u * pr
      pp[k * 3 + 2] = Math.sin(th) * s * pr
      pph[k] = prr()
      // 纬度带：tone 决定在 A/B 两色之间落点，球面就有"条纹"
      ptn[k] = clamp(0.5 + Math.sin(u * 9 + prr() * 1.4) * 0.38 + (it.hero ? 0.08 : 0), 0, 1)
    }
    const pg = new THREE.BufferGeometry()
    pg.setAttribute('position', new THREE.BufferAttribute(pp, 3))
    pg.setAttribute('aPhase', new THREE.BufferAttribute(pph, 1))
    pg.setAttribute('aTone', new THREE.BufferAttribute(ptn, 1))
    const pm = pointMaterial(THREE, { size: it.hero ? 2.5 : 2.15, colorA: ca, colorB: cb, opacity: it.hero ? 0.98 : 0.9 })
    const pObj = mk(pg, pm)
    pObj.renderOrder = 4
    pObj.position.set(Math.cos(a0) * orbitR, 0, Math.sin(a0) * orbitR)
    sys.add(pObj)

    /* 选中光环（sprite，默认透明） */
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glowTex, color: new THREE.Color(cb), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }),
    )
    halo.scale.setScalar(pr * 7)
    halo.position.copy(pObj.position)
    halo.renderOrder = 5
    sys.add(halo)

    /* 不可见的拾取球：粒子本身没法 raycast，用透明球接点击 */
    const hit = new THREE.Mesh(
      new THREE.SphereGeometry(Math.max(pr * 2.3, 0.1), 12, 10),
      new THREE.MeshBasicMaterial({ visible: false }),
    )
    hit.position.copy(pObj.position)
    sys.add(hit)

    planets.push({
      id: it.id,
      item: it,
      obj: pObj,
      mat: pm,
      halo,
      hit,
      r: pr,
      orbitR,
      angle: a0,
      // 开普勒式：内圈快、外圈慢，看起来才像真的在公转
      speed: (0.5 / Math.sqrt(orbitR)) * (0.9 + (i % 3) * 0.06),
      baseOpacity: it.hero ? 0.98 : 0.9,
      spin: prr() * TAU,
    })
  })


  /* ---- 小行星带 / 柯伊伯带 ---- */
  const belt = (() => {
    const count = C.belt()
    const pos = new Float32Array(count * 3)
    const ph = new Float32Array(count)
    const tn = new Float32Array(count)
    const col = new Float32Array(count * 3)
    const r = rng(3213)
    const r0 = planets.length > 2 ? planets[2].orbitR + step * 0.45 : maxOrb * 0.55
    const r1 = r0 + Math.max(0.12, step * 0.5)
    for (let i = 0; i < count; i++) {
      const a = r() * TAU
      const rr = lerp(r0, r1, r())
      pos[i * 3] = Math.cos(a) * rr
      pos[i * 3 + 1] = (r() + r() - 1) * 0.035
      pos[i * 3 + 2] = Math.sin(a) * rr
      ph[i] = r()
      tn[i] = r()
      const t = r()
      const c = t > 0.7 ? new THREE.Color('#ffffff') : t > 0.45 ? new THREE.Color('#fde68a') : new THREE.Color('#93c5fd')
      col[i * 3] = c.r
      col[i * 3 + 1] = c.g
      col[i * 3 + 2] = c.b
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('aPhase', new THREE.BufferAttribute(ph, 1))
    g.setAttribute('aTone', new THREE.BufferAttribute(tn, 1))
    g.setAttribute('aCol', new THREE.BufferAttribute(col, 3))
    const m = pointMaterial(THREE, { size: 1.5, colorA: '#e2e8f0', colorB: '#fef3c7', opacity: 0.75, useCol: true })
    const o = mk(g, m)
    o.renderOrder = 2
    return { obj: o, mat: m }
  })()
  sys.add(belt.obj)

  const kuiper = (() => {
    const count = C.kuiper()
    const pos = new Float32Array(count * 3)
    const ph = new Float32Array(count)
    const tn = new Float32Array(count)
    const r = rng(5309)
    for (let i = 0; i < count; i++) {
      const a = r() * TAU
      const rr = maxOrb + 0.22 + (r() + r()) * 0.32
      pos[i * 3] = Math.cos(a) * rr
      pos[i * 3 + 1] = (r() + r() - 1) * 0.16
      pos[i * 3 + 2] = Math.sin(a) * rr
      ph[i] = r()
      tn[i] = r()
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('aPhase', new THREE.BufferAttribute(ph, 1))
    g.setAttribute('aTone', new THREE.BufferAttribute(tn, 1))
    const m = pointMaterial(THREE, { size: 1.35, colorA: '#4f5bd5', colorB: '#a5b4fc', opacity: 0.5 })
    const o = mk(g, m)
    o.renderOrder = 2
    return { obj: o, mat: m }
  })()
  sys.add(kuiper.obj)

  /* ---- 交互状态 ---- */
  const state = {
    spin: 0.6,
    spinVel: 0,
    tiltX: 1.06,
    tiltZ: 0.3,
    camX: 0,
    camY: 0,
    camZ: 4.5,
    camZTarget: 4.5,
    lookX: 0,
    lookY: 0,
    drag: null,
    hover: null,
    pick: null,
  }

  const qFrom = new THREE.Quaternion()
  const qSpin = new THREE.Quaternion()
  const yAxis = new THREE.Vector3(0, 1, 0)
  const eul = new THREE.Euler(0, 0, 0, 'XYZ')
  const ray = new THREE.Raycaster()
  const ndc = new THREE.Vector2()
  const pointer = { x: 0, y: 0, inside: false }
  const hitPool = planets.map((p) => p.hit)

  function setPick(id) {
    state.pick = id == null ? null : String(id)
    for (const p of planets) {
      const on = String(p.id) === state.pick
      p.halo.material.opacity = on ? 0.55 : 0
      p.mat.uniforms.uSize.value = (p.item.hero ? 2.5 : 2.15) * (on ? 1.38 : 1)
    }
  }
  function setHover(id) {
    state.hover = id == null ? null : String(id)
    for (const p of planets) {
      const on = String(p.id) === state.hover
      if (on && String(p.id) !== state.pick) p.mat.uniforms.uSize.value = (p.item.hero ? 2.5 : 2.15) * 1.2
      else if (String(p.id) !== state.pick) p.mat.uniforms.uSize.value = p.item.hero ? 2.5 : 2.15
      p.halo.material.opacity = String(p.id) === state.pick ? 0.55 : on ? 0.22 : 0
    }
  }

  setPick(props.selectedId)
  setHover(props.hoverId)

  /* ---- 尺寸 ---- */
  function resize() {
    const w = el.clientWidth || 1
    const h = el.clientHeight || 1
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    for (const c of clocks) {
      c.mat.uniforms.uPixelRatio.value = renderer.getPixelRatio()
    }
    // 竖屏/窄屏：镜头拉远一点，别让最外圈轨道跑出画面
    const fit = w / h < 1.15 ? 1.2 : 1
    state.camZTarget = clamp(state.camZTarget, 5, 12)
    camera.position.z = state.camZ * fit
  }
  const ro = new ResizeObserver(resize)
  ro.observe(el)
  resize()

  /* ---- 指针 ---- */
  function onPointerMove(e) {
    const rect = el.getBoundingClientRect()
    if (!rect.width) return
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1
    const ny = -((e.clientY - rect.top) / rect.height) * 2 + 1
    pointer.x = nx
    pointer.y = ny
    pointer.inside = true

    if (state.drag) {
      const dx = e.clientX - state.drag.x
      const dy = e.clientY - state.drag.y
      state.drag.x = e.clientX
      state.drag.y = e.clientY
      state.drag.moved += Math.abs(dx) + Math.abs(dy)
      state.spin += dx * 0.006
      state.spinVel = dx * 0.006
      state.tiltX = clamp(state.tiltX + dy * 0.0035, 0.55, 1.42)
    } else {
      // 悬停拾取
      ndc.set(nx, ny)
      ray.setFromCamera(ndc, camera)
      const hits = ray.intersectObjects(hitPool, false)
      const id = hits.length ? planets.find((p) => p.hit === hits[0].object)?.id : null
      if (id !== state.hover) {
        setHover(id)
        emit('hover', id)
        el.classList.toggle('is-planet', !!id)
      }
    }
  }
  function onPointerLeave() {
    pointer.inside = false
    pointer.x = 0
    pointer.y = 0
    state.drag = null
    if (state.hover != null) {
      setHover(null)
      emit('hover', null)
      el.classList.remove('is-planet')
    }
  }
  function onPointerDown(e) {
    el.setPointerCapture?.(e.pointerId)
    state.drag = { x: e.clientX, y: e.clientY, ox: e.clientX, oy: e.clientY, moved: 0 }
  }
  function onPointerUp(e) {
    const d = state.drag
    state.drag = null
    if (!d) return
    const moved = Math.hypot(e.clientX - d.ox, e.clientY - d.oy)
    // 拖拽之后不触发"选中"，否则每次转星系都会误选
    if (moved > 6) return
    const rect = el.getBoundingClientRect()
    ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1)
    ray.setFromCamera(ndc, camera)
    const hits = ray.intersectObjects(hitPool, false)
    if (!hits.length) return
    const p = planets.find((x) => x.hit === hits[0].object)
    if (p) emit('pick', p.id)
  }
  function onDblClick(e) {
    const rect = el.getBoundingClientRect()
    ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1)
    ray.setFromCamera(ndc, camera)
    const hits = ray.intersectObjects(hitPool, false)
    const p = hits.length ? planets.find((x) => x.hit === hits[0].object) : null
    if (p) emit('open', p.id)
  }
  function onWheel(e) {
    e.preventDefault()
    state.camZTarget = clamp(state.camZTarget + e.deltaY * 0.004, 3.6, 9)
  }

  el.addEventListener('pointermove', onPointerMove, { passive: true })
  el.addEventListener('pointerleave', onPointerLeave, { passive: true })
  el.addEventListener('pointerdown', onPointerDown, { passive: true })
  el.addEventListener('pointerup', onPointerUp, { passive: true })
  el.addEventListener('dblclick', onDblClick)
  el.addEventListener('wheel', onWheel, { passive: false })

  /* ---- 帧循环 ---- */
  let raf = 0
  let last = performance.now()
  let ema = 1 / 60
  const lowMotion = props.low || window.matchMedia('(prefers-reduced-motion: reduce)').matches

  function frame(now) {
    if (disposed) return
    const raw = Math.min(Math.max(now - last, 0) / 1000, 0.05)
    last = now
    if (raw > 0.001) ema += (raw - ema) * 0.12
    const dt = Math.min(ema, 0.05)

    // 自转：拖拽惯性 + 恒定慢转（低动效档位几乎停住）
    const idleSpin = lowMotion ? 0.015 : 0.105
    state.spinVel *= 0.92
    state.spin += (idleSpin + state.spinVel) * dt
    eul.set(state.tiltX + pointer.y * 0.05, 0, state.tiltZ - pointer.x * 0.03)
    qFrom.setFromEuler(eul)
    qSpin.setFromAxisAngle(yAxis, state.spin)
    sys.quaternion.copy(qFrom).multiply(qSpin)

    // 行星公转
    const time = now / 1000
    for (let i = 0; i < planets.length; i++) {
      const p = planets[i]
      const k = lowMotion ? 0.25 : 1
      p.angle += p.speed * k * dt * 0.55
      const y = Math.sin(p.angle * 0.7 + i) * 0.012
      p.obj.position.set(Math.cos(p.angle) * p.orbitR, y, Math.sin(p.angle) * p.orbitR)
      p.hit.position.copy(p.obj.position)
      p.halo.position.copy(p.obj.position)
      // 星体自身也在转：粒子球转起来才有体积感
      p.obj.rotation.y += dt * 0.5
      p.obj.rotation.x = 0.2
      p.halo.scale.setScalar(p.r * (String(p.id) === state.pick ? 7.5 : 6))
    }

    // 镜头：视差 + 选中时轻微推近并偏移到该行星
    const fit = camera.aspect < 1.15 ? 1.2 : 1
    state.camX += (pointer.x * 0.55 - state.camX) * 0.06
    state.camY += (pointer.y * 0.4 - state.camY) * 0.06
    const picked = planets.find((p) => String(p.id) === state.pick)
    const zBase = state.camZTarget + (picked ? -0.55 : 0)
    state.camZ += (zBase * fit - state.camZ) * 0.07
    camera.position.x = state.camX
    camera.position.y = state.camY
    camera.position.z = state.camZ
    // 选中行星的屏幕方向做一点 lookAt 偏移，让焦点落在它身上
    if (picked) {
      const v = picked.obj.getWorldPosition(new THREE.Vector3())
      state.lookX += (v.x * 0.35 - state.lookX) * 0.06
      state.lookY += (v.y * 0.35 - state.lookY) * 0.06
    } else {
      state.lookX += (0 - state.lookX) * 0.06
      state.lookY += (0 - state.lookY) * 0.06
    }
    camera.lookAt(state.lookX, state.lookY, 0)

    // 观测准星跟住选中的那颗行星
    if (picked) {
      reticle.visible = true
      reticle.position.copy(picked.obj.position)
      reticle.scale.setScalar(picked.r * 4.9)
      reticle.material.rotation = time * 0.35
    } else {
      reticle.visible = false
    }

    // 背景层：与前景反向微移 → 深度。星云/银河各自慢转
    bg.position.x = -pointer.x * 0.35
    bg.position.y = -pointer.y * 0.28
    if (!lowMotion) {
      nebula.obj.rotation.y = time * 0.012
      band.obj.rotation.y = 0.6 + time * 0.006
      far.obj.rotation.y = time * 0.004
      near.obj.rotation.y = -time * 0.007
    }
    for (const c of clocks) c.mat.uniforms.uTime.value = lowMotion ? 0 : time

    renderer.render(scene, camera)
    raf = requestAnimationFrame(frame)
  }

  // 选中准星：像天文台的观测框，围着当前行星慢慢转 —— 没有文字也能说"就是这颗"
  const reticle = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: reticleTexture(THREE), color: 0xbae6fd, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }),
  )
  reticle.visible = false
  reticle.renderOrder = 6
  sys.add(reticle)

  ready.value = true
  raf = requestAnimationFrame(frame)

  // 开发期探针（只读）：把行星的屏幕坐标暴露出来，自动化测试才能真的"点中"一颗行星。
  // production 构建时这段会被摇掉，不会留在线上。
  if (import.meta.env.DEV) {
    const dbg = {
      planets: () =>
        planets.map((p) => {
          const v = p.obj.getWorldPosition(new THREE.Vector3()).project(camera)
          const r = el.getBoundingClientRect()
          return {
            id: String(p.id),
            x: Math.round(r.left + (v.x * 0.5 + 0.5) * r.width),
            y: Math.round(r.top + (-v.y * 0.5 + 0.5) * r.height),
            halo: +p.halo.material.opacity.toFixed(3),
            size: +p.mat.uniforms.uSize.value.toFixed(2),
          }
        }),
      pick: () => state.pick,
    }
    window.__labSky = dbg
  }

  ctx = {
    renderer,
    scene,
    camera,
    dispose() {
      cancelAnimationFrame(raf)
      if (import.meta.env.DEV && window.__labSky) delete window.__labSky
      ro.disconnect()
      el.removeEventListener('pointermove', onPointerMove)
      el.removeEventListener('pointerleave', onPointerLeave)
      el.removeEventListener('pointerdown', onPointerDown)
      el.removeEventListener('pointerup', onPointerUp)
      el.removeEventListener('dblclick', onDblClick)
      el.removeEventListener('wheel', onWheel)
      scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose()
        if (o.material) {
          if (o.material.map) o.material.map.dispose()
          o.material.dispose()
        }
      })
      renderer.dispose()
    },
  }

  /* 父组件改变选中/悬停时同步 */
  ctx.api = { setPick, setHover }
}

/* 选中光环用的径向渐变贴图（不引外部素材，画在 canvas 上） */
function glowTexture(THREE) {
  const s = 128
  const c = document.createElement('canvas')
  c.width = c.height = s
  const g = c.getContext('2d')
  const grd = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2)
  grd.addColorStop(0, 'rgba(255,255,255,0.95)')
  grd.addColorStop(0.25, 'rgba(255,255,255,0.42)')
  grd.addColorStop(0.6, 'rgba(160,180,255,0.12)')
  grd.addColorStop(1, 'rgba(120,140,255,0)')
  g.fillStyle = grd
  g.fillRect(0, 0, s, s)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

/* 观测准星：外圈 + 四向刻度，缺一段口，看起来像仪器而不是装饰圈 */
function reticleTexture(THREE) {
  const s = 128
  const c = document.createElement('canvas')
  c.width = c.height = s
  const g = c.getContext('2d')
  g.translate(s / 2, s / 2)
  g.strokeStyle = 'rgba(186,230,253,0.9)'
  g.lineWidth = 1.6
  g.beginPath()
  for (let i = 0; i < 4; i++) {
    const a0 = (i / 4) * Math.PI * 2 + 0.16
    g.arc(0, 0, 44, a0, a0 + Math.PI / 2 - 0.32)
  }
  g.stroke()
  g.strokeStyle = 'rgba(125,211,252,0.75)'
  g.lineWidth = 1.2
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2
    g.beginPath()
    g.moveTo(Math.cos(a) * 48, Math.sin(a) * 48)
    g.lineTo(Math.cos(a) * 58, Math.sin(a) * 58)
    g.stroke()
  }
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function teardown() {
  if (ctx) {
    ctx.dispose()
    ctx = null
  }
}

watch(
  () => props.selectedId,
  (v) => ctx?.api?.setPick(v),
)
watch(
  () => props.hoverId,
  (v) => ctx?.api?.setHover(v),
)
watch(
  () => props.items,
  () => {
    // 这一个月的记忆增删了：整场重建最稳（粒子云是按条数生成的）
    teardown()
    orbits.value.length = 0
    ready.value = false
    failed.value = false
    boot()
  },
  { deep: false },
)
</script>

<style scoped>
.labsky {
  position: absolute;
  inset: 0;
  overflow: hidden;
  /* 深空底：比 SVG 那版更冷更黑，粒子才有地方发光 */
  background:
    radial-gradient(120% 90% at 50% 42%, rgba(38, 34, 78, 0.55) 0%, rgba(10, 9, 24, 0.2) 46%, rgba(4, 4, 10, 0) 72%),
    linear-gradient(180deg, #05040c 0%, #070616 55%, #04030a 100%);
  touch-action: none;
  cursor: grab;
}
.labsky:active {
  cursor: grabbing;
}
.labsky.is-planet {
  cursor: pointer;
}
.labsky-canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  display: block;
}

/* 角标：说明"这是什么"，不压星体 */
.labsky-tag {
  position: absolute;
  left: 12px;
  bottom: 10px;
  display: flex;
  flex-direction: column;
  gap: 1px;
  pointer-events: none;
  opacity: 0.82;
}
.labsky-tag-k {
  font-size: 10.5px;
  letter-spacing: 0.06em;
  color: #cfd6ff;
}
.labsky-tag-v i {
  font-style: normal;
}
.labsky-tag-v {
  font-size: 9.5px;
  color: rgba(163, 176, 224, 0.62);
  font-variant-numeric: tabular-nums;
}
.labsky-hint-touch {
  display: none;
}
@media (max-width: 767.98px) {
  .labsky-hint-desk {
    display: none;
  }
  .labsky-hint-touch {
    display: inline;
  }
}
.labsky-hint {
  position: absolute;
  right: 12px;
  bottom: 10px;
  font-size: 9.5px;
  letter-spacing: 0.04em;
  color: rgba(163, 176, 224, 0.45);
  pointer-events: none;
}

/* 启动态：一圈粒子在转，别用转圈菊花 */
.labsky-boot {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14px;
  color: rgba(190, 200, 245, 0.7);
  font-size: 12px;
  background: #05040c;
}
.labsky-orbit {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  border: 1px solid rgba(125, 211, 252, 0.25);
  box-shadow: 0 0 0 6px rgba(125, 211, 252, 0.06), inset 0 0 12px rgba(125, 211, 252, 0.25);
  animation: labBoot 1.4s linear infinite;
}
.labsky-orbit::after {
  content: '';
  position: absolute;
  width: 5px;
  height: 5px;
  margin: -2.5px 0 0 -2.5px;
  left: 50%;
  top: 0;
  border-radius: 50%;
  background: #e8f4ff;
  box-shadow: 0 0 8px #7dd3fc;
}
@keyframes labBoot {
  to {
    transform: rotate(360deg);
  }
}
</style>

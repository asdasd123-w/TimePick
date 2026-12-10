<template>
  <div ref="wrap" class="labsky">
    <canvas ref="cv" class="labsky-canvas" />

    <!-- 科学标注：只在角落说明"这是什么"，绝不压在星体上（星上不写字） -->
    <div class="labsky-tag" aria-hidden="true">
      <span class="labsky-tag-k">{{ zname || '星座' }} · 三维星图</span>
      <span class="labsky-tag-v">
        {{ items.length }} 颗恒星<i v-if="segCount"> · {{ segCount }} 条连线</i>
      </span>
    </div>
    <div class="labsky-hint" aria-hidden="true">
      <span class="labsky-hint-desk">拖拽旋转 · 滚轮缩放 · 点星定位</span>
      <span class="labsky-hint-touch">拖动旋转 · 点星定位</span>
    </div>

    <div v-if="!ready" class="labsky-boot">
      <i class="labsky-orbit" aria-hidden="true" />
      <span>{{ failed ? '3D 场景没能启动，已回退到星图' : `正在生成 ${month} 月的星图…` }}</span>
    </div>
  </div>
</template>

<script setup>
/**
 * 星座的**三维星图**（three.js，12 个月共用；其他月份仍只在进入星空后加载）
 *
 * 一整套照着 `E:\重写的网页\实验室` 的粒子舞台（NOBOOK 太阳系首页）做的：
 *   1. **恒星是粒子球**，不是一个亮点。内核 / 本体 / 表面 / 光晕 / 耀斑 / 日冕
 *      六层粒子叠出体积——实验室那颗太阳就是这么来的（它没有用任何贴图）。
 *      每颗粒子有自己的相位，恒星整体在呼吸，表面在缓慢自转。
 *   2. **轨迹是活的**：骨架线上跑光点（沿弧长匀速前进 + 短拖尾），
 *      像行星沿轨道走。轨迹本身也是粒子串成的光带，不是一条 1px 直线。
 *   3. **外围同心轨道环**：4 圈不同倾角的粒子环，缓慢异向自转，
 *      把画面边缘撑满——实验室的构图靠的就是这些环。
 *   4. **星尘场**：14000 颗星云 + 星野，按实验室的 cbrt 球分布与
 *      0.84±0.16 脉动，逐颗相位差，绝不整屏一起闪。
 *   5. 鼠标在 NDC 空间对背景粒子做斥力（位移），鼠标扫过处散开。
 *
 * 坐标：恒星 x/y 来自 memory.vue 的 spreadOnConstellation —— 恒星**落在
 * 手绘的星座轨迹上**（弧长定位，无横向抖动），2D / 3D 同一份坐标。
 * 位置只由记忆 id 决定：增删一条，其余恒星坐标不动。
 *
 * ★ 拖拽是**四元数自由旋转**：横向 / 纵向都能一直转（360° 以上），不再限位。
 *   星座平面转到侧面时会变扁，但恒星是立体的球、轨迹有 z 波动，仍看得懂；
 *   想回正只需往回拖。
 *
 * ★ 每条记忆一个色相（黄金比例错开），放大到恒星占屏 ~130px 起，
 *   球内那批"标题粒子"开始向标题笔画聚拢 —— 拉得越大字越清楚。
 */
import { ref, onMounted, onBeforeUnmount, watch } from 'vue'

const props = defineProps({
  items: { type: Array, default: () => [] },
  /** 星座骨架：[[[x,y],…], …]，与 items[].x/y 同一套 viewBox 坐标 */
  lines: { type: Array, default: () => [] },
  selectedId: { type: [String, Number], default: null },
  hoverId: { type: [String, Number], default: null },
  low: { type: Boolean, default: false },
  /** 角标上写哪个星座、加载文案写几月（12 个月共用这套 3D 舞台） */
  zname: { type: String, default: '' },
  month: { type: Number, default: 12 },
})
const emit = defineEmits(['pick', 'open', 'hover', 'fail', 'hold'])

const wrap = ref(null)
const cv = ref(null)
const ready = ref(false)
const failed = ref(false)
const segCount = ref(0)

const narrow = () => window.innerWidth < 768
/* 粒子预算：桌面接近实验室的 5.5 万，手机对半砍 */
const C = {
  far: () => (narrow() ? 4200 : 7000),
  near: () => (narrow() ? 900 : 1600),
  neb: () => (narrow() ? 7000 : 14000),
  band: () => (narrow() ? 1200 : 2400),
  ring: () => (narrow() ? 1100 : 2200),
  spark: () => (narrow() ? 8 : 12),
}

/* 恒星配色：每条记忆取**不同的一色**（黄金比例步进 ≈5/8 圈，连续几条不会撞），
   四段 = 内核 → 本体 → 边缘 → 耀斑，同一颗记忆永远同一个颜色。
   ★ 不用全色相 HSL：红/柠檬绿在深底上像交通灯，且中心一过曝就只剩白色。
     这 8 组是暗背景下耐看的星色，饱和度与亮度都压在"发光"而不是"荧光"上。 */
const TONE_BOOK = [
  ['#fff6e2', '#ffd08c', '#f0a23c', '#c46a12'], // 金橙
  ['#eafbff', '#8cd8f0', '#31a8d2', '#0a6f96'], // 天青
  ['#fff0f5', '#f098b8', '#e05c86', '#a81c50'], // 玫红
  ['#eef4ff', '#a8c2f0', '#5c86e0', '#2f4fa8'], // 冰蓝
  ['#e8fff8', '#88f0d4', '#2fc0a0', '#0a7e68'], // 青绿
  ['#f5eeff', '#c2a2f0', '#8a5ae0', '#5c2aa8'], // 紫
  ['#fceeff', '#e6a0f0', '#c85ad0', '#8c2090'], // 粉紫
  ['#f0f2ff', '#a4b0ee', '#5f74d8', '#34449c'], // 靛蓝
]
const toneIdx = (id) => Math.floor(frac((Number(id) || 1) * 0.6180339887 + 0.11) * TONE_BOOK.length) % TONE_BOOK.length
const toneOfId = (id) => TONE_BOOK[toneIdx(id)]
const hueOfId = (id) => toneIdx(id)

/* viewBox → 世界坐标：宽度 0.033/单位，画布 100×62 约 3.3×2.0 世界单位 */
const SPAN = 0.033
const VW = 100
const VH = 62

const TAU = Math.PI * 2
const clamp = (v, a, b) => Math.min(Math.max(v, a), b)
const frac = (n) => n - Math.floor(n)

function rng(seed) {
  let s = seed >>> 0
  return () => ((s = (s * 1664525 + 1013904223) >>> 0), s / 4294967296)
}
/* 与 memory.vue 的 skyRand 同款定点伪随机：同一条记忆每次生成一模一样 */
function seeded(id) {
  return frac(Math.sin(((Number(id) || 1) % 9973) * 12.9898 + 78.233) * 43758.5453)
}

let ctx = null
let disposed = false
let gen = 0

/* ---------------- 星尘材质：小圆点、软边、加色、逐颗相位呼吸 ----------------
   照实验室 nebula 的写法：gl_PointSize 按深度衰减，尺寸上限压得很低；
   片元 halo=pow(1-smoothstep,2.2) + core=1-smoothstep(0.13)。
   `repel` 打开后加一层 NDC 鼠标斥力（背景粒子被鼠标推开）。 */
function dustMaterial(THREE, { uSize = 2, opacity = 0.8, repel = false }) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: 1 },
      uSize: { value: uSize },
      uOpacity: { value: opacity },
      uMouse: { value: new THREE.Vector2(2, 2) },
      uMouseActive: { value: 0 },
      uAspect: { value: 1 },
      uRepel: { value: repel ? 1 : 0 },
    },
    vertexShader: /* glsl */ `
      attribute float aPhase;
      attribute float aTone;
      attribute float aSize;
      attribute vec3 aCol;
      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uSize;
      uniform vec2 uMouse;
      uniform float uMouseActive;
      uniform float uAspect;
      uniform float uRepel;
      varying vec3 vCol;
      varying float vPhase;
      varying float vPulse;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vec4 clip = projectionMatrix * mv;
        if (uRepel > 0.5) {
          vec2 ndc = clip.xy / max(clip.w, 0.0001);
          vec2 d = ndc - uMouse;
          d.x *= uAspect;
          float dist = length(d);
          float k = (1.0 - smoothstep(0.0, 0.30, dist)) * uMouseActive;
          vec2 dir = d / max(dist, 0.0001);
          dir.x /= uAspect;
          clip.xy += dir * k * 0.055 * clip.w;
        }
        gl_Position = clip;
        vCol = aCol;
        vPhase = aPhase;
        vPulse = 0.84 + sin(uTime * 0.34 + aPhase * 18.84956) * 0.16;
        float rare = pow(aPhase, 9.0);
        float size = aSize * (1.0 + rare * 2.6);
        gl_PointSize = clamp(size * uSize * uPixelRatio * (7.5 / max(0.25, -mv.z)), 0.8, 20.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      varying vec3 vCol;
      varying float vPhase;
      varying float vPulse;
      void main() {
        vec2 d = gl_PointCoord - 0.5;
        float dist = length(d);
        if (dist > 0.5) discard;
        float halo = pow(1.0 - smoothstep(0.0, 0.5, dist), 2.2);
        float core = 1.0 - smoothstep(0.0, 0.13, dist);
        float alpha = (halo * 0.42 + core * 0.58) * uOpacity * vPulse * (0.55 + vPhase * 0.45);
        gl_FragColor = vec4(vCol, alpha);
      }
    `,
  })
}

/* ---------------- 恒星材质：粒子球 + 放大后重组成标题点阵 ----------------
   每颗粒子是 `aCenter + 局部偏移`，在着色器里绕自身 Z 轴自转、
   按 aWob 做径向呼吸。选中/悬停不进 buffer，改 uniform 索引即可。

   ★ 一条记忆 = 一颗恒星，球里还混着几百个"标题粒子"（aTxt=1）。
     镜头拉近到该恒星占屏 ~130px 时它们开始向标题笔画聚拢，~300px 完全成形：
     所以"无限放大"看到的是这条记忆标题的点阵（不渲染真字体，只采样墨迹）。
     文字面用 uCamRight / uCamUp 每帧对齐相机，转到任何角度都正对你。 */
function sunMaterial(THREE) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    // ★ 恒星用普通混合（加色会让球心几百层叠成纯白，用户三次否掉那种"白球"）；
    //   背景的点云仍是加色混合，所以星尘还是一层层发光的。
    blending: THREE.NormalBlending,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: 1 },
      uScale: { value: 1.35 },
      uScreen: { value: 600 },
      uPickIdx: { value: -1 },
      uHoverIdx: { value: -1 },
      uBurstIdx: { value: -1 },
      uBurst: { value: 0 },
      uCamRight: { value: new THREE.Vector3(1, 0, 0) },
      uCamUp: { value: new THREE.Vector3(0, 1, 0) },
      uCamDepth: { value: new THREE.Vector3(0, 0, 1) },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aCenter;
      attribute vec3 aCol;
      attribute float aPhase;
      attribute float aAlpha;
      attribute float aSize;
      attribute float aSpin;
      attribute float aWob;
      attribute float aIdx;
      attribute vec3 aText;
      attribute float aTxt;
      attribute float aRad;
      attribute float aThr;
      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uScale;
      uniform float uScreen;
      uniform float uPickIdx;
      uniform float uHoverIdx;
      uniform float uBurstIdx;
      uniform float uBurst;
      uniform vec3 uCamRight;
      uniform vec3 uCamUp;
      uniform vec3 uCamDepth;
      varying vec3 vCol;
      varying float vA;
      varying float vSel;
      varying float vTxt;
      varying float vShade;
      void main() {
        vec3 local = position - aCenter;
        vec3 rawL = local;
        // ★★ 自转轴改成竖直轴（绕 Y，"像地球自转"）：表面斑纹/耀斑沿**水平方向**
        //   流过球面 —— 这是用户要的"横向 360° 转着动"。
        //   原来绕 Z 轴转（屏幕平面内打转）在均匀球面上根本看不出方向，
        //   只像一层雾在抖。转速按层错开（aSpin），表面才有流动感。
        float ang = uTime * aSpin;
        float cs = cos(ang);
        float sn = sin(ang);
        local.xz = mat2(cs, sn, -sn, cs) * local.xz;
        // 呼吸：外圈摆幅大（日冕伸缩），核心几乎不动
        float puls = 1.0 + aWob * (0.5 + 0.5 * sin(uTime * (1.2 + aPhase) + aPhase * 6.2832));
        float selv = 0.0;
        if (abs(aIdx - uPickIdx) < 0.5) selv = 1.0;
        else if (abs(aIdx - uHoverIdx) < 0.5) selv = 0.45;
        if (abs(aIdx - uBurstIdx) < 0.5) selv += uBurst;
        // ★ 高亮别太重：鼠标从右侧列表划过时，星会连着几颗依次变亮再暗回去，
        //   原来 0.62 +0.32 亮度 +0.2 尺寸 +0.18 颜色 ≈ 一瞬间 +50%，
        //   滑一行就像有人拿手电点了一下 —— 用户说的"闪"有一部分是这个。
        puls += selv * 0.08;
        local *= puls;

        // 这颗恒星此刻在屏幕上的直径（px）；重组进度只由它决定，与相机无关
        vec4 cmv = modelViewMatrix * vec4(aCenter, 1.0);
        float dia = uScreen * 2.0 * aRad / max(0.06, -cmv.z);
        // 阈值按视口高换算（舞台 380px 和 700px 的"铺满"不是同一个像素数）
        float hPx = uScreen * 0.6883;
        // ★ aThr 是"标题有多长"（0=短标题，1=24 字左右）：标题越长，笔画越细，
        //   同一个屏幕直径下根本认不出字，所以把起止阈值一起往外推 ——
        //   长标题必须放得更大才散成点阵（用户明确要求）。
        //   短标题（aThr=0）保持原来的 0.32 / 0.78 不变，只是长标题往后推。
        float t0 = hPx * (0.32 + 0.34 * aThr);
        float t1 = hPx * (0.78 + 0.52 * aThr);
        float mk = smoothstep(t0, t1, dia);
        float m = mk * aTxt;

        // ★ 体积感：沿球面法线打一盏固定的光，再加一圈边缘光。
        //   没有这两项，普通混合的点云在屏幕上就是一张彩色圆片（"塑料球"）。
        //   ★★ 光必须固定在**相机/世界系**（用 uCamRight/Up/Depth 拼出来），
        //   不能像以前那样写死在模型局部：写死时光跟球一起转，明暗永远钉在球面上，
        //   屏幕上看就是一颗静止的球 —— 这正是"加了自转却看不出在转"的原因。
        vec3 nrm = normalize(local + vec3(0.0001));
        vec3 lightDir = normalize(-uCamRight * 0.42 + uCamUp * 0.62 + uCamDepth * 0.88);
        float lam = dot(nrm, lightDir);
        float rim = pow(1.0 - abs(dot(nrm, normalize(-uCamDepth + vec3(0.0001)))), 2.2);
        // ★★ 云带 + 大斑：贴在球体自身坐标上（rawL 是自转前的局部坐标），
        //   球一转这些斑块就沿**水平方向**流过球面 → 一眼看出"球自己在横着转"。
        //   ★ 绝不能掺 aPhase（每颗粒子各一个随机相位）：那会把斑纹打散成噪点。
        //   ★ 斑块尺度要够大（球在屏幕上才 50~60px，太细的条纹只会变成麻点），
        //     再给 23° 的自转轴倾角 —— 云带斜着流过，像行星而不像转盘。
        float tk = 0.38;
        vec3 bl = vec3(rawL.x * cos(tk) - rawL.y * sin(tk), rawL.x * sin(tk) + rawL.y * cos(tk), rawL.z);
        float lng = atan(bl.z, bl.x);
        float lat = asin(clamp(bl.y / max(0.001, aRad), -1.0, 1.0));
        float band = 0.5 + 0.5 * sin(lat * 2.2 + sin(lng * 1.2) * 0.8);
        float spot = 0.5 + 0.5 * sin(lng * 1.8 + lat * 1.2);
        float albedo = 0.46 + 0.9 * band * (0.5 + 0.5 * spot);
        vShade = mix((0.44 + 0.66 * (lam * 0.5 + 0.5) + rim * 0.42) * albedo, 1.0, m);

        vec3 txt = aCenter + uCamRight * (aText.x * aRad) + uCamUp * (aText.y * aRad) + uCamDepth * (aText.z * aRad);
        vec3 world = mix(aCenter + local, txt, m);

        vec4 mv = modelViewMatrix * vec4(world, 1.0);
        gl_Position = projectionMatrix * mv;
        vCol = aCol;
        vSel = selv;
        vTxt = m;
        // 不参与重组的粒子（球壳、雾、耀斑）在重组时淡出，否则糊住字形
        float hide = aTxt > 0.5 ? 1.0 : (1.0 - mk * 0.95);
        vA = aAlpha * (1.0 + selv * 0.18) * hide;
        float dotSz = clamp(uScale * aSize * (1.0 + selv * 0.1) * uPixelRatio * (7.5 / max(0.3, -mv.z)), 0.7, 18.0);
        gl_PointSize = mix(dotSz, 3.4 * uPixelRatio, m);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vCol;
      varying float vA;
      varying float vSel;
      varying float vTxt;
      varying float vShade;
      void main() {
        vec2 d = gl_PointCoord - 0.5;
        float dist = length(d);
        if (dist > 0.5) discard;
        float halo = pow(1.0 - smoothstep(0.0, 0.5, dist), 2.0);
        float core = 1.0 - smoothstep(0.0, 0.13, dist);
        // 只有放大后的标题点才提亮到近白，其余点保持自己的星色
        vec3 col = mix(vCol * vShade, vec3(1.0, 0.99, 0.96), vTxt * 0.42);
        float alpha = (halo * 0.5 + core * 0.9) * vA * (1.0 + vSel * 0.1);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  })
}

/* ---------------- 标题 → 文字点阵 ----------------
   在离屏 canvas 上把标题排成几行（最多 6 字一行），按**墨迹像素**抽样，
   输出无量纲 2D 点（最长边 ±1.28，乘恒星半径后铺在球面上）。
   只为"放大后认得出是哪条记忆"，不渲染真文字，也不追求逐字可读。 */
function textPoints(label, seed) {
  const raw = String(label || '').replace(/\s+/g, ' ').trim()
  if (!raw || typeof document === 'undefined') return []
  const chars = Array.from(raw).slice(0, 24)
  const rows = chars.length > 14 ? 3 : chars.length > 5 ? 2 : 1
  const perLine = Math.max(3, Math.ceil(chars.length / rows))
  const lines = []
  for (let i = 0; i < chars.length; i += perLine) lines.push(chars.slice(i, i + perLine).join(''))
  const FS = 108
  const LH = FS * 1.24
  const cvs = document.createElement('canvas')
  const g = cvs.getContext('2d', { willReadFrequently: true })
  if (!g) return []
  const FONT = `700 ${FS}px "Microsoft YaHei", "PingFang SC", "Noto Sans SC", system-ui, sans-serif`
  g.font = FONT
  let maxW = 0
  for (const l of lines) maxW = Math.max(maxW, g.measureText(l).width)
  const w = Math.max(12, Math.ceil(maxW + 10))
  const h = Math.ceil(LH * lines.length + 10)
  cvs.width = w
  cvs.height = h
  g.font = FONT // ★ 改 canvas 尺寸会重置上下文状态，字体必须重设
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillStyle = '#fff'
  lines.forEach((l, i) => g.fillText(l, w / 2, 5 + LH * (i + 0.5)))

  let data
  try {
    data = g.getImageData(0, 0, w, h).data
  } catch {
    return []
  }
  const ink = []
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3] > 110) ink.push(x, y)
  }
  const nInk = ink.length / 2
  if (!nInk) return []
  // 抽样密度：字越小点越密（保证放大后笔画连得上），总量封顶 1500
  const target = Math.min(7000, Math.max(400, Math.round(nInk * 0.95)))
  const keep = Math.min(1, target / nInk)
  const r = rng(seed)
  const long = Math.max(w, h)
  const K = 1.35 / long
  const out = []
  for (let i = 0; i < ink.length; i += 2) {
    if (r() > keep) continue
    out.push([(ink[i] + r() - 0.5 - w / 2) * K, (h / 2 - ink[i + 1] - (r() - 0.5)) * K])
  }
  return out
}

/* ---------------- 轨迹光点材质：沿骨架跑的小流星 ----------------
   尺寸很小、亮度高，带 3 个递减的拖尾点；位置在 CPU 每帧写。 */
function sparkMaterial(THREE) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uPixelRatio: { value: 1 } },
    vertexShader: /* glsl */ `
      attribute float aAlpha;
      attribute float aSize;
      attribute vec3 aCol;
      uniform float uPixelRatio;
      varying vec3 vCol;
      varying float vA;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        vCol = aCol;
        vA = aAlpha;
        gl_PointSize = clamp(4.2 * aSize * uPixelRatio * (7.5 / max(0.3, -mv.z)), 1.6, 18.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vCol;
      varying float vA;
      void main() {
        vec2 d = gl_PointCoord - 0.5;
        float dist = length(d);
        if (dist > 0.5) discard;
        float halo = pow(1.0 - smoothstep(0.0, 0.5, dist), 1.8);
        float core = 1.0 - smoothstep(0.0, 0.16, dist);
        gl_FragColor = vec4(mix(vCol, vec3(1.0), core * 0.7), (halo * 0.45 + core * 0.95) * vA);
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
  const camera = new THREE.PerspectiveCamera(38, 1, 0.05, 90)
  camera.position.set(0, 0, 4.4)

  const bg = new THREE.Group() // 背景：不参与星座倾斜
  const sys = new THREE.Group() // 星座：俯仰 + 有限自转
  scene.add(bg, sys)

  const mats = []
  const track = (m) => {
    mats.push(m)
    return m
  }

  /* 造一层点云：属性一次写齐，避免每个点 new Color */
  function layer({ count, seed, place, colorAt, sizeAt, uSize, opacity, order = 0, rot = null, repel = true }) {
    const pos = new Float32Array(count * 3)
    const ph = new Float32Array(count)
    const tn = new Float32Array(count)
    const sz = new Float32Array(count)
    const cl = new Float32Array(count * 3)
    const r = rng(seed)
    const c = new THREE.Color()
    for (let i = 0; i < count; i++) {
      const p = place(r, i)
      pos[i * 3] = p[0]
      pos[i * 3 + 1] = p[1]
      pos[i * 3 + 2] = p[2]
      ph[i] = r()
      const tone = r()
      tn[i] = tone
      sz[i] = sizeAt(r, tone)
      colorAt(c, r, tone)
      cl[i * 3] = c.r
      cl[i * 3 + 1] = c.g
      cl[i * 3 + 2] = c.b
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('aPhase', new THREE.BufferAttribute(ph, 1))
    g.setAttribute('aTone', new THREE.BufferAttribute(tn, 1))
    g.setAttribute('aSize', new THREE.BufferAttribute(sz, 1))
    g.setAttribute('aCol', new THREE.BufferAttribute(cl, 3))
    const m = track(dustMaterial(THREE, { uSize, opacity, repel }))
    const o = new THREE.Points(g, m)
    o.frustumCulled = false
    o.renderOrder = order
    if (rot) o.rotation.set(rot[0], rot[1], rot[2])
    return o
  }

  const C_A = new THREE.Color()
  const C_B = new THREE.Color()
  const toneOf = (pair, t) => C_A.set(pair[0]).lerp(C_B.set(pair[1]), clamp(t, 0, 1))

  /* ---- 星云：实验室同款 cbrt 球分布，密集、通透，是画面不死黑的底 ---- */
  const nebula = layer({
    count: C.neb(),
    seed: 8123,
    uSize: 1.5,
    opacity: 0.42,
    order: 0,
    place: (r) => {
      const p = r() * TAU
      const u = r() * 2 - 1
      const s = Math.sqrt(1 - u * u)
      const d = 7.2 * Math.cbrt(r())
      return [Math.cos(p) * s * d, u * d * 0.86, Math.sin(p) * s * d]
    },
    sizeAt: (r, tone) => 0.85 + tone * 1.5 + Math.pow(tone, 9) * 3.2,
    colorAt: (c, r, tone) => c.copy(toneOf(['#8ea6ff', '#f4f7ff'], 0.15 + tone * 0.8)),
  })
  bg.add(nebula)

  /* ---- 星野（远）：小而密，冷白，零星暖黄 ---- */
  const far = layer({
    count: C.far(),
    seed: 20261209,
    uSize: 1.15,
    opacity: 0.44,
    place: (r) => {
      const u = r() * 2 - 1
      const th = r() * TAU
      const s = Math.sqrt(1 - u * u)
      const d = 10 + r() * 10
      return [Math.cos(th) * s * d, u * d * 0.7, Math.sin(th) * s * d]
    },
    sizeAt: (r) => 0.3 + Math.pow(r(), 3) * 0.85,
    colorAt: (c, r) => {
      const t = r()
      c.copy(toneOf(t > 0.9 ? ['#ffd9a0', '#fff3dc'] : ['#c8d8ff', '#ffffff'], r() * 0.7))
    },
  })
  bg.add(far)

  /* ---- 星野（近）：大一点、更暗，制造前后层深 ---- */
  const near = layer({
    count: C.near(),
    seed: 7712,
    uSize: 1.5,
    opacity: 0.28,
    order: 1,
    place: (r) => {
      const u = r() * 2 - 1
      const th = r() * TAU
      const s = Math.sqrt(1 - u * u)
      const d = 5.2 + r() * 3.4
      return [Math.cos(th) * s * d, u * d * 0.7, Math.sin(th) * s * d]
    },
    sizeAt: (r) => 0.5 + Math.pow(r(), 2) * 1.1,
    colorAt: (c, r) => c.copy(toneOf(r() > 0.86 ? ['#ffd9a0', '#fff3dc'] : ['#c8c0ff', '#eee8ff'], r() * 0.8)),
  })
  bg.add(near)

  /* ---- 银河带：一道极淡的斜向粒子流 ---- */
  const band = layer({
    count: C.band(),
    seed: 4491,
    uSize: 1.4,
    opacity: 0.28,
    place: (r) => {
      const a = r() * TAU
      const rr = 2.2 + Math.pow(r(), 0.55) * 6.6
      const y = (r() + r() + r() - 1.5) * 0.6
      return [Math.cos(a) * rr, y, Math.sin(a) * rr * 0.45]
    },
    sizeAt: (r) => 0.32 + Math.pow(r(), 2) * 0.85,
    colorAt: (c, r) => c.copy(toneOf(['#7b6fc8', '#d6ccff'], r() * 0.8)),
    rot: [0.42, 0.6, -0.28],
  })
  bg.add(band)

  /* ---------------- 星座（世界坐标） ---------------- */
  // ★ 唯一坐标来源：memory.vue 手绘的星座轨迹。恒星 x/y 就是轨迹上的点，
  //   2D 星图与 3D 星图位置天然一致。
  const toWorld = (x, y, z = 0) => new THREE.Vector3((x - VW / 2) * SPAN, (VH / 2 - y) * SPAN, z)

  // ★★ 星座线 = 把恒星按"沿路径的位置"串起来的一条折线（线穿过每颗恒星的中心）。
  //   以前是拿 memory.vue 手绘骨架在 z=0 平面上画：恒星有 ±0.5 景深，透视会把它
  //   往画面外推，于是球看着"浮在线的旁边"——用户说像随机撒的，一半是这个原因。
  //   现在线跟着星的 3D 坐标走，球心必然落在线上。
  // ★★ 景深不能按 id 哈希（那是"随机撒"的观感来源之一）：相邻两颗星的 z 若一正一负，
  //   透视下近的那颗会被放大 27%、远的那颗缩小，屏幕上就上下错开三四十像素 ——
  //   一条顺弧的星链看着像被谁拧了一下。改成沿**弧长**的慢正弦：整条链的深度是
  //   平缓起伏的，仍然有 ±0.5 的前后错落（转台转到侧身时靠它把星摊开），
  //   但不再有相邻两颗"一前一后"的跳变。
  //   ★ 用"半个正弦"（0 → 0.5 → 0）而不是整周期：整周期会让链在中段穿过 z=0，
  //     转到 60°~90° 侧身时那一小段就往反方向甩，链看着像被打了个折；
  //     半个正弦只有一个鼓包，侧身时是一道顺滑的月牙。
  const zOf = (it) => 0.5 * Math.sin(Math.PI * clamp(Number(it.slot) || 0.5, 0, 1))
  const starZ = props.items
    .filter((it) => Number.isFinite(Number(it.x)) && Number.isFinite(Number(it.y)))
    .map((it) => ({ x: Number(it.x), y: Number(it.y), z: zOf(it) }))
  // 折线上任意一点的景深：按到各颗星的距离加权。星所在的顶点直接取该星自己的 z
  // （所以球心必然落在线上）；两颗星之间的骨架顶点则平滑过渡，否则光带会在
  // 两星中间"跳"一层深度，看着像断了一截。
  const zAt = (x, y) => {
    if (!starZ.length) return 0
    let sw = 0
    let sz = 0
    for (const s of starZ) {
      const d2 = (x - s.x) ** 2 + (y - s.y) ** 2
      if (d2 < 1e-8) return s.z
      const w = 1 / (d2 * Math.sqrt(d2))
      sw += w
      sz += w * s.z
    }
    return sw > 0 ? sz / sw : 0
  }
  // ★ 线的顶点直接取 memory.vue 的 labLines（星 + 两星之间的骨架顶点），
  //   所以线上有点、点上有星，两边不会各说各话。
  const chainLines = (props.lines.length ? props.lines : [[]])
    .filter((l) => l.length > 0)
    .map((line) => line.map(([x, y]) => [x, y, zAt(x, y)]))
  if (!chainLines.length) {
    chainLines.push(
      [...props.items]
        .sort((a, b) => (Number(a.slot) || 0) - (Number(b.slot) || 0))
        .map((it) => [Number(it.x), Number(it.y), zOf(it)])
    )
  }

  // 骨架总长：决定恒星间距，也决定拾取球半径（不能互相盖住）
  const segs = []
  let totalLen = 0
  for (const line of props.lines) {
    for (let i = 1; i < line.length; i++) {
      const len = Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]) || 0.001
      segs.push(len)
      totalLen += len
    }
  }
  segCount.value = segs.length
  const spacing = totalLen > 0 ? (totalLen * SPAN) / 23 : 0.15
  // 拾取球：跟着恒星一起放大（比星体略小，相邻两颗不会互相抢点击）
  const hitR = clamp(spacing * 0.42, 0.04, 0.098)

  /* ---- 骨架：一条淡线 + 一串粒子光带（线是"参考"，光带才是"轨迹"） ---- */
  for (const line of chainLines) {
    if (line.length < 2) continue
    const pts = line.map(([x, y, z]) => toWorld(x, y, z || 0))
    const g = new THREE.BufferGeometry().setFromPoints(pts)
    const m = new THREE.LineBasicMaterial({
      color: 0x8fa4ff,
      transparent: true,
      opacity: 0.085,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    const l = new THREE.Line(g, m)
    l.renderOrder = 1
    sys.add(l)
  }

  {
    const dots = []
    const corner = new Set()
    for (const line of chainLines) {
      for (let i = 1; i < line.length; i++) {
        const [ax, ay, az] = line[i - 1]
        const [bx, by, bz] = line[i]
        const v = toWorld(bx - ax, by - ay, 0)
        const len = v.length()
        const n = Math.max(2, Math.round(len / 0.009))
        // 法线方向抖动：让光带有 2~3px 的"粗细"，不再是一条 1px 细线
        const nx = -(by - ay)
        const ny = bx - ax
        const nl = Math.hypot(nx, ny) || 1
        for (let k = 0; k < n; k++) {
          const t = k / n
          const j = (Math.random() - 0.5) * 0.006
          // ★ z 也一并插值：光带必须和恒星共面，否则恒星拉远/拉近时
          //   粒子带还留在 z=0 平面上，透视下会飘到星的一侧
          dots.push([
            ax + (bx - ax) * t + (nx / nl) * j,
            ay + (by - ay) * t + (ny / nl) * j,
            az + (bz - az) * t,
            0,
          ])
        }
      }
      for (const [x, y, z] of line) {
        const k = `${x.toFixed(2)},${y.toFixed(2)}`
        if (corner.has(k)) continue
        corner.add(k)
        dots.push([x, y, z, 1])
      }
    }
    if (dots.length) {
      const pos = new Float32Array(dots.length * 3)
      const ph = new Float32Array(dots.length)
      const tn = new Float32Array(dots.length)
      const sz = new Float32Array(dots.length)
      const cl = new Float32Array(dots.length * 3)
      const r = rng(3307)
      const c = new THREE.Color()
      dots.forEach(([x, y, z, big], i) => {
        const v = toWorld(x, y, z || 0)
        pos[i * 3] = v.x
        pos[i * 3 + 1] = v.y
        pos[i * 3 + 2] = v.z
        ph[i] = r()
        tn[i] = r()
        sz[i] = big ? 1.1 : 0.5 + r() * 0.3
        c.copy(toneOf(r() > 0.8 ? ['#bfe0ff', '#ffffff'] : ['#8ea4ff', '#d9e4ff'], r() * 0.6))
        cl[i * 3] = c.r
        cl[i * 3 + 1] = c.g
        cl[i * 3 + 2] = c.b
      })
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
      g.setAttribute('aPhase', new THREE.BufferAttribute(ph, 1))
      g.setAttribute('aTone', new THREE.BufferAttribute(tn, 1))
      g.setAttribute('aSize', new THREE.BufferAttribute(sz, 1))
      g.setAttribute('aCol', new THREE.BufferAttribute(cl, 3))
      const m = track(dustMaterial(THREE, { uSize: 1.6, opacity: 0.6, repel: false }))
      const o = new THREE.Points(g, m)
      o.frustumCulled = false
      o.renderOrder = 2
      sys.add(o)
    }
  }

  /* ---------------- 同心轨道环：把画面边缘撑满 ----------------
     4 圈不同倾角、异向慢转，粒子虚线；颜色用实验室轨道的青蓝。
     它们是"观测网格"，永远比恒星暗一档，不抢主角。 */
  const rings = []
  const RING_DEF = [
    { r: 0.9, rx: 0.16, rz: 0.0, spd: 0.05 },
    { r: 1.5, rx: 0.34, rz: 0.12, spd: -0.04 },
    { r: 2.15, rx: 0.5, rz: -0.16, spd: 0.032 },
  ]
  for (const def of RING_DEF) {
    const cap = C.ring()
    const pos = new Float32Array(cap * 3)
    const ph = new Float32Array(cap)
    const tn = new Float32Array(cap)
    const sz = new Float32Array(cap)
    const cl = new Float32Array(cap * 3)
    const r = rng(6151 + Math.round(def.r * 100))
    const c = new THREE.Color()
    let m = 0
    for (let i = 0; i < cap; i++) {
      // 每 40 点留 14% 空隙：规则虚线，更像仪器刻度而不是噪点
      if ((i % 40) / 40 > 0.86) continue
      const a = (i / cap) * TAU
      const rr = def.r + (r() - 0.5) * 0.008
      pos[m * 3] = Math.cos(a) * rr
      pos[m * 3 + 1] = Math.sin(a) * rr
      pos[m * 3 + 2] = (r() - 0.5) * 0.01
      ph[m] = r()
      tn[m] = r()
      sz[m] = 0.55 + r() * 0.3
      c.copy(toneOf(['#2ea6e0', '#a8e4ff'], r() * 0.7))
      cl[m * 3] = c.r
      cl[m * 3 + 1] = c.g
      cl[m * 3 + 2] = c.b
      m++
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos.subarray(0, m * 3), 3))
    g.setAttribute('aPhase', new THREE.BufferAttribute(ph.subarray(0, m), 1))
    g.setAttribute('aTone', new THREE.BufferAttribute(tn.subarray(0, m), 1))
    g.setAttribute('aSize', new THREE.BufferAttribute(sz.subarray(0, m), 1))
    g.setAttribute('aCol', new THREE.BufferAttribute(cl.subarray(0, m * 3), 3))
    const mat = track(dustMaterial(THREE, { uSize: 1.05, opacity: 0.34, repel: false }))
    const o = new THREE.Points(g, mat)
    o.frustumCulled = false
    o.renderOrder = 0
    o.rotation.set(def.rx, 0, def.rz)
    sys.add(o)
    rings.push({ obj: o, base: def.rz, spd: def.spd })
  }

  /* ---------------- 每颗记忆 = 一颗粒子恒星 ---------------- */
  const stars = []
  const byId = new Map()
  const hitPool = []
  const n = props.items.length

  // 星体尺度：写得越长越大（0.068 ~ 0.10 世界单位，屏幕上直径约 42~80px）
  // ★ 参考图里恒星就是画面的主角（占画幅宽 5%~6%），比之前那版整体再放大 ~25%，
  //   否则在 900 多宽的画布里只有 30px，像缩略图。
  const srOf = (it) =>
    (0.067 + clamp((Number(it.len) || 0) / 900, 0, 1) * 0.032 + (it.hero ? 0.016 : 0)) * clamp(12 / Math.max(1, n), 0.6, 1.15)

  const P = [] // xyz
  const CENTER = [] // xyz（每颗粒子重复存一次所属恒星中心）
  const ALPHA = []
  const SIZE = []
  const PHASE = []
  const WOBB = []
  const SPIN = []
  const IDX = []
  const COL = []
  const TXT = [] // 标题点阵的局部 2D 坐标（无量纲，乘 aRad）
  const TXTFLAG = [] // 1 = 这颗粒子参与重组
  const RAD = [] // 所属恒星半径（算屏幕直径用）
  const THR = [] // 标题长度系数（0~1）：越长越晚散成点阵

  const cA = new THREE.Color()
  const cB = new THREE.Color()
  const cCol = new THREE.Color()

  function addSun(cx, cy, cz, sr, tone, idx, textPts, thr) {
    const [c0, c1, c2, c3] = tone
    const r = rng(9301 + idx * 733)
    const q = clamp(sr / 0.05, 0.8, 1.55)
    // ★ 自转速度：0.85~1.45 rad/s → 一圈 4~7 秒，肉眼一眼能看出"它自己在横着转"。
    //   各层（体积/白核/耀斑/球壳/标题点）再乘 0.4~1，错速才有"表面在流动"。
    //   别再快了：点云是离散采样的，转太快会变成颗粒抖动（像噪点）。
    const spin = 0.85 + r() * 0.6

    // txt 非空 = 这颗粒子兼作"标题点"，放大时飞向文字笔画
    const put = (rad, alpha, size, wob, ka, kb, kt, txt) => {
      const u = r() * 2 - 1
      const th = r() * TAU
      const sp = Math.sqrt(1 - u * u)
      P.push(cx + Math.cos(th) * sp * rad, cy + u * rad, cz + Math.sin(th) * sp * rad)
      CENTER.push(cx, cy, cz)
      ALPHA.push(alpha)
      SIZE.push(size)
      PHASE.push(r())
      WOBB.push(wob)
      SPIN.push(spin)
      IDX.push(idx)
      TXT.push(txt ? txt[0] : 0, txt ? txt[1] : 0, txt ? txt[2] : 0)
      TXTFLAG.push(txt ? 1 : 0)
      RAD.push(sr)
      THR.push(thr)
      cA.set(ka)
      cB.set(kb)
      cCol.copy(cA).lerp(cB, clamp(kt, 0, 1))
      COL.push(cCol.r, cCol.g, cCol.b)
    }

    // ① 体积：把球填实（cbrt 是球内均匀分布）。
    //    ★ 这是"太阳"和"蒲公英"的分界线：散在球壳外的一圈点看起来是毛，
    //    填进球里的点才叠出一颗有厚度的球。中心刻意压暗，否则几百层
    //    additive 叠起来就是一块纯白。
    const vol = Math.round(1200 * q)
    for (let i = 0; i < vol; i++) {
      const t = Math.cbrt(r())
      // ★ 颜色不再往白里走：几百层加色叠起来，中心一定过曝，
      //   所以中心给饱和色(c2)、外层给亮色(c1)，亮核单独只留一小撮。
      put(sr * t, 0.18 + r() * 0.6 * (0.35 + t), 0.95 + r() * 0.35, 0.012 + t * 0.02, c2, c1, 0.05 + t * 0.95)
    }
    // ①b 白热核：只有半径 16% 的一小撮（有"炽热核心"，但不是整颗白球）
    for (let i = 0, cnt = Math.round(26 * q); i < cnt; i++) {
      const u = r() * 2 - 1
      const th = r() * TAU
      const sp = Math.sqrt(1 - u * u)
      const rad = sr * 0.16 * Math.cbrt(r())
      P.push(cx + Math.cos(th) * sp * rad, cy + u * rad, cz + Math.sin(th) * sp * rad)
      CENTER.push(cx, cy, cz)
      ALPHA.push(0.42)
      SIZE.push(1.1 + r() * 0.3)
      PHASE.push(r())
      WOBB.push(0.004)
      SPIN.push(spin * 0.4)
      IDX.push(idx)
      TXT.push(0, 0, 0)
      TXTFLAG.push(0)
      RAD.push(sr)
      THR.push(thr)
      cA.set(c0)
      cB.set(c1)
      cCol.copy(cA).lerp(cB, 0.25)
      COL.push(cCol.r, cCol.g, cCol.b)
    }
    // ② 球壳：给出清晰的圆边
    for (let i = 0, cnt = Math.round(820 * q); i < cnt; i++) {
      put(sr * (0.965 + r() * 0.04), 0.45 + r() * 0.5, 1.0 + r() * 0.22, 0.02, c1, c2, 0.55 + r() * 0.45)
    }
    // ③ 外晕：大量低 alpha 的小点 → 连续的雾，不是一颗颗散点
    for (let i = 0, cnt = Math.round(480 * q); i < cnt; i++) {
      put(sr * (1.0 + Math.pow(r(), 1.9) * 0.7), 0.12, 2.2 + r() * 1.4, 0.08, c2, c3, 0.5 + r() * 0.5)
    }
    // ③b 边缘雾：专门盖住球壳粒子的锯齿，让圆边干净
    for (let i = 0, cnt = Math.round(220 * q); i < cnt; i++) {
      put(sr * (1.0 + r() * 0.16), 0.16, 2.4 + r() * 1.4, 0.05, c2, c3, 0.6 + r() * 0.4)
    }
    // ④ 耀斑：12 条短射线（太长就成刺球了）
    const FLARES = 12
    for (let i = 0; i < FLARES; i++) {
      const phi = Math.acos(1 - (2 * (i + 0.5)) / FLARES)
      const th = Math.PI * (1 + Math.sqrt(5)) * i
      const dx = Math.sin(phi) * Math.cos(th)
      const dy = Math.sin(phi) * Math.sin(th)
      const dz = Math.cos(phi)
      const len = 1.18 + r() * 0.5
      for (let j = 0; j < 6; j++) {
        const t = j / 5
        const rad = sr * (1.0 + t * len)
        P.push(cx + dx * rad, cy + dy * rad, cz + dz * rad)
        CENTER.push(cx, cy, cz)
        ALPHA.push(0.34 * (1 - t * 0.9))
        SIZE.push(1.1 - t * 0.4)
        PHASE.push(r())
        WOBB.push(0.1)
        SPIN.push(spin * 0.5)
        IDX.push(idx)
        TXT.push(0, 0, 0)
        TXTFLAG.push(0)
        RAD.push(sr)
        THR.push(thr)
        cA.set(c2)
        cB.set(c3)
        cCol.copy(cA).lerp(cB, t)
        COL.push(cCol.r, cCol.g, cCol.b)
      }
    }
    // ⑤ 标题粒子：平时混在球里当体积，放大后重组成标题笔画
    if (textPts && textPts.length) {
      const rr = rng(4703 + idx * 97)
      for (const tp of textPts) {
        const u = rr() * 2 - 1
        const th = rr() * TAU
        const sp = Math.sqrt(1 - u * u)
        const rad = sr * (0.42 + 0.58 * Math.cbrt(rr()))
        P.push(cx + Math.cos(th) * sp * rad, cy + u * rad, cz + Math.sin(th) * sp * rad)
        CENTER.push(cx, cy, cz)
        ALPHA.push(0.95)
        SIZE.push(1.0 + rr() * 0.3)
        PHASE.push(rr())
        WOBB.push(0.01)
        SPIN.push(spin * 0.6)
        IDX.push(idx)
        cA.set(c1)
        cB.set(c0)
        cCol.copy(cA).lerp(cB, 0.3)
        COL.push(cCol.r, cCol.g, cCol.b)
        TXT.push(tp[0], tp[1], (rr() - 0.5) * 0.34)
        TXTFLAG.push(1)
        RAD.push(sr)
        THR.push(thr)
      }
    }
  }

  // ★★ 间距自适应尺寸：布星按弧长等分，条数一多中心距就被压扁（12 条时只剩 ~0.16
  //   世界单位），而恒星半径是固定的 0.13 —— 两颗球就必然叠成一坨双色球。
  //   这里先算一遍"最近两颗的中心距"，再按"直径 ≤ 间距的 78%"反推统一缩放系数。
  //   ★ 只有真挤的时候才生效（间距够大 → gapK 钳到 1，一切照旧），
  //     所以不会把平时那 44~63px 的观感改小。
  const posOf = (it) => {
    const x = Number(it.x)
    const y = Number(it.y)
    // z = 景深散布。★★ 转台公转（绕竖轴）到侧身时会把它摊成横向间距 ——
    //   ±0.18 太薄，5 颗星在 90 度时会挤进 99px 叠成一串；±0.5 才排得开，
    //   平时又只是近大远小的景深，投影上仍在弧上。
    return toWorld(Number.isFinite(x) ? x : VW / 2, Number.isFinite(y) ? y : VH / 2, zOf(it))
  }
  const posList = props.items.map(posOf)
  // ★ 只按 xy 算间距：z 是景深，在屏幕上看不见 —— 拿 3D 距离当间距会让
  //   12 条时误判"还宽松"（实测恒星直径 47px 压在 38px 的间距上）。
  let minGap = Infinity
  for (let i = 0; i < posList.length; i++) {
    for (let j = i + 1; j < posList.length; j++) {
      minGap = Math.min(minGap, Math.hypot(posList[i].x - posList[j].x, posList[i].y - posList[j].y))
    }
  }
  let maxSr = 0
  for (const it of props.items) maxSr = Math.max(maxSr, srOf(it))
  // 直径 ≤ 间距的 64%，留余量给透视（近处的星在屏幕上会更大）
  const gapK = Number.isFinite(minGap) && maxSr > 1e-4 ? clamp((minGap * 0.32) / maxSr, 0.3, 1) : 1

  props.items.forEach((it, i) => {
    const sr = srOf(it) * gapK
    const v = posList[i]
    // 每条记忆一个色相：不放"备选色板"，否则同月几条记忆会撞色
    const tone = toneOfId(it.id)
    const label = it.title || it.snippet || ''
    // ★ 标题越长 → thr 越大 → 必须放得更大才散成点阵（短标题照旧立刻成形）
    const nChar = Array.from(String(label)).length
    const thr = clamp((nChar - 5) / 19, 0, 1)
    addSun(v.x, v.y, v.z, sr, tone, i, textPoints(label, Number(it.id) + 17), thr)

    // 拾取球：半径 < 恒星间距的一半，保证相邻两颗不会互相抢点击
    const hit = new THREE.Mesh(
      new THREE.SphereGeometry(hitR * gapK, 10, 8),
      new THREE.MeshBasicMaterial({ visible: false }),
    )
    hit.position.copy(v)
    sys.add(hit)
    hitPool.push(hit)

    const rec = { id: it.id, item: it, hit, r: sr, pos: v.clone(), idx: i, hue: hueOfId(it.id), thr, label }
    stars.push(rec)
    byId.set(String(it.id), rec)
  })

  const sGeo = new THREE.BufferGeometry()
  sGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3))
  sGeo.setAttribute('aCenter', new THREE.BufferAttribute(new Float32Array(CENTER), 3))
  sGeo.setAttribute('aAlpha', new THREE.BufferAttribute(new Float32Array(ALPHA), 1))
  sGeo.setAttribute('aSize', new THREE.BufferAttribute(new Float32Array(SIZE), 1))
  sGeo.setAttribute('aPhase', new THREE.BufferAttribute(new Float32Array(PHASE), 1))
  sGeo.setAttribute('aWob', new THREE.BufferAttribute(new Float32Array(WOBB), 1))
  sGeo.setAttribute('aSpin', new THREE.BufferAttribute(new Float32Array(SPIN), 1))
  sGeo.setAttribute('aIdx', new THREE.BufferAttribute(new Float32Array(IDX), 1))
  sGeo.setAttribute('aCol', new THREE.BufferAttribute(new Float32Array(COL), 3))
  sGeo.setAttribute('aText', new THREE.BufferAttribute(new Float32Array(TXT), 3))
  sGeo.setAttribute('aTxt', new THREE.BufferAttribute(new Float32Array(TXTFLAG), 1))
  sGeo.setAttribute('aRad', new THREE.BufferAttribute(new Float32Array(RAD), 1))
  sGeo.setAttribute('aThr', new THREE.BufferAttribute(new Float32Array(THR), 1))
  const sunMat = track(sunMaterial(THREE))
  const sunPts = new THREE.Points(sGeo, sunMat)
  sunPts.frustumCulled = false
  sunPts.renderOrder = 6
  sys.add(sunPts)

  /* ---------------- 沿轨迹跑的光点 ----------------
     把骨架拆成段表，光点按弧长匀速前进；每个头带 3 个递减拖尾。
     这是"运动轨迹"的来源 —— 静态连线不会有这个。 */
  const path = []
  let pathLen = 0
  for (const line of props.lines) {
    for (let i = 1; i < line.length; i++) {
      const a = toWorld(line[i - 1][0], line[i - 1][1], 0)
      const b = toWorld(line[i][0], line[i][1], 0)
      const len = Math.hypot(b.x - a.x, b.y - a.y)
      if (len < 1e-5) continue
      path.push({ ax: a.x, ay: a.y, dx: (b.x - a.x) / len, dy: (b.y - a.y) / len, len, at: pathLen })
      pathLen += len
    }
  }
  function pathAt(d) {
    let lo = 0
    let hi = path.length - 1
    if (hi < 0) return null
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1
      if (path[mid].at <= d) lo = mid
      else hi = mid - 1
    }
    const g = path[lo]
    const t = clamp((d - g.at) / g.len, 0, 1)
    return { x: g.ax + g.dx * g.len * t, y: g.ay + g.dy * g.len * t }
  }

  const TRAIL = 3
  const sparkN = C.spark()
  const sparkCount = sparkN * (TRAIL + 1)
  const spPos = new Float32Array(sparkCount * 3)
  const spAlpha = new Float32Array(sparkCount)
  const spSize = new Float32Array(sparkCount)
  const spCol = new Float32Array(sparkCount * 3)
  const sparkSeed = rng(5501)
  const sparkDef = []
  for (let i = 0; i < sparkN; i++) {
    sparkDef.push({ u0: sparkSeed(), spd: 0.68 + sparkSeed() * 0.8, size: 0.75 + sparkSeed() * 0.5 })
  }
  const sparkGeo = new THREE.BufferGeometry()
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(spPos, 3))
  sparkGeo.setAttribute('aAlpha', new THREE.BufferAttribute(spAlpha, 1))
  sparkGeo.setAttribute('aSize', new THREE.BufferAttribute(spSize, 1))
  sparkGeo.setAttribute('aCol', new THREE.BufferAttribute(spCol, 3))
  const sparkMat = track(sparkMaterial(THREE))
  const sparkPts = new THREE.Points(sparkGeo, sparkMat)
  sparkPts.frustumCulled = false
  sparkPts.renderOrder = 4
  sys.add(sparkPts)

  const spPosAttr = sparkGeo.getAttribute('position')
  const spAlphaAttr = sparkGeo.getAttribute('aAlpha')
  const spSizeAttr = sparkGeo.getAttribute('aSize')
  const spColAttr = sparkGeo.getAttribute('aCol')
  for (let i = 0; i < sparkCount; i++) spColAttr.setXYZ(i, 1, 1, 1)
  spColAttr.needsUpdate = true

  function moveSparks(time) {
    if (!pathLen) return
    let k = 0
    for (let i = 0; i < sparkN; i++) {
      const s = sparkDef[i]
      const p = pathAt(frac(s.u0 + time * 0.06 * s.spd) * pathLen)
      if (!p) continue
      for (let j = 0; j <= TRAIL; j++) {
        // 拖尾沿轨迹方向回退：越靠尾越暗越小
        const back = j * 0.05
        spPosAttr.setXYZ(k, p.x - back * 0.85, p.y - back * 0.5, 0)
        spAlphaAttr.setX(k, j === 0 ? 0.9 * s.size : (0.4 - j * 0.12) * s.size)
        spSizeAttr.setX(k, j === 0 ? 1.5 * s.size : 0.95 * s.size)
        k++
      }
    }
    spPosAttr.needsUpdate = true
    spAlphaAttr.needsUpdate = true
    spSizeAttr.needsUpdate = true
  }

  /* 选中环：一圈细线，像仪器对着这颗星 —— 克制，不刺眼 */
  const ringGeo = new THREE.BufferGeometry().setFromPoints(
    Array.from({ length: 96 }, (_, i) => {
      const a = (i / 96) * TAU
      return new THREE.Vector3(Math.cos(a), Math.sin(a), 0)
    }),
  )
  const ring = new THREE.LineLoop(
    ringGeo,
    new THREE.LineBasicMaterial({ color: 0xcfe2ff, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false }),
  )
  ring.visible = false
  ring.renderOrder = 7
  sys.add(ring)

  /* 第二道环：粒子虚线，像行星轨道；只在选中时出现，反向慢转 */
  const ring2Geo = new THREE.BufferGeometry().setFromPoints(
    Array.from({ length: 120 }, (_, i) => {
      const a = (i / 120) * TAU
      return new THREE.Vector3(Math.cos(a), Math.sin(a), 0)
    }),
  )
  const ring2 = new THREE.Points(
    ring2Geo,
    new THREE.PointsMaterial({
      color: 0x9fd8ff,
      size: 0.011,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  )
  ring2.visible = false
  ring2.renderOrder = 7
  sys.add(ring2)

  /* ---------------- 交互状态 ---------------- */
  // 初始姿态：**不是正对着看**。参考图里那张"一眼惊艳"的构图是斜的 ——
  // 弦从低左挑到高右（roll +15°），星图平面再往下压 20°（tilt），
  // 于是横着的一道弓变成斜跨画面的透视带，恒星才有前后高低。
  const ROLL = 0.2
  const TILT = 0.26
  const YAW = -0.08
  // 刚进来略推近一点（1.0 是"刚好塞满"，0.94 让星座更压画幅、恒星更大）
  const START_ZOOM = 0.94
  // 选中一颗星要推到的缩放：恒星直径 ≈ 1.4 倍 + 镜头对准它，一眼就能看出"镜头过去了"。
  //   ★ 不能推得太近（0.5 以下）：星座里其它星会整颗飞出画面，"它落在星座哪一段"就看不出来了
  const FOCUS_ZOOM = 0.68
  // 公转周期（秒/圈）。★ 这是"整片星座绕自己中心转"的速度，别再快了：
  //   4.3°/s 时星在屏幕上约 30px/s，看得出在转又不至于让"点一行对准它"变追不上。
  const ORBIT_TURNS = 84
  const state = {
    // 姿态用四元数而不是欧拉角：横向/纵向都能无限转，不存在"转到头就停"
    quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(TILT, YAW, ROLL, 'XYZ')),
    // 公转角（弧度，只增不减）：整片星座绕自己的中心匀速转
    orbit: 0,
    // 探针用：冻结公转（自动化测试要在"画面不动"的前提下对比坐标）
    orbitFrozen: false,
    // 取景补偿系数（公转到"竖起来"时镜头退远）：平滑后的值
    fitMul: 1,
    drag: null,
    hover: null,
    pick: null,
    zoom: START_ZOOM,
    // 缩放目标值：滚轮直接改它，帧循环再缓动追上去（点星定位才不会"瞬移"）
    zoomTo: START_ZOOM,
    baseDist: 4.4,
    camZ: 4.4,
    camX: 0,
    camY: 0,
    lookX: 0,
    lookY: 0,
    lookZ: 0,
    burstIdx: -1,
    burst: 0,
  }
  const idxOf = (id) => {
    const rec = id == null ? null : byId.get(String(id))
    return rec ? rec.idx : -1
  }
  function paint() {
    sunMat.uniforms.uPickIdx.value = idxOf(state.pick)
    sunMat.uniforms.uHoverIdx.value = idxOf(state.hover)
  }
  function setPick(id) {
    state.pick = id == null ? null : String(id)
    const next = idxOf(state.pick)
    // ★ 只在"换了一颗"时亮一下；同样是这颗（父组件重复下发选中）不再闪。
    //   原来 0.85 的爆闪 + 快速衰减，点一行就像灯管抖了一下 —— 用户明确说闪屏太多。
    if (next !== state.burstIdx) {
      state.burstIdx = next
      state.burst = next >= 0 ? 0.3 : 0
    }
    paint()
  }
  function setHover(id) {
    state.hover = id == null ? null : String(id)
    paint()
  }
  /** 把镜头推到"看得清这颗"的距离；已经比这更近就保持不动（别把人的放大拨回去） */
  function focus() {
    state.zoomTo = Math.min(state.zoom, FOCUS_ZOOM)
  }

  setPick(props.selectedId)
  setHover(props.hoverId)

  /* ---------------- 镜头取景 ---------------- */
  const ext = (() => {
    let minX = 1e9
    let maxX = -1e9
    let minY = 1e9
    let maxY = -1e9
    for (const line of props.lines) {
      for (const [x, y] of line) {
        minX = Math.min(minX, x)
        maxX = Math.max(maxX, x)
        minY = Math.min(minY, y)
        maxY = Math.max(maxY, y)
      }
    }
    if (minX > maxX) return { halfW: 1.5, halfH: 0.95 }
    const hx = ((maxX - minX) / 2) * SPAN
    const hy = ((maxY - minY) / 2) * SPAN
    // ★★ 取景要按"转完之后"的包围盒算。横长的一条被 ROLL 转了 11.5°，
    //   屏幕高度会长出 hx·sin(ROLL)（实测 2.5 的长条长高近 50%），
    //   只按数据 bbox 留边距，第一颗恒星就会被画布下沿切掉半个。
    // ★ 边距 0.26 = 恒星半径 0.09 + 透视余量（±0.5 景深近处放大约 27%）+ 呼吸。
    //   1.04 = 只留一点余量：星座仍要压满画面，边缘交给轨道环去撑。
    const cR = Math.cos(ROLL)
    const sR = Math.abs(Math.sin(ROLL))
    return {
      halfW: (hx * cR + hy * sR) * 1.04 + 0.26,
      halfH: (hx * sR + hy * cR) * 1.04 + 0.26,
    }
  })()

  function fitDistance() {
    const vT = Math.tan((camera.fov * Math.PI) / 360)
    const dH = ext.halfH / vT
    const dW = ext.halfW / (vT * Math.max(0.3, camera.aspect))
    return Math.max(dH, dW, 2.0)
  }

  function resize() {
    const w = el.clientWidth || 1
    const h = el.clientHeight || 1
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    const screenK = h / (2 * Math.tan((camera.fov * Math.PI) / 360))
    for (const m of mats) {
      m.uniforms.uPixelRatio.value = renderer.getPixelRatio()
      if (m.uniforms.uAspect) m.uniforms.uAspect.value = camera.aspect
      if (m.uniforms.uScreen) m.uniforms.uScreen.value = screenK
    }
    state.baseDist = fitDistance()
    state.camZ = state.baseDist
  }
  const ro = new ResizeObserver(resize)
  ro.observe(el)
  resize()

  /* ---------------- 指针 ---------------- */
  const ray = new THREE.Raycaster()
  const ndc = new THREE.Vector2()
  const pointer = { x: 0, y: 0 }
  // ★★ 视差不能直接用原始指针 —— 这是"闪屏"的第一大来源：
  //   鼠标从右侧记忆栏滑进画布（或拖到画布边缘松手）时 pointer 会从 0 一步
  //   跳到 ∓1，星座当帧偏转 ~5.7°、镜头横移 0.13 世界单位 → 一帧跳变就是闪。
  //   这里维护一份慢跟随副本，进出画布都变成"滑过去"。
  const ptr = { x: 0, y: 0 }

  /* ---------------- 长按（按住一颗星 → AI 星语） ---------------- */
  // 450ms：短了会跟"点一下选中"抢，长了按住显得没反应
  const HOLD_MS = 450
  let holdTimer = 0
  // 这一次按下已经触发过长按：松手时不要再当成"点击选中"
  let holdFired = false
  function clearHold() {
    if (holdTimer) {
      clearTimeout(holdTimer)
      holdTimer = 0
    }
  }

  /** 屏幕坐标 → 恒星。先打拾取球，再退回"屏幕上最近的一颗"（小星也能点中） */
  function pickAt(clientX, clientY) {
    const rect = el.getBoundingClientRect()
    if (!rect.width) return null
    ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1)
    ray.setFromCamera(ndc, camera)
    const hits = ray.intersectObjects(hitPool, false)
    if (hits.length) {
      const hit = hits[0].object
      const rec = stars.find((s) => s.hit === hit)
      if (rec) return rec
    }
    let best = null
    let bestD = Infinity
    let bestTol = 22
    const v = new THREE.Vector3()
    const k = sunMat.uniforms.uScreen.value
    for (const s of stars) {
      s.hit.getWorldPosition(v)
      // ★ 容差 = 这颗星的屏幕半径（至少 22px）：恒星放大后外晕比拾取球还大，
      //   点在光晕边上也该算点中，否则"明明点在星上却没反应"。
      const dist = Math.max(0.06, camera.position.distanceTo(v))
      const tol = Math.max(22, (k * s.r) / dist)
      v.project(camera)
      const sx = rect.left + (v.x * 0.5 + 0.5) * rect.width
      const sy = rect.top + (-v.y * 0.5 + 0.5) * rect.height
      const d = Math.hypot(sx - clientX, sy - clientY)
      if (d < bestD) {
        bestD = d
        best = s
        bestTol = tol
      }
    }
    return bestD <= bestTol ? best : null
  }

  function onPointerMove(e) {
    const rect = el.getBoundingClientRect()
    if (!rect.width) return

    if (state.drag) {
      // ★ 拖拽中不更新 pointer：否则"抓着球转"与"指针视差"两股力同向叠加，
      //   松手瞬间视差还挂在那里，画面会回摆一下（也是闪屏的一种）。
      const dx = e.clientX - state.drag.x
      const dy = e.clientY - state.drag.y
      state.drag.x = e.clientX
      state.drag.y = e.clientY
      // ★ 自由旋转：绕"屏幕轴"累乘四元数，横向 360°、纵向也能一直翻
      //   （左乘 = 在世界系叠加，手感与"抓着球转"一致）
      dq.setFromAxisAngle(dAxis.set(0, 1, 0), -dx * 0.0052)
      state.quat.premultiply(dq)
      dq.setFromAxisAngle(dAxis.set(1, 0, 0), dy * 0.0032)
      state.quat.premultiply(dq)
      state.quat.normalize()
      // 手一动就不算"长按"（否则想转星座的人会莫名其妙被弹一张卡）
      if (holdTimer && Math.hypot(e.clientX - state.drag.ox, e.clientY - state.drag.oy) > 6) clearHold()
      return
    }

    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1
    const rec = pickAt(e.clientX, e.clientY)
    const id = rec ? rec.id : null
    if (id !== state.hover) {
      setHover(id)
      emit('hover', id)
      el.classList.toggle('is-star', !!id)
    }
  }
  function onPointerLeave() {
    if (state.drag) return // 拖出画布仍在拖（pointer capture 还在），别把拖拽掐断
    pointer.x = 0
    pointer.y = 0
    if (state.hover != null) {
      setHover(null)
      emit('hover', null)
      el.classList.remove('is-star')
    }
  }
  function onPointerDown(e) {
    el.setPointerCapture?.(e.pointerId)
    state.drag = { x: e.clientX, y: e.clientY, ox: e.clientX, oy: e.clientY }
    // ★ 长按一颗星 = 让它说句话（AI 星语）。按下即定住目标星：
    //   公转在 pointerdown 时已停（orbitRate=0），所以这颗星在按住期间不会飘走，
    //   落点就是按下那一刻的坐标。
    holdFired = false
    clearHold()
    const rect = el.getBoundingClientRect()
    if (!rect.width) return
    const rec = pickAt(e.clientX, e.clientY)
    if (!rec) return
    const px = e.clientX - rect.left
    const py = e.clientY - rect.top
    holdTimer = setTimeout(() => {
      holdTimer = 0
      holdFired = true
      emit('hold', { id: rec.id, x: px, y: py, w: rect.width, h: rect.height })
    }, HOLD_MS)
  }
  function onPointerUp(e) {
    clearHold()
    const d = state.drag
    state.drag = null
    if (!d) return
    // 松手后把视差对齐到松手位置（ptr 会平滑追过去，不会跳）。
    // 不做这一步，指针视差会一直停在"按下时"的地方，跟鼠标错位。
    const rect = el.getBoundingClientRect()
    if (rect.width && e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom) {
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1
    }
    // 拖拽之后不触发"选中"，否则每次转星座都会误选
    if (Math.hypot(e.clientX - d.ox, e.clientY - d.oy) > 6) return
    // 长按已经"翻开"了这颗星：松手只是让公转继续，别再当成点击去推镜
    if (holdFired) {
      holdFired = false
      return
    }
    const rec = pickAt(e.clientX, e.clientY)
    if (rec) emit('pick', rec.id)
  }
  function onDblClick(e) {
    const rec = pickAt(e.clientX, e.clientY)
    if (rec) emit('open', rec.id)
  }
  function onWheel(e) {
    e.preventDefault()
    // 指数缩放：一格约 ±14%，一路能推到恒星铺满屏幕（太小/太大都夹住）
    state.zoomTo = clamp(state.zoomTo * Math.exp(e.deltaY * 0.0013), 0.03, 2.0)
  }

  el.addEventListener('pointermove', onPointerMove, { passive: true })
  el.addEventListener('pointerleave', onPointerLeave, { passive: true })
  el.addEventListener('pointerdown', onPointerDown, { passive: true })
  el.addEventListener('pointerup', onPointerUp, { passive: true })
  el.addEventListener('dblclick', onDblClick)
  el.addEventListener('wheel', onWheel, { passive: false })
  // 兜底：真要是在画布外松手、pointerup 没送回 el，别让 drag 卡住
  // （卡住的表现是"没按鼠标也在跟着转"，比闪屏更糟）
  const onWinUp = () => {
    state.drag = null
    clearHold()
  }
  window.addEventListener('pointerup', onWinUp, { passive: true })

  /* ---------------- 帧循环 ---------------- */
  let raf = 0
  let last = performance.now()
  let ema = 1 / 60
  // ★ 只认显式的 low：系统的 prefers-reduced-motion 不该把星图冻成一张静态图
  //   （呼吸、闪烁、沿轨光点属于内容本身，不是装饰性动画）。
  const lowMotion = props.low
  const tmpV = new THREE.Vector3()
  const dq = new THREE.Quaternion()
  const dAxis = new THREE.Vector3()
  const swayEuler = new THREE.Euler()
  const swayQ = new THREE.Quaternion()
  const orbitQ = new THREE.Quaternion()
  // ★★ 公转轴 = 竖直轴 Y（用户要的「横向 360 度转动」）：整片星座像转台一样
  //   绕竖轴左右转过去，恒星随之水平地绕中心走一圈。
  //   ★ 之前用平面法线 Z（星盘在屏幕平面里像钟表指针那样滚）：转到 45° 时横排
  //     星座会竖起来（实测 y 跨度 532px、左右只剩 205px），看着是「斜着滚」。
  //   ★ 代价是几何必然的：90° 时星座侧身、宽度收缩 —— 靠 z 向景深散布把恒星排开
  //     （见 posOf 注释），探针可换轴对比，见 __labSky.setAxis。
  const OAX = new THREE.Vector3(0, 1, 0)
  const camRight = new THREE.Vector3()
  const camUp = new THREE.Vector3()
  const camDepth = new THREE.Vector3()
  const invQ = new THREE.Quaternion()

  function frame(now) {
    if (disposed) return
    const rawFull = Math.max(0, now - last) / 1000
    const raw = Math.min(rawFull, 0.05)
    last = now
    if (raw > 0.001) ema += (raw - ema) * 0.12
    const dt = Math.min(ema, 0.05)
    const time = now / 1000

    // ★★ 指针视差缓动：进出画布、拖拽松手都不再是一帧跳变。
    //   ★ 用"时间常数"而不是 pow 底数：headless/弱机上帧率掉到 20fps 时 dt=0.05，
    //     pow 形式会算出 ~28%/帧（三帧就跳完），照样看着像闪；exp(-dt/tau) 才与帧率无关。
    const kP = 1 - Math.exp(-dt / 0.22)
    ptr.x += (pointer.x - ptr.x) * kP
    ptr.y += (pointer.y - ptr.y) * kP

    // 缩放缓动：滚轮 / 点星只改目标值，真实缩放每帧追过去。
    // ★ 必须缓动而不是瞬切：下面 camera.position 是直接算的，ax/ay 一跳
    //   镜头就是"闪"过去；缓动出来才是天文台的推镜。
    // ★ 时间常数写法：低帧率下也不会一步跳完（pow 底数形式会）。
    if (Math.abs(state.zoomTo - state.zoom) > 4e-4) {
      state.zoom += (state.zoomTo - state.zoom) * (1 - Math.exp(-dt / 0.25))
    } else {
      state.zoom = state.zoomTo
    }

    // 星座姿态：拖拽的四元数 + 缓慢摆动 + 指针视差（后两者只做很小的叠加）
    const sway = lowMotion ? 0 : Math.sin(time * 0.22) * 0.05
    swayEuler.set(ptr.y * 0.07 + sway * 0.5, ptr.x * 0.1 + sway, -ptr.x * 0.014, 'XYZ')
    swayQ.setFromEuler(swayEuler)
    // ★★ 公转：整片星座绕自己的中心（世界原点 = 星座包围盒中心）匀速自转，
    //   于是恒星在"各自横向自转"之外，还有一层"绕星座中心公转"。
    //   ★ 必须整组转（骨架、拖尾光点、选中环一起走）：恒星要始终踩在轨迹线上，
    //     后几层还没到的月份也靠这条 —— 单独挪星就会脱轨。
    //   ★ 旋转加在**最内层**（局部 z 轴 = 星盘平面的法线），等于"星盘自己在转"；
    //     加在外层就变成翻面，横排星座会被转成一竖条。
    //   ★ 拖拽 / 选中时只是减速，不断掉：手在转的时候不该再被自动加速度抢方向，
    //     选中时镜头会跟着锚点慢慢追，太快就成了"镜头一直在飘"。
    //   ★ 用**真实间隔**（不含 0.05s 的抗抖上限）推进角度：公转是匀速角运动，
    //     帧率低的机器上若也跟着 dt 夹值走，星盘就会明显变慢（84s 变 8 分钟）。
    //     上限给 0.25s：切后台回来不会一下跳掉大半圈。
    //   ★ 倍率别再压低：打开星空时 memory.vue 会默认选中当月的 hero 记忆（`labPickId`），
    //     若"选中 = 0.3 倍"，等于常态只有 1.3°/s，看着像没动 —— 0.55 倍仍有 2.4°/s。
    //   ★ 按住左键 = 星盘定格（用户要求）：手一按下去公转就停，松开才继续转。
    //     拖拽看某一段、或者按住读星旁的注记时，星空不该在手里自己跑。
    const orbitRate = state.drag || state.orbitFrozen ? 0 : lowMotion ? 0.7 : state.pick != null ? 0.55 : 1
    state.orbit += (Math.min(rawFull, 0.25) * Math.PI * 2 * orbitRate) / ORBIT_TURNS
    orbitQ.setFromAxisAngle(OAX, state.orbit)
    sys.quaternion.copy(swayQ).multiply(state.quat).multiply(orbitQ)

    // 镜头：只认"选中"那颗。★ 不要用 hover 当锚点 —— 鼠标平移经过任何一颗星
    //   都会让镜头当帧改去对准那颗，再从它跳回来，用户看到的就是"一进画布就闪"。
    //   hover 只负责高亮 + 手型，不该拽镜头。
    const picked = state.pick != null ? byId.get(String(state.pick)) : null
    const anchor = picked
    // ★ 取景补偿：星座是横长的一条，绕平面法线公转 90° 后会"竖起来"，
    //   透视还会把转到镜头这一侧的星放大 —— 固定距离下边缘会顶出画布（实测 y 到 20，
    //   画布顶是 159）。|sin(orbit)| 近似"竖起来多少"，按它把镜头退远一点。
    //   ★ 用缓动（tau 0.5s）：退远是渐进的，不会像突然拉镜头；幅度 0.38 是
    //   按整圈实测的最坏投影高度留的余量（1.23 倍 → 1.38 倍距离）。
    // ★ 取景补偿：绕平面法线转时 90° 会把星座竖起来、边缘顶出画布，曾按 |sin| 退远。
    //   改绕竖轴后最坏只是「侧身变窄」，不需要退远 —— 退远只会让恒星更小更糊。
    const fitTarget = 1.12
    state.fitMul += (fitTarget - state.fitMul) * (1 - Math.exp(-dt / 0.5))

    // 1.05 → 0（全景），0.43 及以下 → 1（完全对准）
    const zk = clamp((1.05 - state.zoom) / 0.62, 0, 1)
    const floorZ = anchor ? anchor.r * 2.4 : 0.42
    const targetZ = Math.max(state.baseDist * state.zoom * state.fitMul * (picked ? 0.9 : 1), floorZ)
    state.camZ += (targetZ - state.camZ) * (1 - Math.exp(-dt / 0.2))
    let ax = 0
    let ay = 0
    let az = 0
    if (anchor) {
      anchor.hit.getWorldPosition(tmpV)
      ax = tmpV.x * zk
      ay = tmpV.y * zk
      az = tmpV.z * zk
    }
    // 放大时把指针视差收掉，否则星会被"视线偏移"甩出画面
    const keep = 1 - zk
    state.camX += ptr.x * 0.13 * keep - state.camX
    state.camY += ptr.y * 0.09 * keep - state.camY
    // ★★ 镜头锚点缓动（时间常数写法，和帧率无关）：锚点只在"换选中"时变，
    //   位置与注视点共用同一锚点，既不跳也不会出现"镜头甩动"。
    const kA = 1 - Math.exp(-dt / 0.3)
    state.lookX += (ax - state.lookX) * kA
    state.lookY += (ay - state.lookY) * kA
    state.lookZ += (az - state.lookZ) * kA
    camera.position.set(state.lookX + state.camX, state.lookY + state.camY, state.camZ + state.lookZ)
    camera.lookAt(state.lookX, state.lookY, state.lookZ)

    if (picked) {
      ring.visible = true
      ring.position.copy(picked.hit.position)
      ring.scale.setScalar(clamp(picked.r * 1.85, 0.05, 0.15))
      ring.rotation.z = time * 0.3
      ring.material.opacity = 0.3 + 0.12 * Math.sin(time * 1.7)
      ring2.visible = true
      ring2.position.copy(picked.hit.position)
      ring2.scale.setScalar(clamp(picked.r * 2.7, 0.07, 0.22))
      ring2.rotation.z = -time * 0.18
    } else {
      ring.visible = false
      ring2.visible = false
    }
    // 背景：与前景反向微移 → 深度；星云/银河各自慢转（同样吃平滑指针）
    bg.position.x = -ptr.x * 0.26
    bg.position.y = -ptr.y * 0.2
    if (!lowMotion) {
      nebula.rotation.y = time * 0.012
      band.rotation.y = 0.6 + time * 0.006
      far.rotation.y = time * 0.004
      near.rotation.y = -time * 0.007
      // 轨道环异向慢转：虚线在流动，整片星域像一台开着的仪器
      for (let i = 0; i < rings.length; i++) rings[i].obj.rotation.z = rings[i].base + time * rings[i].spd
    }

    // 选中那一刻的"亮一下"：幅度小、衰减慢（0.3 → 0.1s 内收干净，像呼吸不像闪灯）
    if (state.burst > 0.001) state.burst *= Math.pow(0.35, dt)
    else state.burst = 0
    sunMat.uniforms.uBurstIdx.value = state.burstIdx
    sunMat.uniforms.uBurst.value = state.burst

    moveSparks(time)

    // 文字点阵的正交基：取相机世界矩阵的三列，再转到 sys 的局部空间
    // （aText 是局部坐标，直接拿世界向量会随星座旋转而歪）
    camera.updateMatrixWorld()
    const mw = camera.matrixWorld.elements
    camRight.set(mw[0], mw[1], mw[2])
    camUp.set(mw[4], mw[5], mw[6])
    camDepth.set(mw[8], mw[9], mw[10])
    sys.getWorldQuaternion(invQ).invert()
    sunMat.uniforms.uCamRight.value.copy(camRight).applyQuaternion(invQ)
    sunMat.uniforms.uCamUp.value.copy(camUp).applyQuaternion(invQ)
    sunMat.uniforms.uCamDepth.value.copy(camDepth).applyQuaternion(invQ)

    const mAct = pointer.x === 0 && pointer.y === 0 ? 0 : 1
    for (const m of mats) {
      const u = m.uniforms
      // sparkMat 没有 uTime：它不用呼吸，位置是 CPU 每帧写的
      if (u.uTime) u.uTime.value = time
      if (u.uMouse) {
        u.uMouse.value.set(ptr.x, ptr.y)
        u.uMouseActive.value += (mAct - u.uMouseActive.value) * 0.12
      }
    }

    renderer.render(scene, camera)
    raf = requestAnimationFrame(frame)
  }

  ready.value = true
  raf = requestAnimationFrame(frame)

  // 开发期探针（只读）：暴露每颗恒星的屏幕坐标与高亮状态，自动化测试才能
  // 校验"点右侧第 N 条 → 亮的就是第 N 颗"。production 构建会被摇掉。
  if (import.meta.env.DEV) {
    window.__labSky = {
      stars: () =>
        stars.map((p, i) => {
          p.hit.getWorldPosition(tmpV).project(camera)
          const r = el.getBoundingClientRect()
          return {
            id: String(p.id),
            x: Math.round(r.left + (tmpV.x * 0.5 + 0.5) * r.width),
            y: Math.round(r.top + (-tmpV.y * 0.5 + 0.5) * r.height),
            sx: Number(p.item.x),
            sy: Number(p.item.y),
            wx: +p.pos.x.toFixed(4),
            wy: +p.pos.y.toFixed(4),
            sel: String(p.id) === state.pick ? 1 : String(p.id) === state.hover ? 0.62 : 0,
            size: +(p.r / 0.05).toFixed(2),
            hue: p.hue,
            thr: +Number(p.thr || 0).toFixed(2),
            label: p.label || '',
          }
        }),
      lines: () => props.lines,
      pick: () => state.pick,
      // 自动化对比坐标前先冻结公转（否则每帧都在动，"零漂移"根本没法测）
      freeze: (on) => {
        state.orbitFrozen = !!on
      },
      // 探针专用：摆到指定公转角 / 换公转轴（对比「盘内转」与「横向转台」）
      setOrbit: (deg) => {
        state.orbit = ((Number(deg) || 0) * Math.PI) / 180
      },
      setAxis: (x, y, z) => OAX.set(Number(x) || 0, Number(y) || 0, z == null ? 1 : Number(z)).normalize(),
      setPick: (id) => setPick(id || null),
      hover: () => state.hover,
      spacing: () => +spacing.toFixed(4),
      low: () => lowMotion,
      // 姿态 / 缩放 / 每颗星的屏幕直径（验收：360° 可转、放大后进入文字态）
      view: () => ({
        zoom: +state.zoom.toFixed(3),
        q: [state.quat.x, state.quat.y, state.quat.z, state.quat.w].map((v) => +v.toFixed(3)),
        orbit: +((state.orbit * 180) / Math.PI).toFixed(2),
        camZ: +camera.position.z.toFixed(3),
        tilt: +(Math.asin(clamp(2 * (state.quat.x * state.quat.w - state.quat.y * state.quat.z), -1, 1)) * 180 / Math.PI).toFixed(1),
      }),
      dia: () => {
        const h = el.clientHeight || 1
        const k = h / (2 * Math.tan((camera.fov * Math.PI) / 360))
        return stars.map((p) => {
          p.hit.getWorldPosition(tmpV)
          return { id: String(p.id), dia: Math.round((k * 2 * p.r) / Math.max(0.06, camera.position.distanceTo(tmpV))) }
        })
      },
      attrs: () => {
        const g = sunPts.geometry
        const a = g.attributes.aTxt.array
        let on = 0
        for (let i = 0; i < a.length; i++) if (a[i] > 0.5) on++
        return {
          pos: g.attributes.position.count,
          txt: a.length,
          rad: g.attributes.aRad.count,
          txtOn: on,
          uScreen: +sunMat.uniforms.uScreen.value.toFixed(1),
          camUp: sunMat.uniforms.uCamUp.value.toArray().map((v) => +v.toFixed(2)),
        }
      },
      textCount: () => {
        let n = 0
        for (let i = 0; i < TXTFLAG.length; i++) if (TXTFLAG[i] > 0.5) n++
        return n
      },
      sparks: () => {
        const out = []
        for (let i = 0; i < 5; i++) {
          out.push([
            +spPosAttr.getX(i * (TRAIL + 1)).toFixed(3),
            +spPosAttr.getY(i * (TRAIL + 1)).toFixed(3),
            +spAlphaAttr.getX(i * (TRAIL + 1)).toFixed(2),
          ])
        }
        return { pathLen: +pathLen.toFixed(2), head: out }
      },
      cam: () => ({
        z: +camera.position.z.toFixed(3),
        x: +camera.position.x.toFixed(4),
        y: +camera.position.y.toFixed(4),
        lx: +state.lookX.toFixed(4),
        ly: +state.lookY.toFixed(4),
        px: +ptr.x.toFixed(4),
        py: +ptr.y.toFixed(4),
        aspect: +camera.aspect.toFixed(3),
        w: el.clientWidth,
        h: el.clientHeight,
        base: +state.baseDist.toFixed(3),
        hw: +ext.halfW.toFixed(3),
        hh: +ext.halfH.toFixed(3),
      }),
    }
  }

  ctx = {
    renderer,
    scene,
    camera,
    api: {
    setPick,
    setHover,
    focus,
    freeze: (on) => (state.orbitFrozen = !!on),
  },
    dispose() {
      cancelAnimationFrame(raf)
      if (import.meta.env.DEV && window.__labSky) delete window.__labSky
      ro.disconnect()
      el.removeEventListener('pointermove', onPointerMove)
      el.removeEventListener('pointerleave', onPointerLeave)
      el.removeEventListener('pointerdown', onPointerDown)
      el.removeEventListener('pointerup', onPointerUp)
      window.removeEventListener('pointerup', onWinUp)
      el.removeEventListener('dblclick', onDblClick)
      el.removeEventListener('wheel', onWheel)
      scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose()
        if (o.material) o.material.dispose()
      })
      renderer.dispose()
    },
  }
}

async function boot() {
  const my = ++gen
  // 增删记忆会重进：先把上一个场景彻底销毁，避免两套 renderer 抢同一块 canvas
  teardown()
  ready.value = false
  failed.value = false
  let THREE
  try {
    THREE = await import('three')
  } catch (e) {
    failed.value = true
    emit('fail')
    return
  }
  if (disposed || my !== gen) return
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
  gen++
  teardown()
})

function teardown() {
  if (ctx) {
    ctx.dispose()
    ctx = null
  }
}

watch(
  () => props.selectedId,
  (v) => {
    if (!ctx) return
    ctx.api.setPick(v)
    // ★ 行/星一被选中，镜头要"真的"推过去：原来只在 zk 里做 8% 的偏移，
    //   从 1.0 挪到 0.99 肉眼根本看不出来，右侧点一行像没反应。
    //   这里把目标缩放压到 0.55（恒星放到 ~1.8 倍），由帧循环缓动过去。
    if (v != null) ctx.api.focus()
  },
)
watch(
  () => props.hoverId,
  (v) => ctx?.api?.setHover(v),
)

/* 记忆增/删/改 → 整场重建（恒星是按条数生成的）。
   ★ 用签名字符串而不是 props.items 的引用：父组件换数组、就地改字段都能捕捉到；
   ★ 重建是异步的（await import），boot 里有代次号，连续增删不会建出两套场景。 */
const itemsSig = () =>
  props.items.map((i) => `${i.id}:${Math.round(Number(i.len) || 0)}:${i.hero ? 1 : 0}:${Math.round((Number(i.x) || 0) * 10)}:${Math.round((Number(i.y) || 0) * 10)}`).join('|')
const linesSig = () => props.lines.map((l) => l.map((p) => p.join(',')).join(' ')).join(';')
watch([itemsSig, linesSig], () => boot())
</script>

<style scoped>
.labsky {
  position: absolute;
  inset: 0;
  overflow: hidden;
  /* 深空底：冷、暗。粒子提亮就够了，底色别跟着发光 */
  background:
    radial-gradient(120% 92% at 50% 40%, rgba(30, 27, 68, 0.55) 0%, rgba(9, 9, 24, 0.3) 48%, rgba(3, 3, 9, 0) 74%),
    linear-gradient(180deg, #04040c 0%, #060512 58%, #030308 100%);
  touch-action: none;
  /* 拖星座时不要把滚动/横滑传给页面（否则触控板手势会触发浏览器"后退"） */
  overscroll-behavior: none;
  cursor: grab;
}
.labsky:active {
  cursor: grabbing;
}
.labsky.is-star {
  cursor: pointer;
}
.labsky-canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  display: block;
  /* 触摸拖动只属于星座：不交给浏览器判成滚动 / 边缘后退手势 */
  touch-action: none;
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
  opacity: 0.78;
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
  color: rgba(163, 176, 224, 0.6);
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
  color: rgba(163, 176, 224, 0.42);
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
  position: relative;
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

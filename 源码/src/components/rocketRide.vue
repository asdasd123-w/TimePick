<!--
  记忆星座的出入场：坐火箭上太空 / 坐火箭回家。
  ------------------------------------------------------------------
  只在两个时刻出现，各自跑一条时间线（整段动画 = 一条 CSS keyframes，
  所有元素共用同一个 duration，靠百分比对齐，不用 JS 逐帧算）：
    launch 2.6s：地面 → 点火 → 离地 → 冲出画面（星点被拉成流线）→ 淡出露出星空
    return 3.0s：太空 → 减速下降 → 落地回弹 → 小猫走过来 → 跳进舱门 → 窗灯亮起
  ★ 只动 transform / opacity：不会触发布局，也不会像"常驻 scale"那样把整页拉虚。
  ★ 点击任意处可跳过（emit done 一次就够）；低动效偏好直接跳过。
-->
<template>
  <div class="ride" :class="[mode, { out: leaving, quick }]" aria-hidden="true" @click="skip">
    <!-- 深空：底色 + 星点 + 上升时被拉长的流线 -->
    <div class="space">
      <i
        v-for="(s, i) in stars"
        :key="'s' + i"
        class="star"
        :style="{
          left: s.x + '%',
          top: s.y + '%',
          width: s.r + 'px',
          height: s.r + 'px',
          opacity: s.o,
          animationDelay: s.d + 's',
          animationDuration: s.t + 's',
        }"
      />
      <div class="streaks">
        <i v-for="n in 14" :key="'k' + n" :style="{ left: n * 7.1 + (n % 3) * 2 + '%', animationDelay: n * 0.03 + 's' }" />
      </div>
      <div class="bloom" />
    </div>

    <!-- 地面：发射台 + 远山 + 小屋。升空时整块向下沉走，回家时从下面升上来 -->
    <div class="ground">
      <svg viewBox="0 0 1200 260" preserveAspectRatio="none">
        <path class="g-far" d="M0 150 Q 120 96 250 132 T 520 122 Q 690 78 820 130 T 1200 118 L1200 260 L0 260Z" />
        <path class="g-near" d="M0 196 Q 180 152 360 186 T 760 178 Q 960 150 1200 190 L1200 260 L0 260Z" />
      </svg>
      <!-- 发射台 -->
      <div class="pad"><span /><span /><span /></div>
      <!-- 小猫的家：两个小窗还亮着，飞走之后一直亮着 -->
      <div class="house"><i /><i /></div>
      <div class="dust" />
    </div>

    <!-- 火箭本体 -->
    <div class="rocket">
      <svg viewBox="0 0 140 206">
        <defs>
          <linearGradient id="rkBody" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stop-color="#fff6e6" />
            <stop offset="0.52" stop-color="#f3ddb8" />
            <stop offset="1" stop-color="#d9b98d" />
          </linearGradient>
          <linearGradient id="rkFin" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#8f7ae0" />
            <stop offset="1" stop-color="#5b46a8" />
          </linearGradient>
          <radialGradient id="rkGlass" cx="0.38" cy="0.32" r="0.8">
            <stop offset="0" stop-color="#4a3f86" />
            <stop offset="0.7" stop-color="#241a44" />
            <stop offset="1" stop-color="#16102c" />
          </radialGradient>
        </defs>
        <!-- 尾焰：三层，抖动由 CSS 负责 -->
        <!-- 尾焰：三层。★ 二次贝塞尔的极值在 t=0.5，等于 (P0+2P1+P2)/4 ——
             端点都在 y=158，想让焰尖落到 198 就必须把控制点放到 238（不是 198）。
             焰尖贴着画布底边，火箭才"踩"在发射台上，而不是悬在半空。 -->
        <g class="flame">
          <path class="f3" d="M56 158 Q70 238 84 158 Z" />
          <path class="f2" d="M60 158 Q70 216 80 158 Z" />
          <path class="f1" d="M64 158 Q70 194 76 158 Z" />
        </g>
        <!-- 后鳍 -->
        <path class="fin" d="M36 116 L10 172 L36 158 Z" fill="url(#rkFin)" />
        <path class="fin" d="M104 116 L130 172 L104 158 Z" fill="url(#rkFin)" />
        <!-- 机身 -->
        <path class="body" d="M70 8 C 92 32 104 64 104 98 L104 152 L36 152 L36 98 C 36 64 48 32 70 8 Z" fill="url(#rkBody)" />
        <!-- 舷窗 -->
        <circle cx="70" cy="92" r="26" fill="#efe1c6" />
        <circle class="glass" cx="70" cy="92" r="22" fill="url(#rkGlass)" />
        <!-- 窗里的小猫（正脸） -->
        <g class="rider">
          <path d="M60 86 L58 76 L66 82 Z" />
          <path d="M80 86 L82 76 L74 82 Z" />
          <circle cx="70" cy="94" r="9.5" />
          <circle class="eye" cx="66.4" cy="93" r="1.5" />
          <circle class="eye" cx="73.6" cy="93" r="1.5" />
          <path class="mouth" d="M68.4 97.4 q1.6 1.6 3.2 0" />
        </g>
        <circle class="glass-shine" cx="60" cy="82" r="6" />
        <!-- 腰线 + 下巴 + 喷口 -->
        <rect x="36" y="128" width="68" height="9" rx="4" fill="#e9a86a" opacity="0.85" />
        <path d="M54 152 L86 152 L80 170 L60 170 Z" fill="#3a2c5e" />
        <circle cx="70" cy="34" r="4" fill="#ffffff" opacity="0.55" />
      </svg>
      <div class="halo" />
    </div>

    <p class="hint">点击跳过</p>
  </div>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'

const props = defineProps({
  mode: { type: String, default: 'launch' }, // launch | return
  // 低动效偏好下走"快版"：同一套 keyframes，时长压到 1.2s / 1.4s（不是硬删动画）
  quick: { type: Boolean, default: false },
})
const emit = defineEmits(['done'])

// 星点：固定一张（不随机也行，但随机会让两次进入不太一样）
const stars = Array.from({ length: 86 }, (_, i) => {
  const r = (n) => {
    const x = Math.sin((i + 1) * n * 12.9898) * 43758.5453
    return x - Math.floor(x)
  }
  return {
    x: +(r(1) * 100).toFixed(2),
    y: +(r(2) * 100).toFixed(2),
    r: +(1 + r(3) * 2.2).toFixed(2),
    o: +(0.25 + r(4) * 0.75).toFixed(2),
    d: +(r(5) * 2.4).toFixed(2),
    t: +(1.6 + r(6) * 2.6).toFixed(2),
  }
})

const leaving = ref(false)
let timer = 0
let ended = false
const DUR = props.quick ? { launch: 1200, return: 1400 } : { launch: 2600, return: 3000 }

function finish() {
  if (ended) return
  ended = true
  window.clearTimeout(timer)
  leaving.value = true
  emit('done')
}
function skip() {
  finish()
}

onMounted(() => {
  // 低动效：不飞，直接交还控制权（父级自己用 300ms 淡出）
  const low =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (low) {
    window.setTimeout(finish, 120)
    return
  }
  timer = window.setTimeout(finish, DUR[props.mode] || DUR.launch)
})
onBeforeUnmount(() => window.clearTimeout(timer))
</script>

<style scoped>
.ride {
  position: fixed;
  inset: 0;
  z-index: 96;
  overflow: hidden;
  cursor: pointer;
  background: #0c0a1b;
  /* 关掉时的收尾淡出：火箭已经落定，整块化开露出底下的页面 */
  opacity: 1;
  transition: opacity 0.28s ease;
}
.ride.out {
  opacity: 0;
}

/* ---------------- 深空 ---------------- */
.space {
  position: absolute;
  inset: 0;
  background:
    radial-gradient(110% 70% at 50% 118%, rgba(255, 186, 120, 0.22), transparent 62%),
    radial-gradient(80% 60% at 50% -10%, rgba(150, 122, 210, 0.3), transparent 66%),
    linear-gradient(180deg, #0a0918 0%, #14102a 46%, #241a3f 92%);
}
.star {
  position: absolute;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 0 6px rgba(200, 214, 255, 0.75);
  animation: twinkle 2s ease-in-out infinite alternate;
}
@keyframes twinkle {
  from {
    transform: none;
    filter: none;
  }
  to {
    transform: scale(0.55);
    filter: brightness(0.7);
  }
}
/* 上升流线：只在上半段出现，速度感靠"从下往上拉长" */
.streaks {
  position: absolute;
  inset: 0;
  opacity: 0;
}
.streaks i {
  position: absolute;
  top: -20%;
  width: 1px;
  height: 30%;
  background: linear-gradient(180deg, transparent, rgba(190, 214, 255, 0.55), transparent);
  animation: streak 0.9s linear infinite;
}
@keyframes streak {
  from {
    transform: translateY(-100%);
    opacity: 0;
  }
  30% {
    opacity: 1;
  }
  to {
    transform: translateY(320%);
    opacity: 0;
  }
}
.bloom {
  position: absolute;
  inset: 0;
  opacity: 0;
  background: radial-gradient(30% 24% at 50% 44%, rgba(255, 206, 152, 0.55), transparent 72%);
}

/* ---------------- 地面 ---------------- */
.ground {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 34%;
  transform-origin: 50% 100%;
}
.ground svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.g-far {
  fill: #33265a;
}
.g-near {
  fill: #201839;
}
/* 地平线暖光：没有它，山丘和夜空同一个明度，"飞离地面"这件事读不出来 */
.ground::before {
  content: '';
  position: absolute;
  left: 50%;
  bottom: 48%;
  width: 130%;
  height: 52%;
  transform: translateX(-50%);
  background: radial-gradient(52% 100% at 50% 100%, rgba(255, 186, 120, 0.2), transparent 72%);
  pointer-events: none;
}
.pad {
  position: absolute;
  left: 50%;
  /* ★ 这里必须用 vh：.pad 是 .ground 的子元素，写 % 会按那条 34% 高的地带的
     自身高度算（只有 ~57px），台面就沉到山坡下面去了。24vh = 火箭底边 24%（视口）。
     ★ 再上提 8px：svg 的焰尖在 viewBox 底边之内（206 里到 198），元素底边落在 24vh 时
       焰尖其实比台面顶还高 8px，看着像悬在台上；提上来正好踩实。 */
  bottom: calc(24vh - 60px);
  width: 168px;
  height: 16px;
  margin-left: -84px;
  border-radius: 8px;
  background: linear-gradient(180deg, #4b3c72, #2c2350);
  box-shadow: 0 0 26px rgba(255, 198, 130, 0.3), inset 0 1px 0 rgba(255, 226, 180, 0.25);
}
.pad span {
  position: absolute;
  bottom: -10px;
  width: 4px;
  height: 10px;
  border-radius: 2px;
  background: #3b2f61;
}
.pad span:nth-child(1) {
  left: 18px;
}
.pad span:nth-child(2) {
  left: 82px;
}
.pad span:nth-child(3) {
  right: 18px;
}
.house {
  position: absolute;
  left: 12%;
  bottom: 26%;
  width: 92px;
  height: 62px;
  border-radius: 6px 6px 3px 3px;
  background: #211838;
  box-shadow: inset 0 0 0 1px rgba(255, 226, 180, 0.12);
}
.house::before {
  content: '';
  position: absolute;
  left: -8px;
  right: -8px;
  top: -16px;
  height: 18px;
  border-radius: 4px 4px 0 0;
  background: #2a2046;
  clip-path: polygon(50% 0, 100% 100%, 0 100%);
}
.house i {
  position: absolute;
  top: 19px;
  width: 15px;
  height: 15px;
  border-radius: 2px;
  background: rgba(255, 214, 150, 0.85);
  box-shadow: 0 0 12px rgba(255, 198, 120, 0.55);
}
.house i:nth-child(1) {
  left: 14px;
}
.house i:nth-child(2) {
  right: 14px;
}
.dust {
  position: absolute;
  left: 50%;
  bottom: calc(22vh - 52px);
  width: 240px;
  height: 64px;
  margin-left: -110px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(255, 226, 190, 0.5), transparent 68%);
  opacity: 0;
}

/* ---------------- 火箭 ---------------- */
.rocket {
  position: absolute;
  left: 50%;
  /* 24% 是原来那道山脊的高度，实测近山的脊线在视口底往上约 160px，
     照 24% 摆整组（火箭+台面）会**浮在山坡上方 50px**。整体下移 52px，
     火焰尖仍然踩在台面上，台面也真的落在地上。 */
  bottom: calc(24% - 52px);
  width: clamp(126px, 17vw, 196px);
  margin-left: calc(clamp(126px, 17vw, 196px) / -2);
  transform-origin: 50% 100%;
  filter: drop-shadow(0 12px 22px rgba(10, 6, 24, 0.55));
  will-change: transform, opacity;
}
.rocket svg {
  display: block;
  width: 100%;
  height: auto;
}
.flame {
  transform-origin: 70px 158px;
  animation: flicker 0.16s ease-in-out infinite alternate;
}
.f3 {
  fill: #ff8b3d;
  opacity: 0.75;
}
.f2 {
  fill: #ffc46b;
}
.f1 {
  fill: #fff3c9;
}
@keyframes flicker {
  from {
    transform: scaleY(0.86);
  }
  to {
    transform: scaleY(1.08);
  }
}
.glass-shine {
  fill: #fff;
  opacity: 0.22;
}
/* 窗里的小猫：奶白 + 粉色鼻头，眼睛是两点深色 */
.rider path,
.rider circle {
  fill: #ffe2bd;
}
.rider .eye {
  fill: #2a1f42;
}
.rider .mouth {
  fill: none;
  stroke: #d98b7a;
  stroke-width: 1.6;
  stroke-linecap: round;
}
.halo {
  position: absolute;
  left: 50%;
  bottom: 2%;
  width: 130%;
  height: 26%;
  transform: translateX(-50%);
  border-radius: 50%;
  background: radial-gradient(circle, rgba(255, 196, 120, 0.55), transparent 70%);
  opacity: 0;
}

.hint {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 14px;
  margin: 0;
  text-align: center;
  font-size: 12px;
  letter-spacing: 0.14em;
  color: rgba(239, 233, 255, 0.42);
}

/* ================= 发射 ================= */
.ride.launch {
  --dur: 2.6s;
}
.ride.quick.launch {
  --dur: 1.2s;
}
.ride.return {
  --dur: 2.3s;
}
.ride.quick.return {
  --dur: 1.15s;
}
.ride.launch .ground {
  animation: groundDrop var(--dur) cubic-bezier(0.4, 0.02, 0.7, 1) forwards;
}
@keyframes groundDrop {
  0%,
  12% {
    transform: translateY(0) scale(1);
    opacity: 1;
  }
  60% {
    transform: translateY(70px) scale(1.06);
    opacity: 0.5;
  }
  100% {
    transform: translateY(180px) scale(1.12);
    opacity: 0;
  }
}
.ride.launch .rocket {
  animation: launchUp var(--dur) linear forwards;
}
@keyframes launchUp {
  /* ★★ 位移是「烘焙好的曲线」：每 4% 一帧、帧间 linear 插值。
     原来只有 6 个关键帧 + 一条 cubic-bezier 罩在整段上 —— 折线在拐点处速度突变，
     看着是一顿一顿地往上跳（用户："火箭运动应该丝滑点"）。现在把 y = -74vh·u²
     与缩放直接算成一串帧，linear 插值的包络就是那条平滑曲线。
     ★ 幂取 2 而不是 2.5：2.5 起步几乎静止，2.6s 里前 1 秒像"卡住"；
       2 的斜率从 0 连续增长，起步就有位移，末段才快。
     ★ 位移用 vh 不用 px：笔记本 900 高和手机 844 高都要能真正冲出画面。 */
  0% {
    transform: translateY(0.0vh) scale(0.992);
  }
  4% {
    transform: translateY(-0.0vh) scale(1.000);
  }
  8% {
    transform: translateY(-0.1vh) scale(0.985);
  }
  12% {
    transform: translateY(-0.5vh) scale(0.967);
  }
  16% {
    transform: translateY(-1.2vh) scale(0.947);
  }
  20% {
    transform: translateY(-2.1vh) scale(0.926);
  }
  24% {
    transform: translateY(-3.2vh) scale(0.905);
  }
  28% {
    transform: translateY(-4.6vh) scale(0.882);
  }
  32% {
    transform: translateY(-6.3vh) scale(0.859);
  }
  36% {
    transform: translateY(-8.2vh) scale(0.836);
  }
  40% {
    transform: translateY(-10.4vh) scale(0.812);
  }
  44% {
    transform: translateY(-12.8vh) scale(0.788);
  }
  48% {
    transform: translateY(-15.5vh) scale(0.764);
  }
  52% {
    transform: translateY(-18.5vh) scale(0.739);
  }
  56% {
    transform: translateY(-21.7vh) scale(0.713);
  }
  60% {
    transform: translateY(-25.2vh) scale(0.688);
  }
  64% {
    transform: translateY(-28.9vh) scale(0.662);
  }
  68% {
    transform: translateY(-32.9vh) scale(0.636);
  }
  72% {
    transform: translateY(-37.1vh) scale(0.610);
  }
  76% {
    transform: translateY(-41.6vh) scale(0.583);
  }
  80% {
    transform: translateY(-46.4vh) scale(0.557);
  }
  84% {
    transform: translateY(-51.4vh) scale(0.530);
  }
  88% {
    transform: translateY(-56.7vh) scale(0.503);
  }
  92% {
    transform: translateY(-62.2vh) scale(0.475);
  }
  96% {
    transform: translateY(-68.0vh) scale(0.448);
  }
  100% {
    transform: translateY(-74.0vh) scale(0.420);
    opacity: 0.85;
  }
}
.ride.launch .rocket .halo {
  animation: haloUp var(--dur) ease-out forwards;
}
@keyframes haloUp {
  0%,
  8% {
    opacity: 0;
    transform: translateX(-50%) scale(0.5);
  }
  22% {
    opacity: 1;
  }
  60%,
  100% {
    opacity: 0;
    transform: translateX(-50%) scale(1.5);
  }
}
.ride.launch .streaks {
  animation: streaksIn var(--dur) ease-in forwards;
}
@keyframes streaksIn {
  0%,
  40% {
    opacity: 0;
  }
  62% {
    opacity: 0.85;
  }
  100% {
    opacity: 0.45;
  }
}
.ride.launch .bloom {
  animation: bloomIn var(--dur) ease-in forwards;
}
@keyframes bloomIn {
  0%,
  74% {
    opacity: 0;
  }
  92% {
    opacity: 0.34;
  }
  100% {
    opacity: 0.12;
  }
}
/* 点火前那一下抖动：机身 1.5px 的横摆，只在 0~30% 里 */
.ride.launch .rocket svg {
  /* 点火那一下的机身横摆：只抖 0.32s、幅度一路收小（1.7 → 1.1 → 0.5）。
     原来固定 1.6px 抖 5 次、还跟着 --dur 延时，抖到一半火箭已经离地，
     看着像机身自己在抽搐。 */
  animation: shake 0.08s linear 0s 4;
}
@keyframes shake {
  0%,
  100% {
    transform: translateX(0);
  }
  25% {
    transform: translateX(-1.7px);
  }
  50% {
    transform: translateX(1.1px);
  }
  75% {
    transform: translateX(-0.5px);
  }
}
.ride.launch .dust {
  animation: dustOut var(--dur) ease-out forwards;
}
@keyframes dustOut {
  0%,
  20% {
    opacity: 0;
    transform: scale(0.6);
  }
  34% {
    opacity: 0.8;
    transform: scale(1.1);
  }
  70%,
  100% {
    opacity: 0;
    transform: scale(1.5);
  }
}
/* ================= 回家：3.0s ================= */
.ride.return .rocket {
  animation: returnDown var(--dur) linear forwards;
}
@keyframes returnDown {
  /* ★★ 下降段每 4% 一帧，y = -46vh·(1-u)^1.15 —— 越接近地面越慢（反推减速），
     落地前不再是"突然刹住"。
     ★ 幂取 1.15 而不是 1.35：1.35 前 0.8 秒就掉了 3/4 高度，剩下 1.5 秒几乎悬停不动，
       看着像"掉下来然后卡住"；1.15 整段速度更均匀，只在最后收慢。
     ★ 50% 之后是触地压缩 + 两次回弹，幅度一次比一次小（6 → -10 → 3 → -2）。
     ★ 起点 -46vh：整艘船（缩到 0.5）刚好完整地悬在画面上沿之内。 */
  0% {
    transform: translateY(-46vh) scale(0.5);
    opacity: 0;
  }
  4% {
    transform: translateY(-41.8vh) scale(0.551);
  }
  8% {
    transform: translateY(-37.6vh) scale(0.596);
  }
  12% {
    transform: translateY(-33.6vh) scale(0.638);
  }
  16% {
    transform: translateY(-29.5vh) scale(0.679);
  }
  20% {
    transform: translateY(-25.6vh) scale(0.719);
  }
  24% {
    transform: translateY(-21.7vh) scale(0.758);
  }
  28% {
    transform: translateY(-17.9vh) scale(0.797);
  }
  32% {
    transform: translateY(-14.2vh) scale(0.835);
  }
  36% {
    transform: translateY(-10.6vh) scale(0.872);
  }
  40% {
    transform: translateY(-7.2vh) scale(0.909);
  }
  44% {
    transform: translateY(-4.0vh) scale(0.946);
  }
  48% {
    transform: translateY(-1.1vh) scale(0.982);
  }
  50% {
    transform: translateY(0) scale(1);
    opacity: 1;
  }
  54% {
    transform: translateY(6px) scale(1.035, 0.955);
  }
  58% {
    transform: translateY(-10px) scale(0.985, 1.02);
  }
  62% {
    transform: translateY(3px) scale(1.01, 0.99);
  }
  66% {
    transform: translateY(-2px) scale(1);
  }
  70%, 100% {
    transform: translateY(0) scale(1);
  }
}
.ride.return .ground {
  animation: groundUp var(--dur) cubic-bezier(0.3, 0.02, 0.45, 1) forwards;
}
@keyframes groundUp {
  0% {
    transform: translateY(150px) scale(1.1);
    opacity: 0;
  }
  26% {
    transform: translateY(40px) scale(1.04);
    opacity: 0.6;
  }
  54%,
  100% {
    transform: translateY(0) scale(1);
    opacity: 1;
  }
}
.ride.return .streaks {
  animation: streaksOut var(--dur) ease-out forwards;
}
@keyframes streaksOut {
  0% {
    opacity: 0.5;
  }
  40% {
    opacity: 0.2;
  }
  60%,
  100% {
    opacity: 0;
  }
}
.ride.return .dust {
  animation: dustLand var(--dur) ease-out forwards;
}
@keyframes dustLand {
  0%,
  48% {
    opacity: 0;
    transform: scale(0.5);
  }
  58% {
    opacity: 0.7;
    transform: scale(1.2);
  }
  84%,
  100% {
    opacity: 0;
    transform: scale(1.6);
  }
}
/* 尾焰：落地之后才收（54% 触地） */
.ride.return .flame {
  animation: flameOff var(--dur) linear forwards;
}
@keyframes flameOff {
  0%,
  46% {
    opacity: 1;
    transform: scaleY(1);
  }
  54% {
    opacity: 0.5;
    transform: scaleY(0.4);
  }
  60%,
  100% {
    opacity: 0;
    transform: scaleY(0.05);
  }
}
/* 进舱之后窗灯亮一下：整艘船暖起来 */
.ride.return .glass {
  animation: glassGlow var(--dur) ease-out forwards;
}
@keyframes glassGlow {
  0%,
  62% {
    filter: none;
  }
  74% {
    filter: brightness(1.8);
  }
  100% {
    filter: brightness(1.3);
  }
}

@media (max-width: 640px) {
  .house {
    left: 6%;
    transform: scale(0.8);
    transform-origin: 0 100%;
  }
  .hint {
    font-size: 11px;
  }
}
</style>

<!--
  这一块故意**不 scoped**：低动效档的补丁要打到 html[data-motion='low'] 上，
  而 scoped 会被编译成 .ride .rocket[data-v-xxx]，选不中组件内部（子组件根节点
  才带父级 scope id）。同时把进出场的淡出也放这儿，避免依赖父组件的 scoped 匹配。
-->
<style>
/* 进场直接盖住、退场 0.28s 化开，露出星空 / 记忆页 */
.ride-enter-active,
.ride-leave-active {
  transition: opacity 0.28s ease;
}
.ride-enter-from,
.ride-leave-to {
  opacity: 0;
}
/* ★★ 火箭过场算"内容型动效"（用户点名要的入场/退场），不是装饰：
   App.vue 的 html[data-motion='low'] * 会把所有 animation-duration 压成 0.001s，
   那样"坐火箭"就只剩最后一帧（等于没有）。这里把它放回来 —— 但只放到快版
   1.2s / 1.4s（--dur 由 .quick 给出），不是 2.6s 的完整版。 */
/* ★ 只给**子元素**放开时长，绝不能写到 .ride 自己身上：
   Vue 的 <Transition> 会读根元素的 animation-duration 当作"动画要跑多久"，
   写到根上会让退场白白等满 1.2s（实测过场消失比动画结束晚 1.2s，看着像卡住）。 */
html[data-motion='low'] .ride * {
  animation-duration: var(--dur, 1.2s) !important;
  animation-iteration-count: 1 !important;
}
html[data-motion='low'] .ride {
  transition-duration: 0.24s !important;
}
</style>

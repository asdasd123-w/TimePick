<template>
  <!-- 宠物互动菜单：点一下抛 select(act) 给调用方，只负责「长什么样 + 报哪个动作」。
       弹出位置和出现动画留在调用方：
         · 2D 常驻小猫：class="pet-menu"，绝对定位贴在猫头顶（petCompanion.vue）
         · 3D 房间那只：class="cat-menu"，按 3D 侧回的归一化坐标贴猫头，外加光环火星（room3d.vue）
         · 左侧导航栏：variant="nav"，两列网格常驻（index.vue），不点猫也能直接下指令
       各处的差异（内边距 / 阴影 / 是否逐项登场 / 一列还是两列）用 variant 区分，改菜单样式只改这一处。 -->
  <div class="pam" :class="'pam-' + variant">
    <button
      v-for="(m, i) in items"
      :key="m.act"
      type="button"
      :class="{ 'is-primary': m.tone === 'primary', 'is-wide': m.span === 2 }"
      :style="{ '--i': i }"
      @click.stop="$emit('select', m.act)"
    >
      {{ m.label }}
    </button>
  </div>
</template>

<script setup>
// items: [{ act, label, tone?: 'primary' }]
//   tone='primary' 用来突出低频但重要的项（2D 的「请教我」）
defineProps({
  items: { type: Array, required: true },
  // '2d' 贴在猫头顶 | '3d' 贴 3D 猫头 | 'nav' 侧栏两列常驻
  variant: {
    type: String,
    default: '2d',
    validator: (v) => ['2d', '3d', 'nav'].includes(v),
  },
})
defineEmits(['select'])
</script>

<style scoped>
.pam {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 6px;
  border: 1px solid #f0dcc9;
  border-radius: 12px;
  background: #fffdf9;
}

/* 3D 画面比 2D 页面亮且更花，阴影要更重一点才立得起来 */
.pam-2d {
  box-shadow: 0 8px 20px rgba(120, 80, 40, 0.18);
}

.pam-3d {
  box-shadow: 0 10px 26px rgba(20, 14, 10, 0.34);
}

.pam button {
  border: none;
  border-radius: 8px;
  background: #fbeee2;
  color: #8a5f43;
  font-size: 13px;
  white-space: nowrap;
  cursor: pointer;
  transition: background 0.15s ease;
}

.pam-2d button {
  padding: 5px 12px;
}

.pam-3d button {
  padding: 5px 14px;
  /* 三个按钮依次登场（--i 由模板按序号写入），比整块一起出现更有生气 */
  animation: pam-item 0.3s cubic-bezier(0.2, 1.4, 0.5, 1) both;
  animation-delay: calc(var(--i, 0) * 0.055s + 0.06s);
}

@keyframes pam-item {
  0% {
    opacity: 0;
    transform: translateY(7px) scale(0.88);
  }
  100% {
    opacity: 1;
    transform: none;
  }
}

.pam button:hover {
  background: #f6ddc6;
}

/* 「请教我」：再看一遍新手引导，属于低频但重要的操作，颜色拎出来 */
/* .pam button.is-primary {
  background: #fff3e2;
}

.pam button.is-primary:hover {
  background: #ffe7c9;
} */

/* ---- 侧栏常驻版（variant="nav"） ----
   侧栏本身是淡蓝白底，这里不套米色面板（会像贴了块膏药），
   按钮直接排成两列 —— 「两个占一行」，窄侧栏里也能一眼扫完。
   颜色跟左边的导航项是同一套（淡蓝底 / 蓝字 / 悬停加深）。
   ★ 选择器统一写成 .pam.pam-nav（双类）：权重压过上面的 .pam button，
     这样就不依赖"这段必须写在文件最后"的先后顺序。 */
.pam.pam-nav {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
  padding: 0;
  border: 0;
  border-radius: 0;
  background: transparent;
  box-shadow: none;
}

.pam.pam-nav button {
  padding: 7px 4px;
  border-radius: 9px;
  background: #f4f7fb;
  color: #5f6b7a;
  font-size: 12.5px;
  line-height: 1.3;
  letter-spacing: 0.5px;
  /* 侧栏被拉窄时「找小橘聊天」折两行也比溢出好 */
  white-space: normal;
}

.pam.pam-nav button:hover {
  background: #e8f1fd;
  color: #3d7bfd;
}

/* 键盘用户：默认焦点环在浅底上几乎看不见 */
.pam.pam-nav button:focus-visible {
  outline: 2px solid #3d7bfd;
  outline-offset: 2px;
}

/* .pam.pam-nav button.is-primary {
  background: #eef4ff;
} */

.pam.pam-nav button.is-primary:hover {
  background: #e0ecff;
}

/* 铺满整行（数据里标了 span: 2 的项，比如「取消动作」） */
.pam.pam-nav button.is-wide {
  grid-column: 1 / -1;
}

/* 侧栏只有 15% 宽：面板窄于 150px 时两列每格装不下「找小橘聊天」(62.5px + 内边距)，
   改成单列。容器是 index.vue 里的 .side-pet（container-type: inline-size），
   这样 1280 宽两列、1024 及以下自动单列，不用为一堆中间宽度写媒体查询。 */
@container (max-width: 150px) {
  .pam.pam-nav {
    grid-template-columns: minmax(0, 1fr);
    /* 一列时 7 项会顶出侧栏（1024×800 实测溢出 8px），
       行距和内边距一起收紧，省出约 40px */
    gap: 4px;
  }

  .pam.pam-nav button {
    padding: 5px 4px;
    font-size: 12px;
  }
}
</style>

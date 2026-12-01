<template>
  <span v-if="n > 0" class="nav-badge">{{ label }}</span>
</template>

<script setup>
import { computed } from 'vue'

// 导航项右侧的未读小红点。只负责「长什么样」，数据来自 stores/badges.js。
// 收起成图标栏时父级会把这里改成一个小圆点（一行只放得下图标）。
const props = defineProps({
  count: { type: Number, default: 0 },
})

const n = computed(() => Math.max(0, Number(props.count) || 0))
const label = computed(() => (n.value > 99 ? '99+' : String(n.value)))
</script>

<style>
/* 不加 scoped：收起态由 .index-side.folded 在父组件里控制，
   scoped 会把那条选择器挡在组件外，这里只会有一个类名，不用担心冲突。 */
.nav-badge {
  flex: none;
  margin-left: auto;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 9px;
  background: #f0403c;
  color: #fff;
  font-size: 11px;
  font-weight: 600;
  line-height: 18px;
  text-align: center;
  letter-spacing: 0;
  box-shadow: 0 1px 3px rgba(240, 64, 60, 0.35);
}
</style>

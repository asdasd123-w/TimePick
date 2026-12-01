import { defineStore } from 'pinia'
import { ref } from 'vue'
import { cloudApi } from '@/api/cloud'

// 未读红点的前端缓存。
// 计数由服务端算好（badge 表），这里只负责「多久拉一次」和「看了就清零」。
// 事件页（记忆库 / 广场 / 反馈 / 管理中心 / 记忆空间）进来时调 clear(key)，
// 先本地去掉再发请求，红点立刻消失，不用等一个来回。
const POLL_MS = 60_000

export const useBadgeStore = defineStore('badges', () => {
  const counts = ref({})
  let timer = 0

  async function load() {
    try {
      const data = await cloudApi.listBadges()
      counts.value = data && typeof data === 'object' && !Array.isArray(data) ? data : {}
    } catch {
      // 红点拉不到不影响任何功能，静默即可（断网时每 60s 一次失败也不该刷控制台）
    }
  }

  function start() {
    void load()
    if (timer) return
    timer = setInterval(() => void load(), POLL_MS)
  }

  function stop() {
    if (timer) clearInterval(timer)
    timer = 0
  }

  function of(key) {
    return Number(counts.value[key]) || 0
  }

  // 查看即清零：本地先减（界面马上反应），再通知服务端删除该行。
  // ★ 不能因为「本地是 0」就提前 return —— 进页面时 clear 往往比第一次 load 更早执行，
  //   那时 counts 还是空的，跳过的话紧接着 load 会把服务端的数字又拉回来，红点永远清不掉。
  async function clear(key) {
    const next = { ...counts.value }
    delete next[key]
    counts.value = next
    try {
      await cloudApi.clearBadge(key)
    } catch {
      // 失败就让下次轮询把它拉回来，不弹提示打扰用户
    }
  }

  // 刚发生的事件（比如小橘刚写完日记）可以立刻刷新一次，不用等轮询
  function refresh() {
    void load()
  }

  return { counts, load, start, stop, of, clear, refresh }
})

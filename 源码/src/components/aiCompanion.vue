<template>
  <!-- 整个面板可按住标题栏拖动(translate 偏移, 拖动范围限制在视口内) -->
  <div class="ai-panel" :style="panelDragStyle">
    <header class="ai-head" @pointerdown="onPanelDragStart">
      <!-- 小橘头像: 当前宠物精灵图 -->
      <span v-if="companion.hasSprite" class="avatar-box head-avatar"><pet-sprite :height="36" /></span>
      <span v-else class="avatar-slot head-avatar">图</span>
      <div class="head-text">
        <div class="head-line">
          <span class="ai-name">小橘</span>
          <span class="ai-badge">◆ AI记忆伙伴</span>
        </div>
        <span class="ai-sub">想说什么都行，我帮你记着</span>
      </div>
      <!-- ★ 2026-11-11：原来三个图标只有 17px、没字，用户看不出 🔊/🗑 是干什么的。
           现在统一成 36×38 的方块 + 图标下一行小字（朗读 / 清空 / 收起），
           不用悬停、不用猜，一眼就知道点下去会发生什么。
           那颗 ✦ 装饰删掉了 —— 它不可点，但和按钮长得很像，反而误导。 -->
      <div class="head-tools">
        <button
          class="head-tool"
          :class="{ on: speakOn, busy: speaking }"
          type="button"
          :title="speakOn ? '小橘会念出回答 · 点击静音' : '小橘只看不说 · 点击打开语音'"
          :aria-pressed="speakOn"
          @click="toggleSpeak"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 9.5v5h3.4L12 18.4V5.6L7.4 9.5H4Z" />
            <path v-if="speakOn" d="M15.6 9.2a4.2 4.2 0 0 1 0 5.6M18.2 6.6a7.6 7.6 0 0 1 0 10.8" />
            <path v-else d="M16 9.5l5 5m0-5-5 5" />
          </svg>
          <span class="head-tool-cap">朗读</span>
        </button>
        <button
          class="head-tool"
          type="button"
          title="清空聊天记录"
          @click="clearChat"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 7h16M9 7V5h6v2m-8 0 1 13h8l1-13M10 11v6m4-6v6" />
          </svg>
          <span class="head-tool-cap">清空</span>
        </button>
        <button class="head-tool" type="button" aria-label="关闭" @click="onClose">
          <span class="head-x">×</span>
          <span class="head-tool-cap">收起</span>
        </button>
      </div>
    </header>

    <div ref="listRef" class="ai-list">
      <template v-for="m in messages" :key="m.id">
        <!-- 记忆卡片消息: 封面图预留位 -->
        <div v-if="m.role === 'memories'" class="mem-row">
          <div v-for="it in m.items" :key="it" class="mem-card">
            <span class="img-slot mem-thumb">图</span>
            <span class="mem-cap">{{ it }}</span>
          </div>
        </div>
        <div v-else class="msg" :class="m.role">
          <!-- 对话头像: 左侧宠物精灵图 / 右侧用户 -->
          <span v-if="m.role === 'ai' && companion.hasSprite" class="avatar-box"><pet-sprite :height="24" /></span>
          <span v-else class="avatar-slot" :class="m.role">图</span>
          <p class="bubble">{{ m.text }}</p>
        </div>
      </template>
      <div v-if="thinking" class="msg ai">
        <span v-if="companion.hasSprite" class="avatar-box"><pet-sprite :height="24" /></span>
        <span v-else class="avatar-slot ai">图</span>
        <p class="bubble">
          小橘正在想<span class="dot">·</span><span class="dot">·</span><span class="dot">·</span>
        </p>
      </div>

    </div>

    <!-- 上次直接关掉网页时留下的对话：登录后再问一次要不要补记。
         不自动写 —— 隔了一晚上，用户可能已经不想记了。 -->
    <div v-if="diaryAsk" class="ai-diary-ask">
      <p>上次你和小橘聊的那些还没记成日记，要现在补上吗？</p>
      <div class="ai-diary-acts">
        <button type="button" class="ok" @click="acceptPending">写吧</button>
        <button type="button" @click="dismissPending">不用了</button>
      </div>
    </div>

    <!-- 权限常驻说明：用户关了「允许小橘读记忆」，小橘就只能聊当下。
         这句不说清楚，用户只会觉得"它怎么什么都不记得了"。 -->
    <div v-if="auth.isLogin && !aiPerms.read" class="ai-savenote warn">
      <span class="sv-dot" aria-hidden="true"></span>
      <span class="sv-text">「允许小橘读记忆」现在是关的，它只能陪你聊当下。</span>
      <button type="button" class="sv-act" @click="goPrivacy">去开启</button>
    </div>

    <!-- 自动保存的常驻状态：放在起手式上方、输入栏这一整块里。
         为什么常驻：这条信息回答的是「刚才那段到底存没存进记忆库」，
         做成气泡会跟着聊天记录滚走，用户想确认时反而找不到。 -->
    <div
      v-if="saveNote"
      class="ai-savenote"
      :class="saveNote.tone"
      role="status"
      aria-live="polite"
    >
      <span class="sv-dot" aria-hidden="true"></span>
      <span class="sv-text">{{ saveNote.text }}</span>
      <button v-if="saveNote.id" type="button" class="sv-act" @click="openSaved">去看看</button>
      <button v-else-if="saveNote.retry" type="button" class="sv-act" @click="retrySave">重试</button>
      <button type="button" class="sv-x" aria-label="知道了" @click="saveNote = null">×</button>
    </div>

    <!-- 四句起手式常驻在输入栏上方（原来只在空会话时出现，聊过一轮就消失）。
         常驻之后「不知道能问什么」随时有答案：记录 / 倾诉 / 检索 / 提醒四种能力
         各给一句现成的话，点一下直接当用户消息发出去。 -->
    <div class="ai-starters" role="group" aria-label="试试这样问">
      <div class="ai-starter-row">
        <button
          v-for="s in STARTERS"
          :key="s"
          class="ai-starter"
          type="button"
          @click="send(s)"
        >
          {{ s }}
        </button>
      </div>
    </div>

    <div class="ai-input">
      <!-- 录音中: 红点脉动 + 计时 + 完成/取消 -->
      <template v-if="recState !== 'idle'">
        <span class="rec-dot" :class="{ pulse: recState === 'rec' }"></span>
        <span class="rec-label">
          {{ recState === 'rec' ? `正在聆听… ${recSec}s` : '小橘正在转文字…' }}
        </span>
        <button
          class="rec-btn rec-cancel"
          type="button"
          :disabled="recState !== 'rec'"
          @click="cancelRecord"
        >
          取消
        </button>
        <button
          class="rec-btn rec-done"
          type="button"
          :disabled="recState !== 'rec'"
          @click="finishRecord"
        >
          完成
        </button>
      </template>
      <template v-else>
        <button
          class="mic-btn"
          type="button"
          aria-label="语音输入"
          title="点击说话, 说完点「完成」自动发给小橘"
          @click="startRecord"
        >
          <svg class="mic" viewBox="0 0 24 24" aria-hidden="true">
            <rect x="9" y="3" width="6" height="11" rx="3" />
            <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
          </svg>
          <span class="mic-ripple" aria-hidden="true"></span>
        </button>
        <input v-model="draft" type="text" placeholder="和小橘说点什么..." @keyup.enter="send()" />
        <button class="send-btn" type="button" aria-label="发送" @click="send()">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M21 3 10 14M21 3l-7 18-4-7-7-4Z" />
          </svg>
        </button>
      </template>
    </div>

  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { chatWithDeepSeek, deepSeekReady, refreshAiStatus } from '@/api/deepseek'
import { beaconCall, cloudApi } from '@/api/cloud'
import { useMemoriesStore } from '@/stores/memories'
import { useCloudAuthStore } from '@/stores/cloudAuth'
import { useCompanionStore } from '@/stores/companion'
import { useBadgeStore } from '@/stores/badges'
import petSprite from './petSprite.vue'

const emit = defineEmits(['close'])

// ---- 面板拖动: 按住标题栏拖动(标题栏里的按钮不参与), 偏移限制在视口内 ----
const panelDrag = ref({ x: 0, y: 0 })
let panelDragState = null
const panelDragStyle = ref({})
function onPanelDragStart(e) {
  if (e.target.closest('button')) return
  panelDragState = {
    sx: e.clientX,
    sy: e.clientY,
    ox: panelDrag.value.x,
    oy: panelDrag.value.y,
  }
  window.addEventListener('pointermove', onPanelDragMove)
  window.addEventListener('pointerup', onPanelDragEnd)
}
function onPanelDragMove(e) {
  if (!panelDragState) return
  const el = document.querySelector('.ai-fixed')
  let x = panelDragState.ox + (e.clientX - panelDragState.sx)
  let y = panelDragState.oy + (e.clientY - panelDragState.sy)
  // 粗略夹取: 面板主体留在视口内(宽高未知, 用 360/420 经验值)
  if (el) {
    const r = el.getBoundingClientRect()
    const w = r.width || 360
    const h = r.height || 420
    x = Math.min(Math.max(x, -(r.right - 90)), window.innerWidth - r.left - 90)
    y = Math.min(Math.max(y, -(r.top - 60)), window.innerHeight - r.top - 90)
    void w
    void h
  }
  panelDrag.value = { x, y }
  panelDragStyle.value = { transform: `translate(${x}px, ${y}px)` }
}
function onPanelDragEnd() {
  panelDragState = null
  window.removeEventListener('pointermove', onPanelDragMove)
  window.removeEventListener('pointerup', onPanelDragEnd)
}
onBeforeUnmount(onPanelDragEnd)
// 面板关掉 / 切页面时把正在念的话掐掉，否则声音会跟着用户跑到别的页面
onBeforeUnmount(() => stopSpeak())
// 关网页时把还没记的对话存到服务端；必须在组件存活期间就挂上，卸载时再挂已经来不及
onMounted(() => window.addEventListener('beforeunload', onBeforeUnload))
onBeforeUnmount(() => window.removeEventListener('beforeunload', onBeforeUnload))

const memoriesStore = useMemoriesStore()
const auth = useCloudAuthStore()
const companion = useCompanionStore()

// ---- 对话记录: 每人一份, 存在服务端 ----
// 原先存在 localStorage 的固定 key 里 —— 那台浏览器上换个人登录, 上一个人的聊天记录
// 会原样留在这里, AI 就顺着别人的上下文接着聊。现在改成后端 ai_conversation /
// ai_message(查询时带 user_id 归属校验), 换账号就换一份, 互相看不到。
const GREETING = '你好呀，我是小橘。想不起从哪说起也没关系 —— 点下面任一句试试，或者直接打字。'
// 起手式：新用户对着空输入框最常见的反应是"不知道能问什么"。
// 这四句覆盖了聊天/记录/检索/提醒四种能力，点一次就把用法演示给他看。
const STARTERS = [
  '帮我记下今天的小事',
  '我最近有点累，陪我说说',
  '我上个月都记了些什么？',
  '提醒我明天要做什么',
]
const convId = ref(0) // 0 = 未登录或还没拿到会话
let seq = 0
const messages = ref([])

function push(m) {
  seq += 1
  messages.value.push({ id: seq, ...m })
  persist(m)
}

// 落库是「尽力而为」: 写失败不该打断聊天(断网时本地照样能看), 只记一条日志
function persist(m) {
  if (!convId.value || m.role === 'memories') return
  cloudApi
    .addMessage({
      conversation_id: convId.value,
      role: m.role === 'ai' ? 'assistant' : 'user',
      content: m.text,
    })
    .catch((e) => console.error('保存 AI 消息失败:', e.message))
}

// 取(或建)当前用户的会话: 一个用户只用一份, 取最近更新的那条
async function ensureConversation() {
  try {
    const list = await cloudApi.listConversations()
    if (Array.isArray(list) && list.length) {
      convId.value = list[0].id
      return
    }
    const c = await cloudApi.createConversation({ title: '小橘的对话' })
    convId.value = c?.id || 0
  } catch (e) {
    console.error('加载 AI 会话失败:', e.message)
    convId.value = 0
  }
}

async function loadHistory() {
  if (!convId.value) return
  try {
    const rows = (await cloudApi.listMessages({ conversation_id: convId.value })) || []
    messages.value = rows.map((r) => ({
      id: Number(r.id),
      role: r.role === 'assistant' ? 'ai' : r.role === 'user' ? 'user' : 'ai',
      text: r.content || '',
    }))
    // seq 必须比历史里的最大 id 还大, 否则新消息会和老消息撞 key
    seq = messages.value.reduce((m, x) => Math.max(m, x.id), 0)
    // ★ 历史里的话都不算「这次要记的」。不设这一句，每次重新打开面板
    //   rememberedSeq 都是 0，点收起会把最近十几句历史再写一条日记（重复入库）。
    rememberedSeq = seq
  } catch (e) {
    console.error('加载 AI 聊天记录失败:', e.message)
  }
}

// 换账号 = 换一份对话: 清空本地, 重新从服务端拉
let boundUid = null
async function resetForUser(uid) {
  boundUid = uid
  convId.value = 0
  messages.value = []
  seq = 0
  rememberedSeq = 0
  saveNote.value = null
  lastSavedId = 0
  if (uid) {
    await ensureConversation()
    await loadHistory()
  }
  // 没有历史就给一句开场白(未登录时也走这里, 此时只留在内存里)
  if (!messages.value.length) push({ role: 'ai', text: GREETING })
  await loadUserMemories()
  void checkPending()
  scrollEnd()
}

// ---- 聊天 → 日记 ----
// 用户点「收起」或直接关网页时，把这段对话交给小橘整理成一篇日记。
// 只回来标题+正文，落库仍走 memoriesStore.addEntry —— 岛屿容量、AI 标题、
// 封面生成（有权限才会真出图）这些既有限制一条都不用重写。
const badge = useBadgeStore()
const diaryAsk = ref(null) // 上次没记完的对话
const diaryBusy = ref(false)
// 常驻在输入栏上方的一条状态：最近一次自动保存的结果。
// 为什么不做成气泡：气泡会跟着聊天滚走，而"这条到底存没存进记忆库"是用户要反复确认的事。
const saveNote = ref(null)
// 最近一次真正写进记忆库的那条 id，用于「去看看」跳转
let lastSavedId = 0
// 上一次写入完成的时刻：用来挡掉「同一段对话被连按两次保存」的重复请求
let lastSavedAt = 0
// 已经写成日记到第几条：之后的对话才算「新的、还没记的」，
// 否则每次收起都会把整段历史重新写一遍。
let rememberedSeq = 0
let pendingChecked = false

function newerTurns() {
  return messages.value
    .filter((m) => (m.role === 'user' || m.role === 'ai') && m.text && m.id > rememberedSeq)
    .map((m) => ({ role: m.role === 'ai' ? 'assistant' : 'user', content: m.text }))
    .slice(-16)
}

// 值不值得记：至少一句用户自己说的话、且不是「怎么用」这种一两个字
function worthRemembering(turns) {
  const said = turns.filter((t) => t.role === 'user')
  const chars = said.reduce((n, t) => n + t.content.length, 0)
  return said.length >= 1 && chars >= 12
}

// 用户明确说「存进记忆库」的几种说法。
// ★ 这里必须真的落库：之前只把这句话转给模型，模型顺着回一句"已经帮你收进记忆库啦"，
//   而库里根本没有 —— 用户回头翻记忆库找不到（2026-12-01 用户截图反馈的漏记就是这个）。
//   命中后先让模型正常回话，紧接着由前端真的调一次写日记，结果用状态条如实告诉用户。
const SAVE_INTENT =
  /(添加|加|存|放|收|记|写)[^。！？]{0,4}(记忆库|日记本|我的记忆)|帮我(记|写|生成)[^。！？]{0,10}(记忆|日记)|生成(这个|这段|这一)(记忆|日记)|保存(这段|这一|刚才)|收进记忆库/

// 交给「整理成日记」之前，先去掉指令本身和模型那句短确认。
// 它们不是日记的内容，留着会把真正的叙述挤掉，模型反而判"不够成文"。
function stripCommandTurns(turns) {
  const out = turns.filter((t) => !(t.role === 'user' && SAVE_INTENT.test(t.content)))
  while (out.length && out[out.length - 1].role === 'assistant' && out[out.length - 1].content.length < 26) {
    out.pop()
  }
  return out
}

async function writeDiary(turns, opts = {}) {
  if (diaryBusy.value || !Array.isArray(turns) || !turns.length) return null
  // ★ 把「把这段记忆添加到记忆库」这类指令句剔掉再交给模型。
  //   不剔的话，这段对话里真正的内容被一句指令盖住，模型会判「还不太像一天的经过」
  //   直接 skip —— 用户明明说了完整的一件事，却被告知"多讲两句"（实测复现）。
  const list = stripCommandTurns(turns)
  if (!list.length) {
    if (opts.force) {
      saveNote.value = { tone: 'warn', text: '还没什么可记的，先说两句今天的事吧。' }
    }
    return null
  }
  // force：用户明确说了「存进记忆库」，就算只有半句话也该记，不再套字数门槛
  if (!opts.force && !worthRemembering(list)) return null
  diaryBusy.value = true
  try {
    const draft = await cloudApi.aiDiaryDraft({ messages: list })
    if (!draft || draft.skip) {
      // 刚写过又来说一次「存进记忆库」：保持 ok 状态，不要用一句「还不够成文」把成功覆盖掉
      if (opts.force && lastSavedId && Date.now() - lastSavedAt < 60_000) return null
      if (opts.force) {
        saveNote.value = { tone: 'warn', text: '这几句还不太像一天的经过，多讲两句我就帮你记下来。' }
      } else {
        push({ role: 'ai', text: '这几句还不太像一天的经过，你要是愿意多讲两句，我就帮你记下来。' })
      }
      return null
    }
    // 岛屿列表可能还没拉过（用户直接在广场/反馈页喊小橘聊天时）。
    // 不补这一次加载，first 就是 undefined，每条日记都会新建一座「小橘的日记」岛，
    // 用户的记忆被拆成十几座孤岛 —— 这是实测出来的（2026-12-01）。
    if (!memoriesStore.islands?.length) {
      await memoriesStore.loadIslands().catch(() => {})
    }
    const first = memoriesStore.islands?.[0]
    const data = {
      content: draft.content,
      title: draft.title || '',
      date: draft.entry_date || '',
      from_ai: 1,
    }
    // 优先放进用户已有的岛；一个岛都没有就先建「小橘的日记」
    if (first?.id) data.space_id = first.id
    else data.space = '小橘的日记'
    const item = await memoriesStore.addEntry(data, { cover: true })
    rememberedSeq = seq
    lastSavedId = item?.id || 0
    lastSavedAt = Date.now()
    badge.refresh()
    // 常驻状态条：不管走哪条路径（收起 / 关网页后补记 / 直接说"存进记忆库"）都更新，
    // 用户随时能看到"刚才那段到底存哪儿了、叫什么名字"。
    saveNote.value = {
      tone: 'ok',
      text: `已记成《${draft.title || '一段新记忆'}》，在记忆库里可以改。`,
      id: lastSavedId,
    }
    if (!opts.quiet) {
      push({
        role: 'ai',
        text: `我把刚才聊的记成一篇日记了${draft.title ? `，叫《${draft.title}》` : ''}。想改的话，去记忆库点开那篇就能改。`,
      })
    }
    return item
  } catch {
    // 写失败：以前是完全静默，用户以为记上了。现在留一条可重试的状态条。
    saveNote.value = { tone: 'err', text: '这次没记上，点右边重试一次。', retry: true }
    return null
  } finally {
    diaryBusy.value = false
  }
}

// 用户明确要求「存进记忆库」时立即走一遍真实写入。
// turns 由 send() 传进来：只要「到用户这句话为止」的内容，别把模型那句「我这就帮你整理」写进日记。
async function saveChatNow(turns) {
  const list = Array.isArray(turns) ? turns : newerTurns()
  if (!list.length) {
    saveNote.value = {
      tone: 'warn',
      text: lastSavedId ? '这段已经记过了，去记忆库看看？' : '还没什么可记的，先说两句今天的事吧。',
      id: lastSavedId || 0,
    }
    return
  }
  // 刚写完又来一次（连按两句「存进记忆库」）：直接跳过，别把刚亮起来的 ok 又改成别的
  if (Date.now() - lastSavedAt < 8000) return
  saveNote.value = { tone: 'busy', text: '正在整理成一篇日记…' }
  await writeDiary(list, { force: true, quiet: true })
}

const router = useRouter()

// 状态条上的「去看看」：收起面板并直接打开刚写好的那条记忆
function openSaved() {
  const id = saveNote.value?.id
  if (!id) return
  emit('close')
  router.push({ name: 'memory', query: { edit: String(id) } })
}

// 写失败时的手动重试：对话还在（rememberedSeq 没前进），重新走一次就行
function retrySave() {
  saveNote.value = null
  void saveChatNow()
}

// 权限提示上的「去开启」：收起面板，直接把人送到隐私设置
function goPrivacy() {
  emit('close')
  router.push({ name: 'privacy' })
}

// 收起 = 「写下来并提醒」：先关面板，再后台写，写好了推一条消息（会持久化，下次打开还在）
function onClose() {
  const turns = newerTurns()
  if (worthRemembering(turns)) void writeDiary(turns)
  emit('close')
}

// 直接关网页：只能 sendBeacon，先把对话存着
function onBeforeUnload() {
  const turns = newerTurns()
  if (worthRemembering(turns)) beaconCall('diary/pending/save', { messages: turns })
}

async function checkPending() {
  if (pendingChecked || !auth.isLogin) return
  pendingChecked = true
  try {
    const list = await cloudApi.listDiaryPending()
    const one = Array.isArray(list) ? list[0] : null
    if (one && Array.isArray(one.messages) && one.messages.length) diaryAsk.value = one
  } catch {
    // 拉不到就算了，不影响聊天
  }
}

function acceptPending() {
  const one = diaryAsk.value
  diaryAsk.value = null
  if (!one) return
  void writeDiary(one.messages)
  cloudApi.dropDiaryPending({ id: one.id }).catch(() => {})
}

function dismissPending() {
  const one = diaryAsk.value
  diaryAsk.value = null
  if (one) cloudApi.dropDiaryPending({ id: one.id }).catch(() => {})
}

const draft = ref('')
const thinking = ref(false)
const listRef = ref(null)

// 每次请求携带的最近对话条数(超出部分不发送给模型)
const HISTORY_WINDOW = 20

// 用户记忆上下文
const userMemories = ref({ diaries: [], books: [], music: [] })

// AI 与记忆权限(隐私设置): 控制小橘能否读取/跨切片关联/生成阶段性总结
const aiPerms = ref({ read: true, cross: true, summary: true })

async function loadAiPerms() {
  if (!auth.isLogin) return
  try {
    const s = await cloudApi.getSettings()
    if (s) {
      aiPerms.value = {
        read: !!s.ai_read_memory,
        cross: !!s.ai_cross_space,
        summary: !!s.ai_summary,
      }
    }
  } catch (e) {
    console.error('加载 AI 权限设置失败:', e.message)
  }
}

async function scrollEnd() {
  await nextTick()
  listRef.value?.scrollTo({ top: listRef.value.scrollHeight, behavior: 'smooth' })
}

// 加载用户记忆数据(按隐私权限过滤: 禁读取则不加载; 禁跨切片只保留最近一个切片)
async function loadUserMemories() {
  if (!auth.isLogin || !aiPerms.value.read) return
  try {
    await memoriesStore.load(true) // 强制刷新获取最新数据
    let pool = memoriesStore.entries
    if (!aiPerms.value.cross) {
      const curSpace = pool[0]?.space
      pool = pool.filter((m) => m.space === curSpace)
    }
    const recentMemories = pool.slice(0, 10) // 最近 10 条
    userMemories.value = {
      diaries: recentMemories.filter((m) => m.kind === 'memory'),
      books: recentMemories.filter((m) => m.kind === 'book'),
      music: recentMemories.filter((m) => m.kind === 'music'),
    }
  } catch (e) {
    console.error('加载记忆数据失败:', e.message)
  }
}

// 构建系统提示词(受隐私设置约束)
function buildSystemPrompt() {
  const { diaries, books, music } = userMemories.value

  let prompt = `你是小橘，一个温暖的 AI 记忆伙伴。你的任务是陪伴用户回顾记忆，分析用户的心情状态。`

  // 未授权读取记忆: 不附带任何记忆内容, 并禁止引用
  if (!aiPerms.value.read) {
    prompt += `
用户未允许 AI 读取记忆内容。不要在回复中引用、回顾或分析用户的任何记忆, 像朋友一样陪伴当下对话即可。`
    return prompt
  }

  prompt += `

以下是用户最近的记录：
`

  if (diaries.length > 0) {
    prompt += '\n【日记】\n'
    diaries.forEach((d) => {
      const content = d.content.length > 100 ? d.content.substring(0, 100) + '...' : d.content
      prompt += `- ${d.date || '未知日期'}: ${content}\n`
    })
  }

  if (books.length > 0) {
    prompt += '\n【书籍】\n'
    books.forEach((b) => {
      prompt += `- 《${b.title}》${b.author ? `- ${b.author}` : ''}\n`
    })
  }

  if (music.length > 0) {
    prompt += '\n【音乐】\n'
    music.forEach((m) => {
      prompt += `- 《${m.title}》${m.author ? `- ${m.author}` : ''}\n`
    })
  }

  if (diaries.length === 0 && books.length === 0 && music.length === 0) {
    prompt += '\n用户还没有任何记录。'
  }

  prompt += `
请基于这些记录，用温暖、理解的语气与用户对话。当用户询问心情分析时，结合这些记忆内容给出有洞察力的回应。
如果用户没有记录，就鼓励用户开始记录生活。

★ 你说的话会被语音念出来，所以必须像"聊天"而不是"写文章"：
- 每次回答控制在 2~3 句、60 字以内，先接住对方的话；
- 不要分点、不要列表、不要 markdown、不要标题，就是一口气说出来的口语；
- 想展开的内容留个话头问一句"要不要听听"，用户想听再接着说。

★ 你没有直接写入记忆库的权限，真正的保存由系统在你回复之后完成。
当用户说"添加到记忆库 / 帮我记下来 / 生成这个记忆 / 保存这段"时：
- 禁止回答"已经存好 / 已经收进记忆库 / 已经帮你记下来了"这类**没发生**的结论；
- 只说一句"好，我这就帮你整理成一篇"，具体结果由系统紧接着告诉用户；
- 也不要自己编标题（"标题就叫…"），标题由系统生成后再展示。`

  if (!aiPerms.value.cross) {
    prompt += `
用户未允许跨切片寻找记忆关联: 以上记录仅来自同一个切片, 不要做跨切片的联系分析。`
  }
  if (!aiPerms.value.summary) {
    prompt += `
用户未允许生成阶段性总结: 若用户要求学期/年度回顾、情绪变化或兴趣趋势等总结, 温和说明该权限未开启, 仅陪伴当下对话。`
  }

  return prompt
}

// 未对接 DeepSeek 时的本地占位回复
function localReply(text) {
  return `我把"${text}"记在小本本上啦。 (AI 尚未就绪: 请在 server/.env 或部署平台配置 DEEPSEEK_API_KEY 并登录后重试。)`
}

// 清空聊天记录: 服务端的会话连同消息一起删掉, 再开一个新的
async function clearChat() {
  if (thinking.value) return
  // 必须先删掉旧会话再建新的: 直接 ensureConversation() 会又把最近更新的那条(就是旧的)捞回来
  const old = convId.value
  convId.value = 0
  messages.value = []
  seq = 0
  if (old) {
    try {
      await cloudApi.removeConversation({ id: old })
    } catch (e) {
      console.error('清空 AI 会话失败:', e.message)
    }
  }
  await ensureConversation()
  push({ role: 'ai', text: '聊天记录清空啦。想从哪一段记忆开始重新收藏?' })
  scrollEnd()
}

async function send(preset) {
  const text = (preset ?? draft.value).trim()
  if (!text || thinking.value) return
  // 用户一开口，小猫就先闭嘴——不然两边同时在说，谁也听不清
  stopSpeak()
  draft.value = ''
  push({ role: 'user', text })
  // 这句话是不是在要求「存进记忆库」：截到用户这句为止，先记下来留给真实落库用
  const wantSave = SAVE_INTENT.test(text)
  const saveTurns = wantSave ? newerTurns() : null
  await scrollEnd()
  thinking.value = true
  await scrollEnd()
  try {
    let reply
    // 每次发送前探测一次服务端 AI 状态(已配置密钥且已登录才算可用)
    await refreshAiStatus()
    if (deepSeekReady()) {
      // 只带最近 HISTORY_WINDOW 轮对话, 避免上下文与 token 成本随聊天无限增长
      const history = messages.value
        .filter((m) => m.role !== 'memories')
        .slice(-HISTORY_WINDOW)
        .map((m) => ({ role: m.role === 'ai' ? 'assistant' : 'user', content: m.text }))
      // 添加系统提示词作为第一条消息
      const messagesWithSystem = [
        { role: 'system', content: buildSystemPrompt() },
        ...history,
      ]

      reply = await chatWithDeepSeek(messagesWithSystem)
    } else {
      await new Promise((r) => setTimeout(r, 600))
      reply = localReply(text)
    }
    push({ role: 'ai', text: reply })
    // 说完就念（不 await：合成本身要 1~2 秒，不该卡住"正在想…"的收尾）
    speak(reply)
    // ★ 用户要"存进记忆库"：真的落库，不靠模型嘴上说。
    //   不 await，面板继续可用；结果由输入栏上方那条常驻状态显示。
    if (wantSave) void saveChatNow(saveTurns)
  } catch {
    push({ role: 'ai', text: '小橘打了个小盹, 连接中断了, 再试一次好吗?' })
  } finally {
    thinking.value = false
    await scrollEnd()
  }
}

// ---- 小猫的嗓子：把回答念出来（2026-10-29）----
// 链路：回复文字 → 服务端 ai/tts 合成 wav（qwen3-tts，转存本地）→ 浏览器播放。
// 兜底：没配密钥 / 合成失败 → 浏览器自带 speechSynthesis（音调抬高就当小猫）。
// 为什么不让模型直接输出音频：文字要先落库进聊天记录，音频只是"念一遍"的表达方式，
// 两件事分开做，聊天记录才能搜索、才能换嗓子重新念。
const VOICE_KEY = 'tp_pet_voice'
const speakOn = ref(localStorage.getItem(VOICE_KEY) !== '0')
const speaking = ref(false)
let audioEl = null
// 语音链路调试：控制台执行 localStorage.tp_voice_debug='1' 后刷新，能看清每一步
// （合成多久、为什么没播、被谁打断）——这类"偶发不响"光看界面查不出来
const voiceDbg = (...a) => {
  try {
    if (localStorage.getItem('tp_voice_debug') === '1') console.log('[小橘语音]', ...a)
  } catch {
    /* 隐私模式下 localStorage 不可用，忽略 */
  }
}
// 说话序号：每换一句就 +1，在途的旧请求回来发现自己过期就丢掉（避免叠音）
let speakSeq = 0

function stopSpeak() {
  speakSeq += 1
  voiceDbg('stopSpeak seq=', speakSeq, 'audio=', !!audioEl)
  if (audioEl) {
    const a = audioEl
    audioEl = null
    try {
      a.pause()
      a.src = ''
    } catch {
      /* 已经停了 */
    }
    // 把还在 await 的播放放掉，否则下一句要等它自己超时才会接上
    if (typeof a._resolve === 'function') a._resolve(false)
  }
  try {
    window.speechSynthesis?.cancel()
  } catch {
    /* 浏览器不支持就算了 */
  }
  speaking.value = false
}

/** 念之前先把"不是话"的东西去掉：代码块、markdown 记号、表情、括号里的动作说明 */
function speakable(text) {
  return String(text || '')
    .replace(/```[\s\S]*?```/g, '')
    .replace(/[*_`#>~|]/g, '')
    .replace(/（[^）]{0,12}）/g, '')
    .replace(/\([^)]{0,12}\)/g, '')
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
    // 60 字左右的回复念 15 秒已经是"聊天"的上限，再长就该看文字了
    .slice(0, 180)
}

/**
 * 把一段话切成「首句 + 其余」。
 * 为什么要切：语音合成耗时几乎随字数线性增长——整段 300 字要 17 秒才出声（实测），
 * 用户体感就是"小猫死了"。先合成首句（≤ 26 字，1 秒出头）立刻开口，
 * 其余在后台同步合成，等首句念完正好接上，中间不断档。
 * 断点选择：优先句末标点（。！？…；～），太长就退到逗号——别把词劈开。
 */
function splitSpeak(text) {
  const s = String(text || '')
  const END = /[。！？!?…；;～~]/
  // 首段至少 6 个字：太短的开口（"抱抱你～"）虽然出声快，但念完 1 秒就完了，
  // 长尾还在合成，中间会静一下；6~26 字刚好念 2~4 秒，够长尾追上
  for (let i = 5; i < Math.min(s.length, 30); i++) {
    if (END.test(s[i])) return { head: s.slice(0, i + 1).trim(), rest: s.slice(i + 1).trim() }
  }
  // 第一句太长：退到 24 字内最后一个逗号/顿号，断在半句上听起来最自然
  const win = s.slice(0, 24)
  const comma = Math.max(win.lastIndexOf('，'), win.lastIndexOf('、'), win.lastIndexOf(','), win.lastIndexOf(' '))
  const at = comma >= 10 ? comma + 1 : 24
  return { head: s.slice(0, at).trim(), rest: s.slice(at).trim() }
}

function browserSpeak(text) {
  const synth = window.speechSynthesis
  if (!synth || !text) return false
  const u = new SpeechSynthesisUtterance(text)
  u.lang = 'zh-CN'
  u.pitch = 1.7 // 抬高音调，听起来年轻/像小猫
  u.rate = 1.08
  u.onend = () => {
    speaking.value = false
  }
  u.onerror = () => {
    speaking.value = false
  }
  synth.speak(u)
  return true
}

/** 播一个 url；返回「播完 / 出错 / 被打断」的 Promise（被打断由 stopSpeak 放行） */
function playUrl(url, my) {
  return new Promise((resolve) => {
    const a = new Audio(url)
    // 略微加速：猫说话的节奏比人快，听起来更"活"
    a.playbackRate = 1.06
    audioEl = a
    const done = (ok) => {
      if (audioEl === a) audioEl = null
      voiceDbg('播放结束', ok ? 'ok' : 'fail', url)
      resolve(ok)
    }
    a._resolve = done
    a.onended = () => done(true)
    a.onerror = () => done(false)
    voiceDbg('开始播放', url)
    a.play().catch((e) => {
      voiceDbg('play 被拒', e?.name)
      done(false)
    })
  })
}

async function speak(text) {
  if (!speakOn.value) return
  const say = speakable(text)
  if (!say) return
  stopSpeak()
  const my = ++speakSeq
  speaking.value = true
  const { head, rest } = splitSpeak(say)
  // ★ 2026-10-29 延迟优化：两段并发合成，首段一回来就开口；
  //   长尾在后台合成，等首段念完正好接上。以前整段一起合成，
  //   300 字的回复要等 17 秒才出声，用户以为小猫卡住了。
  const headP = cloudApi.aiTts({ text: head }).catch((e) => {
    voiceDbg('首段合成失败', e?.message)
    return null
  })
  const restP = rest
    ? cloudApi.aiTts({ text: rest }).catch((e) => {
        voiceDbg('长尾合成失败', e?.message)
        return null
      })
    : null
  voiceDbg('开口', JSON.stringify({ head, tailLen: rest.length }))
  try {
    const h = await headP
    voiceDbg('首段返回', h?.url, 'seq', my, '/', speakSeq)
    if (my !== speakSeq) return // 期间用户又发了消息 / 关掉了语音
    if (!h || !h.url) throw new Error('tts failed')
    await playUrl(h.url, my)
    voiceDbg('首段播完', 'seq', my, '/', speakSeq)
    if (!restP || my !== speakSeq) {
      if (my === speakSeq) speaking.value = false
      return
    }
    const r = await restP
    if (my !== speakSeq) return
    if (!r || !r.url) {
      speaking.value = false
      return
    }
    await playUrl(r.url, my)
    if (my === speakSeq) speaking.value = false
  } catch {
    if (my !== speakSeq) return
    if (!browserSpeak(say)) speaking.value = false
  }
}

function toggleSpeak() {
  speakOn.value = !speakOn.value
  localStorage.setItem(VOICE_KEY, speakOn.value ? '1' : '0')
  if (!speakOn.value) stopSpeak()
}

// ---- 语音输入: 麦克风采集 PCM -> 浏览器内转 16kHz 单声道 WAV -> 服务端 qwen3-asr 转文字 -> 自动发送 ----
// 不用 MediaRecorder 是因为浏览器普遍录出 webm/opus, 识别端支持差; 自己编码的 WAV 走哪儿都认。
const recState = ref('idle') // idle 未录 | rec 录音中 | busy 识别中
const recSec = ref(0)
let recStream = null
let recCtx = null
let recSource = null
let recNode = null
let recChunks = []
let recTimer = null
const REC_MAX_SEC = 60

async function startRecord() {
  if (recState.value !== 'idle') return
  if (!navigator.mediaDevices?.getUserMedia) {
    push({ role: 'ai', text: '这个浏览器不支持录音, 直接打字给我吧' })
    return
  }
  try {
    recStream = await navigator.mediaDevices.getUserMedia({ audio: true })
  } catch (e) {
    // 按失败原因给不同的指引; 浏览器里"已允许"还报 NotAllowedError 时,
    // 十有八九是 Windows 系统级麦克风访问被关了(设置>隐私和安全性>麦克风)
    const name = e?.name || ''
    if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
      push({
        role: 'ai',
        text: '麦克风还是打不开。三步排查: ①浏览器地址栏左侧图标里麦克风=允许; ②Windows 设置>隐私和安全性>麦克风, 打开「麦克风访问」和「允许桌面应用访问」; ③都开完后把页面刷新一下再点话筒',
      })
    } else if (name === 'NotReadableError' || name === 'TrackStartError') {
      push({
        role: 'ai',
        text: '麦克风被别的程序占用了(比如其他浏览器/会议软件正在录音), 关掉它们再试试',
      })
    } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
      push({ role: 'ai', text: '没有找到可用的麦克风设备, 检查电脑录音设备后再试试吧' })
    } else {
      push({
        role: 'ai',
        text: '打不开麦克风(' + (name || '未知原因') + (e?.message ? ': ' + e.message : '') + '), 直接打字给我也可以哦',
      })
    }
    return
  }
  recCtx = new (window.AudioContext || window.webkitAudioContext)()
  recSource = recCtx.createMediaStreamSource(recStream)
  recNode = recCtx.createScriptProcessor(4096, 1, 1)
  recChunks = []
  recNode.onaudioprocess = (e) => {
    recChunks.push(new Float32Array(e.inputBuffer.getChannelData(0)))
  }
  recSource.connect(recNode)
  recNode.connect(recCtx.destination) // 静音直连也可, ScriptProcessor 必须接到终点才工作
  const recStartAt = Date.now()
  recSec.value = 0
  recTimer = setInterval(() => {
    recSec.value = Math.floor((Date.now() - recStartAt) / 1000)
    if (recSec.value >= REC_MAX_SEC) finishRecord()
  }, 1000)
  recState.value = 'rec'
}

function stopCapture() {
  clearInterval(recTimer)
  recTimer = null
  try {
    recNode && recNode.disconnect()
    recSource && recSource.disconnect()
    recStream && recStream.getTracks().forEach((t) => t.stop())
    recCtx && recCtx.close()
  } catch {
    /* 忽略释放失败 */
  }
  recNode = recSource = recStream = recCtx = null
}

function cancelRecord() {
  if (recState.value !== 'rec') return
  stopCapture()
  recChunks = []
  recState.value = 'idle'
}

async function finishRecord() {
  if (recState.value !== 'rec') return
  const sampleRate = recCtx?.sampleRate || 44100
  stopCapture()
  const total = recChunks.reduce((n, c) => n + c.length, 0)
  if (!total) {
    recState.value = 'idle'
    return
  }
  recState.value = 'busy'
  try {
    // 合并采样块并线性降采样到 16kHz(识别端标准采样率, 也把数据量压到最小)
    const merged = new Float32Array(total)
    let off = 0
    for (const c of recChunks) {
      merged.set(c, off)
      off += c.length
    }
    recChunks = []
    const ratio = sampleRate / 16000
    const outLen = Math.max(1, Math.floor(merged.length / ratio))
    const pcm = new Float32Array(outLen)
    for (let i = 0; i < outLen; i++) pcm[i] = merged[Math.floor(i * ratio)] || 0
    // 音量归一化: 麦克风采集音量偏小时, 识别端容易只听成一个"嗯", 这里把峰值增益到 0.9
    let peak = 0
    for (let i = 0; i < pcm.length; i++) {
      const a = Math.abs(pcm[i])
      if (a > peak) peak = a
    }
    if (peak > 0.0001 && peak < 0.9) {
      const gain = 0.9 / peak
      for (let i = 0; i < pcm.length; i++) pcm[i] = Math.max(-1, Math.min(1, pcm[i] * gain))
    }
    const dataUrl = 'data:audio/wav;base64,' + floatPcmToWavBase64(pcm, 16000)
    const { text } = await cloudApi.aiAsr({ dataUrl })
    recState.value = 'idle'
    const clean = (text || '').trim()
    if (!clean) {
      push({ role: 'ai', text: '没有听清你说什么, 靠近一点再说一次好吗?' })
      return
    }
    // 识别结果只有一两个字(比如"嗯")时, 大概率是没说清楚或麦克风音量太小,
    // 不自动发送, 放回输入框让你确认/补全后再发, 避免莫名其妙发出一个"嗯"
    const stripped = clean.replace(/[。.,,!?！？、~\s]/g, '')
    if (stripped.length <= 1) {
      draft.value = clean
      push({ role: 'ai', text: '我只听清了「' + clean + '」, 好像有点短。先帮你放进输入框啦, 靠近麦克风说完整一句话, 识别会更准' })
      await scrollEnd()
      return
    }
    draft.value = clean
    send()
  } catch (e) {
    recState.value = 'idle'
    push({ role: 'ai', text: '语音识别失败了: ' + (e.message || '未知错误') })
  }
}

// Float32 PCM -> 16bit 单声道 WAV 的 base64(纯浏览器端编码, 无外部依赖)
function floatPcmToWavBase64(samples, sampleRate) {
  const buf = new ArrayBuffer(44 + samples.length * 2)
  const v = new DataView(buf)
  const wstr = (offset, s) => {
    for (let i = 0; i < s.length; i++) v.setUint8(offset + i, s.charCodeAt(i))
  }
  wstr(0, 'RIFF')
  v.setUint32(4, 36 + samples.length * 2, true)
  wstr(8, 'WAVE')
  wstr(12, 'fmt ')
  v.setUint32(16, 16, true)
  v.setUint16(20, 1, true) // PCM
  v.setUint16(22, 1, true) // 单声道
  v.setUint32(24, sampleRate, true)
  v.setUint32(28, sampleRate * 2, true)
  v.setUint16(32, 2, true)
  v.setUint16(34, 16, true)
  wstr(36, 'data')
  v.setUint32(40, samples.length * 2, true)
  let o = 44
  for (let i = 0; i < samples.length; i++, o += 2) {
    const s = Math.max(-1, Math.min(1, samples[i]))
    v.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true)
  }
  // ArrayBuffer -> base64(分段, 避免超长字符串压栈)
  const u = new Uint8Array(buf)
  let bin = ''
  const CH = 0x8000
  for (let i = 0; i < u.length; i += CH) {
    bin += String.fromCharCode.apply(null, u.subarray(i, i + CH))
  }
  return btoa(bin)
}

onBeforeUnmount(() => {
  if (recState.value === 'rec') cancelRecord()
  else if (recState.value === 'busy') stopCapture()
})

// 加载当前宠物类型(用于头像图)
async function loadPet() {
  if (!auth.isLogin) return
  try {
    const cfg = await cloudApi.getPet()
    if (cfg && cfg.pet_type) companion.setPetType(cfg.pet_type, auth.user?.id)
  } catch (e) {
    console.error('加载宠物配置失败:', e.message)
  }
}

// 组件挂载时先读权限设置, 再按权限加载用户记忆; 会话随登录账号切换
onMounted(async () => {
  await loadAiPerms()
  loadPet()
  await resetForUser(auth.user?.id || 0)
})

// 挂载时可能还没登录(用户点开面板才去登录) —— 盯着 uid, 一旦拿到就换成本人的那份对话
watch(
  () => auth.user?.id || 0,
  (uid) => {
    if (!uid || uid === boundUid) return
    resetForUser(uid)
  },
)
</script>

<style scoped>
.ai-panel,
.ai-panel * {
  box-sizing: border-box;
}

.ai-panel {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: 100%;
  height: 100%;
  padding: 14px 16px;
  border-radius: 18px;
  background: linear-gradient(165deg, rgba(255, 249, 241, 0.97), rgba(250, 235, 221, 0.95));
  box-shadow: 0 18px 50px rgba(90, 65, 45, 0.28);
}

/* 头像/图片预留位 */
.img-slot,
.avatar-slot {
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1.5px dashed #d8c9b8;
  background: #faf6ef;
  color: #c9bbae;
}

.avatar-slot {
  flex: none;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  font-size: 11px;
}

.head-avatar {
  width: 44px;
  height: 44px;
  font-size: 12px;
}

/* 宠物精灵图头像容器 */
.avatar-box {
  display: flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: #faf6ef;
  overflow: hidden;
}

.avatar-box.head-avatar {
  width: 44px;
  height: 44px;
}

/* 插画位: 无边框纯展示 */
.sprite-box {
  display: flex;
  align-items: center;
  justify-content: center;
}

/* ---- 头部 ---- */
.ai-head {
  display: flex;
  align-items: center;
  gap: 10px;
  cursor: grab;
  touch-action: none;
  user-select: none;
}

.ai-head:active {
  cursor: grabbing;
}

.head-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  /* 右上角那组按钮是 flex: none，标题必须允许收缩，
     否则「想说什么都行，我帮你记着」会把面板顶破 */
  flex: 1 1 auto;
  min-width: 0;
}

.head-line {
  display: flex;
  align-items: center;
  gap: 8px;
}

.ai-name {
  font-size: 17.5px;
  font-weight: 700;
  color: #4a3f37;
}

.ai-badge {
  padding: 3px 10px;
  border-radius: 999px;
  background: linear-gradient(135deg, #ffb27a, #f6a45c);
  color: #fff;
  font-size: 12px;
  letter-spacing: 1px;
}

.ai-sub {
  font-size: 13px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: #a08063;
}

/* ★ 2026-11-11：右上角三颗按钮放大成 38×40 的方块，图标下面带一行小字，
   不用悬停看 title 就知道 🔊=朗读 / 🗑=清空 / ×=收起。
   原来只有 15~17px 的裸图标，实测新用户把它们当成装饰。 */
.head-tools {
  display: flex;
  align-items: flex-start;
  gap: 2px;
  margin-left: auto;
  flex: none;
}

.head-tool {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  width: 38px;
  height: 40px;
  padding: 0;
  border: none;
  border-radius: 11px;
  background: transparent;
  color: #a9998a;
  cursor: pointer;
  transition: background 0.18s, color 0.18s;
}

.head-tool:hover {
  background: rgba(224, 134, 90, 0.12);
  color: #e0865a;
}

.head-tool:active {
  background: rgba(224, 134, 90, 0.2);
}

/* 语音开着 = 暖橘，一眼看出"现在会不会出声" */
.head-tool.on {
  color: #e0865a;
}

.head-tool.busy svg {
  animation: voicePulse 0.9s ease-in-out infinite;
}

@keyframes voicePulse {
  0%, 100% { transform: scale(1); opacity: 1; }
  50% { transform: scale(1.18); opacity: 0.65; }
}

.head-tool svg {
  width: 19px;
  height: 19px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.head-tool-cap {
  font-size: 9.5px;
  line-height: 1;
  letter-spacing: 0.3px;
  white-space: nowrap;
}

/* 收起按钮是字不是图标，高度跟图标对齐，不然三颗按钮不在一条水平线上 */
.head-x {
  display: block;
  height: 19px;
  font-size: 19px;
  line-height: 19px;
}

/* ---- 消息列表 ---- */
.ai-list {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
  overflow-y: auto;
  padding-right: 2px;
  scrollbar-width: thin;
  scrollbar-color: #d8c9b8 transparent;
}

.ai-list::-webkit-scrollbar {
  width: 4px;
}

.ai-list::-webkit-scrollbar-thumb {
  border-radius: 4px;
  background: #d8c9b8;
}

.msg {
  display: flex;
  align-items: flex-start;
  gap: 8px;
}

.msg.user {
  flex-direction: row-reverse;
}

.bubble {
  max-width: 78%;
  margin: 0;
  padding: 8px 12px;
  border-radius: 12px;
  background: #fff;
  font-size: 14.5px;
  line-height: 1.6;
  color: #5c4f45;
  box-shadow: 0 4px 10px rgba(120, 90, 60, 0.08);
}

.msg.user .bubble {
  background: #fbe3c6;
}

.dot {
  animation: blink 1.2s infinite;
}

.dot:nth-child(2) {
  animation-delay: 0.2s;
}

.dot:nth-child(3) {
  animation-delay: 0.4s;
}

@keyframes blink {
  0%,
  100% {
    opacity: 0.2;
  }
  50% {
    opacity: 1;
  }
}

/* 记忆卡片行 */
.mem-row {
  display: flex;
  gap: 8px;
  padding-left: 38px;
}

.mem-card {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 5px 5px 4px;
  border-radius: 10px;
  background: #fff;
  box-shadow: 0 4px 10px rgba(120, 90, 60, 0.1);
}

.mem-thumb {
  width: 100%;
  aspect-ratio: 4 / 3;
  border-radius: 7px;
}

.mem-cap {
  font-size: 12px;
  color: #5c4f45;
}

/* 起手式：四个小胶囊，点一下直接把这句话当成用户消息发出去。
   比写「你可以这样问」的说明文字有效 —— 让人先看到一句现成的话。 */
/* 上次没记完的对话：一条居中的询问卡，放在起手式上方，不抢聊天气泡的位置 */
.ai-diary-ask {
  margin: 0 10px 8px;
  padding: 10px 12px;
  border: 1px solid #f0d9c4;
  border-radius: 12px;
  background: #fff8ef;
  color: #7d5a3c;
  font-size: 12.5px;
  line-height: 1.55;
}

.ai-diary-ask p {
  margin: 0 0 8px;
}

.ai-diary-acts {
  display: flex;
  gap: 8px;
}

.ai-diary-acts button {
  padding: 5px 14px;
  border: 1px solid #efd7bf;
  border-radius: 999px;
  background: #fffdf9;
  color: #8a5f43;
  font-size: 12.5px;
  cursor: pointer;
}

.ai-diary-acts button:hover {
  background: #fdeedd;
}

.ai-diary-acts button.ok {
  border-color: #f0b877;
  background: #f7a93c;
  color: #fff;
}

.ai-diary-acts button.ok:hover {
  background: #ef9a26;
}

.ai-starters {
  padding: 0 10px 8px;
}

/* 自动保存的常驻状态条：夹在起手式和输入框之间，一直看得见。
   三种色调 —— ok（已存）/ busy（整理中）/ warn・err（需要用户动一下）。 */
.ai-savenote {
  display: flex;
  align-items: center;
  gap: 7px;
  margin: 0 10px 8px;
  padding: 7px 9px 7px 10px;
  border: 1px solid #eddfc9;
  border-radius: 11px;
  background: #fdf6ea;
  color: #7a5c3e;
  font-size: 12.5px;
  line-height: 1.45;
}
.ai-savenote .sv-dot {
  flex: none;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #c9a87c;
}
.ai-savenote.ok {
  border-color: #cfe3cb;
  background: #f2f8ef;
  color: #4d6b45;
}
.ai-savenote.ok .sv-dot {
  background: #6aa85c;
}
.ai-savenote.busy {
  border-color: #f2ddb9;
  background: #fdf4e3;
  color: #8a6a3a;
}
.ai-savenote.busy .sv-dot {
  background: #e0a848;
  animation: sv-blink 1s ease-in-out infinite;
}
.ai-savenote.warn {
  border-color: #f0dcc2;
  background: #fdf6ea;
  color: #8a6a45;
}
.ai-savenote.err {
  border-color: #f3cdc7;
  background: #fdf1ef;
  color: #9a4b42;
}
.ai-savenote.err .sv-dot {
  background: #d95c50;
}
.ai-savenote .sv-text {
  flex: 1 1 auto;
  min-width: 0;
}
.ai-savenote .sv-act {
  flex: none;
  padding: 3px 9px;
  border: 1px solid currentColor;
  border-radius: 999px;
  background: transparent;
  color: inherit;
  font-size: 12px;
  line-height: 1.4;
  cursor: pointer;
  opacity: 0.85;
}
.ai-savenote .sv-act:hover {
  opacity: 1;
}
.ai-savenote .sv-x {
  flex: none;
  width: 18px;
  height: 18px;
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  font-size: 14px;
  line-height: 18px;
  cursor: pointer;
  opacity: 0.5;
}
.ai-savenote .sv-x:hover {
  opacity: 0.9;
}
@keyframes sv-blink {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.25;
  }
}

/* 2×2 网格而不是 flex-wrap：四条长短不一，wrap 会排成 3+1，看着像漏了一个 */
.ai-starter-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
}

.ai-starter {
  padding: 7px 12px;
  border: 1px solid #f0d9c4;
  border-radius: 999px;
  background: rgba(255, 251, 245, 0.95);
  color: #8c6a4e;
  font-size: 12.5px;
  line-height: 1.2;
  cursor: pointer;
  transition: background 0.16s, border-color 0.16s, color 0.16s;
}

.ai-starter:hover {
  background: #ffeede;
  border-color: #f0bc92;
  color: #cf7434;
}

.ai-starter:active {
  transform: scale(0.97);
}

/* 手机上气泡没有左侧头像缩进，起手式跟着贴边；四个胶囊排成两行 */
@media (max-width: 767.98px), (max-width: 1024px) and (orientation: portrait) {
  .ai-starters {
    padding: 0 8px 6px;
  }

  .ai-starter {
    font-size: 11.5px;
    padding: 6px 8px;
  }
}

/* ---- 输入行 ---- */
.ai-input {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 8px 6px 12px;
  border-radius: 999px;
  background: #fff;
  box-shadow: 0 6px 16px rgba(120, 90, 60, 0.12);
}

.mic {
  flex: none;
  width: 16px;
  height: 16px;
  fill: none;
  stroke: #b3a79c;
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}

/* 语音输入按钮: 点击时缩放特效, 录音中持续向外扩散涟漪 */
.mic-btn {
  position: relative;
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border: none;
  border-radius: 50%;
  background: transparent;
  cursor: pointer;
  transition: transform 0.12s ease;
}

.mic-btn:hover {
  background: #f6ede2;
}

.mic-btn:active {
  transform: scale(0.82);
}

.mic-ripple {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  border: 2px solid #e0705a;
  opacity: 0;
  pointer-events: none;
}

.mic-btn.recording .mic-ripple,
.mic-btn:active .mic-ripple {
  animation: mic-ripple 0.9s ease-out infinite;
}

@keyframes mic-ripple {
  from {
    opacity: 0.75;
    transform: scale(0.7);
  }

  to {
    opacity: 0;
    transform: scale(1.9);
  }
}

/* 录音状态行 */
.rec-dot {
  flex: none;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: #e0705a;
}

.rec-dot.pulse {
  animation: rec-pulse 1s ease-in-out infinite;
}

@keyframes rec-pulse {
  0%,
  100% {
    box-shadow: 0 0 0 0 rgba(224, 112, 90, 0.5);
    opacity: 1;
  }

  50% {
    box-shadow: 0 0 0 6px rgba(224, 112, 90, 0);
    opacity: 0.55;
  }
}

.rec-label {
  flex: 1;
  min-width: 0;
  font-size: 13.5px;
  color: #a05f4c;
}

.rec-btn {
  flex: none;
  padding: 6px 14px;
  border: none;
  border-radius: 999px;
  font-size: 13.5px;
  cursor: pointer;
}

.rec-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.rec-cancel {
  background: #f1e7db;
  color: #8a7a6d;
}

.rec-done {
  background: linear-gradient(135deg, #ffb27a, #f6a45c);
  color: #fff;
}

.ai-input input {
  flex: 1;
  min-width: 0;
  border: none;
  outline: none;
  background: transparent;
  font-size: 14.5px;
  color: #5c4f45;
}

.ai-input input::placeholder {
  color: #c9bbae;
}

.send-btn {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border: none;
  border-radius: 50%;
  background: linear-gradient(135deg, #ffb27a, #f6a45c);
  cursor: pointer;
}

.send-btn svg {
  width: 15px;
  height: 15px;
  fill: none;
  stroke: #fff;
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}

/* 右下角探出的猫咪插画预留位 */
/* 右下角猫咪插画已按需求移除(会挡住录音完成按钮) */
</style>

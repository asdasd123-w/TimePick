// 记忆问答（问拾光）
// ---------------------------------------------------------------------------
// 记忆库原本只有「关键词搜索」：搜「大理」能命中，问「我第一次看海是什么时候」
// 就什么都搜不到 —— 因为这不是一个"找包含哪些字"的问题，而是一个"你替我回忆"的问题。
//
// 这里做的是：先把问题变成检索（语义向量 + 中文字面兜底），再把检索到的原文
// 交给模型，让它**只依据这些原文**用一句话回答，并附上引用的那几条记忆。
// 三条底线：
//   1) 不编：资料里没有就直说没翻到，绝不拿常识补（忘了的记忆被编出来最伤人）；
//   2) 不越权：只查自己的记忆，胶囊没到时间的不进检索；
//   3) 不硬撑：没有密钥 / 模型超时 → 降级成"只给你这几条候选"，功能不断。
import db from './db.js'
import { semanticSearchMemory } from './memorySearch.js'

// 模型一次能看多少条资料。8 条足够回答问题，再多只是把 token 烧给无关记忆
const MAX_DOCS = 8
// 每条资料正文最多截多少字（长日记截断，标题与日期一定保留）
const DOC_CHARS = 420
// 语义检索最多捞多少条候选（阈值在 memorySearch 里是 0.5，这里只要排序）
const CANDIDATES = 120

const pad2 = (n) => String(n).padStart(2, '0')
/** Unix 毫秒 -> 北京时间 YYYY-MM-DD（和 index.js 的 cstParts 同一套口径） */
function ymd(ms) {
  const d = new Date(Number(ms) + 8 * 3600 * 1000)
  if (!Number.isFinite(d.getTime())) return ''
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`
}

/** 一条记忆对外的展示日期：优先用户填的 entry_date，没有就用创建时间 */
const dateOf = (r) => String(r.entry_date || '').trim() || ymd(r.created_at)

// 问句里的疑问词 / 语气词：切关键字时先摘掉，剩下的才是"要找的东西"
const STOP = /[我你他她它的了吗呢吧啊呀嘛？?，,。.!！、；;：:“”"'（）()【】]/g
// 纯虚词的 bi-gram 必须丢掉：「什么」几乎出现在每个问句里，而日记里也常写「因为什么」，
// 不滤掉就会让"问什么都能命中一条记忆"——实测问「薛定谔方程是什么」命中了写「因为什么」的
// 那条「饱后飘」，于是"没翻到"这个状态永远触发不了，引用列表也永远挂着一条无关记忆。
const NOISE_GRAM = new Set([
  '什么', '怎么', '为什', '哪些', '哪个', '多少', '时候', '是不', '不是',
  '我的', '你的', '记得', '知道', '告诉', '帮我', '一下', '有没', '没有',
])
// 追问时间的问法：这类问题没有具体名词，"最近/今年/昨天"本身就是检索条件
const TIME_WORD = /(最近|这段时间|这阵子|这周|本周|上周|这个月|本月|上个月|今年|去年|昨天|前天|今天|前几天)/

/**
 * 中文字面兜底：把问句切成 2~3 字的片段去 LIKE。
 * 中文没有空格分词，bi-gram 是最省事又能用的办法：
 * 「什么时候第一次看海」→ 什么/么时/时候/候第/第一/一次/次看/看海，
 * 其中「看海」「一次」都能命中，噪音片段（"什么""时候"）靠命中数排序自然沉底。
 */
function grams(q) {
  const s = String(q || '').replace(STOP, '').trim()
  const out = new Set()
  for (let i = 0; i + 2 <= s.length; i++) out.add(s.slice(i, i + 2))
  // 长的专有名词（≥4 字）整段也算一个，提高「洱海骑行」这种词的权重
  for (let n = 4; n <= 6; n++) {
    for (let i = 0; i + n <= s.length; i++) out.add(s.slice(i, i + n))
  }
  for (const g of NOISE_GRAM) out.delete(g)
  return [...out].slice(0, 24)
}

/** 本人已解锁的全部记忆（只取检索需要的字段，正文最后才截） */
function myRows(uid) {
  return db
    .prepare(
      `SELECT i.id, i.title, i.content, i.entry_date, i.created_at, i.mood, i.type, i.photo_note,
              s.island_name AS space_name, s.name AS space_raw
         FROM memory_item i JOIN memory_space s ON s.id = i.space_id
        WHERE s.user_id = ?
          AND (i.unlock_at = 0 OR i.unlock_at <= ${Date.now()})
        ORDER BY i.created_at DESC`,
    )
    .all(uid)
}

/** 字面命中：返回 [{row, hits}]，按命中片段数排序 */
function literalHits(rows, q) {
  const gs = grams(q)
  if (!gs.length) return []
  const scored = []
  for (const r of rows) {
    const text = `${r.title || ''}\n${r.content || ''}\n${r.photo_note || ''}`.toLowerCase()
    let hits = 0
    for (const g of gs) if (text.includes(g.toLowerCase())) hits++
    if (hits) scored.push({ row: r, hits })
  }
  scored.sort((a, b) => b.hits - a.hits || b.row.created_at - a.row.created_at)
  return scored
}

/**
 * 挑出给模型的资料。
 * 顺序：语义命中（按相似度）→ 字面命中（补漏）→ 时间词追问时补最近的几条。
 * 去重按 id，最多 MAX_DOCS 条。
 */
async function pickDocs(uid, question, rows, prevIds = []) {
  const picked = []
  const seen = new Set()
  const push = (row) => {
    if (!row || seen.has(row.id) || picked.length >= MAX_DOCS) return
    seen.add(row.id)
    picked.push(row)
  }
  const byId = new Map(rows.map((r) => [r.id, r]))

  // 追问优先沿用上一轮读过的资料：上一轮既然能答上来，那几条就是"上下文"。
  // 重新按「那后来呢」去检索只会捞出一堆不相干的（实测搜出来的全是香菜和台灯），
  // 用户看到的回答就从"接着上面说"变成了"你问的是哪件事？"。
  let reused = 0
  for (const id of prevIds) {
    const before = picked.length
    push(byId.get(id))
    if (picked.length > before) reused++
  }
  // ★ 上一轮的资料够多（≥3 条）时，以前是直接 return —— 结果「那后来呢」只能答
  //   "你说的后来我没翻到具体指哪件事"，明明接住了上下文却像失忆。
  //   现在改成：仍然检索一次，把新命中补在旧资料后面（数量收窄到 2 条防稀释），
  //   再额外补一条最近的记忆 —— 「后来」问的就是"之后又发生了什么"。
  const reuseMode = reused >= 3
  if (reuseMode && rows.length) {
    const before = picked.length
    push(rows[0])
    if (picked.length > before) picked[picked.length - 1].weak = true
  }

  let semanticUsed = reused > 0
  try {
    // ★ 不能用 semanticSearch 的 ids 直接抄：那套是「有没有意义相近」的判定
    //   （top-0.1 的宽口径，给列表用合适），拿到回答场景会一口气带进 7~8 条
    //   勉强及格的记忆，模型就会把「跑马拉松」和「香菜」混在一句话里。
    //   回答只要最贴着问题的那几条，所以这里自己收窄到 top-0.06 且最多 5 条。
    const sem = await semanticSearchMemory(uid, question, { limit: CANDIDATES })
    const scored = (sem && sem.scored) || []
    const top = scored[0]?.score ?? 0
    // ★ 0.5 的绝对门槛是错的，实测（8 条小语料）：
    //   「我最近在忙什么」→ 正确那条排第一，分数 0.498，被 0.5 一刀切掉，
    //    结果模型手里只有"最近 3 条无关记忆"，答成「没翻到」；
    //   而「薛定谔方程是什么」top 只有 0.31，用 0.42 的地板一样挡得住。
    //   相似度的绝对值跟语料长度强相关，0.498 与 0.501 没有语义差别，
    //   所以判定主要靠"离 top 多远"，0.42 只是防止全是无关文档时的下限。
    const cut = Math.max(0.42, top - 0.06)
    for (const s of scored.filter((x) => x.score >= cut).slice(0, reuseMode ? 2 : 5)) {
      push(byId.get(s.id))
      semanticUsed = true
    }
  } catch {
    // 向量服务挂了不影响问答：下面的字面检索照常兜
  }

  for (const h of literalHits(rows, question)) push(h.row)

  // 「最近/今年」这类问题往往一个名词都没有，命中不够就补最近的几条，
  // 否则模型手里没资料，只能回答"没翻到"，反而不如给它近况。
  // ★ 这些兜底资料标 weak：它们是"近况"，不是"答案依据"，引用列表里要排在真正命中的后面。
  //   条数也只补 3 条 —— 补 6 条时问一句「最近怎么样」就会把一整串不相干的记忆挂成引用，
  //   用户看到的是"AI 又说它看过这些"，比答得笼统更伤信任。
  if (picked.length < 3 && TIME_WORD.test(question)) {
    for (const r of rows.slice(0, 3)) {
      const before = picked.length
      push(r)
      if (picked.length > before) picked[picked.length - 1].weak = true
    }
  }

  return { docs: picked, semanticUsed, total: rows.length }
}

/** 把资料拼成模型能读的纯文本；日期/岛名/标题齐全，正文截断 */
function renderDocs(docs) {
  return docs
    .map((r, i) => {
      const body = String(r.content || '').replace(/\s+/g, ' ').trim().slice(0, DOC_CHARS)
      const isle = r.space_name || r.space_raw || '记忆空间'
      // 照片描述单独一行：模型能据此答「照片里有什么」，也不会把它当成正文的一部分来复述
      const photo = String(r.photo_note || '').trim()
      return `【${i + 1}】${dateOf(r)}（${isle}）标题：${r.title || '未命名'}\n正文：${body || '（无正文）'}${photo ? `\n照片：${photo}` : ''}`
    })
    .join('\n\n')
}

const SYSTEM_PROMPT = `你是「拾光」，用户私人日记库的记忆助手。用户会问一件过去的事，你只能依据下面给出的【资料】回答。

规则：
1. 只使用【资料】里的信息。人名、地点、数字、日期都必须能在资料里找到，不许凭常识补充，也不许推测。
2. 资料里没有相关内容，就直接说「我没翻到相关的那条」，并建议用户换个说法或去广场看看；不要道歉超过一句，不要编。
3. 用第二人称「你」称呼用户，像老朋友聊天，2~4 句话、120 字以内。
4. 资料里有明确日期时，把日期说出来（例如「2024 年 3 月 12 日」）。
5. 不要复述整段正文，只回答被问到的那个点；不要使用表情符号，不要反问。
6. 不要把所有资料逐条罗列：先给结论，再挑一两个最相关的细节；超过两条用「另外还有几次」带过，剩下的交给下面的引用列表。
7. 用户是在追问（「那后来呢」「还有呢」「然后呢」）时，先用半句接住上一轮说的是什么（例如「你说的是报名跑马那几条」），再往下答；绝对不要反问用户「你指的是哪件事」。`

// ---- 封存记忆（胶囊）的"边界回答" ----
// 产品底线：AI 可以告诉你有几颗胶囊、什么时候开，但**绝不提前读内容**。
// 这不是靠提示词约束的（提示词可以被绕过），而是根本不把那些行取出来 ——
// 下面这条 SQL 只读 unlock_at 一列，正文一个字节都不进模型。
const LOCK_WORD = /(胶囊|封存|锁住|上锁|锁起来|未解锁|没解锁|锁着|还没开|锁了)/
function lockedInfo(uid) {
  const rows = db
    .prepare(
      `SELECT i.unlock_at FROM memory_item i JOIN memory_space s ON s.id = i.space_id
        WHERE s.user_id = ? AND i.unlock_at > ${Date.now()}
        ORDER BY i.unlock_at ASC`,
    )
    .all(uid)
  return { count: rows.length, next: Number(rows[0]?.unlock_at) || 0 }
}
function lockedAnswer(locked) {
  const days = Math.max(1, Math.ceil((locked.next - Date.now()) / 86400000))
  return `你现在有 ${locked.count} 条封存的记忆还没到开启时间，最近的一条 ${days} 天后（${ymd(locked.next)}）才会打开。到点它自己就出现，内容我不会提前读给你听。`
}

/**
 * 把"问题 → 资料 → 引用"这段公共逻辑抽出来，正常返回和流式返回共用。
 * early 有值就表示这一问根本不用调模型（空库 / 没翻到 / 没密钥 / 问胶囊）。
 */
async function prepare(uid, question, cfg = {}) {
  const q = String(question || '').replace(/\s+/g, ' ').trim().slice(0, 300)
  const history = (Array.isArray(cfg.history) ? cfg.history : [])
    .filter((h) => h && String(h.text || '').trim())
    .slice(-6)
    .map((h) => ({ role: h.role === 'ai' ? 'assistant' : 'user', content: String(h.text).slice(0, 240) }))
  const lastAsk = [...history].reverse().find((h) => h.role === 'user')?.content || ''
  const isFollowUp = history.length > 0 && q.length <= 14 && /^(那|还有|后来|然后|这|它|再|为什么|怎么)/.test(q)
  const searchQ = isFollowUp && lastAsk ? `${lastAsk} ${q}` : q

  let rows = myRows(uid)
  // ★★ 「问某个月」（星空里的 AI 星导）：候选直接收窄到这个月。
  //   光靠问题里那句"2026 年 12 月"是不行的 —— 月份是元数据，正文里没人写，
  //   字面检索抓不到、向量也不认；实测当月 7 条，回答只捞到 2 条。
  //   口径和星空/月度回顾一致：优先 entry_date，没填的按 created_at 的本地月份。
  const ym = String(cfg.month || '').trim()
  if (/^\d{4}-\d{2}$/.test(ym)) {
    const ymOf = (r) => {
      const d = String(r.entry_date || '').trim()
      if (/^\d{4}-\d{2}/.test(d)) return d.slice(0, 7)
      const dt = new Date(Number(r.created_at) || 0)
      return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`
    }
    rows = rows.filter((r) => ymOf(r) === ym)
  }
  const locked = lockedInfo(uid)
  const prevIds = (Array.isArray(cfg.prevIds) ? cfg.prevIds : []).map(Number).filter(Boolean).slice(0, 5)
  // ★ 焦点模式（前端「长按一颗星，让它说一句话」用）：只拿指定这一条当资料。
  //   不做检索、不补近况 —— 实测多带几条时模型会把别的记忆揉进来
  //   （问「饱后飘」答成了"朋友送你的那盏台灯"）。这里只服务"这一条"，宁可答得短。
  const focusId = Number(cfg.focusId) || 0
  const focusRow = focusId ? rows.find((r) => r.id === focusId) : null
  let docs = []
  let semanticUsed = false
  // ★★ 「问某个月」不是"检索"，是"读完这个月再回答"：候选已经限定在这一个月里，
  //   就不该再拿门槛去掐 —— 实测 7 条只挑出 2 条，模型只能答"就这两条"，
  //   而用户问的是"这一个月都在过什么日子"。条数不多时整月都给（≤8 条，正文各 240 字）。
  const monthMode = /^\d{4}-\d{2}$/.test(ym)
  if (focusRow) {
    docs = [focusRow]
  } else if (monthMode && rows.length && rows.length <= 8) {
    docs = rows
  } else {
    const picked = await pickDocs(uid, searchQ, rows, isFollowUp ? prevIds : [])
    docs = picked.docs
    semanticUsed = picked.semanticUsed
  }
  const total = rows.length

  // 引用列表：真正命中的排前面，兜底的"近况"排后面（同一批资料，给模型的顺序不变）
  const strong = docs.filter((d) => !d.weak)
  const cited = strong.length ? [...strong, ...docs.filter((d) => d.weak)] : docs
  const sources = cited.slice(0, 5).map((r) => ({
    id: r.id,
    title: r.title || '未命名',
    date: dateOf(r),
    space_name: r.space_name || r.space_raw || '记忆空间',
    snippet: String(r.content || '').replace(/\s+/g, ' ').trim().slice(0, 90),
  }))
  const base = { sources, scanned: total, semantic: semanticUsed, tokens: 0 }
  const out = { q, history, rows, docs, sources, total, semanticUsed, base, early: null }

  // 问胶囊：只报数量和时间，不调模型（模型手里没有正文，也就不可能说漏）。
  // sources 必须清空 —— 这一问的答案不是从任何一条记忆里读出来的，
  // 挂着 5 张引用卡只会让人以为"它就是看了这些才说的"，反而更可疑。
  if (LOCK_WORD.test(q) && locked.count) {
    out.early = { ...base, sources: [], answer: lockedAnswer(locked), ai: false, degraded: 'locked', locked }
  } else if (!rows.length) {
    out.early = { ...base, answer: '你的记忆库里还是空的，先写一条再来问我吧。', ai: false, degraded: 'empty' }
  } else if (!docs.length) {
    out.early = {
      ...base,
      answer: '我没翻到相关的那条。可以换成当时的人名、地点，或者某个具体动作再问一次。',
      ai: false,
      degraded: 'nohit',
    }
  } else if (!cfg.deepseekKey) {
    out.early = {
      ...base,
      answer: `共翻了你 ${total} 条记忆，找到 ${sources.length} 条可能相关的，列在下面了。`,
      ai: false,
      degraded: 'nokey',
    }
  }
  return out
}

/** 模型入参：流式与非流式必须完全一致，否则"流式答得不一样"会变成很难查的 bug */
function askBody(p, cfg, stream) {
  return {
    model: cfg.model || 'deepseek-chat',
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      ...p.history,
      { role: 'user', content: `【资料】\n${renderDocs(p.docs)}\n\n【问题】\n${p.q}` },
    ],
    temperature: 0.2,
    max_tokens: 420,
    ...(stream ? { stream: true, stream_options: { include_usage: true } } : {}),
  }
}

/**
 * 回答问题。
 * @param {number} uid 提问者
 * @param {string} question 自然语言问题
 * @param {{deepseekKey?:string, baseUrl?:string, model?:string, timeout?:number}} cfg
 * @returns {Promise<{answer:string, sources:object[], scanned:number, ai:boolean, semantic:boolean, degraded:string}>}
 */
export async function askMemory(uid, question, cfg = {}) {
  const p = await prepare(uid, question, cfg)
  if (p.early) return p.early

  try {
    const r = await fetch(`${cfg.baseUrl || 'https://api.deepseek.com'}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${cfg.deepseekKey}` },
      body: JSON.stringify(askBody(p, cfg, false)),
      signal: AbortSignal.timeout(cfg.timeout || 25_000),
    })
    if (!r.ok) throw new Error(`deepseek ${r.status}`)
    const d = await r.json()
    // token 用量顺手带出去：引用命中率回归要一起看"为了多少分花了多少钱"，
    // 不然调完 prompt 命中率涨了、单次成本翻三倍也没人发现。
    const tokens = Number(d.usage?.total_tokens) || 0
    const answer = String(d.choices?.[0]?.message?.content ?? '')
      .replace(/^["'“”\s]+|["'“”\s]+$/g, '')
      .replace(/\n{2,}/g, '\n')
      .trim()
      .slice(0, 600)
    if (!answer) throw new Error('empty answer')
    return { ...p.base, answer, ai: true, tokens, degraded: '' }
  } catch (e) {
    console.warn('[memory/ask] 生成回答失败(已降级为候选列表):', e.message)
    return {
      ...p.base,
      answer: `AI 这会儿有点忙，先把翻到的 ${p.sources.length} 条摆在这儿，你看看是不是要找的。`,
      ai: false,
      degraded: 'ai',
    }
  }
}

/**
 * 流式版：边生成边把文字吐给前端（首字几百毫秒，用户不用盯着三个点在空白里等）。
 * 检索、引用、降级文案全部和 askMemory 共用 prepare()/askBody()，两条路不会分叉。
 * @param {(piece:string)=>void} cfg.onDelta 收到增量文本时回调
 */
export async function askMemoryStream(uid, question, cfg = {}) {
  const onDelta = typeof cfg.onDelta === 'function' ? cfg.onDelta : () => {}
  const p = await prepare(uid, question, cfg)
  if (p.early) {
    onDelta(p.early.answer)
    return p.early
  }

  let answer = ''
  let tokens = 0
  try {
    const r = await fetch(`${cfg.baseUrl || 'https://api.deepseek.com'}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${cfg.deepseekKey}` },
      body: JSON.stringify(askBody(p, cfg, true)),
      signal: AbortSignal.timeout(cfg.timeout || 30_000),
    })
    if (!r.ok || !r.body) throw new Error(`deepseek ${r.status}`)
    const reader = r.body.getReader()
    const dec = new TextDecoder()
    let buf = ''
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      buf += dec.decode(value, { stream: true })
      let nl
      while ((nl = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, nl).trim()
        buf = buf.slice(nl + 1)
        if (!line.startsWith('data:')) continue
        const payload = line.slice(5).trim()
        if (!payload || payload === '[DONE]') continue
        let j
        try {
          j = JSON.parse(payload)
        } catch {
          continue
        }
        if (j.usage?.total_tokens) tokens = Number(j.usage.total_tokens) || tokens
        const piece = j.choices?.[0]?.delta?.content || ''
        if (piece) {
          answer += piece
          onDelta(piece)
        }
      }
    }
    answer = answer.replace(/^["'“”\s]+/, '').trim().slice(0, 600)
    if (!answer) throw new Error('empty answer')
    return { ...p.base, answer, ai: true, tokens, degraded: '' }
  } catch (e) {
    console.warn('[memory/ask] 流式生成失败(已降级为候选列表):', e.message)
    const fallback = {
      ...p.base,
      answer: `AI 这会儿有点忙，先把翻到的 ${p.sources.length} 条摆在这儿，你看看是不是要找的。`,
      ai: false,
      degraded: 'ai',
    }
    onDelta(fallback.answer)
    return fallback
  }
}

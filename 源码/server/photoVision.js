// 照片的「AI 视角」：让多模态模型看一张用户照片，写下一句可检索的描述。
// ---------------------------------------------------------------------------
// 为什么要有这个东西：
//   记忆库里最容易被忘掉的是「照片里有什么」。语义检索只索引标题 + 正文，
//   于是「那次在海边拍的照片」「那只橘色的猫」既搜不到、问拾光也答不上来 ——
//   明明照片就在那儿。把 AI 看到的东西写成一句话存回 memory_item.photo_note，
//   它就会跟着标题正文一起进索引（见 memorySearch.js），照片从此「可被搜、可被问」。
//
// 三个刻意的取舍：
//   1) 用 DashScope 的 qwen-vl-plus（项目里 ASR/TTS/向量/生视频都用这家，一把密钥）。
//   2) 走 base64 而不是公网 URL：本地开发机没有公网地址，线上也要额外开静态目录，
//      base64 在哪都能跑；代价是体积上限（见 MAX_BYTES），大图直接跳过而不是报错。
//   3) 描述写成「看得见的东西 + 氛围」，明确禁止猜人物身份 / 编地名 ——
//      这类猜测一旦进了索引，用户搜「外婆」会搜出陌生人的合影，比搜不到更糟。
import fs from 'node:fs'
import path from 'node:path'

// 单张照片的原始字节上限。base64 会膨胀 4/3，DashScope 的图输入上限约 10MB，
// 留出余量后定在 4.5MB —— 手机原图常见 2~5MB，再大的先跳过（不影响记忆本身）。
const MAX_BYTES = 4.5 * 1024 * 1024
// 一条记忆最多看几张。多图记忆很少，看前两张足够覆盖「这条在讲什么」。
const MAX_PHOTOS = 2

const MIME = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
}

const PROMPT =
  '看这张照片，用一句中文（不超过 45 字）写清楚：①画面里最主要的东西是什么；' +
  '②如果有明显的地点类型或场景（海边/厨房/教室/街道/山间…）就点出来；③整体氛围。' +
  '只写你确实看得见的，不要猜人物身份、不要编造地名或时间，不要用「照片中」「这张图」开头，' +
  '不要加引号。这句话会被用来检索，所以名词要具体（比如写「一碗牛肉面」而不是「食物」）。'

/** 把磁盘上的图片读成 dataURL；格式不认识或太大就返回 '' */
function toDataUrl(abs) {
  try {
    if (!abs || !fs.existsSync(abs)) return ''
    const size = fs.statSync(abs).size
    if (!size || size > MAX_BYTES) return ''
    const ext = path.extname(abs).toLowerCase()
    const mime = MIME[ext]
    if (!mime) return ''
    return `data:${mime};base64,${fs.readFileSync(abs).toString('base64')}`
  } catch {
    return ''
  }
}

/**
 * 让模型看一张照片，返回一句描述；任何失败都返回 ''（调用方静默跳过）。
 *
 * @param {string[]} absPaths 磁盘绝对路径（按顺序取前 MAX_PHOTOS 张）
 * @param {{key:string,baseUrl:string,model?:string,timeout?:number}} opt
 * @returns {Promise<string>}
 */
export async function describePhotos(absPaths, opt = {}) {
  const key = String(opt.key || '').trim()
  if (!key) return ''
  const baseUrl = String(opt.baseUrl || 'https://dashscope.aliyuncs.com').replace(/\/+$/, '')
  // ★ 模型名实测（2026-12-08）：同一把 DashScope 密钥下
  //   qwen-vl-plus / qwen-vl-max / qwen2.5-vl-7b-instruct → 404 或 403 Access denied（该账号没开通），
  //   **qwen3-vl-plus 可以**。换密钥/换账号后这里可能要跟着调整，走环境变量覆盖即可。
  const model = String(opt.model || process.env.PHOTO_VISION_MODEL || 'qwen3-vl-plus')

  const urls = (Array.isArray(absPaths) ? absPaths : []).map(toDataUrl).filter(Boolean).slice(0, MAX_PHOTOS)
  if (!urls.length) return ''

  const content = urls.map((url) => ({ type: 'image_url', image_url: { url } }))
  content.push({ type: 'text', text: PROMPT })

  try {
    const res = await fetch(`${baseUrl}/compatible-mode/v1/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model,
        messages: [{ role: 'user', content }],
        temperature: 0.2,
        max_tokens: 160,
      }),
      signal: AbortSignal.timeout(opt.timeout || 45_000),
    })
    const j = await res.json().catch(() => null)
    if (!res.ok || !j) {
      console.warn('[photo/vision] 服务异常:', res.status, j?.error?.message || '')
      return ''
    }
    const raw = Array.isArray(j.choices?.[0]?.message?.content)
      ? j.choices[0].message.content.map((c) => c?.text || '').join('')
      : String(j.choices?.[0]?.message?.content ?? '')
    return raw
      .replace(/^["'“”\s]+|["'“”\s]+$/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 120)
  } catch (e) {
    console.warn('[photo/vision] 调用失败:', e?.cause?.code || e?.name || e?.message)
    return ''
  }
}

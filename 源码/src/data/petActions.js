// 小猫互动的动作清单 —— 侧栏「小猫互动」面板、2D 点小猫弹出的菜单共用这一份，
// 动作名只在这里写一次；点一下具体干什么，由各页面的 act → 函数映射表决定。
//
// span: 2 只是给「两列排布」用的（侧栏面板把「取消动作」铺满一行），
// 竖排的弹出菜单不认识它，不会被影响。

export const PET_ACTIONS = [
  { act: 'pat', label: '摸摸头' },
  { act: 'wave', label: '打招呼' },
  { act: 'gaze', label: '望望天' },
  { act: 'hug', label: '要抱抱' },
  { act: 'chat', label: '找小橘聊天' },
  // 想再听一遍引导: 从「写第一篇日记」重头走一遍（低频但重要，颜色单独拎出来）
  { act: 'teach', label: '请教我', tone: 'primary' },
  { act: 'stop', label: '取消动作', span: 2 },
]

// 侧栏是布局层（index.vue），小猫本体在 PetCompanion 里，两者没有父子关系，
// 所以用一个 window 事件传话 —— 不额外引 store，也不用把动作函数挂到全局。
export const PET_ACT_EVENT = 'tp:pet-act'

export function requestPetAction(act) {
  if (!act) return
  window.dispatchEvent(new CustomEvent(PET_ACT_EVENT, { detail: { act } }))
}

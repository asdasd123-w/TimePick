// 小猫互动的动作清单 —— 侧栏「小猫互动」面板、2D 点小猫弹出的菜单、3D 右侧那块
// 常驻面板共用这一份，动作名和文案只写一次；点一下具体干什么，由各页面的
// act → 函数映射表决定。
//
// span: 2 只是给「两列排布」用的（把「取消动作」铺满一行），竖排的弹出菜单不认识它。
// ★ 整体冻结：这是全站共享的常量表，任何地方 push/改字段都会污染别处的菜单。

export const PET_ACTIONS = Object.freeze(
  [
    { act: 'pat', label: '摸摸头' },
    { act: 'wave', label: '打招呼' },
    { act: 'gaze', label: '望望天' },
    { act: 'hug', label: '要抱抱' },
    { act: 'chat', label: '找小橘聊天' },
    // 想再听一遍引导: 从「写第一篇日记」重头走一遍（低频但重要，颜色单独拎出来）
    { act: 'teach', label: '请教我', tone: 'primary' },
    { act: 'stop', label: '取消动作', span: 2 },
  ].map(Object.freeze),
)

// 侧栏是布局层（index.vue），小猫本体在 PetCompanion 里，两者没有父子关系，
// 所以用一个 window 事件传话 —— 不额外引 store，也不用把动作函数挂到全局。
export const PET_ACT_EVENT = 'tp:pet-act'

/**
 * 请小猫做一个动作。
 *
 * @param {string} act    PET_ACTIONS 里的动作名
 * @param {string} source 谁点的（'nav' = 侧栏面板），监听方据此决定要不要把猫拉回视口
 * @returns {boolean} 有没有人接住 —— 用户在个人中心关掉宠物后 PetCompanion 已卸载，
 *                    事件没有监听者，调用方靠这个返回值判断"点了白点"。
 */
export function requestPetAction(act, source = 'nav') {
  if (!act) return false
  const ev = new CustomEvent(PET_ACT_EVENT, { detail: { act, source, handled: false } })
  window.dispatchEvent(ev)
  return !!ev.detail.handled
}

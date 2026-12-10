<template>
  <div class="memory">
    <div class="memory-figure">
      <div class="memory-figure-inner">
        <img
    class="memory-bg"
    src="../assets/opt/memoryBackground.webp"
    srcset="../assets/opt/memoryBackground-sm.webp 1000w, ../assets/opt/memoryBackground.webp 1452w"
    sizes="100vw"
    alt=""
    decoding="async"
  />

        <!-- 手机端标题条（≤767 才显示）：海报上的「记忆库」是画进图片里的，
             竖屏把海报裁成顶部装饰条后标题会跟着被裁掉，所以用文字重画一份。
             桌面端 display:none，不占位、不影响原有定位体系。 -->
        <header class="mem-m-head">
          <h1>记忆库</h1>
          <p>所有走过的时光，都值得被温柔保存</p>
        </header>

        <!-- 右下角睡猫随机冒想法 -->
        <idle-thought :lines="CAT_THOUGHTS" left="87%" top="74%" />

        <!-- 搜索框: 可输入关键词, 右侧圆钮为搜索按钮 -->
        <div class="search-pill">
          <svg class="ico" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input v-model="keyword" class="search-input" type="text" placeholder="搜记忆，或点 ✨ 问我" />
          <!-- 问拾光：搜索找的是"包含这些字"，它是"你替我回忆"。
               做成搜索框里的一颗星，是因为这两件事本来就是同一个动作的两个层次 ——
               用户想不起关键词时，最自然的下一步就是换句话问。 -->
          <button
            v-if="!browseUid && store.entries.length"
            class="ask-btn"
            :class="{ off: aiPermReady && aiPerm.reply === false }"
            :disabled="aiPermReady && aiPerm.reply === false"
            type="button"
            :title="aiPermReady && aiPerm.reply === false ? 'AI 权限未开启（可在隐私设置查看）' : '问拾光：用一句话问我你过去的事'"
            aria-label="问拾光"
            @click="openAsk"
          >
            ✨
          </button>
          <button class="search-go" type="button" aria-label="搜索">
            <svg class="ico" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 12h16" />
              <path d="m14 6 6 6-6 6" />
            </svg>
          </button>
        </div>

        <!-- 三个筛选下拉按钮 -->
        <div class="filter-wrap filter-space">
          <button class="filter-btn" type="button" @click="toggle('space')">
            <svg class="ico" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" />
            </svg>
            <span>{{ space }}</span>
            <svg class="ico chevron" viewBox="0 0 24 24" aria-hidden="true">
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>
          <div v-if="openMenu === 'space'" class="menu">
            <button
              v-for="o in spaceOptions"
              :key="o"
              type="button"
              :class="{ on: o === space }"
              @click="pick('space', o)"
            >
              {{ o }}
            </button>
          </div>
        </div>

        <!-- 第二栏：小岛（选项来自你已有小岛的名字，不再是"旅游/工作/学习/其他"） -->
        <div class="filter-wrap filter-type">
          <button class="filter-btn" type="button" @click="toggle('island')">
            <svg class="ico" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M3 17c2.2 0 2.2-1.6 4.4-1.6S9.6 17 11.8 17s2.2-1.6 4.4-1.6S18.4 17 20.6 17" />
              <path d="M7 12.5c1.6-1.4 2.6-3.3 3-5.5M17 12.5c-1.2-1.1-2-2.5-2.4-4.2" />
              <circle cx="12" cy="6.4" r="2.1" />
            </svg>
            <span>{{ island }}</span>
            <svg class="ico chevron" viewBox="0 0 24 24" aria-hidden="true">
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>
          <div v-if="openMenu === 'island'" class="menu">
            <button
              v-for="o in islandOptions"
              :key="o"
              type="button"
              :class="{ on: o === island }"
              @click="pick('island', o)"
            >
              {{ o }}
            </button>
          </div>
        </div>

        <div class="filter-wrap filter-time">
          <button class="filter-btn" type="button" @click="toggle('time')">
            <svg class="ico" viewBox="0 0 24 24" aria-hidden="true">
              <rect x="4" y="6" width="16" height="14" rx="2" />
              <path d="M8 3v5M16 3v5M4 11h16" />
            </svg>
            <span>{{ time }}</span>
            <svg class="ico chevron" viewBox="0 0 24 24" aria-hidden="true">
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>
          <div v-if="openMenu === 'time'" class="menu">
            <button
              v-for="o in timeOptions"
              :key="o"
              type="button"
              :class="{ on: o === time }"
              @click="pick('time', o)"
            >
              {{ o }}
            </button>
          </div>
        </div>

        <!-- 谁关注我: 自己可点开具体名单; 浏览他人时只显示数量, 点不开(名单在服务端就被拦下) -->
        <div class="filter-wrap filter-fans">
          <button
            class="filter-btn fans-btn"
            type="button"
            :title="browseUid ? `${browseName || 'TA'} 的粉丝数, 名单不公开` : '看看是谁在关注你'"
            @click="openFans"
          >
            <svg class="ico" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13A4 4 0 0 1 16 11" />
            </svg>
            <span>{{ browseUid ? 'TA 的粉丝' : '谁关注我' }} · {{ fansCount }}</span>
          </button>
        </div>

        <!-- 筛选行与纸页之间的模糊带: 柔光帷 + 手写铭文装饰 -->
        <div class="band-deco">
          <span class="band-line"></span>
          <span class="band-spark">✧</span>
          <span class="band-motto">把日子过成值得收藏的样子</span>
          <span class="band-spark">✧</span>
          <span class="band-line"></span>
        </div>

        <!-- 中间正文: 数据列表 + 添加数据按钮 -->
        <div class="body-panel">
          <!-- 浏览他人公开记忆横幅 -->
          <div v-if="browseUid" class="browse-bar">
            <button class="browse-back" type="button" @click="exitBrowse">← 返回我的记忆库</button>
            <span class="browse-title">正在浏览 {{ browseName }} 的公开记忆</span>
            <!-- 串门：从"只读浏览 TA 的公开记忆"再往下一步，就是进 TA 的 3D 房间看看。
                 列表看内容、房间看氛围，两个入口并列才完整。 -->
            <button class="browse-room" type="button" @click="visitBrowseRoom">🏠 进 TA 的房间</button>
          </div>
          <div class="body-head">
            <span class="body-count">共 {{ filtered.length }} 条记忆</span>
            <div class="bh-right">
              <!-- 本周回顾：把最近七天的碎片拢成一段话。星座看"一年"，回顾看"这一周" ——
                   两个时间尺度并排，记忆库才不只是"一堆单条"。 -->
              <button
                v-if="!browseUid && store.entries.length"
                class="weekly-btn"
                type="button"
                @click="openWeekly"
              >
                <span class="weekly-btn-ic" aria-hidden="true">❋</span> 本周回顾
              </button>
              <!-- 记忆星座：把这一年的记忆铺成 12 个月的星空（纯前端，读的就是已加载的列表） -->
              <button
                v-if="!browseUid && store.entries.length"
                class="sky-btn"
                type="button"
                @click="openSky"
              >
                <span class="sky-btn-ic" aria-hidden="true">✦</span> 记忆星座
              </button>
              <!-- ★ 2026-10-27 用户要求: 这里就是全站**唯一**的写作入口(广场的「添加数据」已删掉)，
                   所以按钮文案改成「去写一篇日记」, 图标也换成笔。 -->
              <button v-if="!browseUid" class="add-btn" type="button" @click="openAdd">
                <svg class="ico" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4Z" />
                  <path d="M14.5 5.5 18.5 9.5" />
                </svg>
                去写一篇日记
              </button>
            </div>
          </div>

          <div class="entry-list">
            <!-- 记忆胶囊：封存到未来某天的记忆，到点自动出现在这里。
                 只报「有几颗、最近一颗还有几天」，绝不透露内容 —— 拆开才算惊喜。 -->
            <div
              v-if="!browseUid && !keywordDeb.trim() && capsules.length"
              class="cap-strip"
              @click="showCapsulePanel = true"
            >
              <span class="cap-strip-ic" aria-hidden="true">⏳</span>
              <div class="cap-strip-txt">
                <b>{{ capsules.length }} 颗胶囊正在时间里发酵</b>
                <span>最近一颗还有 {{ capsules[0].days_left }} 天开启 · 点开看看</span>
              </div>
              <span class="cap-strip-go" aria-hidden="true">›</span>
            </div>
            <!-- 那年今日：今天这个日子在往年写下的记忆（跨岛找）。
                 放在列表里当第一格（跨满整行），跟着列表滚走 —— 钉在列表上方会永久吃掉一截高度。
                 没有往年记忆时退化成一句「这一年你写了 N 条」。 -->
            <div
              v-if="otd && !keywordDeb.trim()"
              class="otd-card"
              :class="{ 'is-lite': !(otd.items || []).length }"
            >
              <div class="otd-main">
                <p class="otd-tag">
                  <span class="otd-spark">✦</span>
                  {{ (otd.items || []).length ? otdTitle : '这一年' }}
                </p>
                <p class="otd-title">{{ (otd.items || []).length ? otd.items[0].title || '那年今天' : otdLite }}</p>
                <p v-if="(otd.items || []).length" class="otd-snippet">{{ otdSnippet }}</p>
                <p v-if="(otd.items || []).length > 1" class="otd-more">
                  这一天还写下过 {{ otd.items.length - 1 }} 条
                </p>
              </div>
              <div class="otd-acts">
                <button v-if="(otd.items || []).length" class="otd-go" type="button" @click="openOtd">
                  翻回去看看
                </button>
                <button class="otd-x" type="button" @click="dismissOtd">
                  {{ (otd.items || []).length ? '收起' : '知道了' }}
                </button>
              </div>
            </div>
            <article
              v-for="(e, i) in filtered"
              :key="e.id"
              class="entry-card"
              :style="{ '--i': Math.min(i, 12) }"
            >
              <!-- ★ 2026-11-11：新用户不知道右上角那个「↗」是干什么的。
                   在第一张卡片顶上直接写一行说明，点它本身就能分享（比看小图标容易）。
                   账号里已经有一条公开记忆、或者用户点过 ×，这行就不再出现。 -->
              <div v-if="showShareTip && i === 0 && !e.is_public" class="entry-tip">
                <button class="entry-tip-go" type="button" @click.stop="toggleShare(e)">
                  <span class="tip-long">↗ 分享到广场，别人能看见、能评论</span>
                  <span class="tip-short">↗ 点这里分享</span>
                </button>
                <button class="entry-tip-x" type="button" aria-label="知道了" @click.stop="dismissShareTip">
                  ×
                </button>
              </div>
              <!-- 分享到广场: 卡片右上角胶囊, 与下方「公开/隐私」是两个独立入口, 状态同源 -->
              <button
                v-if="!browseUid"
                class="entry-share"
                :class="{ on: e.is_public }"
                type="button"
                :title="
                  e.is_public
                    ? '点击取消分享, 让这条只留在记忆空间'
                    : '分享到拾光广场, 其他人可以看到并评论'
                "
                @click="toggleShare(e)"
              >
                {{ e.is_public ? '✓' : '↗' }}<span class="entry-share-t">{{ e.is_public ? '已分享' : '分享到广场' }}</span>
              </button>
              <div v-if="e.photo" class="entry-photo">
                <img :src="e.photo" alt="" loading="lazy" decoding="async" />
              </div>
              <div v-else class="entry-no-photo">添加图片</div>
              <span class="entry-title">{{ e.title }}</span>
              <span class="entry-meta">
                {{ e.island || e.space }} · {{ e.date }}
              </span>
              <!-- 胶囊开启后的头三天给个标记：不然用户根本不知道"这条怎么突然冒出来了" -->
              <span v-if="justOpened(e)" class="entry-capsule">✦ 胶囊刚开启</span>
              <!-- 语义兜底命中：字面上一个字都不一样，得告诉用户"为什么它会出现在这里" -->
              <span v-if="isSemanticHit(e)" class="entry-sem">≈ 意思相近</span>
              <p v-if="e.content" class="entry-content">{{ e.content }}</p>
              <!-- 详情按钮恒显示: 不管内容长短/有没有媒体, 都能点开看完整详情 -->
              <button class="entry-detail-btn" type="button" @click="openDetail(e)">详情 →</button>
              <div v-if="!browseUid" class="entry-actions">
                <button class="entry-edit" type="button" @click="openEdit(e)">修改</button>
                <button class="entry-vis" type="button" @click="toggleVisibility(e)">
                  {{ e.is_public ? '公开' : '隐私' }}
                </button>
                <button class="entry-del" type="button" @click="remove(e)">
                  删除
                </button>
              </div>
            </article>
            <div v-if="!filtered.length" class="entry-empty">
              <!-- 搜不到 ≠ 没有记忆：这两件事在界面上必须分开，
                   否则用户会以为自己的记忆丢了（验证报告 FIND-01 同类问题） -->
              <template v-if="keywordDeb.trim()">
                <div class="empty-art">
                  <span class="spark s1">✦</span>
                  <span class="spark s2">✧</span>
                  <span class="spark s3">✦</span>
                </div>
                <p class="empty-title">没有找到「{{ keywordDeb.trim() }}」</p>
                <p class="empty-sub">{{ semHint }}</p>
                <div class="empty-acts">
                  <!-- 搜不到正是"该换句话问"的时刻：关键词已经打进去了，
                       一键把它变成问题交给 AI，比让用户自己再想一遍措辞友好 -->
                  <button class="empty-cta ask-cta" type="button" @click="askFromKeyword">
                    ✨ 换句话问 AI
                  </button>
                  <button class="empty-cta ghost" type="button" @click="keyword = ''">清空搜索</button>
                </div>
              </template>
              <template v-else>
                <div class="empty-art">
                  <span class="spark s1">✦</span>
                  <span class="spark s2">✧</span>
                  <span class="spark s3">✦</span>
                  <div class="empty-polaroid">
                    <span class="empty-photo">
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path
                          d="M12 20s-7-4.6-7-9.2A4 4 0 0 1 12 8a4 4 0 0 1 7 2.8c0 4.6-7 9.2-7 9.2Z"
                        />
                      </svg>
                    </span>
                    <span class="empty-caption">your first memory</span>
                  </div>
                </div>
                <p class="empty-title">这里还空着呢</p>
                <p class="empty-sub">把第一段回忆夹进这本手账, 让时光有处可栖。</p>
                <button v-if="!browseUid" class="empty-cta" type="button" @click="openAdd">+ 记下第一段回忆</button>
              </template>
            </div>
          </div>
        </div>

        <!-- 右侧统计: 有数据后盖住背景图上的空状态占位 -->
        <div v-if="sourceEntries.length" class="stats-panel">
          <div class="stats-title">
            <svg class="ico" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M5 20V10M12 20V4M19 20v-7" />
            </svg>
            时光统计
          </div>
          <div class="stats-total">共 {{ sourceEntries.length }} 条记忆</div>
          <div v-for="(n, t) in stats" :key="t" class="stats-row">
            <span>{{ t }}</span>
            <span>{{ n }} 条</span>
          </div>
        </div>
      </div>
    </div>
    <!-- 写作/修改记忆的小弹窗: 按住标题栏可拖动 -->
    <div v-if="showDialog" class="dialog-mask" @click.self="closeDialog">
      <div class="dialog" :style="dialogDragStyle">
        <div class="dialog-head" @pointerdown="onDialogDragStart">
          <span class="dialog-title">{{ form.id ? '修改记忆' : '写一篇日记' }}</span>
          <button class="dialog-close" type="button" aria-label="关闭" @click="closeDialog">
            ×
          </button>
        </div>

        <!-- ★ 这一栏只有「内容、照片、视频、音频、所属空间、日期」。
             标题 / 类型 / 内容种类(日记·书籍·音乐) / 作者 / 自定义类型 已按需求全部删掉：
             标题改由服务端读正文用 AI 生成（见 server/index.js 的 generateTitle），
             所以这里连隐藏字段都不留 —— 保存时也不再提交 title。
             内容**必填**：没有正文，AI 就没东西可起名。 -->
        <!-- 内容排第一：它是唯一必填项，标题也是服务端读它生成的 -->
        <label class="field">
          <span class="field-label">内容 <i class="req">必填</i></span>
          <!-- 语音输入：录到的文字直接追加到正文末尾（不清空已写的内容） -->
          <div class="voice-box" :class="{ rec: voiceState === 'rec', busy: voiceState === 'busy' }">
            <textarea v-model="form.content" rows="3" placeholder="写下这段记忆..."></textarea>
            <button
              class="voice-btn"
              type="button"
              :disabled="voiceState === 'busy'"
              :title="voiceState === 'rec' ? '点击结束并转成文字' : '点击开始说话，说完再点一下'"
              @click.prevent="onVoiceClick"
            >
              <span v-if="voiceState === 'busy'" class="voice-spin" aria-hidden="true"></span>
              <span v-else class="voice-mic" aria-hidden="true">🎙</span>
              <span class="voice-txt">{{ voiceLabel }}</span>
              <span v-if="voiceState === 'rec'" class="voice-dot" aria-hidden="true"></span>
            </button>
          </div>
          <p v-if="voiceState === 'rec'" class="voice-hint">
            正在听… 还有 {{ VOICE_MAX_SEC - voiceSeconds }} 秒自动结束，说完点一下话筒即可
          </p>
        </label>

        <!-- ★ 2026-10-27 这里原来是个 <label>，害了个隐蔽的 bug：
             <label> 会把「点到自己内部非控件区域」的点击转发给它关联的第一个控件 ——
             也就是里面那个「🏝 新建岛屿」按钮。于是切到「已有岛屿」、在下拉里选一座岛之后，
             tab 又被这层转发顶回「新建岛屿」，保存时等于新建了一座空岛。
             这一项本来也不需要 label 关联（不是文本输入），改成 <div> 后彻底没有转发行为。 -->
        <div class="field">
          <span class="field-label">所属空间（保存后放入哪座岛屿）</span>
          <!-- 两步选岛: 先选「新建岛屿」还是「已有岛屿」; 选已有则列出「我的记忆空间」里已有的岛, 一座都没有时提示"暂时还没有" -->
          <div class="space-target">
            <div class="st-tabs">
              <button type="button" :class="{ on: spaceTarget.mode === 'new' }" @click="setTargetMode('new')">
                🏝 新建岛屿
              </button>
              <button
                type="button"
                :class="{ on: spaceTarget.mode === 'existing' }"
                @click="setTargetMode('existing')"
              >
                📚 已有岛屿
              </button>
            </div>
            <template v-if="spaceTarget.mode === 'new'">
              <input
                v-model="spaceTarget.newName"
                type="text"
                maxlength="24"
                :placeholder="`新岛屿名称（留空则默认为：我的第 ${mySpaces.length + 1} 座岛）`"
              />
            </template>
            <template v-else>
              <!-- ★ 自己画下拉（2026-10-27）：原生 <select> 的展开浮层在 Windows/Edge 上由系统绘制，
                   只认 background-color，选中项永远是系统灰底白字（截图里那条灰的），
                   改不出「和触发器同色系、再浅一档」的效果。所以改成自定义列表。 -->
              <div v-if="mySpaces.length" class="st-dd">
                <button
                  class="st-dd-trigger"
                  type="button"
                  :aria-expanded="stOpen"
                  @click.stop="stOpen = !stOpen"
                >
                  <span class="st-dd-cur">{{ curSpaceText }}</span>
                  <svg class="st-dd-chev" :class="{ up: stOpen }" viewBox="0 0 20 20" aria-hidden="true">
                    <path d="M5 8l5 5 5-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
                  </svg>
                </button>
                <transition name="dd-pop">
                  <ul v-if="stOpen" class="st-dd-list" role="listbox">
                    <li
                      v-for="s in mySpaces"
                      :key="s.id"
                      role="option"
                      :aria-selected="Number(s.id) === Number(spaceTarget.existingId)"
                      :class="{ on: Number(s.id) === Number(spaceTarget.existingId) }"
                      @click.stop="pickSpace(s)"
                    >
                      {{ s.name }}（{{ s.item_count || 0 }}/{{ ROOM_CAPACITY }} 条记忆{{
                        islandFull(s) ? ' · 已满' : ''
                      }}）
                    </li>
                  </ul>
                </transition>
              </div>
              <p v-else class="st-empty">暂时还没有岛屿，先新建一座吧 ✦</p>
            </template>
          </div>
        </div>
        <label class="field">
          <span class="field-label">日期</span>
          <input v-model="form.date" type="date" />
        </label>

        <!-- ★ 记忆胶囊（写给未来某天）：封存后这条记忆会从列表/房间/广场全部消失，
             等到选定那天自动出现。只影响新建，改已有记忆时不给这个选项。 -->
        <div v-if="!form.id" class="field cap-field">
          <span class="field-label">
            记忆胶囊
            <i class="opt">可选</i>
          </span>
          <div class="cap-chips">
            <button
              v-for="c in CAPSULE_CHIPS"
              :key="c.key"
              type="button"
              class="cap-chip"
              :class="{ on: capsuleChip === c.key }"
              @click="pickCapsule(c.key)"
            >
              {{ c.label }}
            </button>
          </div>
          <div v-if="capsuleChip === 'custom'" class="cap-date">
            <input v-model="capsuleDate" type="date" :min="capsuleMinDate" />
            <span>那天 00:00 开启</span>
          </div>
          <p class="cap-hint" :class="{ on: capsuleOn }">
            <template v-if="capsuleOn">
              ⏳ 将在 <b>{{ capsuleAtText }}</b> 开启。在那之前它不会出现在记忆列表、3D 房间和广场里，
              只有一颗封着的胶囊在你的记忆库里安静待着。
            </template>
            <template v-else>
              把这段记忆寄给未来的自己：选个日子，到那天它会自己出现 ✦
            </template>
          </p>
        </div>

        <!-- ★ 可见范围：按隐私设置「记忆可见性」走（2026-10-27）
             - 仅自己可见：不出现选择器，只提示一句；保存时 is_public 恒为 0
             - 创建时手动选择：出现两个选项，默认仍选「仅自己」，想公开才点第二个 -->
        <template v-if="!form.id">
          <div v-if="visMode === 'manual' && !capsuleOn" class="field">
            <span class="field-label">这条记忆谁能看见</span>
            <div class="vis-pick">
              <button
                class="vp-row"
                :class="{ on: !form.is_public }"
                type="button"
                @click="form.is_public = 0"
              >
                <i class="vp-dot"></i>
                <span class="vp-text">
                  <b>仅自己可见</b>
                  <span>只有你在记忆库里能看到这条</span>
                </span>
              </button>
              <button
                class="vp-row"
                :class="{ on: !!form.is_public }"
                type="button"
                @click="form.is_public = 1"
              >
                <i class="vp-dot"></i>
                <span class="vp-text">
                  <b>公开到拾光广场</b>
                  <span>其他人可以在广场看到并评论</span>
                </span>
              </button>
            </div>
          </div>
          <p v-if="capsuleOn" class="vis-note">
            ⏳ 胶囊封存期间只有你能看到；开启那天，可以在卡片上把它分享到拾光广场。
          </p>
          <p v-else class="vis-note">
            🔒 按隐私设置「仅自己可见」，这条记忆保存后只有你能看到；想公开可以在记忆卡片上点「分享到广场」。
          </p>
        </template>

        <!-- 媒体: 照片可多张(≤9), 视频/音频各限一个; 存入数据库(memory_media type 1/3/2) -->
        <div class="field">
          <span class="field-label">照片（可多上传, 最多9张）</span>
          <div class="photo-row">
            <span v-if="!form.photos.length" class="photo-empty">未添加照片</span>
            <span v-for="(p, i) in form.photos" :key="i" class="photo-thumb">
              <img class="photo-preview" :src="p" alt="" />
              <button class="thumb-x" type="button" aria-label="移除这张图片" @click="removePhoto(i)">×</button>
            </span>
            <label v-if="form.photos.length < 9" class="photo-pick">
              请添加与记忆有关的图片
              <input type="file" accept="image/*" multiple @change="onPhotos" />
            </label>
          </div>
        </div>

        <div class="field">
          <span class="field-label">视频（最多1个）</span>
          <div class="photo-row">
            <span class="audio-name">{{ form.videoName || '未添加视频' }}</span>
            <label v-if="!form.video" class="photo-pick">
              请添加与记忆有关的视频
              <input type="file" accept="video/mp4,video/webm,video/quicktime" @change="onVideo" />
            </label>
            <button v-if="form.video" class="photo-remove" type="button" @click="clearVideo">
              移除
            </button>
          </div>
        </div>

        <div class="field">
          <span class="field-label">音频（最多1个）</span>
          <div class="photo-row">
            <span class="audio-name">{{ form.audioName || '未添加音频' }}</span>
            <label v-if="!form.audio" class="photo-pick">
              请添加与记忆有关的音频
              <input type="file" accept="audio/*" @change="onAudio" />
            </label>
            <button v-if="form.audio" class="photo-remove" type="button" @click="clearAudio">
              移除
            </button>
          </div>
        </div>
        <!-- ★ 2026-10-27 用户要求「记忆库的添加数据学习广场那个版式」：
             媒体区下面拉一条淡虚线，再用一句 ✨ 交代这条记忆会存到哪座岛、公开与否
             （对应广场弹窗的 .sq-dialog-hint），放在按钮上方，不和上面的可见性选择抢注意力。 -->
        <p class="dlg-dest">
          ✨ 保存后会存进记忆库 <b>{{ destName }}</b
          >，{{ form.is_public ? '同时出现在拾光广场; 之后在两处改的是同一条内容。' : '只有你自己能看到。' }}
        </p>
        <!-- ★ 校验提示挪到按钮**上方**：手机上底部操作栏是 sticky 钉在弹窗底边的，
             提示留在下面会被顶出可视区，用户点了保存却看不到「差什么」。 -->
        <p v-if="saveHint" class="save-hint">{{ saveHint }}</p>
        <div class="dialog-actions">
          <button
            class="btn-cancel"
            type="button"
            :class="{ pressed: cancelPressed }"
            @pointerdown="cancelPressed = true"
            @pointerup="cancelPressed = false"
            @pointerleave="cancelPressed = false"
            @click="closeDialog"
          >
            取消
          </button>
          <!-- ★ 不再用 disabled 拦住"没填完"的情况：禁用的按钮点了没反应，用户不知道差什么。
               现在允许点，缺什么就用**另一种高亮**（红底下边框 + 抖动 + 一句说明）指出来。 -->
          <button
            class="btn-save"
            type="button"
            :class="{ warn: saveWarn, pressed: savePressed, busy: saving }"
            :disabled="saving"
            @pointerdown="savePressed = true"
            @pointerup="savePressed = false"
            @pointerleave="savePressed = false"
            @click="trySave"
          >
            {{ saving ? '保存中…' : '保存' }}
          </button>
        </div>
      </div>
    </div>

    <!-- 记忆胶囊面板：只列「还没开启」的，倒计时 + 提前拆封 -->
    <div v-if="showCapsulePanel" class="dialog-mask" @click.self="showCapsulePanel = false">
      <div class="dialog capsule-dialog">
        <div class="dialog-head">
          <span class="dialog-title">记忆胶囊</span>
          <button class="dialog-close" type="button" aria-label="关闭" @click="showCapsulePanel = false">
            ×
          </button>
        </div>
        <p class="cap-lead">
          写给未来某天的自己。到那天，它会自己出现在记忆库里 —— 现在先别看。
        </p>
        <ul v-if="capsules.length" class="cap-list">
          <li v-for="c in capsules" :key="c.id" class="cap-item">
            <span class="cap-item-ic" aria-hidden="true">⏳</span>
            <div class="cap-item-info">
              <b>{{ c.island_name || '一座岛' }}</b>
              <span>{{ fmtCapsuleAt(c.unlock_at) }} 开启 · 还有 {{ c.days_left }} 天</span>
            </div>
            <button class="cap-item-open" type="button" @click="openCapsuleNow(c)">提前拆</button>
          </li>
        </ul>
        <p v-else class="cap-empty">
          现在没有封着的胶囊。下次写日记时选「记忆胶囊」，就能把那段时光寄给未来的自己。
        </p>
      </div>
    </div>

    <!-- 问拾光：一句大白话问自己过去的事。
         之所以不是"更强的搜索框"，而是独立面板：搜索改关键词就能重来，
         而问话需要「问题 + 翻到哪几条 + 依据在哪」三件一起呈现，用户才敢信。 -->
    <div v-if="askOpen" class="dialog-mask" @click.self="closeAsk">
      <div class="dialog ask-dialog">
        <div class="dialog-head">
          <span class="dialog-title">✨ 问拾光</span>
          <button class="dialog-close" type="button" aria-label="关闭" @click="closeAsk">×</button>
        </div>
        <p class="ask-lead">
          不用想关键词，直接用大白话问我。我只按你日记里的原话答，没写过就说没翻到。
        </p>

        <div class="ask-row">
          <input
            v-model="askQ"
            class="ask-input"
            type="text"
            placeholder="比如：我第一次看海是什么时候？"
            :disabled="askLoading"
            @keyup.enter="doAsk"
          />
          <!-- 语音提问：说完直接问，比在手机上敲二十个字省事得多 -->
          <button
            class="ask-mic"
            :class="{ rec: askVoiceState === 'rec', busy: askVoiceState === 'busy' }"
            type="button"
            :disabled="askLoading || askVoiceState === 'busy'"
            :aria-label="askVoiceLabel"
            :title="askVoiceLabel"
            @click="onAskVoice"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <rect x="9" y="3" width="6" height="11" rx="3" />
              <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
            </svg>
            <i v-if="askVoiceState === 'rec'" class="ask-mic-sec">{{ askVoiceSeconds }}s</i>
          </button>
          <button class="ask-go" type="button" :disabled="askLoading || askQ.trim().length < 2" @click="doAsk">
            {{ askLoading ? '翻…' : '问' }}
          </button>
        </div>

        <!-- 示例问题：手把手教"这东西能干嘛"，比一句功能介绍有效得多 -->
        <div v-if="!askResult && !askLoading && !askErr" class="ask-samples">
          <button v-for="s in ASK_SAMPLES" :key="s" type="button" @click="askSample(s)">{{ s }}</button>
        </div>

        <div v-if="askLoading && !askStreamText" class="ask-loading">
          <i class="ask-dot" aria-hidden="true"></i>
          <i class="ask-dot" aria-hidden="true"></i>
          <i class="ask-dot" aria-hidden="true"></i>
          <span>{{ askSlow ? '第一次翻会慢一点，正在整理你的记忆索引…' : `在翻你的 ${store.entries.length} 条记忆…` }}</span>
        </div>

        <!-- 流式回答：字一段段冒出来，比盯着三个点等更像"有人在翻本子给你念" -->
        <div v-if="askStreamText && askLoading" class="ask-result ask-live">
          <p class="ask-text">
            {{ askStreamText }}<i class="ask-caret" aria-hidden="true"></i>
          </p>
        </div>

        <p v-if="askErr" class="ask-err">
          {{ askErr }}
          <!-- 隐私开关导致的失败不能只报错：用户得知道去哪儿打开它 -->
          <button v-if="/隐私设置/.test(askErr)" class="ask-priv" type="button" @click="goPrivacy">
            去隐私设置 →
          </button>
        </p>

        <div v-if="askResult" class="ask-result">
          <p class="ask-text">{{ askResult.answer }}</p>
          <p class="ask-meta">
            翻过 {{ askResult.scanned }} 条
            <template v-if="askResult.ai"> · 由 AI 依据下述原文作答</template>
            <template v-else-if="askResult.degraded === 'nokey'"> · AI 未配置，先给你候选</template>
            <template v-else-if="askResult.degraded === 'locked'"> · 封存的内容不会提前读</template>
            <template v-if="askTurn > 1"> · 第 {{ askTurn }} 问（可以接着追问）</template>
          </p>
          <!-- 引用原文：让"AI 有没有瞎说"一眼可查，点开就是那条记忆。
               每张卡右上角的 × 是「别拿这条当依据」：删掉之后追问不会再带上它。 -->
          <div v-if="askShownSources.length" class="ask-sources">
            <div v-for="s in askShownSources" :key="s.id" class="ask-src">
              <button class="ask-src-main" type="button" @click="openAskSource(s)">
                <b>{{ s.title }}</b>
                <i>{{ s.date }} · {{ s.space_name }}</i>
                <span v-if="s.snippet">{{ s.snippet }}</span>
              </button>
              <button class="ask-src-x" type="button" title="这条不作为依据" @click="dropAskSource(s)">×</button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 记忆星座：一年 12 个月各一团星，星点连线成星座，点星看那天的记忆。
         纯前端渲染（数据就是已加载的列表），不额外打接口。 -->
    <div
      v-if="showSky"
      class="sky-mask mask-full"
      @pointerdown.self="skyMaskDown = true"
      @pointerup.self="onSkyMaskUp"
      @wheel="skyWheel"
    >
      <div class="sky" :class="{ lab: skyIsLab }">
        <div class="sky-head">
          <div class="sky-head-txt">
            <p class="sky-title">✦ 记忆星座</p>
            <p class="sky-sub">
              {{ skyYear }} 年 · {{ skyStars }} 颗星 · {{ skyMonthCount }} 个月亮
            </p>
          </div>
          <!-- ★ 星空里的 AI 入口。星空如果只是一张漂亮的图，用户看完就走；
               它得当场回答"AI 在这儿能替我做什么" —— 点开是一张动作清单，
               每一行都真的能跑（不是三个装饰按钮）。 -->
          <button
            class="sky-ai-btn"
            :class="{ on: skyAiOpen }"
            type="button"
            :aria-expanded="skyAiOpen"
            @click="toggleSkyAi"
          >
            <b aria-hidden="true">✦</b><span>AI</span><span class="t-long">星导</span>
          </button>
          <!-- 全年星图：一眼看这一年 12 个星座各落了多少星，点一格就进那个月 -->
          <button
            class="sky-mode"
            :class="{ on: skyOverview }"
            type="button"
            :aria-pressed="skyOverview"
            @click="skyOverview = !skyOverview; skyHover = null"
          >
            {{ skyOverview ? '单月' : '全年' }}
          </button>
          <div v-if="skyYears.length > 1" class="sky-years">
            <button
              v-for="y in skyYears"
              :key="y"
              class="sky-year"
              :class="{ on: y === skyYear }"
              type="button"
              @click="skyYear = y"
            >
              {{ y }}
            </button>
          </div>
          <button class="sky-x" type="button" aria-label="关闭" @click="closeSky">×</button>
        </div>

        <div class="sky-body">
          <!-- 全年星图：12 个星座同屏缩略。单月视图回答"这个月有什么"，
               它回答"这一年是怎么过来的"——空的那几个月，比有星的那几个月更说明问题 -->
          <div v-if="skyOverview" class="sky-ov">
            <button
              v-for="c in skyMonths"
              :key="'ov' + c.m"
              class="ov-cell"
              :class="{ empty: !c.stars.length, now: c.m === skyMonth }"
              type="button"
              :title="`${c.m} 月 · ${c.name} · ${c.stars.length} 颗星`"
              @click="skyPick(c.m)"
            >
              <span class="ov-m">{{ c.m }}<i>月</i></span>
              <svg class="ov-svg" viewBox="0 0 100 62" aria-hidden="true">
                <polyline
                  v-for="(r, i) in c.rails"
                  :key="'ovr' + i"
                  :points="r"
                  :style="{ opacity: (0.3 + 0.6 * c.power).toFixed(2) }"
                />
                <circle
                  v-for="(s, i) in c.stars"
                  :key="'ovs' + i"
                  :cx="s.x"
                  :cy="s.y"
                  :r="s.hero ? 2.6 : 1.5"
                  :class="{ hero: s.hero }"
                  :style="{ opacity: +(0.55 + (s.hero ? 0.45 : 0.28)).toFixed(2) }"
                />
              </svg>
              <span class="ov-b">{{ c.name }}</span>
              <span class="ov-n">{{ c.stars.length ? `${c.stars.length} 颗` : '空' }}</span>
            </button>
          </div>

          <div v-else class="sky-main">
          <div class="sky-col">
          <!-- 月份条：12 个月各一页，有星的月份点更亮 -->
          <div class="sky-months" role="tablist" aria-label="月份">
            <button
              v-for="c in skyMonths"
              :key="c.m"
              class="sky-mbtn"
              :class="{ on: c.m === skyMonth, has: !!c.stars.length }"
              type="button"
              role="tab"
              :aria-selected="c.m === skyMonth"
              :title="`${c.m} 月 · ${c.name} · ${c.stars.length} 颗星`"
              @click="skyGo(c.m)"
            >
              {{ c.m }}
            </button>
          </div>

          <div
            class="sky-stage"
            :class="{ 'lab-mode': skyIsLab }"
            :style="{ '--px': skyPar.x, '--py': skyPar.y }"
            @pointermove="skyParallax"
            @pointerleave="skyParReset"
            @pointercancel="skyParReset"
          >
            <div class="sky-zodiac">
              <span class="sky-glyph" aria-hidden="true">{{ skyCell.sym }}</span>
              <span class="sky-zname">{{ skyCell.m }} 月 · {{ skyCell.name }}</span>
              <span v-if="skyIsLab" class="sky-zchip">三维星图</span>
            </div>

            <!-- ★ 三维粒子星图：12 个月共用同一套舞台（原先是 12 月专用，
                 其余月份走 SVG）。星座骨架由 labLines 穿星而成，
                 换月时 linesSig 变化会整场重建。
                 星体上不写字、没有流星，文字只在右侧清单和底部信息条。 -->
            <LabSky
              v-if="skyIsLab && !labFail"
              :items="skyCell.stars"
              :lines="labLines"
              :zname="skyCell.name"
              :month="skyCell.m"
              :selected-id="labPickId"
              :hover-id="labHoverId"
              :low="skyLabLow"
              @pick="labPickIt"
              @hover="labHoverId = $event"
              @open="labOpenIt"
              @hold="labHoldIt"
              @fail="labFail = true"
            />

            <!-- ★ 长按一颗星 → 它自己说一句话（AI 星语）。
                 定位就是按下那一刻那颗星的屏幕坐标，所以卡片浮在星正上方，
                 下面用一根细线连回去；只有「翻开这条」能点，其余部分不拦鼠标，
                 否则拖拽转星座会被这张卡挡住。 -->
            <div
              v-if="starSay"
              class="star-say"
              :style="{
                left: `${starSay.x}px`,
                top: `${starSay.y}px`,
                '--ss-tail': `${starSay.tail}px`,
              }"
            >
              <p class="ss-title">{{ starSay.title || '这颗星' }}</p>
              <p v-if="starSay.text" class="ss-text">{{ starSay.text }}</p>
              <p v-else-if="starSay.err" class="ss-text ss-dim">
                {{ starSay.local || '这条记忆没有留下正文' }}
              </p>
              <p v-else class="ss-text ss-dim">
                <span class="ss-dots" aria-hidden="true"><b></b><b></b><b></b></span>
                它在回想…
              </p>
              <button class="ss-open" type="button" @click="starSayOpen">翻开这条</button>
            </div>

            <svg
              v-if="!skyIsLab || labFail"
              class="sky-svg"
              viewBox="0 0 100 62"
              preserveAspectRatio="xMidYMid meet"
              :style="{ transform: `perspective(1100px) rotateX(${skyTilt.rx}deg) rotateY(${skyTilt.ry}deg)` }"
              :aria-label="`${skyCell.m} 月 ${skyCell.name}，${skyCell.stars.length} 颗星`"
            >
              <defs>
                <!-- 星的光晕：中心暖白，向外化成一圈琥珀色雾 -->
                <radialGradient id="skyGlow" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stop-color="#fff4d2" stop-opacity="0.9" />
                  <stop offset="38%" stop-color="#ffd88f" stop-opacity="0.3" />
                  <stop offset="100%" stop-color="#ffc978" stop-opacity="0" />
                </radialGradient>
                <!-- 银河带：一条斜着铺过去的淡雾带，比 skyMist 更薄更宽，
                     让深底有"方向"，不然整块背景是平的 -->
                <radialGradient id="skyBand" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stop-color="#e8dcc8" stop-opacity="0.055" />
                  <stop offset="45%" stop-color="#bdb4e0" stop-opacity="0.042" />
                  <stop offset="100%" stop-color="#8f7ad0" stop-opacity="0" />
                </radialGradient>
                <!-- 银河雾：让深底不死黑，把暖米色接回来（跟项目整体同一个暖调） -->
                <radialGradient id="skyMist" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stop-color="#ffd79a" stop-opacity="0.075" />
                  <stop offset="60%" stop-color="#dcc0d8" stop-opacity="0.04" />
                  <stop offset="100%" stop-color="#8f7ad0" stop-opacity="0" />
                </radialGradient>
                <!-- 流星拖尾：尾巴全透明，头才是亮的（主线亮度压着，别比星点扎眼） -->
                <linearGradient id="skyMet" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stop-color="#fff8e2" stop-opacity="0" />
                  <stop offset="70%" stop-color="#ffe4a3" stop-opacity="0.62" />
                  <stop offset="100%" stop-color="#fffdf4" stop-opacity="1" />
                </linearGradient>
              </defs>

              <!-- ★ 三层深度：远的（银河/星云）动得少，近的（星座/记忆星）动得多。
                   视差是"身处星空"最要紧的一笔 —— 一张会呼吸的图仍然只是图，
                   跟着你动的才是空间。 -->
              <g class="sky-depth" style="--k: 0.34" aria-hidden="true">
                <g class="sky-galaxy">
                  <ellipse cx="50" cy="44" rx="66" ry="7" fill="url(#skyBand)" transform="rotate(-15 50 44)" />
                  <ellipse cx="50" cy="44" rx="42" ry="3.4" fill="url(#skyBand)" transform="rotate(-15 50 44)" />
                </g>
                <ellipse cx="50" cy="38" rx="48" ry="27" fill="url(#skyMist)" class="sky-mist" />
              </g>

              <!-- 流星：压在整张图最底下（连暗星都在它上面），是背景氛围，
                   绝不能盖在记忆星点前面抢注意力 -->
              <g class="sky-depth" style="--k: 0.52">
              <g class="sky-meteors" aria-hidden="true">
                <g
                  v-for="(m, i) in skyMeteors"
                  :key="'met' + i"
                  class="sky-meteor"
                  :style="{
                    animationDuration: `${m.dur}s`,
                    animationDelay: `${m.delay}s`,
                    '--fx': `${m.fx}px`,
                    '--fy': `${m.fy}px`,
                    '--w': m.w,
                  }"
                >
                  <line :x1="m.x" :y1="m.y" :x2="m.x + m.ux * m.len" :y2="m.y + m.uy * m.len" />
                  <!-- 流星核：只有一根渐变线看着像"斜着的杠"，加个亮核才像流星 -->
                  <circle
                    :cx="m.x + m.ux * m.len"
                    :cy="m.y + m.uy * m.len"
                    :r="+(m.w * 1.4).toFixed(2)"
                    class="sky-met-core"
                  />
                </g>
              </g>
              </g>

              <!-- 背景暗星：只是底噪，不参与点击 → 用户不会把装饰当成自己的记忆 -->
              <g class="sky-depth" style="--k: 0.86">
              <g class="sky-dust" aria-hidden="true">
                <template v-for="(d, i) in skyDust" :key="'dust' + i">
                  <path
                    v-if="d.d"
                    :d="d.d"
                    class="dust-star"
                    :class="{ tw: d.tw }"
                    :style="{
                      '--o': d.o,
                      fill: d.c,
                      opacity: d.o,
                      animationDuration: `${d.dur}s`,
                      animationDelay: `${d.delay}s`,
                    }"
                  />
                  <circle
                    v-else
                    :cx="d.x"
                    :cy="d.y"
                    :r="d.r"
                    :class="{ tw: d.tw }"
                    :style="{
                      '--o': d.o,
                      fill: d.c,
                      opacity: d.o,
                      animationDuration: `${d.dur}s`,
                      animationDelay: `${d.delay}s`,
                    }"
                  />
                </template>
              </g>
              <!-- 浮尘：少量、慢慢上飘，纯氛围 -->
              <g class="sky-particles" aria-hidden="true">
                <circle
                  v-for="(p, i) in skyParticles"
                  :key="'pt' + i"
                  :cx="p.x"
                  :cy="p.y"
                  :r="p.r"
                  :style="{
                    opacity: p.o,
                    animationDuration: `${p.dur}s`,
                    animationDelay: `${p.delay}s`,
                    '--dy': `${p.dy}px`,
                  }"
                />
              </g>
              </g>

              <!-- 轨道：三圈倾斜椭圆 + 环上小星。它是"星系"而不是"线稿"的关键 ——
                   椭圆的透视就是 3D，不需要真的三维场景 -->
              <g class="sky-depth" style="--k: 1.18" aria-hidden="true">
                <g class="sky-orbits" :style="{ '--pw': skyCell.power || 0 }">
                  <template v-for="(o, i) in skyCell.orbits" :key="'orb' + i">
                    <ellipse
                      :cx="skyCell.cx"
                      :cy="skyCell.cy"
                      :rx="o.rx"
                      :ry="o.ry"
                      :transform="`rotate(-14 ${skyCell.cx} ${skyCell.cy})`"
                      class="ring"
                      :style="{ opacity: o.o }"
                    />
                    <!-- 环上一小段亮弧在走：轨道是"在转"的，不是画上去的圈 -->
                    <ellipse
                      :cx="skyCell.cx"
                      :cy="skyCell.cy"
                      :rx="o.rx"
                      :ry="o.ry"
                      :transform="`rotate(-14 ${skyCell.cx} ${skyCell.cy})`"
                      class="arc"
                      :style="{
                        opacity: +(o.o * 1.7).toFixed(2),
                        animationDuration: `${34 + i * 11}s`,
                        animationDelay: `${-i * 7}s`,
                        '--per': +(2 * Math.PI * Math.sqrt((o.rx * o.rx + o.ry * o.ry) / 2)).toFixed(1),
                      }"
                    />
                  </template>
                  <circle
                    v-for="(d, i) in skyCell.orbitDots"
                    :key="'od' + i"
                    :cx="d.x"
                    :cy="d.y"
                    :r="d.r"
                    :style="{ opacity: d.o }"
                  />
                </g>
              </g>

              <!-- 星座骨架先画好：虚线是"这两颗是一组"的示意，永远在；
                   写进这个月的记忆才在上面点成亮星 -->
              <g class="sky-depth" style="--k: 1.55">
              <polyline
                v-for="(r, i) in skyCell.rails"
                :key="'rail' + i"
                :points="r"
                class="sky-rail"
                :class="{ dim: !skyCell.stars.length }"
                :style="{ opacity: (0.48 + 0.52 * skyCell.power).toFixed(2) }"
              />
              <!-- 骨架主星位：真正星图上那几颗"本来就在那儿"的星，暗但看得见 -->
              <g class="sky-anchors" aria-hidden="true">
                <path v-for="(a, i) in skyCell.anchors" :key="'an' + i" :d="a.d" />
              </g>

              <g
                v-for="s in skyCell.stars"
                :key="s.id"
                class="sky-star"
                :class="{ hero: s.hero, hot: skyHover === s }"
                :style="{ animationDelay: `${s.inDelay}s` }"
                @mouseenter="skyHover = s"
                @mouseleave="skyHover = null"
                @click="openSkyStar(s)"
              >
                <!-- 光晕跟着星一起呼吸；手机上不覆盖它，尺寸随 s.r 走 -->
                <circle
                  :cx="s.x"
                  :cy="s.y"
                  class="sky-halo"
                  :style="{
                    r: +(s.r * (s.hero ? 4.2 : 2.2)).toFixed(2),
                    '--a': s.alpha,
                    animationDuration: `${s.twd}s`,
                    animationDelay: `${-s.tw}s`,
                  }"
                />
                <!-- 亮星给一道十字星芒：这是"星空感"最关键的一笔，
                     只有圆点的话再亮也像 LED，不像星 -->
                <circle
                  v-if="s.hero"
                  :cx="s.x"
                  :cy="s.y"
                  :r="+(s.r * 7).toFixed(2)"
                  class="sky-hero-haze"
                />
                <path
                  v-if="s.flare"
                  :d="s.flare"
                  class="sky-flare"
                  :style="{ animationDuration: `${s.fwd}s`, animationDelay: `${-s.tw}s` }"
                />
                <path
                  :d="s.d"
                  class="sky-dot"
                  :style="{
                    '--a': s.alpha,
                    animationDuration: `${s.twd}s`,
                    animationDelay: `${-s.tw}s`,
                  }"
                />
                <!-- 透明热区：星点本身只有 1~2px，手机上直接点根本点不中
                     （手机上再用 CSS 的 r 属性放大一圈，见断点里的 .sky-hit） -->
                <!-- 48 小时内写的：一圈扩散出去的光环 —— "刚点亮的那颗"看得见 -->
                <circle
                  v-if="s.fresh"
                  :cx="s.x"
                  :cy="s.y"
                  :r="+(s.r * 2.4).toFixed(2)"
                  class="sky-fresh"
                />
                <circle :cx="s.x" :cy="s.y" :r="s.r + 8" class="sky-hit" />
                <text
                  v-if="s.label || (skyHover === s && s.hoverLabel)"
                  class="sky-label"
                  :class="s.label ? `t${s.labelTier}` : 't1'"
                  :x="s.lx"
                  :y="s.ly"
                  :text-anchor="s.lanchor"
                >
                  {{ s.label || s.hoverLabel }}
                </text>
              </g>
              </g>
            </svg>

            <div v-if="!skyCell.stars.length" class="sky-void">
              <p>这个月还没有星星</p>
              <button class="sky-void-act" type="button" @click="skyWrite">写一条，点亮一颗</button>
            </div>

            <button class="sky-nav prev" type="button" aria-label="上个月" @click="skyStep(-1)">‹</button>
            <button class="sky-nav next" type="button" aria-label="下个月" @click="skyStep(1)">›</button>
          </div>
          </div>

          <!-- ★ 右侧记忆栏：星空是"这个月长什么样"，这一栏是"这个月都是什么"。
               两边必须能互相指认：鼠标划过一行，星空里那颗星就亮起来并露出名字；
               点一行就翻开那条记忆。没有这一栏，星空再美也只是个装饰。 -->
          <aside
            v-if="skyRows.length"
            class="sky-side"
            :class="{ 'ai-dim': skyAiOpen }"
            aria-label="这个月的记忆"
          >
            <div class="side-head">
              <span>本月的记忆</span>
              <em>{{ skyCell.stars.length }} 条</em>
            </div>
            <div class="side-list">
              <button
                v-for="s in skyRows"
                :key="'row' + s.id"
                class="side-row"
                :class="{ hot: skyIsLab ? String(labHoverId) === String(s.id) : skyHover === s, hero: s.hero, on: skyIsLab && String(labPickId) === String(s.id) }"
                type="button"
                :data-id="s.id"
                @mouseenter="labHoverRow(s)"
                @mouseleave="labLeaveRow"
                @focus="labHoverRow(s)"
                @blur="labLeaveRow"
                @click="labClickRow(s)"
              >
                <i class="side-dot" aria-hidden="true" />
                <span class="side-t">{{ s.title || '无题' }}</span>
                <span class="side-m">{{ s.md }} · {{ s.len }} 字</span>
              </button>
            </div>
          </aside>
          </div>
        </div>

        <div class="sky-foot">
          <template v-if="skyOverview">
            <span>{{ skyYear }} 年 · 12 个星座里共 {{ skyStars }} 颗星 · 点亮了 {{ skyMonthCount }} 个月</span>
            <em class="sky-keys">点一格进那个月</em>
          </template>
          <template v-else-if="skyIsLab && labPick && !labFail">
            <b>{{ labPick.title || '无题' }}</b>
            <span>{{ labPick.ymd }} · {{ labPick.len }} 字 · 星座第 {{ labPickOrbit }} 颗 / 共 {{ skyCell.stars.length }} 颗</span>
            <em class="sky-keys">再点一次打开</em>
          </template>
          <template v-else-if="skyHover">
            <b>{{ skyHover.title || '无题' }}</b>
            <span>{{ skyHover.ymd }} · {{ skyHover.snippet }}</span>
          </template>
          <template v-else>
            <span>{{ skyFoot }}</span>
            <em class="sky-keys">← → 翻月</em>
          </template>
          <!-- ★ 星空如果只有"看"，AI 就永远藏在右上角一个小按钮里。
               底部这一句常驻（不看当前有没有选中星），第一次进来就能看见
               "这里能让 AI 干活"。 -->
          <button v-if="!skyAiOpen" class="sky-ai-nudge" type="button" @click="toggleSkyAi">
            ✦ 让 AI 读读这个月
          </button>
        </div>

        <!-- ✦ AI 星导：站在某个月的星图前，"AI 能替我做点什么"必须有答案 -->
        <div v-if="skyAiOpen" class="sky-ai" role="dialog" aria-label="AI 星导">
          <div class="ai-head">
            <span>✦ AI 星导</span>
            <button class="ai-x" type="button" aria-label="收起" @click="skyAiOpen = false">×</button>
          </div>

          <div v-if="skyAiBusy" class="ai-busy">
            <span class="ss-dots" aria-hidden="true"><b></b><b></b><b></b></span>
            拾光在翻这个月…
          </div>

          <template v-else-if="skyAiRes">
            <template v-if="skyAiRes.enough === false">
              <p class="ai-lead">
                {{ skyAiRes.ym.replace('-', ' 年 ') }} 月只有 {{ skyAiRes.count }} 条，攒到
                {{ skyAiRes.need }} 条才读得出一个"月"。
              </p>
              <button class="ai-more" type="button" @click="skyAiRes = null">看看还能做什么</button>
            </template>
            <template v-else>
              <p class="ai-title">{{ skyAiRes.title }}</p>
              <p class="ai-text">{{ skyAiRes.text }}</p>
              <button v-if="skyAiRes.pick" class="ai-pick" type="button" @click="skyAiGoPick">
                <i>最该回看的一颗</i>
                <b>{{ skyAiRes.pick.title || '无题' }}</b>
                <span>{{ skyAiRes.pick.date }}<template v-if="skyAiRes.pick.snippet"> · {{ skyAiRes.pick.snippet }}</template></span>
              </button>
              <div class="ai-foot">
                <span>
                  {{ skyAiRes.ai ? '✨ AI 读的' : '规则版（未开 AI 或无密钥）' }} ·
                  {{ skyAiRes.count }} 条 / {{ skyAiRes.days }} 天
                </span>
                <button type="button" @click="skyAiRes = null">换一个</button>
              </div>
            </template>
          </template>

          <template v-else>
            <p v-if="skyAiErr" class="ai-err">{{ skyAiErr }}</p>
            <p class="ai-lead">
              站在{{ skyOverview ? ` ${skyYear} 年的星图前` : ` ${skyCell.m} 月的星图上` }}，可以让拾光：
            </p>
            <button class="ai-act" type="button" @click="readMonth">
              <b>读这个月</b>
              <span>把本月 {{ skyCell.stars.length }} 条拢成一段话，并指出最该回看的那一颗</span>
            </button>
            <button class="ai-act" type="button" @click="skyAiAskMonth">
              <b>问这个月</b>
              <span>用一句大白话问，答案带着原文依据，能点开核对</span>
            </button>
            <button class="ai-act" type="button" @click="skyAiWeekly">
              <b>{{ skyAiWeekLabel }}</b>
              <span>{{ skyAiWeekHint }}</span>
            </button>
            <p class="ai-tip">
              还有两件事不用点按钮：<b>长按</b>任意一颗星，它会用一句话说自己是谁；
              <b>点开</b>一条记忆，照片能让 AI 看过后写一句描述（之后搜得到）。
            </p>
          </template>
        </div>
      </div>
    </div>

    <!-- 本周回顾：最近七天写下的一堆单条，拢成一段「这周我在过什么日子」 -->
    <div v-if="weeklyOpen" class="dialog-mask weekly-mask" @click.self="closeWeekly">
      <div class="dialog weekly-dialog">
        <div class="dialog-head">
          <span class="dialog-title">{{ weeklyScope ? '这个月的回顾' : '本周回顾' }}</span>
          <button class="dialog-close" type="button" aria-label="关闭" @click="closeWeekly">x</button>
        </div>
        <div v-if="weeklyLoading" class="weekly-loading">
          <i class="ask-dot" aria-hidden="true"></i>
          <i class="ask-dot" aria-hidden="true"></i>
          <i class="ask-dot" aria-hidden="true"></i>
          <span>{{ weeklyScope ? '把这个月的日记拢一拢…' : '把这七天的日记拢一拢…' }}</span>
        </div>
        <template v-else-if="weeklyErr">
          <p class="weekly-empty">{{ weeklyErr }}</p>
          <button class="weekly-retry" type="button" @click="loadWeekly">再试一次</button>
        </template>
        <template v-else-if="weekly && !weekly.enough">
          <p class="weekly-empty">
            {{ weekly.span === 'month' ? '这个月' : '这七天' }}你写了 {{ weekly.count }} 条，攒到
            {{ weekly.need }} 条就能看回顾了。
          </p>
          <p class="weekly-empty-sub">回顾不是统计报表 —— 太少的一天，拢起来也没什么可看的。</p>
        </template>
        <template v-else-if="weekly">
          <p class="weekly-kicker">
            {{ weekly.count }} 条 · {{ weekly.islands }} 座岛 · {{ weekly.days }} 天
            <span v-if="weekly.ai" class="weekly-ai">✨ AI 拢的</span>
          </p>
          <p class="weekly-title">{{ weekly.title }}</p>
          <p class="weekly-text">{{ weekly.text }}</p>
          <div v-if="weekly.highlights.length" class="weekly-hl">
            <p class="weekly-hl-head">值得回看</p>
            <button
              v-for="h in weekly.highlights"
              :key="h.id"
              class="weekly-hl-card"
              type="button"
              @click="openWeeklyItem(h)"
            >
              <b>{{ h.title }}</b>
              <i>{{ h.date }}</i>
              <span v-if="h.snippet">{{ h.snippet }}</span>
            </button>
          </div>
        </template>
      </div>
    </div>

    <!-- 记忆详情弹窗 -->
    <div v-if="detailEntry" class="dialog-mask" @click.self="detailEntry = null">
      <div class="dialog detail-dialog">
        <div class="dialog-head">
          <span class="dialog-title">{{ detailEntry.title }}</span>
          <button class="dialog-close" type="button" aria-label="关闭" @click="detailEntry = null">x</button>
        </div>
        <div class="detail-meta">
          <span>{{ detailEntry.island || detailEntry.space }}</span>
          <span>{{ detailEntry.date }}</span>
        </div>
        <div v-if="detailPhotos.length" class="detail-photo detail-photo-scroll">
          <img v-for="(p, i) in detailPhotos" :key="i" :src="p" alt="" loading="lazy" decoding="async" />
        </div>
        <!-- 照片的「AI 视角」：AI 看过之后写一句画面描述。它的意义不只是好看 ——
             这句话会进检索索引，「那次在海边拍的照片」才搜得到、问得着。
             老记忆不批量补（一张图一次调用，别偷偷花钱），进详情点一下就有了。 -->
        <div v-if="detailPhotos.length && !browseUid" class="detail-note-wrap">
          <p v-if="detailEntry.photoNote" class="detail-note">
            <span class="dn-ic" aria-hidden="true">✨</span>{{ detailEntry.photoNote }}
          </p>
          <button v-else class="detail-note-btn" type="button" :disabled="photoBusy" @click="askPhotoNote">
            {{ photoBusy ? '正在看这张照片…' : '✨ 让拾光看看这张照片（看完就能被搜到）' }}
          </button>
        </div>
        <!-- AI 产出：封面图 / AI 视频。与用户自己传的照片分开展示，并注明来源 -->
        <div v-if="detailEntry.aiCover || detailEntry.aiVideo" class="detail-ai">
          <p class="detail-ai-head">✨ AI 生成</p>
          <img v-if="detailEntry.aiCover" :src="assetSrc(detailEntry.aiCover)" alt="AI 封面" />
          <video v-if="detailEntry.aiVideo" :src="assetSrc(detailEntry.aiVideo)" controls playsinline preload="metadata"></video>
        </div>
        <!-- 正文分段渲染：从「问拾光」引用点进来时，把问题里出现的词高亮出来，
             让人一眼看到"AI 是拿这句话答的"。没有高亮时就是单段原文，与以前显示一致。 -->
        <div class="detail-content">
          <template v-for="(seg, i) in detailSegs" :key="i">
            <mark v-if="seg.hi" class="hl">{{ seg.t }}</mark>
            <template v-else>{{ seg.t }}</template>
          </template>
        </div>
        <!-- 生成公开分享链接：拿到链接的人不用登录也能看这一条，
             出现在的「我的 → 隐私设置 → 分享管理」里，可随时取消。 -->
        <div v-if="!browseUid" class="detail-acts">
          <button
            class="detail-share"
            type="button"
            :disabled="shareBusy"
            @click="makeShareLink(detailEntry)"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M10 13a5 5 0 0 0 7 0l2-2a5 5 0 0 0-7-7l-1 1" />
              <path d="M14 11a5 5 0 0 0-7 0l-2 2a5 5 0 0 0 7 7l1-1" />
            </svg>
            {{ shareBusy ? '正在生成…' : '生成分享链接' }}
          </button>
        </div>
      </div>
    </div>

    <!-- 分享链接弹层：链接可复制，关闭后还能在分享管理里再拿 -->
    <div v-if="shareLink" class="sl-mask" @click.self="shareLink = ''">
      <div class="sl-card">
        <p class="sl-title">分享链接已生成</p>
        <p class="sl-sub">把链接发给朋友，对方不用登录就能看到这一条</p>
        <input
          class="sl-input"
          :value="shareLink"
          readonly
          @focus="$event.target.select()"
          @click="$event.target.select()"
        />
        <div class="sl-acts">
          <button class="sl-btn" type="button" @click="shareLink = ''">关闭</button>
          <button class="sl-btn primary" type="button" @click="copyShareLink">复制链接</button>
        </div>
        <p class="sl-tip">随时可在「我的 → 隐私设置 → 分享管理」里取消或删除</p>
      </div>
    </div>

    <!-- 删除记忆二次确认（★ 2026-10-29，对应验证报告 FIND-03）：
         原来点「删除」立刻调接口，只弹一个「已删除」提示，误触就没了（不可恢复）。
         同一产品里「删除小岛 / 删除反馈 / 删除所有数据」都有确认，这里补齐并保持一致。 -->
    <div v-if="delTarget" class="sl-mask" @click.self="delTarget = null">
      <div class="sl-card">
        <p class="sl-title">删除这条记忆？</p>
        <p class="sl-sub">
          「{{ delTarget.title || '未命名记忆' }}」删除后无法恢复，附带的照片、音频也会一起删掉。
        </p>
        <div class="sl-acts">
          <button class="sl-btn" type="button" @click="delTarget = null">取消</button>
          <button class="sl-btn danger" type="button" :disabled="deleting" @click="doRemove">
            {{ deleting ? '删除中…' : '确认删除' }}
          </button>
        </div>
      </div>
    </div>

    <!-- 粉丝名单: 只有本人能打开(他人视角服务端不返回名单) -->
    <div v-if="showFans" class="fans-mask" @click.self="showFans = false">
      <div class="fans-card">
        <div class="fans-head">
          <span class="fans-title">谁关注我</span>
          <button class="fans-close" type="button" aria-label="关闭" @click="showFans = false">×</button>
        </div>
        <p class="fans-sub">共 {{ fansCount }} 位朋友把你的日子悄悄收进了口袋</p>
        <div class="fans-list">
          <p v-if="fansLoading" class="fans-empty">正在翻看名单…</p>
          <p v-else-if="!fansList.length" class="fans-empty">
            还没有人关注你，把一条回忆分享到广场，就会有人看见你
          </p>
          <div v-for="f in fansList" :key="f.user_id" class="fans-row">
            <span class="fans-ava" :style="fansAvaStyle(f.name)">{{ (f.name || '匿')[0] }}</span>
            <span class="fans-name">{{ f.name }}</span>
            <i v-if="f.followed" class="fans-mutual">互相关注</i>
            <div class="fans-ops">
              <button class="fans-dm" type="button" @click="openDm(f)">
                私信<i v-if="f.unread" class="fans-dm-dot">{{ f.unread }}</i>
              </button>
              <button class="fans-visit" type="button" @click="visitFan(f)">记忆空间</button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 私信面板: 从粉丝名单点进来, 是一对一对话(历史 + 输入框) -->
    <div v-if="dmTo" class="dm-mask" @click.self="closeDm">
      <div class="dm-card">
        <div class="dm-head">
          <span class="dm-ava" :style="fansAvaStyle(dmTo.name)">{{ (dmTo.name || '匿')[0] }}</span>
          <div class="dm-meta">
            <b>{{ dmTo.name }}</b>
            <span>{{ dmTo.followed ? '你们互相关注' : 'TA 关注了你' }}</span>
          </div>
          <button class="dm-close" type="button" aria-label="关闭" @click="closeDm">×</button>
        </div>

        <div ref="dmBodyRef" class="dm-thread">
          <p v-if="dmLoading" class="dm-hint">正在打开对话…</p>
          <p v-else-if="!dmThread.length" class="dm-hint">还没有聊过，先说句话吧</p>
          <div
            v-for="m in dmThread"
            :key="m.id"
            class="dm-bubble"
            :class="{ mine: m.sender_id === myUid }"
          >
            <p>{{ m.content }}</p>
            <time>{{ fmtDmTime(m.created_at) }}</time>
          </div>
        </div>

        <div class="dm-compose">
          <textarea
            v-model="dmText"
            class="dm-input"
            rows="2"
            :maxlength="DM_MAX_LEN"
            placeholder="写一段温柔的私信…"
            @keydown.enter.exact.prevent="sendDm"
          ></textarea>
          <button class="dm-send" type="button" :disabled="!dmText.trim() || dmSending" @click="sendDm">
            {{ dmSending ? '发送中…' : '发送' }}
          </button>
        </div>
        <p v-if="dmText.length" class="dm-count" :class="{ over: dmText.length >= DM_MAX_LEN }">
          {{ dmText.length }}/{{ DM_MAX_LEN }}
        </p>
      </div>
    </div>

    <!-- 岛屿已满：请选择其他岛屿或新建一座 -->
    <div v-if="overflowIsland" class="dialog-mask" @click.self="overflowIsland = null">
      <div class="dialog ai-dialog">
        <div class="dialog-head">
          <span class="dialog-title">这座岛屿已经满了</span>
          <button class="dialog-close" type="button" aria-label="关闭" @click="overflowIsland = null">×</button>
        </div>
        <p class="ai-lead">
          「{{ overflowIsland.name }}」已有 {{ overflowIsland.count }} 条记忆，达到了每座岛
          {{ ROOM_CAPACITY }} 条的上限（每条记忆会变成房间里的一件 3D 物品）。
        </p>
        <p class="ai-sub">请选择其他岛屿，或新建一座岛屿来安放这条记忆。</p>
        <div class="dialog-actions">
          <button class="btn-cancel" type="button" @click="overflowPickOther">选择其他岛屿</button>
          <button class="btn-save" type="button" @click="overflowPickNew">新建岛屿</button>
        </div>
      </div>
    </div>

    <!-- 保存后的 AI 增强选项（可多选；无论管理员开没开权限都要弹，
         没开通的项也列出来，勾选时提示无权限、确认时跳过） -->
    <div v-if="aiAssist" class="dialog-mask" @click.self="!aiBusy && (aiAssist = null)">
      <div class="dialog ai-dialog">
        <div class="dialog-head">
          <span class="dialog-title">还要为这条记忆加点什么？</span>
          <button class="dialog-close" type="button" aria-label="关闭" :disabled="aiBusy" @click="aiAssist = null">×</button>
        </div>
        <p class="ai-lead">{{ aiLead }}</p>
        <ul class="ai-opts">
          <li>
            <label class="ai-opt" :class="{ off: !aiPerm.image }">
              <input
                v-model="aiAssist.image"
                type="checkbox"
                :disabled="aiBusy || !aiPerm.image"
                @change="onAiOptChange('image')"
              />
              <span class="ai-opt-text">
                <b>AI 生成封面图片</b>
                <i>为这条记忆画一张插图（约 10 秒）</i>
                <em v-if="!aiPerm.image" class="ai-opt-off">管理员未开启这项权限</em>
              </span>
            </label>
          </li>
          <li>
            <label class="ai-opt" :class="{ off: !aiPerm.video }">
              <input
                v-model="aiAssist.video"
                type="checkbox"
                :disabled="aiBusy || !aiPerm.video"
                @change="onAiOptChange('video')"
              />
              <span class="ai-opt-text">
                <b>AI 生成视频</b>
                <i>把记忆变成一小段流动的画面（约 1~2 分钟）</i>
                <em v-if="!aiPerm.video" class="ai-opt-off">管理员未开启这项权限</em>
              </span>
            </label>
          </li>
          <li>
            <label class="ai-opt" :class="{ off: !aiPerm.reply }">
              <input
                v-model="aiAssist.polish"
                type="checkbox"
                :disabled="aiBusy || !aiPerm.reply"
                @change="onAiOptChange('polish')"
              />
              <span class="ai-opt-text">
                <b>润色文字</b>
                <i>把正文润色得更通顺、更有画面感，保留原意</i>
                <em v-if="!aiPerm.reply" class="ai-opt-off">管理员未开启这项权限</em>
              </span>
            </label>
          </li>
        </ul>
        <div class="dialog-actions">
          <button class="btn-cancel" type="button" :disabled="aiBusy" @click="aiAssist = null">暂不需要</button>
          <!-- ★ 一个都没勾就不给点（2026-10-27 用户要求）：默认三项全不选，
               直接点"开始生成"什么也不会发生，按钮必须先置灰。 -->
          <button
            class="btn-save"
            type="button"
            :disabled="aiBusy || !aiAnyPicked"
            :title="aiAnyPicked ? '' : '先勾选至少一项 AI 能力'"
            @click="runAiAssist"
          >
            {{ aiBusy ? '处理中…' : '开始生成' }}
          </button>
        </div>
      </div>
    </div>

    <!-- 通用操作提示：右上角小胶囊浮层。
         ★ 原来是顶部通栏的蓝色横幅（#3d6bd8 铺满整条），视觉压迫感很强，
           用户反馈要清掉 —— 改成不抢视线的小胶囊。 -->
    <Transition name="mem-toast">
      <div v-if="tipText" class="mem-toast">{{ tipText }}</div>
    </Transition>

    <!-- AI 生成进度卡：图片 / 视频 / 润色各自显示
         「开始生成 → 生成中 → 生成完成」（失败则显示失败）。
         弹窗关掉后这张卡仍然留着，视频是分钟级任务，用户能看到它跑完。 -->
    <Transition name="mem-toast">
      <div v-if="aiTasks.length" class="ai-progress">
        <p class="ap-head">
          <span class="ap-title">AI 正在处理「{{ aiTaskTitle }}」</span>
          <button
            v-if="!aiRunning"
            class="ap-close"
            type="button"
            title="收起"
            @click="aiTasks = []"
          >
            ×
          </button>
        </p>
        <ul class="ap-list">
          <li v-for="t in aiTasks" :key="t.key" class="ap-item" :class="'is-' + t.state">
            <span class="ap-dot" aria-hidden="true"></span>
            <span class="ap-label">{{ t.label }}</span>
            <span class="ap-state">{{ aiStateText(t) }}</span>
            <em v-if="t.state === 'fail' && t.err" class="ap-err">{{ t.err }}</em>
          </li>
        </ul>
      </div>
    </Transition>

    <!-- 进出星空的那一段：坐火箭上太空 / 回家。
         整块是 fixed 全屏、盖在星空之上（z-index 96），放最后就不用跟别的浮层抢层级。 -->
    <Transition name="ride">
      <RocketRide v-if="rideMode" :mode="rideMode" :quick="rideQuick" @done="onRideDone" />
    </Transition>
  </div>
</template>

<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue'
import { useRoute, useRouter, onBeforeRouteLeave } from 'vue-router'
import { useMemoriesStore, TIME_OPTIONS } from '@/stores/memories'
import { useCloudAuthStore } from '@/stores/cloudAuth'
import { useGuideStore } from '@/stores/guide'
import { shareLinkOf } from '@/sharecode'
import { copyText } from '@/utils/clipboard'
import { cloudApi, callStream } from '@/api/cloud'
import { useDebouncedRef, throttleSubmit } from '@/composables/useRateLimit'
import { ISLAND_OPTIONS } from '@/data/islands'
import { generateMemoryCover, getLastCoverError, isPermissionDenied } from '@/api/aiCover'
import { chatWithDeepSeek, refreshAiStatus, aiPermInfo, imageReady } from '@/api/deepseek'
import { useVoiceInput, VOICE_MAX_SEC } from '@/composables/useVoiceInput'
import IdleThought from './idleThought.vue'
import LabSky from './labSky.vue'
// 进出星空的那段动画：只是个 SVG/CSS 的过场，不含 three，不需要懒加载
import RocketRide from './rocketRide.vue'
import { useSpacePrefsStore } from '@/stores/spacePrefs'

const store = useMemoriesStore()
const auth = useCloudAuthStore()
const guide = useGuideStore()
const route = useRoute()
const router = useRouter()

// 浏览他人公开记忆模式: 路由带 uid 时只展示该用户的公开内容(只读)
const browseUid = computed(() => route.query.uid || '')
const browseName = ref('')
const browseEntries = ref([])

function mapPublic(r) {
  const media = Array.isArray(r.media) ? r.media : []
  const photo = media.find((m) => m.type === 1)
  return {
    id: r.id,
    title: r.title,
    date: r.entry_date || '',
    space: r.space_name || '',
    type: r.type || '其他',
    content: r.content || '',
    photo: photo?.url || '',
    audio: '',
    audioName: '',
    is_public: true,
    created_at: r.created_at,
  }
}

async function loadBrowse() {
  browseEntries.value = []
  try {
    const rows = await cloudApi.listUserPublic({ user_id: browseUid.value })
    browseEntries.value = (rows || []).map(mapPublic)
    if (!browseName.value) browseName.value = rows?.[0]?.author_nickname || 'TA'
  } catch (e) {
    browseEntries.value = []
    tip(e.message || '加载公开记忆失败')
  }
}

function exitBrowse() {
  router.push({ name: 'memory' })
}

// 串门：只读浏览页 → 进对方 3D 房间（按人进 TA 公开最多的一座岛，后端自己挑）
function visitBrowseRoom() {
  if (!browseUid.value) return
  router.push({ name: 'roomVisit', params: { target: 'u' + browseUid.value } })
}

// 数据源: 浏览模式用他人公开条目, 否则用自己的记忆库
const sourceEntries = computed(() => (browseUid.value ? browseEntries.value : store.entries))

// 「分享到广场」首次提示：只在"这个账号一条公开记忆都没有"时出现一次。
// 关掉这件事记在 localStorage（纯教学提示，不影响任何数据），
// 真正分享过一条之后 neverShared 变 false，提示自己就没了。
const SHARE_TIP_KEY = 'tp:share-tip-seen'
const shareTipClosed = ref(false)
try {
  shareTipClosed.value = localStorage.getItem(SHARE_TIP_KEY) === '1'
} catch {}

const neverShared = computed(() => !sourceEntries.value.some((e) => e.is_public))
const showShareTip = computed(
  () =>
    !browseUid.value &&
    !shareTipClosed.value &&
    neverShared.value &&
    sourceEntries.value.length > 0,
)

function dismissShareTip() {
  shareTipClosed.value = true
  try {
    localStorage.setItem(SHARE_TIP_KEY, '1')
  } catch {}
}


// 操作提示横幅
const tipText = ref('')
let tipTimer = null
function tip(text) {
  tipText.value = text
  clearTimeout(tipTimer)
  tipTimer = setTimeout(() => {
    tipText.value = ''
  }, 2200)
}

// ---- 粉丝: 自己能看到具体名单, 看别人只看到数量 ----
const fansCount = ref(0)
const fansList = ref([])
const fansLoading = ref(false)
const showFans = ref(false)

async function loadFansCount() {
  try {
    // browseUid 为空 = 看自己; 服务端只在「自己就是被关注者」时才返回名单
    const data = await cloudApi.listFollowers({ user_id: browseUid.value || 0 })
    fansCount.value = data?.count || 0
    fansList.value = data?.list || []
  } catch {
    // 未登录/网络异常时静默: 粉丝数不是本页主内容, 不该拖垮记忆库
    fansCount.value = 0
    fansList.value = []
  }
}

async function openFans() {
  // 别人主页上的粉丝数只给数字, 名单不公开(服务端同样只给数量)
  if (browseUid.value) {
    tip(`${browseName.value || 'TA'} 有 ${fansCount.value} 位粉丝，粉丝名单不公开`)
    return
  }
  showFans.value = true
  fansLoading.value = true
  try {
    await loadFansCount()
  } finally {
    fansLoading.value = false
  }
}

// 昵称首字哈希出色相, 与广场/作者卡同一套配色逻辑
function fansAvaStyle(name) {
  const hue = ((name || '匿').charCodeAt(0) * 7) % 360
  return { background: `linear-gradient(135deg, hsl(${hue} 80% 78%), hsl(${(hue + 40) % 360} 70% 66%))` }
}

// 名单里点某人 -> 进入对方的公开记忆库(只读)
function visitFan(f) {
  showFans.value = false
  router.push({ name: 'memory', query: { uid: f.user_id, uname: f.name || '' } })
}

// ---- 私信: 与关注自己的人一对一对话 ----
// 复用既有 pm/* 接口: 打开时按 user_id 拉这段对话, 发完就地追加气泡(服务端回传 id/时间)
const DM_MAX_LEN = 500
const myUid = computed(() => auth.user?.id || 0)
const dmTo = ref(null)
const dmThread = ref([])
const dmText = ref('')
const dmLoading = ref(false)
const dmSending = ref(false)
const dmBodyRef = ref(null)

function fmtDmTime(ts) {
  if (!ts) return ''
  const d = new Date(ts)
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

function scrollDmToBottom() {
  // 等 DOM 更新完再滚, 否则新气泡还没进布局
  requestAnimationFrame(() => {
    const el = dmBodyRef.value
    if (el) el.scrollTop = el.scrollHeight
  })
}

async function openDm(f) {
  if (!auth.isLogin) {
    auth.openAuth()
    tip('登录后才能发私信')
    return
  }
  dmTo.value = { user_id: f.user_id, name: f.name || 'TA', followed: !!f.followed }
  dmThread.value = []
  dmText.value = ''
  dmLoading.value = true
  try {
    const list = await cloudApi.listPm({ user_id: f.user_id })
    dmThread.value = list || []
    // 打开了就是看过了: 顺手把 TA 发来的消息标为已读, 名单里的红点也要跟着消
    if (f.unread) {
      cloudApi.markPmRead({ user_id: f.user_id }).catch(() => {})
      f.unread = 0
    }
    scrollDmToBottom()
  } catch (e) {
    tip(e.message || '打开对话失败')
  } finally {
    dmLoading.value = false
  }
}

function closeDm() {
  dmTo.value = null
  dmThread.value = []
  dmText.value = ''
}

async function sendDm() {
  const text = dmText.value.trim()
  if (!text || !dmTo.value || dmSending.value) return
  if (text.length > DM_MAX_LEN) {
    tip(`私信不能超过 ${DM_MAX_LEN} 个字`)
    return
  }
  dmSending.value = true
  try {
    const res = await cloudApi.sendPm({ receiver_id: dmTo.value.user_id, content: text })
    dmThread.value.push({
      id: res?.id || `local-${Date.now()}`,
      sender_id: myUid.value,
      receiver_id: dmTo.value.user_id,
      content: text,
      created_at: res?.created_at || Date.now(),
      is_read: 0,
    })
    dmText.value = ''
    scrollDmToBottom()
    tip(`已给 ${dmTo.value.name} 发送私信`)
  } catch (e) {
    tip(e.message || '发送失败')
  } finally {
    dmSending.value = false
  }
}

// 记忆库数据来自服务器: 每个用户一份, 登录后加载; 浏览模式则拉取他人公开记忆
// ---- 那年今日 / 年度回顾 ----
// 每天进记忆库只提醒一次：这是「回顾」不是待办，每切一次页面就弹一遍会很烦。
// 按「账号 + 日期」记在 localStorage —— 同一浏览器换账号也各算各的，第二天自然重新出现。
// 没有往年记忆时退化成一句「这一年你写了 N 条」，所以新账号也有东西可看。
const otd = ref(null)
function otdDayKey() {
  const d = new Date()
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`
}
function otdMuteKey() {
  return `tp:otd:${auth.user?.id || 0}:${otdDayKey()}`
}
async function loadOnThisDay() {
  try {
    if (localStorage.getItem(otdMuteKey())) return
  } catch {}
  try {
    const data = await cloudApi.onThisDay()
    // 往年没有、今年也一条没写：什么都不用说，别用空卡片打扰
    if (!data || (!(data.items || []).length && !data.yearCount)) return
    otd.value = data
  } catch {
    // 回顾是锦上添花，接口失败就当没有这一块
  }
}
const otdTitle = computed(() => {
  const y = otd.value?.yearsAgo || 0
  return y <= 1 ? '一年前的今天' : `${y} 年前的今天`
})
const otdSnippet = computed(() => {
  const it = (otd.value?.items || [])[0]
  if (!it) return ''
  const s = String(it.content || '').replace(/\s+/g, ' ').trim()
  return s.length > 72 ? s.slice(0, 72) + '…' : s
})
const otdLite = computed(() => {
  const y = otd.value
  if (!y) return ''
  if (!y.yearCount) return '今年还没有留下什么，写一条就从今天开始'
  // 「允许 AI 生成阶段性总结」关掉时只说事实条数，不加任何总结性措辞
  return y.summaryOn
    ? `这一年你写下了 ${y.yearCount} 条记忆，都在慢慢攒成一座小岛`
    : `这一年你写下了 ${y.yearCount} 条记忆`
})
function openOtd() {
  const it = (otd.value?.items || [])[0]
  if (!it) return
  // 复用自己的详情弹窗：这条记忆可能属于别的空间，不在当前列表里，
  // 造一个同样形状的对象交给它渲染即可（封面走 AI 封面那一格）。
  detailEntry.value = {
    id: it.id,
    title: it.title || '那年今天',
    content: it.content || '',
    island: it.island_name || '记忆',
    date: it.ymd,
    aiCover: it.ai_cover || '',
    is_public: 0,
    photos: [],
  }
  dismissOtd()
}
function dismissOtd() {
  otd.value = null
  try {
    localStorage.setItem(otdMuteKey(), '1')
  } catch {}
}

// ---------------- 记忆胶囊 ----------------
// 未开启的胶囊只在胶囊列表里露个倒计时，正文/标题一律不下载（服务端就不给）。
const capsules = computed(() => store.capsules || [])
const showCapsulePanel = ref(false)

// 写作弹窗里的快捷选项：off=不封存；m1/m6/y1=相对今天；custom=自己挑日子
const CAPSULE_CHIPS = [
  { key: 'off', label: '不封存' },
  { key: 'm1', label: '1 个月后' },
  { key: 'm3', label: '3 个月后' },
  { key: 'y1', label: '1 年后' },
  { key: 'custom', label: '挑个日子' },
]
const capsuleChip = ref('off')
const capsuleDate = ref('')
const capsuleOn = computed(() => capsuleChip.value !== 'off')

const pad2n = (n) => String(n).padStart(2, '0')
function ymdOf(ts) {
  const d = new Date(ts)
  return `${d.getFullYear()}-${pad2n(d.getMonth() + 1)}-${pad2n(d.getDate())}`
}
// 自定义日期最早选到明天（今天开启没有意义，也很像 bug）
const capsuleMinDate = computed(() => ymdOf(Date.now() + 24 * 3600 * 1000))

// 当前选择对应的开启时刻（Unix 毫秒）；未选胶囊返回 0
function capsuleUnlockAt() {
  const now = Date.now()
  switch (capsuleChip.value) {
    case 'm1':
      return now + 30 * 86400000
    case 'm3':
      return now + 90 * 86400000
    case 'y1':
      return now + 365 * 86400000
    case 'custom': {
      if (!capsuleDate.value) return 0
      // 用户挑的是"那一天"，统一在东八区 00:00 开启（和记忆库里的日期口径一致）
      const ms = new Date(`${capsuleDate.value}T00:00:00+08:00`).getTime()
      return Number.isFinite(ms) && ms > now ? ms : 0
    }
    default:
      return 0
  }
}
const capsuleAtText = computed(() => {
  const ts = capsuleUnlockAt()
  if (!ts) return '待选日期'
  const d = new Date(ts)
  return `${ymdOf(ts)} ${pad2n(d.getHours())}:${pad2n(d.getMinutes())}`
})
function pickCapsule(key) {
  capsuleChip.value = key
  if (key === 'off') {
    capsuleDate.value = ''
    return
  }
  // 胶囊在开启前不能公开（服务端也会强制压掉），这里顺手把可见性拨回「仅自己」
  form.value.is_public = 0
  if (key === 'custom' && !capsuleDate.value) {
    // 默认给一个月后的那天，省得用户从当前月份一路翻
    capsuleDate.value = ymdOf(Date.now() + 30 * 86400000)
  }
}
function fmtCapsuleAt(ts) {
  const t = Number(ts) || 0
  if (!t) return ''
  return ymdOf(t)
}
// 胶囊开启后的三天内，卡片上给一个「刚开启」的标记
function justOpened(e) {
  const t = Number(e?.unlockAt) || 0
  if (!t) return false
  const dt = Date.now() - t
  return dt >= 0 && dt < 3 * 86400000
}
async function openCapsuleNow(c) {
  const days = c?.days_left || 1
  if (!window.confirm(`提前拆开这颗胶囊？它本来还要等 ${days} 天才开启，拆开后就是普通记忆了。`)) return
  try {
    await store.openCapsule(c.id)
    tip('胶囊已经拆开了，就排在记忆库最前面 ✦')
  } catch (e) {
    tip(e.message || '拆开失败，稍后再试')
  }
}

// 页面一直开着、正好跨过某颗胶囊的开启时刻：到点自动把列表刷出来，
// 不然用户得手动刷新才能看到"它自己出现了"（服务端到点即可见，只是前端没重新取）。
let capTimer = 0
function scheduleCapsuleUnlock() {
  clearTimeout(capTimer)
  const now = Date.now()
  const next = (store.capsules || []).reduce((m, c) => {
    const t = Number(c.unlock_at) || 0
    return t > now && (!m || t < m) ? t : m
  }, 0)
  if (!next) return
  // 最多两小时后重新算一次（设备休眠/改系统时间都会让长定时器失准）
  const wait = Math.min(Math.max(next - now + 3000, 5000), 2 * 3600 * 1000)
  capTimer = setTimeout(async () => {
    const before = (store.capsules || []).length
    await store.loadCapsules()
    if ((store.capsules || []).length < before) {
      await store.load(true).catch(() => {})
      tip('有一封信到时间啦，已经放进记忆库里 ✦')
    }
    scheduleCapsuleUnlock()
  }, wait)
}
watch(() => capsules.value.length, () => scheduleCapsuleUnlock())

// ---------------- 记忆星座 ----------------
// 不做后端：数据就是已经加载好的列表。一个月一页，12 个月各对应一个守护星座。
// ★ 形状是固定的（星座轮廓），星数是活的（这个月写了多少条就有多少颗）：
//   条数少时星落在这个星座最亮的几颗锚点上，条数一多就沿连线加密 —— 越写越稠密；
//   删掉一条，那颗星当场消失，剩下的重新匀开。所以"数据量"是看得见的。
const showSky = ref(false)
// ★★ 进出星空的过场（用户要的"坐火箭上太空 / 坐火箭回家"）。
//    '' = 没有过场；'launch' 点火升空，'return' 降落回家。
//    过场是盖在星空之上的全屏一层（z-index 96），跑完才真正挂/卸 showSky ——
//    所以打开时人是从地面"飞"进星空的，关闭时是"落"回地面再看到记忆页。
const rideMode = ref('')
// 低动效偏好下走"快版"（1.2s / 1.4s），而不是干脆不播 ——
// 这段过场是用户点名要的，"点了没反应"比"动得快"更像故障。
const rideQuick = ref(false)
function startRide(mode) {
  rideQuick.value =
    spacePrefs.motion === '低' ||
    (typeof window !== 'undefined' &&
      !!window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  rideMode.value = mode
}
function onRideDone() {
  if (rideMode.value === 'return') {
    // 先卸星空，再让过场淡出：记忆页在下面等着，不会闪黑
    showSky.value = false
  }
  rideMode.value = ''
}
// ★ 只有"按下和抬起都在遮罩上"才关弹层。
//   原来用 @click.self：拖星座时手指/鼠标从星图滑出去再松开，
//   click 会落到两者的共同祖先（遮罩）上，弹层当场被关掉 —— 看着像"一滑就退出去了"。
const skyMaskDown = ref(false)
function closeSky() {
  if (!showSky.value || rideMode.value) return
  // 星语卡是浮在星空上的，过场一开始就该收掉（它没有自己的关闭按钮）
  starSayClose()
  startRide('return')
}
function onSkyMaskUp() {
  if (skyMaskDown.value) closeSky()
  skyMaskDown.value = false
}
// ★ 星图里"拖出画布"不该等于"退出"：用户反馈过两次，一转星座就滑回欢迎页。
//   Chrome/Edge 会把**没被消耗掉的横向滚轮**（触控板双指横滑）判成历史后退，
//   而这串滚轮落在画布外时没有任何人 preventDefault。所以弹层自己吞掉横向滚轮：
//   纵向照旧留给面板滚动，右侧记忆栏是可横滑列表，也不拦。
function skyWheel(e) {
  if (!showSky.value) return
  if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return
  const t = e.target
  if (t && t.closest && t.closest('.side-list')) return
  e.preventDefault()
}
// ★ 兜底：真让后退手势穿过来了，也要把人留在星空里（不然整页回到欢迎页）。
//   这是最后一道防线 —— 前面已经被 wheel / touch-action / overscroll 拦了三层。
onBeforeRouteLeave(() => {
  if (!showSky.value) return true
  // 后退已经把地址栏改了：先拨回当前路由，否则地址和画面会对不上
  if (typeof history !== 'undefined') history.pushState(history.state, '', route.fullPath)
  return false
})
// ★ 弹层打开时给 <html> 挂 sky-lock：Chrome/Edge 会把"双指横滑"判成历史导航，
//   在星图上拖星座一划就退回欢迎页（用户反馈"一不小心滑动就到欢迎页"）。
//   overscroll-behavior 必须写在根元素上才拦得住这个手势。
watch(showSky, (v) => {
  if (typeof document === 'undefined') return
  document.documentElement.classList.toggle('sky-lock', !!v)
  // 关掉星空时那张「星语」卡必须一起收：它是浮在星空上的，没有自己的关闭按钮
  if (!v && typeof starSayClose === 'function') starSayClose()
})
onUnmounted(() => {
  if (typeof document !== 'undefined') document.documentElement.classList.remove('sky-lock')
})
// ★ 必须是 shallowRef：`ref(obj)` 会把对象包成 reactive 代理，
//   于是 `skyHover === s`（模板里 v-for 的原始对象）永远为 false ——
//   列表划过、星星高亮全都不亮，而且一点报错都没有（坑了一整轮）。
const skyHover = shallowRef(null)
const skyYear = ref(0)
const skyMonth = ref(1)
// 手机上画布窄：标签字号要放大到 3 单位才看得清，于是"能标几个、写几个字"
// 都要另算一套。放在这里而不是用 CSS 硬顶，是为了让宽度估算跟实际渲染一致
// （估算不准，标签就会横着跑出画布）。
const skyNarrow = ref(false)
function syncSkyNarrow() {
  skyNarrow.value = typeof window !== 'undefined' && window.innerWidth <= 480
}

// 全年星图：12 个星座同屏。一眼能看出"这一年星星落在哪几个月、哪几个月是空的"——
// 单月视图再美，也回答不了"我这一年过得均匀吗"。
const skyOverview = ref(false)
// 视差：指针在画布上移动时，各层按"深度"反向轻移（远的动得少、近的动得多）。
// 这是"身处星空"最关键的一点 —— 一张会呼吸的图仍然是图，会跟着你动的才是空间。
const skyPar = ref({ x: 0, y: 0 })
let skyParRaf = 0
let skyParLast = { x: 0, y: 0 }
function skyParallax(e) {
  const el = e.currentTarget
  if (!el?.getBoundingClientRect) return
  const r = el.getBoundingClientRect()
  if (!r.width || !r.height) return
  const nx = ((e.clientX - r.left) / r.width) * 2 - 1
  const ny = ((e.clientY - r.top) / r.height) * 2 - 1
  // 手指拖的时候幅度收一半：手挡住了下半屏，晃太狠会晕
  const amp = e.pointerType === 'touch' ? 0.55 : 1
  skyParLast = {
    x: +(Math.max(-1, Math.min(1, nx)) * amp).toFixed(3),
    y: +(Math.max(-1, Math.min(1, ny)) * amp).toFixed(3),
  }
  // 合到一帧里更新：pointermove 一秒能来上百次，每次都触发整块模板 diff 太浪费
  if (skyParRaf) return
  skyParRaf = requestAnimationFrame(() => {
    skyParRaf = 0
    skyPar.value = skyParLast
  })
}
function skyParReset() {
  skyPar.value = { x: 0, y: 0 }
}
// 3D 俯仰：整片星空跟着指针轻微转一个角度（±3° / ±4°）。
// ★ 不做真 three.js 的三维场景：星座形状是 2D 锚点，改真 3D 等于把 12 个
//   星座全部重画成三维坐标，手机 GPU 还要多扛一个 WebGL 上下文。
//   矢量图形转 3° 依然锐利，得到的是"平面在空间里"的错觉 —— 这才是要的。
const skyTilt = computed(() => ({
  rx: (-skyPar.value.y * 3).toFixed(2),
  ry: (skyPar.value.x * 4).toFixed(2),
}))
// 键盘：← → 翻月，Esc 先退全年视图、再关星空（桌面端翻 12 个月不用一直点圆点）
function skyKeydown(e) {
  if (!showSky.value) return
  if (detailEntry.value || weeklyOpen.value || askOpen.value) return
  const t = e.target
  if (t && /^(INPUT|TEXTAREA)$/.test(t.tagName)) return
  if (e.key === 'ArrowLeft') {
    e.preventDefault()
    skyStep(-1)
  } else if (e.key === 'ArrowRight') {
    e.preventDefault()
    skyStep(1)
  } else if (e.key === 'Escape') {
    e.preventDefault()
    if (skyOverview.value) skyOverview.value = false
    else closeSky()
  }
}

// 12 个月的守护星座。坐标是 0~100 × 0~62 的归一化锚点，按真实星图的连线画的。
// ★ 每个星座是**多段线**（不是一条折线）：真实的星座几乎都有分叉 ——
//   天蝎的钳子、射手的壶嘴、金牛的牛角…… 只画一根折线，出来就是"连点成线"，
//   看着不像星图，像小孩子的折线画。
const ZODIAC = [
  // 摩羯：风筝形身体 + 右侧垂下的尾巴
  { m: 1, name: '摩羯座', sym: '♑', lines: [
    [[16, 40], [30, 34], [24, 21], [16, 40]],
    [[28, 34], [40, 26], [52, 20], [62, 24], [70, 34], [66, 42]],
  ] },
  // 水瓶：起伏的水波纹 + 右下的小壶
  { m: 2, name: '水瓶座', sym: '♒', lines: [
    [[10, 24], [20, 30], [28, 24], [38, 30], [46, 24]],
    [[20, 30], [17, 40], [24, 45]],
    [[44, 28], [54, 36], [62, 32], [63, 44], [54, 46], [46, 41], [44, 28]],
  ] },
  // 双鱼：一条长链从左上斜下，末端收成一个 V（两条鱼被绳系在一起）
  { m: 3, name: '双鱼座', sym: '♓', lines: [
    [[8, 24], [18, 32], [30, 38], [42, 44], [52, 50]],
    [[52, 50], [62, 44], [70, 48], [78, 54], [86, 52]],
    [[78, 54], [72, 58], [64, 56]],
    [[18, 32], [14, 22], [20, 16]],
  ] },
  // 白羊：弯钩形的头 + 一个下垂的小三角
  { m: 4, name: '白羊座', sym: '♈', lines: [
    [[12, 32], [19, 26], [27, 21], [36, 19], [43, 23]],
    [[27, 21], [25, 31], [31, 36], [39, 34], [43, 28]],
    [[43, 23], [50, 28], [56, 35]],
  ] },
  // 金牛：V 形牛角 + 向右甩的尾巴
  { m: 5, name: '金牛座', sym: '♉', lines: [
    [[28, 46], [32, 34], [40, 22], [46, 18]],
    [[46, 18], [54, 24], [58, 34], [56, 44]],
    [[56, 44], [64, 48], [74, 44], [84, 36]],
  ] },
  // 双子：两根并行的身子 + 顶上的两颗头
  { m: 6, name: '双子座', sym: '♊', lines: [
    [[24, 54], [27, 42], [28, 30], [32, 18]],
    [[32, 18], [27, 12]],
    [[32, 18], [40, 16], [43, 24]],
    [[43, 24], [47, 32], [50, 42], [49, 54]],
    [[43, 24], [52, 26]],
    [[40, 16], [48, 12], [50, 20]],
  ] },
  // 巨蟹：一根脊 + 下摆的倒 V
  { m: 7, name: '巨蟹座', sym: '♋', lines: [
    [[30, 16], [34, 26], [40, 34], [46, 42]],
    [[46, 42], [54, 46], [62, 42]],
    [[34, 26], [26, 30], [22, 38]],
  ] },
  // 狮子：镰刀形的头 + 三角身子
  { m: 8, name: '狮子座', sym: '♌', lines: [
    [[18, 14], [26, 22], [30, 32], [28, 42], [22, 38], [18, 28]],
    [[30, 32], [40, 30], [50, 36], [50, 48], [40, 52], [30, 42]],
  ] },
  // 处女：一个大 Y，下面再挑出一只手
  { m: 9, name: '处女座', sym: '♍', lines: [
    [[20, 16], [28, 26], [38, 34], [46, 40]],
    [[46, 40], [56, 32], [64, 22], [70, 14]],
    [[46, 40], [50, 50], [58, 56]],
  ] },
  // 天秤：横梁 + 两侧垂下的秤盘
  { m: 10, name: '天秤座', sym: '♎', lines: [
    [[16, 34], [28, 28], [40, 26], [52, 28], [64, 32]],
    [[40, 26], [46, 36], [54, 40], [62, 34]],
    [[28, 28], [24, 38], [30, 44]],
  ] },
  // 天蝎：长脊 + 上翘的毒钩 + 一只钳子
  { m: 11, name: '天蝎座', sym: '♏', lines: [
    [[16, 22], [24, 28], [34, 34], [44, 38], [52, 36]],
    [[52, 36], [58, 42], [56, 50], [62, 56], [72, 54]],
    [[24, 28], [22, 18], [28, 14]],
    [[44, 38], [46, 46]],
  ] },
  // 射手：12 月专用，一条"弓 + 箭"的弧形星链
  // ★ 其他月份仍是拟合骨架；12 月这张是手绘的，因为旧骨架在 3D 舞台里
  //   缩成一根竖条（宽高比 42:32 再被透视一压就没形了）。重绘后整体斜向
  //   展开、宽高比 2.5，恒星的弧长分布天然铺满画幅。
  //   弧长（≈106 单位）决定恒星间距，改动这里等于改 3D 里的布星节奏。
  { m: 12, name: '射手座', sym: '♐', lines: [
    // ★★ 一条星座星链（用户："恒星应该跟随对应的星座线，现在感觉像随机生成的"）：
    //   恒星就长在这条折线的节点之间，3D 里画的线也只用这条折线（星是它的顶点）——
    //   看不到没有星的线，也看不到不在线上的星。
    //   形状 = 一张弓 + 一支箭：13 个点排在一条二次贝塞尔上，弓腹比两端连线
    //   低 8.7 个单位（拉满画幅的弧，不是一根斜直线），左上弓梢到右上箭尖一气呵成。
    //   ★ 点是等参取的：曲率均匀，即使只有 5 颗星（用其中 5 个节点）也看得出是弧。
    //   ★ 弧长决定恒星间距：改点等于改布星节奏。
    [
      [3.5, 47.5], // 左弓梢
      [12.0, 46.8],
      [20.5, 45.6],
      [28.8, 44.0],
      [37.0, 41.9],
      [45.1, 39.4],
      [53.1, 36.5], // 弓腹（最低点）
      [61.0, 33.1],
      [68.8, 29.3],
      [76.5, 25.0],
      [84.1, 20.3],
      [91.6, 15.1],
      [99.0, 9.5], // 箭尖
    ],
  ] },
]

function yearOf(ts) {
  return new Date(Number(ts) || Date.now()).getFullYear()
}

// 每个星座按自己的外接矩形缩放到 8~92 × 6~56：
// 天秤很扁、双子很方，不归一化的话前者缩在中间一小坨，后者顶天立地，
// 翻页时大小忽大忽小。取景之后每一页都撑满画布，看起来才是一套的。
// 多段线一起取景：外接矩形按"所有段的点"算，再逐段映射。
function fitZodiac(lines, maxW = 50, maxH = 36) {
  const all = lines.flat()
  const xs = all.map((p) => p[0])
  const ys = all.map((p) => p[1])
  const minX = Math.min(...xs)
  const maxX = Math.max(...xs)
  const minY = Math.min(...ys)
  const maxY = Math.max(...ys)
  const w = maxX - minX || 1
  const h = maxY - minY || 1
  // ★ 不撑满：撑满 84×50 的话星座会顶到边缘，整页像一张线稿，
  //   留白才是星空。53×40 是个折中：星座占画布六成，四周仍有星星，
  //   既不像线稿，也不会小到看不清 —— 这一条比任何动效都更决定"像不像星图"。
  const s = Math.min(maxW / w, maxH / h)
  const ox = 8 + (84 - w * s) / 2
  const oy = 6 + (50 - h * s) / 2
  const map = ([x, y]) => [+(ox + (x - minX) * s).toFixed(2), +(oy + (y - minY) * s).toFixed(2)]
  return lines.map((l) => l.map(map))
}
// ★ 3D 里恒星只沿**一条主链**走（其余分叉在 3D 里没有星、就不画线）。
//   取最长的那一段当主链：形状最完整，星也排得开。
function mainRoute(lines) {
  let best = lines[0] || []
  let bestLen = -1
  for (const l of lines) {
    let len = 0
    for (let i = 1; i < l.length; i++) len += Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1])
    if (len > bestLen) {
      bestLen = len
      best = l
    }
  }
  return best
}
// 手机屏只有 366 宽：同样按 50×36 收着画，星座会小到看不清，所以手机上放大到 68×48
const ZODIAC_FIT = computed(() =>
  ZODIAC.map((z) => {
    // ★★ 所有月份都用 3D 舞台（不再只有 12 月），所以取景必须**跟视口无关**：
    //   坐标一变 labSky 就整场重建、恒星位置全变（桌面上拖窗口就会闪一下）。
    //   12 月这张是横构图，留 66×26；其余月份用同一个盒子按 min 比例缩放，
    //   各自的长宽比不变，只是整体框在 66×40 里。
    let fitted = z.m === 12 ? fitZodiac(z.lines, 66, 26) : fitZodiac(z.lines, 66, 40)
    if (z.m !== 12) {
      // ★★ 3D 镜头默认对视 (0,0) = 画布中心 (50,31)，而 fitZodiac 归中的是
      //   **整张骨架**的外接框。分叉多的星座（天蝎、天秤）主链并不在正中，
      //   实测天蝎的主链中心偏左 0.53 世界单位 → 第一颗星直接被画布左沿切掉半个。
      //   所以再把"主链"的外接框搬到画布中心：3D 里星座永远居中。
      const r = mainRoute(fitted)
      const rx = r.map((p) => p[0])
      const ry = r.map((p) => p[1])
      const ox = (Math.min(...rx) + Math.max(...rx)) / 2
      const oy = (Math.min(...ry) + Math.max(...ry)) / 2
      fitted = fitted.map((l) => l.map(([x, y]) => [+(x - ox + 50).toFixed(2), +(y - oy + 31).toFixed(2)]))
    }
    return { ...z, lines: fitted }
  }),
)

// 背景星尘：纯装饰、不参与点击、也不跟数据走 —— 真实夜空本来就有暗星。
// 固定随机，每次打开位置一样；做得很暗，一眼能分清"这是底噪，不是我的记忆"。
// ★ 星空够不够"空"，一半靠这里的密度：56 颗太稀，看着像深色背景贴了几个点。
//   现在 130 颗，其中 1/3 会自己闪（周期/相位各自错开），才会"活"。
const skyDust = Array.from({ length: 240 }, (_, i) => {
  const x = +(3 + skyRand(i + 3, 31) * 94).toFixed(1)
  const y = +(2 + skyRand(i + 5, 37) * 58).toFixed(1)
  // 每 7 颗抽一颗当"亮尘"：画成带芒的小星，不是圆点。
  // 背景如果全是同样大小的点，看起来是噪点；有亮有暗才像深空。
  const big = i % 5 === 0
  const r = big ? +(0.3 + skyRand(i + 7, 41) * 0.22).toFixed(2) : +(0.06 + skyRand(i + 7, 41) * 0.15).toFixed(2)
  // 色温：绝大多数冷白，少量暖黄、少量淡蓝 —— 单一颜色像噪点，混起来才是夜空
  const c = i % 17 === 0 ? '#ffe8c2' : i % 11 === 0 ? '#c8dbff' : i % 3 === 0 ? '#e6eaff' : '#d8ccff'
  return {
    x,
    y,
    r,
    c,
    o: +(big ? 0.5 + skyRand(i + 11, 43) * 0.34 : 0.1 + skyRand(i + 11, 43) * 0.26).toFixed(2),
    d: big ? starPath(x, y, r, 0.2) : '',
    tw: i % 3 === 0 || big,
    dur: +(3.2 + skyRand(i + 13, 47) * 5.8).toFixed(1),
    delay: +(-skyRand(i + 17, 51) * 9).toFixed(1),
  }
})

// 少量浮尘：比暗星再亮一点点、会慢慢往上飘（纯氛围，不跟数据走）。
// 只做 9 颗 —— 再多就变成"下雪"，抢星点的注意力。
const skyParticles = Array.from({ length: 9 }, (_, i) => ({
  x: +(8 + skyRand(i + 21, 53) * 84).toFixed(1),
  y: +(18 + skyRand(i + 23, 59) * 38).toFixed(1),
  r: +(0.15 + skyRand(i + 25, 61) * 0.15).toFixed(2),
  o: +(0.18 + skyRand(i + 27, 67) * 0.24).toFixed(2),
  dur: +(7 + skyRand(i + 29, 71) * 6).toFixed(1),
  // 负延迟：一打开就已经在漂，不会先集体静止几秒
  delay: +(-skyRand(i + 31, 73) * 9).toFixed(1),
  dy: -(3.5 + skyRand(i + 33, 79) * 5).toFixed(1),
}))

// 流星：这一页里始终有几颗在划 —— 8 颗、周期 14~24s 错开，平均两三秒一颗
//   （原来 3 颗、周期 11/15/19s，相位还容易撞到一起，看着就是"半天没动静"）。
//   用负延迟：一打开就已经各在各的相位，不用等第一颗。
//   每颗的角度/长度/线宽/亮度都不一样，才有远近感，不像同一颗复制了 8 遍。
const skyMeteors = Array.from({ length: 8 }, (_, i) => {
  const ang = 20 + skyRand(i + 41, 83) * 18 // 20~38 度，统一往右下斜插
  const dist = 24 + skyRand(i + 43, 87) * 26 // 划过 24~50 个用户单位
  const rad = (ang * Math.PI) / 180
  const ux = Math.cos(rad)
  const uy = Math.sin(rad)
  return {
    // 起点留在画布内偏左上，飞出去的部分靠 overflow:visible 收尾
    x: +(1 + skyRand(i + 47, 89) * 76).toFixed(1),
    y: +(2 + skyRand(i + 53, 97) * 44).toFixed(1),
    ux: +ux.toFixed(3),
    uy: +uy.toFixed(3),
    fx: +(ux * dist).toFixed(1),
    fy: +(uy * dist).toFixed(1),
    len: +(5 + skyRand(i + 59, 101) * 10).toFixed(1), // 拖尾长短差一倍，远处那颗就短
    w: +(0.24 + skyRand(i + 61, 103) * 0.24).toFixed(2), // 线宽差 = 远近/明暗
    dur: +(14 + skyRand(i + 67, 107) * 10).toFixed(1),
    delay: +(-skyRand(i + 71, 109) * 24).toFixed(1),
  }
})
const skyYears = computed(() => {
  const ys = new Set()
  for (const e of store.entries) ys.add(yearOf(e.created_at))
  return [...ys].sort((a, b) => b - a)
})
// 定点的伪随机：同一条记忆每次打开都落在同一个位置，不会跳来跳去
function skyRand(seed, salt) {
  const x = Math.sin(((Number(seed) || 1) % 9973) * 12.9898 + salt * 78.233) * 43758.5453
  return x - Math.floor(x)
}

// 把 count 颗星铺在星座骨架上。真实星座不是一根均匀的珠链，而是
//   「几颗亮星站在锚点上 + 周围散着一团小星」—— 所以先占锚点，多出来的
//   六成聚到某个锚点附近形成星团，四成沿连线散开。条数越多，团越厚。
// ★ 骨架是多段线：把所有段首尾相接折成一条"总路径"来算弧长，
//   段与段之间不画线（那是真实星座的分叉），但星可以落在任意一段上。
function spreadOnPath(lines, count, seed) {
  if (!count) return []
  const segs = []
  const anchorD = []
  let total = 0
  for (const line of lines) {
    for (let i = 0; i < line.length; i++) {
      anchorD.push(total)
      if (i === 0) continue
      const a = line[i - 1]
      const b = line[i]
      const dx = b[0] - a[0]
      const dy = b[1] - a[1]
      const len = Math.hypot(dx, dy) || 0.001
      segs.push({ a, b, dx, dy, len, at: total })
      total += len
    }
  }
  if (!segs.length) return []
  const at = (d) => {
    let lo = 0
    let hi = segs.length - 1
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1
      if (segs[mid].at <= d) lo = mid
      else hi = mid - 1
    }
    const g = segs[lo]
    const k = Math.min(1, Math.max(0, (d - g.at) / g.len))
    return {
      x: g.a[0] + (g.b[0] - g.a[0]) * k,
      y: g.a[1] + (g.b[1] - g.a[1]) * k,
      nx: -g.dy / g.len,
      ny: g.dx / g.len,
    }
  }

  const out = []
  const anchors = anchorD.map((d) => at(d))
  const base = Math.min(count, anchors.length)
  for (let i = 0; i < base; i++) {
    // 亮星沿"锚点顺序"均匀挑：星座有 6 颗锚点、写了 3 条 → 挑首、中、尾
    const idx = base === 1 ? 0 : Math.round((i * (anchors.length - 1)) / (base - 1))
    out.push({ x: anchors[idx].x, y: anchors[idx].y, major: true })
  }
  for (let i = out.length; i < count; i++) {
    let d
    if (skyRand(seed + i, 11) < 0.62) {
      const ai = Math.floor(skyRand(seed + i, 13) * anchorD.length)
      d = anchorD[ai] + (skyRand(seed + i, 17) - 0.5) * total * 0.1
    } else {
      d = skyRand(seed + i, 19) * total
    }
    d = Math.min(total - 0.01, Math.max(0.01, d))
    const p = at(d)
    const j = (skyRand(seed + i, 23) - 0.5) * 5.2
    out.push({ x: p.x + p.nx * j, y: p.y + p.ny * j, major: false })
  }
  return out
}

// 12 月专用：恒星位置 = 星座骨架上的一个**由 id 定死**的点。
// ★ 不能用"按当月第几条均匀分配"：位置一旦跟条数或下标挂钩，
//   加一条所有星都要重排、删一条剩下的也会挪窝 —— 刚点完右边，星已经不在原处，
//   看着就是"点错了地方"，也看不出"新写的那条长在哪"。
//   这里取 id 的黄金比例小数位当弧长：相邻 id 天然低差异散开（633→0.12、634→0.73…），
//   位置是 id 的纯函数 —— 新增只多一颗、删除只少一颗，其余恒星绝对不动。
function spreadOnConstellation(lines, stars, placeLines, slots = 0) {
  // placeLines：只用这几条线摆星（12 月只给"弓身"，星才会横着排开）。
  //   不传就退回用全部线 —— 其余月份的 2D 用法完全不变。
  // slots：12 月的 3D 星图才传（弓背等分成几个"星位"）。见下方"星位"。
  //   它同时解决两件互相拉扯的事：① 两颗不叠在一起；② 增删一条别人不动。
  const segs = []
  let total = 0
  for (const line of placeLines && placeLines.length ? placeLines : lines) {
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1]
      const b = line[i]
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 0.001
      segs.push({ a, b, len, at: total })
      total += len
    }
  }
  if (!segs.length) return stars.map(() => ({ x: 50, y: 31, major: false, slot: 0.5 }))
  const at = (d) => {
    let lo = 0
    let hi = segs.length - 1
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1
      if (segs[mid].at <= d) lo = mid
      else hi = mid - 1
    }
    const g = segs[lo]
    const k = Math.min(1, Math.max(0, (d - g.at) / g.len))
    return {
      x: g.a[0] + (g.b[0] - g.a[0]) * k,
      y: g.a[1] + (g.b[1] - g.a[1]) * k,
      nx: -g.b[1] + g.a[1],
      ny: g.b[0] - g.a[0],
    }
  }
  // 1) 先按 id 定出每颗星在弧上的"基础位置"（纯函数，增删不动别人）
  let fs = stars.map((s) => 0.045 + fracOf((Number(s.id) || 1) * 0.6180339887) * 0.91)

  // 2) ★★ 12 月 3D 用「等分」：按 id 从小到大排队，沿弓背均匀铺开。
  //   为什么不是"坑位 + 哈希挑坑"：坑数固定时相邻坑在屏幕上只有 45~50px，
  //   比恒星直径（50~71px）还小 —— 两颗星挑到相邻坑就又糊成一团（实测 633/636
  //   贴成一颗双色球）。等分则保证任意两颗的间距 = 0.86/(n-1) 段弧，
  //   5 颗时中心距 ~127px，怎么增删都不会再挨上。
  //   代价：新增一条时其余恒星会整体重排（各自让出一点间距）—— 这是
  //   "星座长大了一点"的自然表现；颜色和选中仍只认 id，不会亮错星。
  if (slots > 1) {
    const ordered = [...stars].sort((a, b) => (Number(a.id) || 0) - (Number(b.id) || 0))
    const n = ordered.length
    const fOf = new Map()
    ordered.forEach((s, i) => {
      // 只留一颗时放正中；多颗时两端留 7% 余量，不顶到弓梢尖角
      const f = n === 1 ? 0.5 : 0.07 + (i * 0.86) / (n - 1)
      fOf.set(s, f)
    })
    fs = stars.map((s) => fOf.get(s))
  }

  // 3) 防重叠（仅在没给星位时用，比如 2D 老路径）：新增一条记忆时，
  //   它的 id 哈希可能正好落在某颗星附近，
  //   两颗恒星直接叠成一团（用户截图：金球和蓝球各露一半、看不出是两颗）。
  //   这里沿弧长做一次一维松弛：仍以 id 的位置为准，只在间距不足时把这一小段
  //   **顺着弧往后推开**；推力只传导到相邻几颗，远处的星一动不动，
  //   所以增删仍然是局部微调，而不是"全体重排"。
  if (slots <= 1 && fs.length > 1) {
    const order = fs.map((f, i) => ({ i, f })).sort((a, b) => a.f - b.f)
    // 条目多时自动压缩目标间距（否则 N 大了根本排不开）
    const gap = Math.min(0.19, 0.92 / fs.length)
    for (let k = 1; k < order.length; k++) {
      const prev = fs[order[k - 1].i]
      if (fs[order[k].i] < prev + gap) fs[order[k].i] = prev + gap
    }
    // 推到尾端越界 → 反向回压一遍，保证两端都留在 [0.035, 0.965]
    const last = order[order.length - 1].i
    if (fs[last] > 0.965) {
      fs[last] = 0.965
      for (let k = order.length - 2; k >= 0; k--) {
        const next = fs[order[k + 1].i]
        if (fs[order[k].i] > next - gap) fs[order[k].i] = next - gap
      }
    }
    // 反向压过头（整体偏左）→ 整段平移回来，别让第一颗掉出弓梢
    const head = order[0].i
    if (fs[head] < 0.035) {
      const shift = 0.035 - fs[head]
      for (const o of order) fs[o.i] = Math.min(0.965, fs[o.i] + shift)
    }
  }

  return stars.map((s, i) => {
    const f = fs[i]
    const p = at(total * f)
    // ★ 恒星就站在连线上（不做横向偏移）：2D 与 3D 都要看得出"星在星座轨迹上"，
    //   横向抖 0.3 个单位在 3D 俯视时就会被放大成"漂在旁边"。
    return {
      // 保留 3 位：2 位会把星点挤出轨迹约 1.6e-4 世界单位（肉眼无感，但既然要求"在线上"就做实）
      x: +p.x.toFixed(3),
      y: +p.y.toFixed(3),
      major: i < 3,
      // 沿骨架的位置（0~1）：底栏"星座第 N 颗"按它排序，和 3D 里的先后一致
      slot: +f.toFixed(4),
    }
  })
}
function fracOf(v) {
  return v - Math.floor(v)
}

// 星点是四角星（sparkle），不是圆点：圆点再亮也像 LED，星形才有"星"的样子。
//   k 是腰部收缩比，越小越尖；亮星饱满一点（0.3），散星细长一点（0.24）。
function starPath(x, y, r, k = 0.26) {
  const w = r * k
  return (
    `M${x},${y - r}L${x + w},${y - w}L${x + r},${y}L${x + w},${y + w}` +
    `L${x},${y + r}L${x - w},${y + w}L${x - r},${y}L${x - w},${y - w}Z`
  )
}
// 十字星芒：亮星给短芒，当月最亮的那颗给长芒（长度按半径倍数给）
function flarePath(x, y, r, k = 2.9) {
  const R = r * k
  return `M${(x - R).toFixed(2)},${y}L${(x + R).toFixed(2)},${y}M${x},${(y - R).toFixed(2)}L${x},${(y + R).toFixed(2)}`
}

const skyMonths = computed(() => {
  const cells = ZODIAC_FIT.value.map((z) => {
    // 星域中心：整个星座的外接框中心（不取单颗星）。三圈椭圆套在外面，
    // 倾斜的椭圆是这张图里"3D"感最强的一笔 —— 太阳系那套观感就是它给的。
    const flat = z.lines.flat()
    const xs = flat.map((q) => q[0])
    const ys = flat.map((q) => q[1])
    const cx = +((Math.min(...xs) + Math.max(...xs)) / 2).toFixed(2)
    const cy = +((Math.min(...ys) + Math.max(...ys)) / 2).toFixed(2)
    return {
    m: z.m,
    name: z.name,
    sym: z.sym,
    rails: z.lines.map((l) => l.map((p) => `${p[0]},${p[1]}`).join(' ')),
    // 骨架锚点：轮廓上本来那几颗"主星"的位置，画成极暗的小点 ——
    // 一眼能看出星座是"先画好的"，用户写的才是后点上去的亮星
    // 骨架主星位画成小星（不是圆点）：空月份也该看得出"星座是由星星连起来的"
    anchors: z.lines.flat().map(([x, y]) => ({ x, y, d: starPath(x, y, 0.32, 0.22) })),
    stars: [],
    cx,
    cy,
    hx: +((Math.max(...xs) - Math.min(...xs)) / 2).toFixed(2),
  }
  })
  const list = store.entries.filter((e) => yearOf(e.created_at) === skyYear.value)
  for (const e of list) {
    const d = new Date(Number(e.created_at) || Date.now())
    const cell = cells[d.getMonth()]
    if (!cell) continue
    const text = String(e.content || '')
    const ts = Number(e.created_at) || Date.now()
    cell.stars.push({
      id: e.id,
      entry: e,
      title: e.title || '',
      ymd: e.date || `${d.getFullYear()}-${pad2n(d.getMonth() + 1)}-${pad2n(d.getDate())}`,
      md: `${pad2n(d.getMonth() + 1)}-${pad2n(d.getDate())}`,
      snippet: text.replace(/\s+/g, ' ').trim().slice(0, 46) || '（这段记忆没有正文）',
      len: text.length,
      // 48 小时内写的：在星空上多一圈扩散的光环 —— "刚点亮的这颗"看得见
      fresh: Date.now() - ts < 48 * 3600 * 1000,
      r: 1,
      alpha: +(0.62 + Math.min(0.38, text.length / 380)).toFixed(2),
    })
  }
  for (const cell of cells) {
    // 同一月的星按写作时间排：第一条在轮廓起点，最后一条在终点，时间线沿着星座走
    cell.stars.sort((a, b) => (a.entry.created_at || 0) - (b.entry.created_at || 0))
    // 当月的主角：写得最长的那条（并列取更晚写的）。一页里有一个"最亮"，
    // 视线才有落点；全页一样亮的话，扫过去什么都记不住。
    let hero = null
    for (const s of cell.stars) if (!hero || s.len >= hero.len) hero = s
    if (cell.stars.length < 2) hero = null
    // 所有月份都走"固定链位"：恒星长在主链上，按 id 升序等分 —— 增删不挪窝、
    // 两颗不会叠在一起，3D 与 2D 坐标同一份。
    const route = mainRoute(ZODIAC_FIT.value[cell.m - 1].lines)
    const pos = spreadOnConstellation(
      ZODIAC_FIT.value[cell.m - 1].lines,
      cell.stars,
      [route],
      // ★ 主链等分成 7 个星位：12 月弓背在 918px 画布上的投影约 780px，
      //   相邻星位 ≈ 72px —— 最大那颗（hero，屏幕直径 ~71px）也刚好不碰
      //   （原来按弧长 13% 硬算，实测中心距只有 43px，两颗球贴着像一颗）。
      //   ★ 坑数不能贪多：12 坑时相邻只 45px，比恒星直径还小，
      //     两颗星挑到相邻坑就又叠上了（实测 633/636 糊成一团）。
      7,
    )
    cell.stars.forEach((s, i) => {
      const p = pos[i]
      // 3 位小数：2 位会把星点从轨迹上挤出去约 1.6e-4 世界单位（用户要求"星在线上"，做实）
      s.x = +p.x.toFixed(3)
      s.y = +p.y.toFixed(3)
      s.major = !!p.major
      // ★ 沿星座路径的位置（0~1）：3D 里要按这个顺序把星串成一条折线，
      //   底栏「第几颗」也按它排。以前这个字段没落到星上，等于恒等于 0。
      s.slot = Number(p.slot) || 0
      s.hero = s === hero
      // 星等：写得越长越亮越大 —— 偏亮的都是"这天有点东西"的记忆
      const mag = Math.min(1, s.len / 320)
      const base = p.major ? 0.7 : 0.36
      const grow = p.major ? 0.55 : 0.3
      let r = base + mag * grow
      if (s.hero) r *= 1.6
      s.r = +r.toFixed(2)
      s.d = starPath(s.x, s.y, s.r, p.major ? 0.3 : 0.24)
      s.flare = s.hero ? flarePath(s.x, s.y, s.r, 4.2) : p.major ? flarePath(s.x, s.y, s.r, 2.6) : ''
      s.alpha = +Math.min(1, (s.hero ? 0.92 : 0.52) + mag * 0.44).toFixed(2)
      s.fwd = +(3.2 + skyRand((Number(s.id) || 1) + 13, 97) * 3.4).toFixed(2)
      // 闪烁节奏逐颗错开：同一页里没有两颗星在同一个呼吸上
      s.tw = +(skyRand((Number(s.id) || 1) + 7, 83) * 3.6).toFixed(2)
      s.twd = +(2.4 + skyRand((Number(s.id) || 1) + 9, 89) * 2.8).toFixed(2)
      // 入场：一页的星星依次亮起，不是"啪"一下全出现（最多拖 0.9 秒）
      s.inDelay = +Math.min(0.9, i * 0.055).toFixed(2)
    })

    // 星上标标题：只标站在锚点上的亮星（散星太小，标上去会糊），
    // 并且做一次简单的防重叠——同月星挤在一起时，宁少标几个也不叠成一团。
    // 桌面最多 6 条、8 个字；手机上画布只有 366 宽，最多 3 条、6 个字。
    const narrow = skyNarrow.value
    const maxLabel = narrow ? 3 : 6
    const maxChars = narrow ? 6 : 8
    // 每个字占多少用户宽度：桌面字号 1.26，手机 3（中文字宽≈字号）
    const unitW = narrow ? 3.02 : 1.32
    const maxW = narrow ? 20 : 11.5
    const takenLabel = []
    let labeled = 0
    // 主角先标（它最值得被看见），其余再按时间顺序补
    const labelOrder = hero ? [hero, ...cell.stars.filter((s) => s !== hero)] : cell.stars
    for (const s of labelOrder) {
      if (!s.major && !s.hero) continue
      if (labeled >= maxLabel) continue
      const raw = String(s.title || '').trim() || s.ymd.slice(5)
      const txt = raw.length > maxChars ? `${raw.slice(0, maxChars)}…` : raw
      const w = Math.min(maxW, txt.length * unitW)
      // 右边放不下才往左放；两边都放不下就干脆不标（宁愿少一个，也不让它被裁）
      const toLeft = s.x + w + 1.5 > 98
      const toRight = s.x - w - 1.5 < 2
      if (toLeft && toRight) continue
      const left = toLeft
      const lx = left ? s.x - 1.5 : s.x + 1.5
      const clash = takenLabel.some(
        (t) => Math.abs(t.y - s.y) < 3.5 && Math.abs(t.x - lx) < (t.w + w) / 2 + 1.7,
      )
      if (clash) continue
      takenLabel.push({ x: lx, y: s.y, w })
      s.label = txt
      s.lx = +lx.toFixed(2)
      s.ly = +(s.y + 0.46).toFixed(2)
      s.lanchor = left ? 'end' : 'start'
      s.labelTier = 1
      labeled++
    }
    // 散星多半轮不到标标题（位置不够）。但右侧列表悬停它时，得能在星空里
    // 指出"就是这颗"——否则联动只对了几颗亮星，其余全是死的。
    for (const s of cell.stars) {
      if (s.label) continue
      const raw = String(s.title || '').trim() || s.ymd.slice(5)
      s.hoverLabel = raw.length > 14 ? `${raw.slice(0, 14)}…` : raw
      const left = s.x > 74
      s.lx = +(left ? s.x - 1.5 : s.x + 1.5).toFixed(2)
      s.ly = +(s.y + 0.46).toFixed(2)
      s.lanchor = left ? 'end' : 'start'
    }

    // 连线点亮程度：写得越多，星座轮廓越亮 —— "这个月被点亮了多少"看得见，
    // 也让"多写一条"有即时反馈（不只是星数 +1 那种数字变化）
    // 轨道环：三圈倾斜椭圆套在星域外面。★ 这一条才是"星系"而不是"线稿"的关键 ——
    // 竖着的星图谁都画得出来，把视角一歪（椭圆 = 圆的透视）才有空间。
    const tiltA = (-14 * Math.PI) / 180
    const orbits = [0.94, 1.34, 1.74].map((k, i) => {
      const rx = +Math.min(46, cell.hx * k).toFixed(1)
      return { rx, ry: +(rx * 0.4).toFixed(1), o: +(0.26 - i * 0.055).toFixed(3) }
    })
    // 轨道上撒几颗小星：有"东西在绕着走"，环才不是画上去的装饰线
    const orbitDots = []
    orbits.forEach((o, oi) => {
      for (let i = 0; i < 3 - oi; i++) {
        const t = skyRand(cell.m * 97 + oi * 13 + i * 7, 61) * Math.PI * 2
        const px = Math.cos(t) * o.rx
        const py = Math.sin(t) * o.ry
        orbitDots.push({
          x: +(cell.cx + px * Math.cos(tiltA) - py * Math.sin(tiltA)).toFixed(2),
          y: +(cell.cy + px * Math.sin(tiltA) + py * Math.cos(tiltA)).toFixed(2),
          r: +(0.09 + skyRand(cell.m * 53 + i + oi * 5, 71) * 0.17).toFixed(2),
          o: +(0.32 + skyRand(cell.m * 41 + i + oi, 73) * 0.34).toFixed(2),
        })
      }
    })
    cell.orbits = orbits
    cell.orbitDots = orbitDots

    cell.power = +Math.min(1, cell.stars.length / 9).toFixed(3)
    cell.words = cell.stars.reduce((n, s) => n + s.len, 0)
    cell.heroTitle = hero ? String(hero.title || hero.ymd).trim().slice(0, 12) : ''
  }
  return cells
})
const skyStars = computed(() => skyMonths.value.reduce((n, c) => n + c.stars.length, 0))
const skyMonthCount = computed(() => skyMonths.value.filter((c) => c.stars.length).length)
const skyCell = computed(() => skyMonths.value[skyMonth.value - 1] || skyMonths.value[0])
// 右侧那一栏：新写的在最上面（打开就想看最近那条），跟星空里的位置无关
const skyRows = computed(() =>
  [...(skyCell.value?.stars || [])].sort((a, b) => (b.entry?.created_at || 0) - (a.entry?.created_at || 0)),
)
// 底部那行：没在悬停某颗星的时候，说这个月的"分量"（几颗星、多少字、最亮的是哪条）
const skyFoot = computed(() => {
  const c = skyCell.value
  if (!c) return ''
  if (!c.stars.length) return `${c.m} 月还没有记忆`
  const w = c.words >= 10000 ? `${(c.words / 1000).toFixed(1)}k` : `${c.words}`
  const tail = c.heroTitle ? ` · 最亮的一颗「${c.heroTitle}」` : ''
  return `${c.m} 月 · ${c.stars.length} 颗星 · ${w} 字${tail}`
})

function skyStep(d) {
  skyMonth.value = ((skyMonth.value - 1 + d + 12) % 12) + 1
  skyHover.value = null
}
function skyGo(m) {
  skyMonth.value = m
  skyHover.value = null
}
// 从全年星图点进某个月
function skyPick(m) {
  skyMonth.value = m
  skyHover.value = null
  skyOverview.value = false
}

function openSky() {
  // 打开时先量一次视口：标签数量/字数是按窄屏还是宽屏算，取决于这一下
  syncSkyNarrow()
  // 默认落在"记忆最多的那一年、那个月"，没有记忆的年份不占地方
  const count = new Map()
  for (const e of store.entries) {
    const y = yearOf(e.created_at)
    count.set(y, (count.get(y) || 0) + 1)
  }
  let best = skyYears.value[0] || yearOf(Date.now())
  let max = 0
  for (const [y, n] of count) {
    if (n > max || (n === max && y > best)) {
      best = y
      max = n
    }
  }
  skyYear.value = best
  // 月份也落在最多的那个月：一进来就是最密的一页，不用先翻
  const perMonth = new Map()
  for (const e of store.entries) {
    if (yearOf(e.created_at) !== best) continue
    const m = new Date(Number(e.created_at) || Date.now()).getMonth() + 1
    perMonth.set(m, (perMonth.get(m) || 0) + 1)
  }
  let bm = new Date().getMonth() + 1
  let bmax = 0
  for (const [m, n] of perMonth) {
    if (n > bmax) {
      bm = m
      bmax = n
    }
  }
  skyMonth.value = bm
  skyHover.value = null
  // 每次打开都从单月看起：平静地落在一个月，而不是先看一张总表
  skyOverview.value = false
  skyParReset()
  showSky.value = true
  // 先点火升空，落定之后再露出星空（星空在这 2.6s 里于过场底下默默渲染好）
  startRide('launch')
  // 落在 12 月时，顺手把选中态落到当月的"主角"上
  labAutoPick()
}
// 空月那句"写一条就亮一颗"原来只是句漂亮话，现在真能点：
// 先关星空（它 z-index 92，编辑弹窗要盖在上面），再开新建。
function skyWrite() {
  showSky.value = false
  setTimeout(() => openAdd(), 60)
}
function openSkyStar(s) {
  if (!s?.entry) return
  // 详情弹窗盖在星空之上（层级 100 > 92），关掉详情还回到星空
  detailEntry.value = s.entry
}

/* ---- 三维粒子星图：12 个月全部走这一套（原先只有 12 月，其余是 SVG） ----
   这一页的"选中"是两段式：第一次点只是把镜头收过去（看得清是哪颗），
   再点同一条才翻开记忆 —— 否则在星系里转一圈，手一滑就弹详情。 */
const spacePrefs = useSpacePrefsStore()
// ★★ 全部月份都上 3D。SVG 那套只在 WebGL 失败（labFail）时兜底。
const skyIsLab = computed(() => true)
const skyLabLow = computed(() => spacePrefs.motion === '低')
// ★★ 3D 星图的星座线 = **穿过恒星的折线**，而不是另画一张图。
//   规则：把当前这个月的星按 slot 排好，相邻两颗之间把骨架路径上落在中间的那些
//   顶点补进去 —— 于是
//   ① 每颗星都是这条折线的顶点（星一定在线上）；
//   ② 折线只从第一颗星画到最后一颗星（不会出现"没有星的线"）；
//   ③ 星越多，补进来的骨架顶点越密，星座轮廓越完整（壶嘴、壶把、弓梢一个个显形）。
//   之前是"骨架画全套 + 星只沿弓背一条弧等分"，两套东西互不相干，看着像随机撒的。
const labLines = computed(() => {
  const mi = Math.min(11, Math.max(0, (Number(skyMonth.value) || 12) - 1))
  const route = mainRoute(ZODIAC_FIT.value[mi].lines)
  const spots = (skyMonths.value[mi]?.stars || [])
    .filter((s) => Number.isFinite(s.x) && Number.isFinite(s.y))
    .map((s) => ({ x: s.x, y: s.y, slot: Number(s.slot) || 0 }))
    .sort((a, b) => a.slot - b.slot)
  if (!spots.length) return [route]
  if (spots.length === 1) return [[[spots[0].x, spots[0].y]]]
  const cum = [0]
  for (let i = 1; i < route.length; i++) {
    cum.push(cum[i - 1] + Math.hypot(route[i][0] - route[i - 1][0], route[i][1] - route[i - 1][1]))
  }
  const total = cum[cum.length - 1] || 1
  const out = [[spots[0].x, spots[0].y]]
  for (let k = 1; k < spots.length; k++) {
    const f0 = spots[k - 1].slot
    const f1 = spots[k].slot
    for (let i = 1; i < route.length; i++) {
      const f = cum[i] / total
      // 严格夹在星与星之间：两端就是星本身，不重复补点
      if (f > f0 + 1e-6 && f < f1 - 1e-6) out.push(route[i])
    }
    out.push([spots[k].x, spots[k].y])
  }
  return [out]
})
/* ---- ✦ AI 星导 ----
   用户的原话是"记忆星空感觉还是没有体现 AI 可以干什么"：星空做得再好看，
   它也只是"看"；不把 AI 的动作摆在明面上，用户根本不知道这儿能做什么。
   所以这里不做"智能推荐"这类虚的，只摆三条真的能跑的动作 +
   两条不用点按钮的（长按星语、照片描述）。
   ★ 读这个月走后端 memory/month/read（同一批记忆只生成一次，有缓存）。 */
const skyAiOpen = ref(false)
const skyAiBusy = ref(false)
const skyAiRes = ref(null)
const skyAiErr = ref('')
let skyAiSeq = 0
function toggleSkyAi() {
  skyAiOpen.value = !skyAiOpen.value
  skyAiErr.value = ''
  // 每次打开都回到"能做什么"第一屏：上一份月读说的是"上次打开时的那个月"
  if (skyAiOpen.value) skyAiRes.value = null
}
async function readMonth() {
  if (skyAiBusy.value) return
  const seq = ++skyAiSeq
  skyAiBusy.value = true
  skyAiErr.value = ''
  skyAiRes.value = null
  try {
    const ym = `${skyYear.value}-${String(skyMonth.value).padStart(2, '0')}`
    const r = await cloudApi.monthRead({ ym })
    if (seq === skyAiSeq) skyAiRes.value = r
  } catch (e) {
    if (seq === skyAiSeq) skyAiErr.value = e.message || '这个月没读出来，稍后再试'
  } finally {
    if (seq === skyAiSeq) skyAiBusy.value = false
  }
}
// 「问这个月」：打开问拾光并把问题填好、直接问 —— 用户点这一下就是个"要答案"的动作，
// 再让他手动按一次发送，等于把一次点击拆成两次。
function skyAiAskMonth() {
  const m = skyCell.value?.m || skyMonth.value
  skyAiOpen.value = false
  openAsk()
  askQ.value = `我 ${skyYear.value} 年 ${m} 月都在过什么日子？`
  // 把候选钉死在这个月，否则模型只按字面去抓"12 月"（正文里根本没这两个字）
  askMonth.value = `${skyYear.value}-${String(m).padStart(2, '0')}`
  doAsk()
}
function skyAiWeekly() {
  // 全年视图没有"某个月"，那就是真的最近七天；单月视图必须钉住这个月
  const ym = skyOverview.value
    ? ''
    : `${skyYear.value}-${String(skyCell.value?.m || skyMonth.value).padStart(2, '0')}`
  skyAiOpen.value = false
  openWeekly(ym)
}
// 第三个动作在两处场景下说的不是同一件事：单月是"翻这个月"（口子必须跟着星图），
// 全年才是真的"看最近七天"。
const skyAiWeekLabel = computed(() => (skyOverview.value ? '看这七天' : '翻翻这个月'))
const skyAiWeekHint = computed(() =>
  skyOverview.value
    ? '最近一周拢成一段「我在过什么日子」'
    : `把 ${skyCell.value?.m || skyMonth.value} 月这 ${skyCell.value?.stars.length || 0} 条拢成一次回顾，挑出 3 条值得重看的`,
)
// 「最该回看的一颗」：不跳详情，先在星图上选中它 —— 先让人看见那颗星亮起来，
// 再决定要不要翻开。这正是星座存在的意义（列表里点一条就没有这个"看见"）。
function skyAiGoPick() {
  const id = skyAiRes.value?.pick?.id
  skyAiOpen.value = false
  if (id == null) return
  if (skyIsLab.value) labPickIt(id)
  else {
    const st = skyCell.value.stars.find((x) => String(x.id) === String(id))
    if (st) skyHover.value = st
    labRevealRow(id)
  }
}

const labPickId = ref(null)
const labHoverId = ref(null)
// 3D 起不来（没有 WebGL / 上下文丢失）就回退到原来的星图，别让这一页开天窗
const labFail = ref(false)
const labPick = computed(() => {
  if (!skyIsLab.value || labPickId.value == null) return null
  return skyCell.value.stars.find((s) => String(s.id) === String(labPickId.value)) || null
})
// 选中那条在星座上排第几（沿骨架从头到尾数，和 3D 里的位置顺序一致）——
// 这是"科学读数"，不是装饰；右侧列表是按时间倒序的，两者不能混
const labPickOrbit = computed(() => {
  if (!labPick.value) return 0
  const order = [...skyCell.value.stars].sort((a, b) => (a.slot ?? 0) - (b.slot ?? 0))
  return order.findIndex((s) => String(s.id) === String(labPick.value.id)) + 1
})
// 进入 12 月默认选中"写得最长的那条"：一进来就有落点，侧栏也有明确的选中态
function labAutoPick() {
  starSayClose()
  if (!skyIsLab.value) {
    labPickId.value = null
    labHoverId.value = null
    return
  }
  // 上一次 WebGL 失败过：换月回来再试一次，别一次失败就永久退化成 2D
  labFail.value = false
  const hero = skyCell.value.stars.find((s) => s.hero) || skyCell.value.stars[0]
  labPickId.value = hero ? hero.id : null
  // 手机侧栏是横滑的：默认选中的那条可能在屏幕外，得把它带进来
  if (hero) labRevealRow(hero.id)
  labHoverId.value = null
}
function labHoverRow(s) {
  if (skyIsLab.value) labHoverId.value = s?.id ?? null
  else skyHover.value = s
}
function labLeaveRow() {
  if (skyIsLab.value) labHoverId.value = null
  else skyHover.value = null
}
function labClickRow(s) {
  if (!skyIsLab.value) return openSkyStar(s)
  if (String(labPickId.value) === String(s.id)) return openSkyStar(s)
  labPickId.value = s.id
  labRevealRow(s.id)
}
// 3D 里点了行星：同步右侧选中，并把那一行滚进视野（行多的时候不然看不见联动）
function labRevealRow(id) {
  nextTick(() => {
    const row = document.querySelector(`.sky-side .side-row[data-id="${String(id)}"]`)
    row?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  })
}
function labPickIt(id) {
  starSayClose()
  labPickId.value = id
  labRevealRow(id)
}
function labOpenIt(id) {
  const s = skyCell.value.stars.find((x) => String(x.id) === String(id))
  if (s) openSkyStar(s)
}

/* ---- 长按一颗星：「AI 星语」 ----
   为什么不是"按住就弹详情"：详情是重动作，而按住是一个很轻的意图 ——
   "这颗星我想多看它一眼"。所以按住只让它说一句话：
   先立刻给出正文首句（不让人对着空气等），再让 AI 用一句话说出这条记忆里
   最舍不得的那个瞬间，回来了就替换掉。
   ★ 松手只让公转继续，卡片留着 —— 不然 AI 还没回话卡就没了。 */
const starSay = ref(null)
// 同一条记忆说过的话记下来：反复按同一颗星不再花一次 AI 配额
const starSayCache = new Map()
let starSaySeq = 0
let starSayTimer = 0
const STAR_SAY_ASK =
  '只依据这一条记忆，用不超过 28 个字说出里面最真实的一个细节，像在跟朋友提起那天。不要复述原文，不要提问。'

function starSayClose() {
  clearTimeout(starSayTimer)
  starSayTimer = 0
  starSaySeq++
  starSay.value = null
}
function starSayOpen() {
  const id = starSay.value?.id
  starSayClose()
  if (id == null) return
  labOpenIt(id)
}
async function labHoldIt(ev) {
  const s = skyCell.value.stars.find((x) => String(x.id) === String(ev.id))
  if (!s) return
  clearTimeout(starSayTimer)
  const seq = ++starSaySeq
  // 贴边的星会把卡片推出画面：宁可偏离那颗星一点，也要整张读得到
  const x = Math.min(Math.max(ev.x, 132), Math.max(132, ev.w - 132))
  const y = Math.min(Math.max(ev.y, 150), Math.max(150, ev.h - 18))
  // 卡片被夹回画布内时，牵引线跟着偏移到那颗星的位置（±76px 以内，别跑出卡片）
  const tail = Math.max(-76, Math.min(76, ev.x - x))
  starSay.value = {
    id: s.id,
    x,
    y,
    tail,
    title: s.title || s.md,
    text: '',
    local: s.snippet || '',
    err: false,
  }
  // 20 秒自动收：赖着不走的浮层比没有更烦
  starSayTimer = setTimeout(() => {
    if (seq === starSaySeq) starSay.value = null
  }, 20000)
  const cached = starSayCache.get(String(s.id))
  if (cached) {
    starSay.value.text = cached
    return
  }
  // AI 权限关着就别去打扰服务端：正文首句本身就够"它说了一句"
  if (aiPermReady.value && aiPerm.value.reply === false) {
    starSay.value.err = true
    return
  }
  try {
    // focusId：服务端只读这一条（不检索、不补近况），回答才真的是"这颗星说的"
    const r = await cloudApi.askMemory({
      q: STAR_SAY_ASK,
      history: [],
      prevIds: [s.id],
      focusId: s.id,
    })
    if (seq !== starSaySeq || !starSay.value) return
    const line = String(r?.answer || '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 64)
    // 只有真的走了 AI 才换掉首句：降级返回的是候选列表，直接显示会很怪
    if (r?.ai && line) {
      starSayCache.set(String(s.id), line)
      starSay.value.text = line
    } else {
      starSay.value.err = true
    }
  } catch (e) {
    if (seq === starSaySeq && starSay.value) starSay.value.err = true
  }
}
// 月份/年份一变，选中态要跟着重新落点（否则会指到别的月的 id 上）
watch([skyMonth, skyYear], () => {
  // 换月/换年：上一份「月读」说的是别的月份，不能还挂在那儿
  skyAiRes.value = null
  skyAiErr.value = ''
  labAutoPick()
})

// 记忆增删后：选中/悬停的那条如果已经不在了，就重新落到当月主角上。
// 不做这一步，删掉一条之后底栏还会念着旧标题，右侧也没有任何一行是"选中"，
// 看起来就像 3D 里亮错了地方。
watch(
  () => skyCell.value.stars.map((s) => String(s.id)).join(','),
  () => {
    if (!skyIsLab.value) return
    const list = skyCell.value.stars
    if (!list.length) {
      labPickId.value = null
      labHoverId.value = null
      return
    }
    if (!list.some((s) => String(s.id) === String(labPickId.value))) labAutoPick()
    if (labHoverId.value != null && !list.some((s) => String(s.id) === String(labHoverId.value))) {
      labHoverId.value = null
    }
  },
)

// ---- 问拾光（AI 记忆问答） ----
// 这是「搜索」的另一种问法：搜不到关键词时，人其实想说的是"你帮我想想"。
// 面板必须同时给出「回答」和「依据」，否则用户没法判断 AI 是不是在编。
const askOpen = ref(false)
const askQ = ref('')
const askLoading = ref(false)
const askResult = ref(null)
const askErr = ref('')
// 追问上下文：只留最近 3 轮，既让「那后来呢」能接上，又不会把一次提问撑成几千 token
const askHistory = ref([])
// 示例问题覆盖四种真实问法：近况 / 具体事 / 吃喝 / 时间点
const ASK_SAMPLES = ['我最近在忙什么？', '我写过哪些关于吃的事？', '去年这个时候我在做什么？']
// 当前是第几问（模板里直接算会触发静态检查的误报，提到 computed 更清楚）
const askTurn = computed(() => askHistory.value.filter((h) => h.role === 'user').length)
// ★ 限定月份（'YYYY-MM'）：星空里的「问这个月」用。留空 = 全库检索。
//   为什么不让问题自己说"12 月"：月份是元数据、正文里没人写，检索抓不到（实测 7 条只捞到 2 条）。
const askMonth = ref('')

function openAsk() {
  // 权限关着时按钮本来就是灰的，这里再挡一次（键盘 Enter / 老的常驻按钮都可能绕过）
  if (aiPermReady.value && aiPerm.value.reply === false) {
    tip('AI 权限当前未开启，可在隐私设置查看，或联系管理员')
    return
  }
  askOpen.value = true
  askQ.value = ''
  askResult.value = null
  askErr.value = ''
  askHistory.value = []
  // 从星空进来的「问这个月」要带上限定；从别处打开就是全库
  askMonth.value = ''
}
function closeAsk() {
  // 正在录音时关面板：只丢录音，不要把半句话送去识别再弹一个结果出来
  if (askVoiceState.value === 'rec') askVoiceCancel()
  askOpen.value = false
}
function askSample(s) {
  askQ.value = s
  doAsk()
}
// 搜不到时把关键词直接变成一个问句交给 AI：
// 「大理」 → 「我写过关于「大理」的记忆吗？」；已经是问句的原样带过去，不擅自改。
function askFromKeyword() {
  const k = keywordDeb.value.trim()
  openAsk()
  if (!k) return
  askQ.value = /(吗|什么|哪|几|多少|怎么|为什么|什么时候)/.test(k) ? k : `我写过关于「${k}」的记忆吗？`
}
// 用序号丢弃过期结果：用户问了 A 又改成 B，A 晚回来不能覆盖 B 的答案
let askSeq = 0
// 第一次问要现场给几百条记忆算向量（1~2 秒起，量大的更久）。
// 超过 4 秒就换一句解释，否则用户会以为按钮没生效。
const askSlow = ref(false)
let askSlowTimer = 0
// 流式增量文本：只在"正在生成、还没有最终结果"时显示
const askStreamText = ref('')
// 用户手动划掉的引用（当作"这条别算依据"），只对追问生效，不删记忆本身
const askDropped = ref([])
// 引用卡最多展示 4 张：再多用户也不会看，反而显得 AI 在硬凑依据
const askShownSources = computed(() =>
  (askResult.value?.sources || []).filter((s) => !askDropped.value.includes(s.id)).slice(0, 4),
)
function dropAskSource(s) {
  if (!askDropped.value.includes(s.id)) askDropped.value = [...askDropped.value, s.id]
  tip('已把这条从依据里去掉，接着问时不会再带上它')
}

async function doAsk() {
  const q = askQ.value.trim()
  if (q.length < 2 || askLoading.value) return
  const seq = ++askSeq
  // 清空前先把上一轮的引用捞出来：这几行顺序错了就是"追问永远没有上下文"。
  // 被用户划掉的引用要一起排除，否则"别拿这条当依据"是句空话。
  const prevIds = (askResult.value?.sources || [])
    .filter((s) => !askDropped.value.includes(s.id))
    .map((s) => s.id)
  askLoading.value = true
  askSlow.value = false
  askStreamText.value = ''
  askDropped.value = []
  clearTimeout(askSlowTimer)
  askSlowTimer = setTimeout(() => {
    if (seq === askSeq) askSlow.value = true
  }, 4000)
  askErr.value = ''
  askResult.value = null
  let final = null
  try {
    // 流式：首字几百毫秒就出来，不用盯着三个点。done 事件里带着引用和降级信息。
    await callStream(
      'memory/ask/stream',
      { q, history: askHistory.value, prevIds, month: askMonth.value || undefined },
      (ev) => {
      if (seq !== askSeq) return
        if (typeof ev.t === 'string') askStreamText.value += ev.t
        if (ev.done) final = ev
      },
    )
    if (seq !== askSeq) return
    if (!final) throw new Error('流式回答中断了')
    finishAsk(final, q)
  } catch (e) {
    if (seq !== askSeq) return
    // 流式不可用（老服务端 / 代理把 SSE 攒成一整块 / 网络抖动）→ 退回一次性请求，
    // 功能必须还能用，只是没有"打字机"效果。
    try {
      const r = await cloudApi.askMemory({
        q,
        history: askHistory.value,
        prevIds,
        month: askMonth.value || undefined,
      })
      if (seq !== askSeq) return
      finishAsk(r, q)
    } catch (e2) {
      if (seq === askSeq) askErr.value = e2.message || '没问出来，稍后再试一次'
    }
  } finally {
    clearTimeout(askSlowTimer)
    if (seq === askSeq) {
      askLoading.value = false
      askStreamText.value = ''
    }
  }
}
/** 收尾统一走这里：结果、会话历史、流式文本三者一起落地，避免出现"有字没引用"的中间态 */
function finishAsk(r, q) {
  askResult.value = r
  // 只留最近 3 轮（6 条消息）—— 再多的上下文对"翻日记"没有帮助，只会稀释注意力
  askHistory.value = [...askHistory.value, { role: 'user', text: q }, { role: 'ai', text: r.answer }].slice(-6)
}

// ---- 引用定位：点引用卡 → 打开那条记忆 → 高亮问题里的词并滚到第一处 ----
// 为什么不是"直接复用 snippet"：snippet 只是正文开头 90 字，常常不是答案用到的那一段。
const detailHi = ref({ id: 0, words: [] })
const HI_STOP = /[我你他她它的了吗呢吧啊呀嘛？?，,。.!！、；;：:“”"'（）()【】\s]/g
const HI_NOISE = /^(什么|怎么|哪些|哪个|多少|时候|是不|不是|记得|知道|我的|你的|告诉|帮我)$/
/** 从当前问题里抽"可高亮词"：优先长词，再用 2 字片段补，噪声片段剔掉 */
function questionWords() {
  const segs = String(askQ.value || '').match(/[\u4e00-\u9fa5A-Za-z0-9]{2,}/g) || []
  const out = new Set()
  for (const raw of segs) {
    const t = raw.replace(HI_STOP, '')
    if (t.length < 2) continue
    out.add(t)
    if (t.length > 4) for (let i = 0; i + 2 <= t.length; i++) out.add(t.slice(i, i + 2))
  }
  return [...out].filter((w) => !HI_NOISE.test(w)).sort((a, b) => b.length - a.length).slice(0, 10)
}
/** 从回答里抽候选词：日期/名词往往是答案真正用到的那几个字 */
function answerWords() {
  const out = new Set()
  for (const raw of String(askResult.value?.answer || '').match(/[\u4e00-\u9fa5A-Za-z0-9]{2,6}/g) || []) {
    const t = raw.replace(HI_STOP, '')
    if (t.length >= 2 && !HI_NOISE.test(t)) out.add(t)
  }
  return [...out].slice(0, 14)
}
/** 兜底：整句高亮"最像答案依据"的那一句（词都对不上时至少指个位置） */
function bestSentence(body, words) {
  if (!words.length) return ''
  const sents = String(body || '').split(/(?<=[。！？!?\n])/).filter((s) => s.trim().length > 6)
  let best = ''
  let bestScore = 0
  for (const s of sents) {
    let n = 0
    for (const w of words) if (s.includes(w)) n++
    if (n > bestScore) {
      bestScore = n
      best = s
    }
  }
  return bestScore > 0 ? best : ''
}
const detailSegs = computed(() => {
  const e = detailEntry.value
  if (!e) return []
  const text = String(e.content || '')
  const words = detailHi.value.id === e.id ? detailHi.value.words.filter((w) => w && text.includes(w)) : []
  if (!words.length) return [{ t: text, hi: false }]
  // 长词优先，避免「台灯」把「台灯坏了」切碎后短词再也匹配不上
  const sorted = [...new Set(words)].sort((a, b) => b.length - a.length)
  const out = []
  let i = 0
  // 每轮 i 至少 +1，循环必然终止；不能加"最多切 600 片"的保护 —— 那会把长正文直接截断
  while (i < text.length) {
    let hit = ''
    for (const w of sorted) {
      if (text.startsWith(w, i)) {
        hit = w
        break
      }
    }
    if (hit) {
      out.push({ t: hit, hi: true })
      i += hit.length
    } else {
      const last = out[out.length - 1]
      if (last && !last.hi) last.t += text[i]
      else out.push({ t: text[i], hi: false })
      i++
    }
  }
  return out
})
// 详情一打开就把第一处高亮滚到视野中间（详情弹窗自己会滚动）。
// ⚠ 必须放进 onMounted：detailEntry 这个 ref 在本文件靠后的位置才声明，
//   在 setup 顶层直接 watch(detailEntry) 会撞上 TDZ（Cannot access before initialization）。
onMounted(() => {
  watch(detailEntry, async (e) => {
    if (!e || detailHi.value.id !== e.id) return
    await nextTick()
    const el = document.querySelector('.detail-dialog mark.hl')
    if (el && typeof el.scrollIntoView === 'function') el.scrollIntoView({ block: 'center', behavior: 'smooth' })
  })
})

function openAskSource(s) {
  const e = store.entries.find((x) => x.id === s.id)
  // 高亮哪一段：先试问题里的词，再试回答里的词，都对不上就整句高亮"最像依据"的那句。
  // 三级兜底的目的是"点进去一定能看到东西被指着"，而不是点了却什么也没发生。
  let words = []
  if (e) {
    const body = String(e.content || '')
    const qs = questionWords()
    words = qs.filter((w) => body.includes(w))
    if (!words.length) words = answerWords().filter((w) => body.includes(w)).slice(0, 6)
    if (!words.length) {
      const sent = bestSentence(body, [...qs, ...answerWords()])
      if (sent) words = [sent]
    }
  }
  detailHi.value = { id: s.id, words }
  askOpen.value = false
  if (e) detailEntry.value = e
  else tip('这条记忆暂时打不开，去对应岛里看看吧')
}
// 隐私开关挡住了问答时，从这里直接去改设置（不用自己找侧栏）
function goPrivacy() {
  askOpen.value = false
  router.push({ name: 'privacy' })
}

// ---- 问拾光：语音提问 ----
// 直接复用写作弹窗那套录音（16kHz WAV + ai/asr），只是把结果灌进问题框并立刻发问：
// 手机上敲「我第一次看海是什么时候」要十几秒，说一句只要两秒。
const {
  state: askVoiceState,
  seconds: askVoiceSeconds,
  toggle: askVoiceToggle,
  stop: askVoiceStop,
  cancel: askVoiceCancel,
} = useVoiceInput({
  onText(text) {
    const t = String(text || '').trim()
    if (!t) return
    askQ.value = t
    // 说完直接问，少一步"再点发送"；只识别到一两个字时仍交给用户确认
    if (t.length >= 2) doAsk()
  },
  onError(msg) {
    tip(msg)
  },
})
const askVoiceLabel = computed(() => {
  if (askVoiceState.value === 'busy') return '识别中…'
  if (askVoiceState.value === 'rec') return `录音中 ${askVoiceSeconds.value}s，再点一下结束`
  return '语音提问（点一下开始，说完再点一下）'
})
function onAskVoice() {
  if (!auth.isLogin) {
    tip('请先登录后再使用语音提问')
    return
  }
  if (askVoiceState.value === 'rec') askVoiceStop()
  else askVoiceToggle()
}

onMounted(async () => {
  // 引导进度先拿到再判断：本地 step 还是 0 的时候直接 advance(1)，
  // 对一个早就走完引导的账号来说会读到错的步骤（后端是 max，但本地会被写成 1）。
  await guide.load()
  loadFansCount()
  // 探测本用户可用的 AI 能力（总开关 × 用户级开关），供「保存后 AI 选项」使用
  loadAiPerm()
  // 从首页「记忆地图」点进来会带 ?island=小岛名，直接定位到那座岛
  const wantIsland = typeof route.query.island === 'string' ? route.query.island.trim() : ''
  // 广场卡片「⋯ → 修改」会带 ?edit=<记忆 id> 跳过来：
  // 正文只有一份(在记忆库), 所以广场不另做编辑器, 直接在这里打开同一条的修改弹窗。
  const wantEdit = Number(route.query.edit) || 0
  // 广场横幅「分享一段时光」带 ?compose=1 跳过来: 直接打开写日记的弹窗
  const wantCompose = route.query.compose === '1'
  if (browseUid.value) {
    browseName.value = route.query.uname || ''
    loadBrowse()
  } else {
    // 「那年今日」只对自己的记忆有意义，浏览别人时不要弹
    loadOnThisDay()
    store
      .load(true)
      .then(() => {
        // 新用户引导：停在「写一篇日记」这一步时，如果库里已经有记忆，
        // 说明早就写过了（比如换了浏览器/清了缓存），不必再让人家从头来一遍。
        // ★ 重放（「请教我」）时不要跳：用户就是想把"写第一篇日记"这段再听一遍，
        //   库里已经有 20 条记忆也不能直接把他送到第 2 步。
        if (guide.step === 1 && store.entries.length && !guide.replaying) guide.advance(2)
        if (wantCompose) openAdd()
        if (!wantEdit) return
        const hit = store.entries.find((e) => Number(e.id) === wantEdit)
        if (hit) openEdit(hit)
        else tip('这条记忆可能已经被删除了')
      })
      .catch((e) => tip(e.message || '加载记忆失败'))
  }
  if (wantIsland) {
    // 数据是异步来的，等下一拍让 islandOptions 先算出来再决定能不能落到这个值上
    setTimeout(() => {
      if (islandOptions.value.includes(wantIsland)) island.value = wantIsland
    }, 300)
  }
  // 兼容旧的 ?share=1 入口(广场那边已经没有「共享记忆」按钮了): 提示一下怎么分享
  if (route.query.share === '1') {
    setTimeout(() => tip('挑一条回忆，点卡片上的「分享到广场」，它就会出现在广场信息流里'), 500)
  }
})

// 从别处(广场/首页/另一个标签页)回到记忆库时重新拉一次:
// 记忆库现在和「拾光广场」共用同一批记忆, 切回来必须看到最新条数,
// 否则会出现「广场明明发了, 记忆库还是空」(2026-10-21 用户反馈)。
let lastHiddenAt = 0
function onMemoryVisible() {
  if (document.visibilityState !== 'visible') {
    lastHiddenAt = Date.now()
    return
  }
  if (Date.now() - lastHiddenAt < 3000) return
  if (browseUid.value) loadBrowse()
  else store.load(true).catch(() => {})
}
onMounted(() => {
  document.addEventListener('visibilitychange', onMemoryVisible)
  document.addEventListener('click', onDocClickForDd)
  scheduleCapsuleUnlock()
  syncSkyNarrow()
  window.addEventListener('resize', syncSkyNarrow)
  window.addEventListener('keydown', skyKeydown)
})
onUnmounted(() => {
  document.removeEventListener('visibilitychange', onMemoryVisible)
  document.removeEventListener('click', onDocClickForDd)
  window.removeEventListener('resize', syncSkyNarrow)
  window.removeEventListener('keydown', skyKeydown)
  clearTimeout(capTimer)
})

watch(browseUid, (uid) => {
  // 换人浏览/回到自己, 粉丝数与名单都要跟着换
  loadFansCount()
  if (uid) {
    browseName.value = route.query.uname || ''
    loadBrowse()
  } else {
    browseEntries.value = []
    store.load(true).catch((e) => tip(e.message || '加载记忆失败'))
  }
})

// 背景图右下角睡猫的随机想法
const CAT_THOUGHTS = [
  '这本日记…写的是我?',
  '睡前的记忆最温柔了…',
  '嗯…这条记忆有小鱼干味…',
  '再眯一会…就一会…',
  '呼噜…呼噜…',
]

// 搜索关键词: 输入即时响应, 列表过滤经防抖, 避免逐字重算
const { source: keyword, debounced: keywordDeb } = useDebouncedRef('', 200)
const openMenu = ref('')

// 第一栏默认项：用「全部空间」而不是「全部记忆空间」——
// 按钮宽度是按背景图定位的百分比，6 个字会被省略号截断，4 个字刚好完整显示
const ALL_SPACE = '全部空间'
// 所属空间由用户输入, 筛选选项从已有数据动态生成
const spaceOptions = computed(() => [ALL_SPACE, ...new Set(sourceEntries.value.map((e) => e.space))])

// 第二栏「小岛」：选项就是你已有小岛的名字（岛上得真有记忆，空岛不列）
const ALL_ISLAND = '全部小岛'
const islandOptions = computed(() => [ALL_ISLAND, ...new Set(sourceEntries.value.map((e) => e.island).filter(Boolean))])
const timeOptions = TIME_OPTIONS

const space = ref(ALL_SPACE)
const island = ref(ALL_ISLAND)
const time = ref(timeOptions[0])

const pickers = { space, island, time }

function toggle(menu) {
  openMenu.value = openMenu.value === menu ? '' : menu
}

function pick(field, value) {
  pickers[field].value = value
  openMenu.value = ''
}

function inTime(date, range) {
  const target = new Date(date).getTime()
  const now = new Date()
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const day = 86400000
  if (range === '今天') return target >= startOfDay
  if (range === '本周') return target >= startOfDay - 6 * day
  if (range === '本月') {
    const d = new Date(date)
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()
  }
  return true
}

// ★ 2026-10-29 语义搜索兜底
// 字面搜索只比标题/类型/空间名/小岛名（连正文都不搜）：「大理」永远搜不到
// 「那天风很大，我们坐在洱海边」。所以字面一条都不命中时，交给服务端按**意思**找——
// 用的是 3D 摆件那套 text-embedding-v3（server/memorySearch.js）。
// 只在"搜不到"时触发：常规搜索零延迟，也不白花向量额度。
const semanticIds = ref(null) // null = 没走兜底 | Set = 意思相近的记忆 id
const semSearching = ref(false)
const semDisabled = ref(false)
let semSeq = 0

// 字面命中条数：不套空间/岛屿/时间筛选，只判断"这个词本身有没有搜到东西"
const literalHitCount = computed(() => {
  const k = keywordDeb.value
  if (!k) return 0
  return sourceEntries.value.filter(
    (e) =>
      String(e.title || '').includes(k) ||
      String(e.type || '').includes(k) ||
      String(e.space || '').includes(k) ||
      String(e.island || '').includes(k),
  ).length
})

async function runSemanticSearch() {
  const k = keywordDeb.value.trim()
  const my = ++semSeq
  if (!k || literalHitCount.value) {
    semanticIds.value = null
    semSearching.value = false
    return
  }
  semSearching.value = true
  try {
    const r = await cloudApi.semanticSearch({ q: k })
    if (my !== semSeq) return
    semDisabled.value = !!r?.disabled
    semanticIds.value = new Set(Array.isArray(r?.ids) ? r.ids : [])
  } catch {
    if (my !== semSeq) return
    semanticIds.value = null
  } finally {
    if (my === semSeq) semSearching.value = false
  }
}
watch([keywordDeb, literalHitCount], runSemanticSearch)

const semHint = computed(() => {
  if (semSearching.value) return '正在按意思找相近的记忆…'
  if (semDisabled.value) return '换个具体的词试试，或清空搜索看全部记忆'
  return '换个说法试试，或清空搜索看全部记忆'
})

// 搜索(标题/类型/所属空间/小岛) + 三个筛选共同作用于列表
const filtered = computed(() =>
  sourceEntries.value.filter((e) => {
    if (keywordDeb.value) {
      const k = keywordDeb.value
      // 几个字段都做空值兜底：老数据里 type/island 可能为空，直接 includes 会抛错
      const hit =
        String(e.title || '').includes(k) ||
        String(e.type || '').includes(k) ||
        String(e.space || '').includes(k) ||
        String(e.island || '').includes(k)
      // 字面没命中就看语义兜底的结果（两条都没有才算真没找到）
      if (!hit) {
        const sem = semanticIds.value
        if (!sem || !sem.has(e.id)) return false
      }
    }
    if (space.value !== ALL_SPACE && e.space !== space.value) return false
    if (island.value !== ALL_ISLAND && e.island !== island.value) return false
    if (time.value !== timeOptions[0] && !inTime(e.date, time.value)) return false
    return true
  }),
)

// 这条是"字面没命中、靠意思找出来的"（只在这种卡片上打标，字面命中的不必标）
function isSemanticHit(e) {
  const sem = semanticIds.value
  if (!sem || !sem.has(e.id)) return false
  const k = keywordDeb.value
  if (!k) return false
  return !(
    String(e.title || '').includes(k) ||
    String(e.type || '').includes(k) ||
    String(e.space || '').includes(k) ||
    String(e.island || '').includes(k)
  )
}

// 时光统计：按**小岛**统计你写下的记忆条数（原来按 type，而 type 早就不能填了，永远只有"其他"）
const stats = computed(() => {
  const byIsland = {}
  for (const e of sourceEntries.value) {
    const k = e.island || e.space || '未命名小岛'
    byIsland[k] = (byIsland[k] ?? 0) + 1
  }
  return byIsland
})

// ---- 添加/修改小弹窗 ----
// ★ 表单里已经没有 标题 / 类型 / 内容种类(kind) / 作者 了：
//   标题由服务端读 content 用 AI 生成（server/index.js 的 generateTitle），
//   所以 emptyForm 里也不再有这些键 —— 保存时自然不会把它们提交上去。
// 本地日期(YYYY-MM-DD)。★ 不能用 toISOString(): 那是 UTC, 国内 00:00~08:00 写记忆
// 会被记成"昨天", 记忆库里看到日期差一天。
function today() {
  const d = new Date()
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function emptyForm() {
  return {
    id: null,
    // 默认落在第一个主题屿; select 只认 ISLAND_OPTIONS 里的值, 空串会导致显示与数据不一致
    space: ISLAND_OPTIONS[0],
    date: today(),
    content: '',
    photo: '',
    photos: [],
    video: '',
    videoName: '',
    audio: '',
    audioName: '',
    // ★ 新建记忆默认「仅自己可见」。隐私设置里选「创建时手动选择」时，
    //   弹窗会多出一个可见范围选择器，把这个值改成 1 才会公开到广场。
    is_public: 0,
  }
}

const showDialog = ref(false)
const form = ref(emptyForm())

// ---- 隐私设置里的「新建记忆的默认可见性」----
// 'self'   = 仅自己可见：新建的记忆一律私密，弹窗里只给一句说明
// 'manual' = 创建时手动选择：弹窗里出现「这条记忆谁能看见」，由用户当次决定
// ★ 2026-10-27：之前这两个单选项只写进了 user_settings，前端从来没人读，所以怎么点都没效果。
const visMode = ref('self')
async function loadVisMode() {
  if (!auth.isLogin) {
    visMode.value = 'self'
    return
  }
  try {
    const s = await cloudApi.getSettings()
    visMode.value = s?.default_vis === 'manual' ? 'manual' : 'self'
  } catch {
    // 读不到设置时按"仅自己可见"处理：宁可存得更严，用户随时能手动分享
    visMode.value = 'self'
  }
}

// ---- 弹窗拖动: 按住标题栏拖动, 用 translate 偏移实现(标题栏上的关闭按钮不参与拖动) ----
const dialogDrag = ref({ x: 0, y: 0 })
let dialogDragState = null
const dialogDragStyle = computed(() =>
  dialogDrag.value.x || dialogDrag.value.y
    ? { transform: `translate(${dialogDrag.value.x}px, ${dialogDrag.value.y}px)` }
    : {}
)
function onDialogDragStart(e) {
  if (e.target.closest('button')) return
  dialogDragState = {
    sx: e.clientX,
    sy: e.clientY,
    ox: dialogDrag.value.x,
    oy: dialogDrag.value.y,
  }
  window.addEventListener('pointermove', onDialogDragMove)
  window.addEventListener('pointerup', onDialogDragEnd)
}
function onDialogDragMove(e) {
  if (!dialogDragState) return
  dialogDrag.value = {
    x: dialogDragState.ox + (e.clientX - dialogDragState.sx),
    y: dialogDragState.oy + (e.clientY - dialogDragState.sy),
  }
}
function onDialogDragEnd() {
  dialogDragState = null
  window.removeEventListener('pointermove', onDialogDragMove)
  window.removeEventListener('pointerup', onDialogDragEnd)
}

// ---- 两步选岛: 保存时决定记忆放入哪座岛屿 ----
// mode='new'   新建一座岛(名字取自输入, 留空则自动命名); 后端按名字自动建空间
// mode='existing' 选「我的记忆空间」里已有的岛; 若一座都没有, 界面提示"暂时还没有"
const mySpaces = ref([])
const spaceTarget = ref({ mode: 'new', newName: '', existingId: null })
// 自定义岛屿下拉的展开状态（原生 <select> 的下拉浮层颜色改不动，见模板注释）
const stOpen = ref(false)
const curSpaceText = computed(() => {
  const s = mySpaces.value.find((x) => Number(x.id) === Number(spaceTarget.value.existingId))
  if (!s) return '请选择一座岛屿'
  return `${s.name}（${s.item_count || 0}/${ROOM_CAPACITY} 条记忆${islandFull(s) ? ' · 已满' : ''}）`
})
// 弹窗底部「这条会存到哪」要显示的岛名：选已有的取名字，新建的取输入框（留空就用默认名）
const destName = computed(() => {
  if (spaceTarget.value.mode === 'new') {
    return spaceTarget.value.newName.trim() || `我的第 ${mySpaces.value.length + 1} 座岛`
  }
  const s = mySpaces.value.find((x) => Number(x.id) === Number(spaceTarget.value.existingId))
  return s?.name || '所选岛屿'
})
function pickSpace(s) {
  spaceTarget.value.existingId = s.id
  stOpen.value = false
}
function onDocClickForDd(e) {
  if (stOpen.value && !e.target.closest('.st-dd')) stOpen.value = false
}

async function loadMySpaces() {
  try {
    mySpaces.value = (await cloudApi.listSpaces()) || []
  } catch {
    mySpaces.value = []
  }
}

// 把两步选择解析成最终要保存的「空间名」(后端 ensureSpace 按名建/找 —— 只在"新建"时才用到)
const resolvedSpaceName = computed(() => {
  if (spaceTarget.value.mode === 'new') {
    return (spaceTarget.value.newName || '').trim() || `我的第 ${mySpaces.value.length + 1} 座岛`
  }
  const s = mySpaces.value.find((x) => Number(x.id) === Number(spaceTarget.value.existingId))
  return s ? s.name : ''
})

// 「已有岛屿」选中的空间 id(可能为空)
const existingSpaceId = computed(() =>
  spaceTarget.value.mode === 'existing' ? Number(spaceTarget.value.existingId) || 0 : 0,
)

function setTargetMode(mode) {
  spaceTarget.value.mode = mode
  stOpen.value = false
  if (mode === 'existing' && mySpaces.value.length && !spaceTarget.value.existingId) {
    // 优先选一座**没满**的岛；全都满了就停在列表第一座（选中时会立刻弹提示）
    const free = mySpaces.value.find((s) => !islandFull(s))
    spaceTarget.value.existingId = (free || mySpaces.value[0]).id
  }
}

// ---- 岛屿容量上限（与后端 MAX_ITEMS_PER_SPACE 严格保持一致）----
// 一间 3D 房间最多摆 13 件记忆家具；达到上限后不能再往这座岛里加。
const ROOM_CAPACITY = 13
// 用户选中了已满的岛时，用它驱动「请选择其他岛屿或新建岛屿」提示框
const overflowIsland = ref(null)
function islandCount(s) {
  return Number(s && s.item_count) || 0
}
function islandFull(s) {
  return islandCount(s) >= ROOM_CAPACITY
}
// 选中「已有岛屿」后立刻校验：选到满岛就弹框，并把选择切到一座没满的岛（没有则切到新建）
watch(
  () => spaceTarget.value.existingId,
  (id) => {
    if (!id || spaceTarget.value.mode !== 'existing') return
    const s = mySpaces.value.find((x) => Number(x.id) === Number(id))
    if (!s || !islandFull(s)) return
    overflowIsland.value = { name: s.name, count: islandCount(s) }
    const free = mySpaces.value.find((x) => !islandFull(x))
    if (free) spaceTarget.value.existingId = free.id
    else {
      spaceTarget.value.mode = 'new'
      spaceTarget.value.existingId = null
    }
  },
)

// 满岛提示框的两个出口：换一座没满的岛 / 直接去新建
function overflowPickOther() {
  overflowIsland.value = null
  spaceTarget.value.mode = 'existing'
  const free = mySpaces.value.find((x) => !islandFull(x))
  spaceTarget.value.existingId = free ? free.id : null
}
function overflowPickNew() {
  overflowIsland.value = null
  setTargetMode('new')
}

// ---- 保存后的 AI 增强选项 ----
// 需求（第二版）：保存后**无论管理员有没有开权限都要弹**这个多选框；
// 没开通的能力仍然列出来，勾选时提示「未获取到权限」，确认时跳过它。
const aiPerm = ref({ reply: false, image: false, video: false })
// 权限还没问过服务端时不要拿它做 UI 判断：初始值全是 false，
// 直接拿来 disable 会让"AI 明明可用却灰着"闪一下（甚至一直灰，如果没触发过加载）。
const aiPermReady = ref(false)
const aiAssist = ref(null) // { entry, image, video, polish } | null
const aiBusy = ref(false)
// 三项都没勾 → "开始生成"必须不可点（默认就是全不选，避免用户点了没反应）
const aiAnyPicked = computed(() => {
  const a = aiAssist.value
  return !!(a && (a.image || a.video || a.polish))
})
// 弹窗顶部说明：新建说「已经放进房间了」，修改说「修改已保存」
const aiLead = computed(() => {
  const a = aiAssist.value
  if (!a) return ''
  const name = a.entry?.title || '这条记忆'
  // 三项都没开通时勾不动，先说清楚原因，别让用户以为界面坏了
  const none = !aiPerm.value.image && !aiPerm.value.video && !aiPerm.value.reply
  if (none) {
    return a.mode === 'edit'
      ? `「${name}」的修改已保存。AI 能力还没有对你这台设备开通，下面的选项暂时都点不动。`
      : `「${name}」已经放进房间了。AI 能力还没有对你这台设备开通，下面的选项暂时都点不动。`
  }
  return a.mode === 'edit'
    ? `「${name}」的修改已保存。以下 AI 能力可以多选，也可以都不选。`
    : `「${name}」已经放进房间了。以下 AI 能力可以多选，也可以都不选。`
})

// ---- AI 生成进度卡 ----
// 图片 / 视频 / 润色各自的实时状态，让用户看得见「开始生成 → 生成中 → 生成完成」。
// state: wait 即将开始 | run 生成中 | done 生成完成 | fail 生成失败
const aiTasks = ref([])
const aiTaskTitle = ref('')
const aiRunning = computed(() =>
  aiTasks.value.some((t) => t.state === 'wait' || t.state === 'run'),
)
let aiClearTimer = null
// 全部跑完后再留 5 秒让用户看到「生成完成」，然后自动收起
watch(aiRunning, (run) => {
  clearTimeout(aiClearTimer)
  if (run) return
  if (!aiTasks.value.length) return
  aiClearTimer = setTimeout(() => {
    aiTasks.value = []
  }, 5000)
})

function aiStateText(t) {
  if (t.state === 'wait') return '开始生成'
  if (t.state === 'run') return '生成中…'
  if (t.state === 'done') return '生成完成'
  return '生成失败'
}

function aiSetState(key, state) {
  const t = aiTasks.value.find((x) => x.key === key)
  if (t) t.state = state
}

// 视频是分钟级异步任务：提交不等于完成，真正的完成由 store 轮询回来后告知
watch(
  () => store.lastVideoFinish,
  (n) => {
    if (!n || !n.at) return
    if (!aiTasks.value.some((t) => t.key === 'video')) return
    aiSetState('video', n.ok ? 'done' : 'fail')
  },
)

// 能力 → 中文名（提示用）
const AI_LABEL = { image: 'AI 封面图片', video: 'AI 记忆视频', polish: '文字润色' }
// 界面勾选字段 → 权限字段（润色走 reply 权限）
const AI_PERM_KEY = { image: 'image', video: 'video', polish: 'reply' }

async function loadAiPerm() {
  try {
    // ★ 必须 force：refreshAiStatus 会把结果缓存住，如果首次调用发生在登录前
    //   （aiPerm=null），之后一直返回 null，弹窗就永远判成"无权限"。强制刷新一次最稳。
    await refreshAiStatus(true)
    aiPerm.value = aiPermInfo()
  } catch {
    aiPerm.value = { reply: false, image: false, video: false }
  } finally {
    aiPermReady.value = true
  }
}

function aiOptionAllowed(kind) {
  return !!aiPerm.value[AI_PERM_KEY[kind]]
}

function openAiAssist(entry, mode = 'create') {
  // 需求：AI 生图 / 润色语言 / 生视频三项「默认为不选择」。
  // 一律全不勾，用户自己点，避免误触发额度和误生成。
  // ★ 2026-10-29：mode='edit' 是「修改后保存」也弹这个框（用户要求，替换原来只弹
  //   一句「修改已保存」的做法）。文案要区分「已放进房间」和「修改已保存」。
  aiAssist.value = {
    entry,
    mode,
    image: false,
    video: false,
    polish: false,
  }
}

// ---- 语音输入：说完转成文字，直接接在正文末尾（不清空已经手打的内容）----
const {
  state: voiceState,
  seconds: voiceSeconds,
  stop: voiceStop,
  cancel: voiceCancel,
  toggle: voiceToggle,
} = useVoiceInput({
  onText(text) {
    const cur = String(form.content || '').trimEnd()
    form.content = cur ? `${cur}\n${text}` : text
  },
  onError(msg) {
    tip(msg)
  },
})

const voiceLabel = computed(() => {
  if (voiceState.value === 'busy') return '识别中…'
  if (voiceState.value === 'rec') return `录音中 ${voiceSeconds.value}s`
  return '语音输入'
})

function onVoiceClick() {
  if (!auth.isLogin) {
    tip('请先登录后再使用语音输入')
    return
  }
  // 正在录音时点一下就结束并转文字（不搞长按，鼠标/触屏都能用）
  if (voiceState.value === 'rec') voiceStop()
  else voiceToggle()
}

// 勾选了没权限的项：立刻提示（需求：选择时提示没获取权限）
function onAiOptChange(kind) {
  const a = aiAssist.value
  if (!a || !a[kind]) return
  if (!aiOptionAllowed(kind)) {
    tip(`还没有获取到「${AI_LABEL[kind]}」的权限，需要管理员在管理中心开启`)
  }
}

async function runAiAssist() {
  const a = aiAssist.value
  if (!a || aiBusy.value) return
  const entry = a.entry
  const queue = []
  const denied = []
  if (a.image) {
    if (aiOptionAllowed('image')) queue.push('image')
    else denied.push(AI_LABEL.image)
  }
  if (a.video) {
    if (aiOptionAllowed('video')) queue.push('video')
    else denied.push(AI_LABEL.video)
  }
  if (a.polish) {
    if (aiOptionAllowed('polish')) queue.push('polish')
    else denied.push(AI_LABEL.polish)
  }
  if (!queue.length) {
    // 一个能用的都没选：直接关掉并说明原因，不必转圈
    tip(denied.length ? `未获取到「${denied.join('、')}」的权限，请让管理员开启后再试` : '没有选择任何 AI 处理')
    aiAssist.value = null
    return
  }
  aiBusy.value = true
  aiTaskTitle.value = entry.title || '这条记忆'
  aiTasks.value = queue.map((k) => ({ key: k, label: AI_LABEL[k], state: 'wait' }))
  // 弹窗让位给进度卡：视频是分钟级任务，不该把用户锁在弹窗里干等
  aiAssist.value = null
  try {
    await Promise.allSettled(queue.map((k, i) => runAiTask(k, entry, i)))
  } finally {
    aiBusy.value = false
  }
  if (denied.length) tip(`「${denied.join('、')}」未获取权限，已跳过`)
}

/**
 * 跑一项 AI 任务，并同步它在进度卡上的状态。
 * 逐个错开 260ms 起步：三个任务同时点亮再同时完成，进度卡就晃一下没意义了。
 */
async function runAiTask(kind, entry, i) {
  await new Promise((r) => setTimeout(r, i * 260))
  aiSetState(kind, 'run')
  try {
    if (kind === 'image') await runAiImage(entry)
    else if (kind === 'video') await runAiVideo(entry)
    else await runAiPolish(entry)
    // 视频提交完还在后台跑，完成状态由 lastVideoFinish 的 watch 来置
    if (kind !== 'video') aiSetState(kind, 'done')
  } catch (e) {
    aiSetState(kind, 'fail')
    // 把失败原因挂到卡片上 —— 只显示「生成失败」用户没法判断是权限、额度还是网络
    const t = aiTasks.value.find((x) => x.key === kind)
    if (t) t.err = e?.message || '未知错误'
    console.warn(`[AI] ${kind} 失败:`, e)
  }
}

// 三个执行体都不再自己吞掉异常：抛出去让 runAiTask 把进度卡标成「生成失败」
async function runAiImage(entry) {
  const cover = await generateMemoryCover(entry.title, entry.content, { force: true })
  const err = getLastCoverError()
  const denied = !cover && isPermissionDenied(err)
  await cloudApi.updateItem({ id: entry.id, ai_cover: cover || '', ai_denied: denied ? 1 : 0 })
  const idx = store.entries.findIndex((e) => e.id === entry.id)
  if (idx >= 0) {
    if (cover) store.entries[idx].aiCover = cover
    store.entries[idx].aiDenied = denied
  }
  if (entry) entry.aiCover = cover || entry.aiCover
  if (!cover) {
    if (denied) throw new Error('管理员未开启 AI 生图权限')
    throw new Error(err || '没有拿到图片')
  }
  // 出图失败时 generateMemoryCover 会退回本地 Canvas 配色封面（dataURL）。
  // 仍然存下来（总比没有好），但要如实告诉用户这次不是 AI 画的。
  if (err) tip('AI 出图暂时不可用，已先用本地配色封面代替：' + err)
}

async function runAiVideo(entry) {
  await store.startVideo(entry.id, 5)
}

async function runAiPolish(entry) {
  const src = String(entry.content || '').trim()
  if (!src) throw new Error('这条记忆还没有正文，没什么可润色的')
  // ★ 按用户要求：润色以「标题 + 正文」为依据，结果**直接替换**原来的正文。
  const out = await chatWithDeepSeek([
    {
      role: 'system',
      content:
        '你是「拾光」记忆 App 的文字润色助手。用户会给你一条记忆的标题和正文，' +
        '请以标题为线索，把正文润色得更通顺、更有画面感、更适合当作日记读。' +
        '必须保留原意、第一人称和所有事实细节（人名、地点、时间、数字都不能改），' +
        '不要添加原文没有的内容，不要写成作文腔，也不要复述标题。' +
        '只输出润色后的正文，不要任何解释、标题、前缀、引号或 markdown。',
    },
    {
      role: 'user',
      content: `标题：${entry.title || '（无标题）'}\n正文：${src}`,
    },
  ])
  const polished = String(out || '')
    .trim()
    // 模型偶尔会带「正文：」前缀或整体加引号，去掉再比对/落库
    .replace(/^(正文|润色后(的)?(正文)?)[：:]\s*/i, '')
    .replace(/^["“']+|["”']+$/g, '')
    .trim()
  if (!polished) throw new Error('没有拿到润色结果')
  if (polished === src) {
    tip('这条记忆的正文已经足够顺畅，润色后没有变化')
    return
  }
  // 只改正文：不走 updateEntry，避免它顺带重新生成封面（会和「AI 图片」打架）
  await cloudApi.updateItem({ id: entry.id, content: polished })
  entry.content = polished
  const idx = store.entries.findIndex((e) => e.id === entry.id)
  if (idx >= 0) store.entries[idx].content = polished
  if (detailEntry.value && detailEntry.value.id === entry.id) detailEntry.value.content = polished
  tip('已润色，正文已替换为润色后的内容')
}

async function openAdd() {
  form.value = emptyForm()
  // 胶囊选择每次都归零：上一次选了「1 年后」不能让下一条记忆也悄悄被封起来
  capsuleChip.value = 'off'
  capsuleDate.value = ''
  dialogDrag.value = { x: 0, y: 0 }
  // 先把「我的记忆空间」的岛列表拉回来, 再决定弹窗默认停在哪一步。
  // 若先把弹窗打开、列表还在路上, 用户看到的默认项是「新建岛屿」(
  // spaceTarget 的初值), 一不小心保存就会多出一座岛。
  await loadMySpaces()
  // 顺手刷新一次 AI 权限：管理员可能刚改过总开关，保存后弹不弹 AI 选项取决于它
  await loadAiPerm()
  // 隐私设置可能刚在「设置」页改过，每次打开都读一遍，保证当次新建就按新规则走
  await loadVisMode()
  // 默认落在一座**没满**的岛上；全满（或一座都没有）就切到「新建岛屿」
  const free = mySpaces.value.find((s) => !islandFull(s))
  spaceTarget.value = free
    ? { mode: 'existing', newName: '', existingId: free.id }
    : { mode: 'new', newName: '', existingId: null }
  showDialog.value = true
}

async function openEdit(entry) {
  form.value = { ...emptyForm(), ...entry }
  // ★ 标题不带进表单：标题归 AI 管，保存时后端会拿新正文重新起一个。
  //   留着它只会让后端以为"调用方显式指定了标题"从而跳过重新生成。
  delete form.value.title
  // 同理，类型/内容种类/作者这些已废弃的字段也不要回传
  delete form.value.kind
  delete form.value.author
  delete form.value.type
  // photos 保证是数组(旧条目只有 photo 单图时也收进来); video/audio 字段缺失时兜底为空
  form.value.photos = Array.isArray(entry.photos) ? [...entry.photos] : entry.photo ? [entry.photo] : []
  form.value.video = entry.video || ''
  form.value.videoName = entry.videoName || ''
  form.value.audio = entry.audio || ''
  form.value.audioName = entry.audioName || ''
  dialogDrag.value = { x: 0, y: 0 }
  // 编辑时: 若当前记忆所在岛还在「我的空间」里, 默认选「已有」并定位到它; 否则默认「新建」并预填原名
  await loadMySpaces()
  const hit = mySpaces.value.find((s) => s.name === entry.space)
  if (hit) spaceTarget.value = { mode: 'existing', newName: '', existingId: hit.id }
  else spaceTarget.value = { mode: 'new', newName: entry.space || '', existingId: null }
  showDialog.value = true
}

// 分享到拾光广场 / 取消分享(只留在记忆空间)。
// ★ 2026-10-27 起广场不再有独立的「共享记忆」页: 分享这一步就等于把这条记忆
//   发到广场信息流里(服务端会为它生成一条对应动态), 人人可见、可点赞可评论。
//   所以这里是**全站唯一的发布入口**, 广场那边不再提供「添加数据」。
async function doToggleShare(entry) {
  const next = !entry.is_public
  try {
    await store.setShared(entry.id, next)
    tip(next ? '已分享到拾光广场, 其他人可以在广场里点赞、评论' : '已取消分享, 这条记忆只留在记忆空间')
  } catch (e) {
    tip(e.message || '操作失败')
  }
}

// 分享是双向开关, 连点会来回抖动; 冷却期内直接丢弃后续点击
const toggleShare = throttleSubmit(doToggleShare, 1200)

// 公开/隐私与「分享到广场」是同一状态的两个入口, 共用同一个接口, 状态永远一致
async function toggleVisibility(entry) {
  const next = !entry.is_public
  try {
    await store.setShared(entry.id, next)
    tip(next ? '已共享, 这条记忆已经出现在拾光广场' : '已设为隐私, 这张卡片已从广场撤下')
  } catch (e) {
    tip(e.message || '操作失败')
  }
}

function closeDialog() {
  // 关弹窗时把还在录的麦克风收掉，否则会一直占着设备（浏览器地址栏小圆点不消失）
  if (voiceState.value === 'rec') voiceCancel()
  showDialog.value = false
  dialogDrag.value = { x: 0, y: 0 }
}

const detailEntry = ref(null)

// ---- 生成分享链接 ----
// 「分享管理」页早就能列/取消/删除，但一直没有创建入口，列表永远是空的。
// 这里补上唯一缺的那一环：把一条记忆生成公开链接（后端 share/create）。
const shareBusy = ref(false)
const shareLink = ref('')

async function makeShareLink(e) {
  if (!e || shareBusy.value) return
  shareBusy.value = true
  try {
    // 同一条记忆重复点不该生成一堆链接：先找已有的有效分享直接复用
    let rec = null
    try {
      const list = await cloudApi.listShares()
      rec = (list || []).find((s) => s.memory_id === e.id && s.status === 'valid') || null
    } catch {
      /* 列表拿不到就照常新建，不挡主流程 */
    }
    if (!rec) {
      rec = await cloudApi.createShare({
        memory_id: e.id,
        name: e.title || '一段时光',
        // 分享页副标题用的就是这条 meta
        meta: [e.island || e.space, e.date].filter(Boolean).join(' · '),
      })
    }
    if (!rec?.token) throw new Error('生成失败，请稍后再试')
    shareLink.value = shareLinkOf(rec.token)
    // http 下 navigator.clipboard 不存在，必须走 copyText 的 execCommand 兜底
    if (await copyText(shareLink.value)) tip('链接已复制，发给朋友就能打开')
    else tip('链接已生成，点下面的按钮复制')
  } catch (err) {
    tip(err?.message || '生成分享链接失败')
  } finally {
    shareBusy.value = false
  }
}

async function copyShareLink() {
  if (await copyText(shareLink.value)) tip('链接已复制')
  else tip('复制失败，请长按输入框里的链接手动复制')
}

// AI 产物是 /uploads/... 的相对路径，dev 下前端(5173)与后端(8787)不同源，
// 需要补成后端地址；线上同源时 ASSET_BASE 为空、原样返回。
const ASSET_BASE = (import.meta.env.VITE_CLOUD_API_BASE || '').replace(/\/api\/?$/, '')
function assetSrc(u) {
  const s = String(u || '')
  if (!s) return ''
  if (/^(https?:|data:|blob:)/i.test(s)) return s
  return s.startsWith('/') ? ASSET_BASE + s : s
}

// 详情弹窗展示全部照片(旧条目只有 photo 单图时也兜底进来)
const detailPhotos = computed(() => {
  const e = detailEntry.value
  if (!e) return []
  if (Array.isArray(e.photos) && e.photos.length) return e.photos.filter(Boolean)
  return e.photo ? [e.photo] : []
})

function openDetail(entry) {
  detailEntry.value = entry
}

// ---- 本周回顾：同一批记忆后端有缓存，这里每次打开都问一次（新写一条就会自动重算）----
const weeklyOpen = ref(false)
const weeklyLoading = ref(false)
const weeklyErr = ref('')
const weekly = ref(null)
// ★★ 从某个月的星图里点进来时必须把月份带过去：否则后端按"最近七天"数，
//    站在 11 月的星图上（右侧写着 5 条）却告诉你"这七天写了 4 条"，
//    那 4 条是 12 月的，用户只会觉得是 bug。空字符串 = 全年视图 = 真的看最近七天。
const weeklyScope = ref('')
let weeklySeq = 0
async function loadWeekly() {
  const seq = ++weeklySeq
  weeklyLoading.value = true
  weeklyErr.value = ''
  try {
    const r = await cloudApi.weeklyReview(weeklyScope.value ? { month: weeklyScope.value } : {})
    if (seq === weeklySeq) weekly.value = r
  } catch (e) {
    if (seq === weeklySeq) weeklyErr.value = e.message || '回顾没攒出来，稍后再试'
  } finally {
    if (seq === weeklySeq) weeklyLoading.value = false
  }
}
function openWeekly(ym = '') {
  weeklyScope.value = ym || ''
  weekly.value = null
  weeklyOpen.value = true
  loadWeekly()
}
function closeWeekly() {
  weeklyOpen.value = false
}
function openWeeklyItem(h) {
  const e = store.entries.find((x) => x.id === h.id)
  weeklyOpen.value = false
  if (e) {
    detailHi.value = { id: 0, words: [] }
    detailEntry.value = e
  } else tip('这条记忆暂时打不开，去对应岛里看看吧')
}

// 让 AI 看一眼这条记忆的照片（显式动作，用户点了才花钱）。// 回来的描述同时写回列表里的那条，弹窗关掉再打开也是有的。
const photoBusy = ref(false)
async function askPhotoNote() {
  const e = detailEntry.value
  if (!e || photoBusy.value) return
  photoBusy.value = true
  try {
    const r = await cloudApi.describePhoto({ id: e.id })
    const note = String(r?.note || '')
    if (note) {
      e.photoNote = note
      const hit = store.entries.find((x) => x.id === e.id)
      if (hit) hit.photoNote = note
      tip('看完了 —— 以后搜照片里的东西也能找到这条')
    }
  } catch (err2) {
    tip(err2.message || '这张照片没看成，稍后再试')
  } finally {
    photoBusy.value = false
  }
}

// 单个 File -> dataURL 的通用读取
function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const fr = new FileReader()
    fr.onload = () => resolve(fr.result)
    fr.onerror = () => reject(new Error('读取文件失败'))
    fr.readAsDataURL(file)
  })
}

// 选择照片(可多选, 最多9张, 单张≤6MB): 全部读成 dataURL 存入表单, 保存时再统一上传
const PHOTO_MAX = 9
const PHOTO_SIZE_MAX = 6 * 1024 * 1024
async function onPhotos(event) {
  const files = Array.from(event.target.files || [])
  event.target.value = ''
  if (!files.length) return
  const room = PHOTO_MAX - form.value.photos.length
  if (room <= 0) return tip('最多只能添加 ' + PHOTO_MAX + ' 张照片')
  const picked = files.slice(0, room)
  if (files.length > room) tip('最多 ' + PHOTO_MAX + ' 张, 已只取前 ' + room + ' 张')
  for (const f of picked) {
    if (f.size > PHOTO_SIZE_MAX) {
      tip('「' + f.name + '」超过 6MB, 已跳过')
      continue
    }
    try {
      const dataUrl = await fileToDataUrl(f)
      form.value.photos.push(dataUrl)
    } catch (e) {
      tip(e.message || '图片读取失败')
    }
  }
  form.value.photo = form.value.photos[0] || '' // 兼容旧展示逻辑: photo 始终指向第一张
}

function removePhoto(i) {
  form.value.photos.splice(i, 1)
  form.value.photo = form.value.photos[0] || ''
}

// 选择视频(最多1个, ≤40MB): 读成 dataURL, 保存时上传为文件
const VIDEO_SIZE_MAX = 40 * 1024 * 1024
async function onVideo(event) {
  const file = event.target.files?.[0]
  event.target.value = ''
  if (!file) return
  if (file.size > VIDEO_SIZE_MAX) {
    tip('视频不能超过 40MB, 请压缩后再选')
    return
  }
  try {
    form.value.video = await fileToDataUrl(file)
    form.value.videoName = file.name
  } catch (e) {
    tip(e.message || '视频读取失败')
  }
}

function clearVideo() {
  form.value.video = ''
  form.value.videoName = ''
}

// 选择音频(最多1个, ≤15MB): 读成 dataURL 存入表单(岛屿收音机/首页音乐面板可播放)
const AUDIO_SIZE_MAX = 15 * 1024 * 1024
async function onAudio(event) {
  const file = event.target.files?.[0]
  event.target.value = ''
  if (!file) return
  if (file.size > AUDIO_SIZE_MAX) {
    tip('音频不能超过 15MB, 请压缩后再选')
    return
  }
  try {
    form.value.audio = await fileToDataUrl(file)
    form.value.audioName = file.name
  } catch (e) {
    tip(e.message || '音频读取失败')
  }
}

function clearAudio() {
  form.value.audio = ''
  form.value.audioName = ''
}

// 提交中标志: 入库 + 附件上传期间锁住按钮, 避免连点产生重复记忆
// (AI 封面已改成后台任务, 不再让用户对着弹窗干等 10s)
const saving = ref(false)

// 保存按钮节流: 1.5s 内只认第一次点击, 冷却期内的连点直接丢弃(不做尾部补刀),
// 与 saving 锁配合双重防重复提交
const onSaveClick = throttleSubmit(() => save(), 1500)

// ---- 保存按钮的三种高亮：常态 / 按下 / 不符合 ----
// 「不符合」用红色下边框 + 抖动 + 一句说明，和"按下"的深色下边框明显区分开。
const savePressed = ref(false)
const cancelPressed = ref(false)
const saveWarn = ref(false)
const saveHint = ref('')
let saveWarnTimer = 0

function trySave() {
  if (saving.value) return
  const content = form.value.content.trim()
  const spaceName = resolvedSpaceName.value.trim()
  clearTimeout(saveWarnTimer)
  if (!content || !spaceName) {
    saveWarn.value = true
    savePressed.value = false
    saveHint.value = !content
      ? '正文还是空的 —— 内容必填，标题会由 AI 读这段内容自动生成'
      : '还没选好放进哪座岛屿，选一个或新建一座吧'
    saveWarnTimer = setTimeout(() => (saveWarn.value = false), 1600)
    return
  }
  saveWarn.value = false
  saveHint.value = ''
  onSaveClick()
}

async function save() {
  // 生图需 10s 左右, 期间按钮显示进度并锁住, 避免连点产生重复记忆
  if (saving.value) return
  // ★ 现在是「内容必填」：没有正文，服务端就没法用 AI 生成标题
  const content = form.value.content.trim()
  // 两步选岛解析出的目标空间名(后端按名自动建/找空间)
  const spaceName = resolvedSpaceName.value.trim()
  if (!content) {
    tip('写点什么吧 —— 内容必填，标题会由 AI 读这段内容自动生成')
    return
  }
  if (!spaceName) {
    tip(
      spaceTarget.value.mode === 'existing'
        ? '你还没有岛屿，请先选择「新建岛屿」'
        : '请填写新岛屿的名称，或选择已有岛屿',
    )
    return
  }
  // 标题不提交（留给服务端生成）；openEdit 已经把 entry 里的 title 删掉了，
  // 这里再兜一次，防止哪天有人从别处把 title 塞回表单。
  const data = { ...form.value, content, space: spaceName }
  delete data.title
  delete data.kind
  delete data.author
  delete data.type
  // 「已有岛屿」: 把 space_id 直接带给后端 —— 后端按 id 精确落位, 不再走「按名字找空间,
  // 找不到就新建」那条路, 所以绝不会因为名字有差异而悄悄多出一座岛。
  if (existingSpaceId.value) data.space_id = existingSpaceId.value
  // 记忆胶囊：把「开启时刻」交给服务端；选了胶囊却没定日子就先别提交，
  // 否则后端收到 0 会当普通记忆入库，用户会以为封存没生效。
  const unlockAt = form.value.id ? 0 : capsuleUnlockAt()
  if (!form.value.id && capsuleOn.value && !unlockAt) {
    tip('先挑一个开启日期吧 —— 胶囊得有"到哪天拆"的日子')
    return
  }
  if (unlockAt) {
    data.unlockAt = unlockAt
    data.is_public = 0
  }
  saving.value = true
  try {
    // 媒体先上传为文件 URL(避免 base64 直接入库), 再入库:
    // 照片每张单独传(media/upload), 视频/音频走 media/upload-av(带类型/大小校验)
    const photos = Array.isArray(data.photos) ? [...data.photos] : data.photo ? [data.photo] : []
    const uploaded = []
    for (const ph of photos) {
      if (ph && ph.startsWith('data:')) {
        try {
          const { url } = await cloudApi.uploadMedia({ dataUrl: ph })
          uploaded.push(url || ph)
        } catch (e) {
          console.warn('图片上传失败, 将使用原始数据:', e.message)
          uploaded.push(ph)
        }
      } else if (ph) {
        uploaded.push(ph)
      }
    }
    data.photos = uploaded
    data.photo = uploaded[0] || ''
    if (data.video && data.video.startsWith('data:')) {
      try {
        const { url } = await cloudApi.uploadMediaAv({ kind: 'video', dataUrl: data.video, name: data.videoName })
        if (url) data.video = url
      } catch (e) {
        tip(e.message || '视频上传失败, 已放弃该视频')
        data.video = ''
        data.videoName = ''
      }
    }
    if (data.audio && data.audio.startsWith('data:')) {
      try {
        const { url } = await cloudApi.uploadMediaAv({ kind: 'audio', dataUrl: data.audio, name: data.audioName })
        if (url) data.audio = url
      } catch (e) {
        tip(e.message || '音频上传失败, 已放弃该音频')
        data.audio = ''
        data.audioName = ''
      }
    }
    // 新增: 条目立刻入库并出现在列表(约几百毫秒)。
    // ★ 若当前用户有任意 AI 能力, 这里**先不让后台自动画封面** ——
    //   保存后我们会弹出「AI 图片/视频/润色」多选, 由用户自己决定要不要, 避免两处同时出图打架。
    const isNew = !data.id
    // 有任一 AI 权限时不自动画封面（交给弹窗里的勾选决定）；
    // 一项权限都没有时仍按老习惯后台出封面，弹窗照样弹（只作告知）。
    const anyPerm = aiPerm.value.image || aiPerm.value.video || aiPerm.value.reply
    // ★ 2026-11-16 用户反馈：管理员没开 AI 权限时，保存后后台仍会试着画封面，
    //   后端必然回「AI 生图功能已被管理员限制」，前端随即在右上角弹一条
    //   「封面生成失败，可稍后在记忆详情重新生成」—— 一条纯噪音的假警报。
    //   现在只在"不可能是权限失败"时才自动生成：
    //     · 有任意 AI 权限 → 交给下面的勾选弹窗，本来就不自动画
    //     · 一项权限都没有，且服务端根本没配生图（imageReady=false）
    //       → generateMemoryCover 会走本地 Canvas 配色封面（离线可用），照画
    //     · 一项权限都没有，但服务端配了生图、只是对这个人关着 → 不画（画了必失败）
    const autoCover = !anyPerm && !imageReady()
    let saved = null
    if (isNew) {
      saved = await store.addEntry(data, { cover: autoCover })
    } else {
      // ★ 修改后保存也弹 AI 弹窗（用户要求，替换原来只 tip「修改已保存」）：
      //   updateEntry 会把更新后的条目返回，直接拿它当弹窗目标 —— 润色/出图
      //   都要靠 entry.id 回写同一条记忆，不能传旧对象。
      const updated = await store.updateEntry(data.id, data)
      showDialog.value = false
      tip('修改已保存')
      if (updated) openAiAssist(updated, 'edit')
      return
    }
    showDialog.value = false
    if (unlockAt) {
      // 胶囊：不进列表，所以「已添加记忆」是错的提示；AI 润色/出图弹窗也别开
      //（它要展示正文，一开就等于提前拆封），引导也停在原步。
      const d = new Date(unlockAt)
      capsuleChip.value = 'off'
      capsuleDate.value = ''
      showCapsulePanel.value = true
      tip(`已封存成记忆胶囊 · 将在 ${ymdOf(unlockAt)} ${pad2n(d.getHours())}:${pad2n(d.getMinutes())} 开启 ⏳`)
      return
    }
    tip('已添加记忆')
    // 引导：日记真的写进去了，才把用户推进到"去我的记忆空间看看"这一步
    if (guide.step === 1) guide.advance(2)
    // ★ 无论管理员开没开权限都要弹（需求），没权限的项在选择时提示
    if (saved) openAiAssist(saved)
  } catch (e) {
    tip(e.message || '保存失败')
  } finally {
    saving.value = false
  }
}

// 后台封面任务的回执: 保存时已立即提示「已添加记忆」, 封面画完再提示一次,
// 让用户知道这件事真的做完了(失败也如实说, 可以在记忆详情手动重试)
watch(
  () => store.lastCoverFinish,
  (e) => {
    if (!e) return
    const name = e.title.length > 12 ? `${e.title.slice(0, 12)}…` : e.title
    // 权限类失败不提示：管理员没开生图 / 未登录时这条失败是"预期内"的，
    // 弹「生成失败」只会让用户以为系统坏了（2026-11-16 用户明确要求去掉）
    if (!e.ok) {
      if (!isPermissionDenied(e.error)) tip(`「${name}」封面生成失败, 可稍后在记忆详情重新生成`)
    }
    else if (e.error) tip(`「${name}」已用备用封面, 可在记忆详情重新生成`)
    else tip(`「${name}」的封面画好啦`)
  },
)

// 删除改成「先弹确认、再删」：delTarget 非空时显示确认框（对应验证报告 FIND-03）
const delTarget = ref(null)
const deleting = ref(false)

function remove(entry) {
  delTarget.value = entry
}

async function doRemove() {
  const entry = delTarget.value
  if (!entry || deleting.value) return
  deleting.value = true
  try {
    await store.removeEntry(entry.id)
    tip('已删除')
    delTarget.value = null
  } catch (e) {
    tip(e.message || '删除失败')
  } finally {
    deleting.value = false
  }
}
</script>

<style scoped>
.memory,
.memory * {
  box-sizing: border-box;
}

.memory {
  position: absolute;
  inset: 0;
}

/* 手机专用标题条：桌面不占位（海报上有烤好的标题） */
.mem-m-head {
  display: none;
}

.memory-figure {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  container-type: size;
}

/* ★ 2026-11-15 用户反馈「页面四周有一圈阴影」：
   画面是按 1452:941 烘焙的整页海报，屏幕比例不等于 1.54 时 contain 必然留白，
   露出来的 .index-main 底色就成了一个"画框",看着像阴影。
   这里在底下垫一层同一张图的 cover + 轻模糊 + 提亮，留白处变成画面的自然延续，
   视觉上等于铺满整页 —— 关键是主图仍然 contain，所有按百分比定位的卡片/按钮
   坐标一个都不用改（真用 cover 会把顶部的「记忆库」标题和第三行卡片裁掉）。 */
.memory-figure::before {
  content: '';
  position: absolute;
  inset: -70px;
  background: #eddcc8 url('../assets/opt/memoryBackground-sm.webp') center / cover no-repeat;
  filter: blur(24px) brightness(1.16) saturate(1.06);
  pointer-events: none;
}

/* 与 contain 绘制出的图片区域同比例同位置, 控件按图片坐标定位 */
/* ★ 内层框必须和 object-fit:contain 画出来的图片区域**完全重合**。
   老写法是 width:100% + aspect-ratio + max-height:100%：容器比图更宽时，
   max-height 把高度卡住、宽度却还是 100%，比例就破了 —— 卡片按 % 定位会整体往外偏，
   换个屏幕比例（比如 16:9 笔记本接到 4:3 投影）看起来就是"排版乱了"。
   现在用容器查询单位算出 contain 盒的真实宽高，两种极端都能对上。
   （不支持容器查询的旧浏览器仍走上面那组老声明，行为与以前一致。） */
.memory-figure-inner {
  position: relative;
  aspect-ratio: 1452 / 941;
  width: 100%;
  max-width: 100%;
  max-height: 100%;
  /* 精确的 contain 盒：宽度取「容器宽」与「按高换算的宽」的较小者 */
  width: min(100cqw, calc(100cqh * 1452 / 941));
  height: min(100cqh, calc(100cqw * 941 / 1452));
  max-width: none;
  max-height: none;
}

.memory-bg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: contain;
  pointer-events: none;
  user-select: none;
}

.ico {
  flex: none;
  width: 14px;
  height: 14px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}

/* 搜索框: 盖住背景图上的搜索框 */
.search-pill {
  position: absolute;
  left: 4.1%;
  top: 20.4%;
  width: 31.6%;
  height: 4.5%;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 6px 0 14px;
  border-radius: 999px;
  background: rgba(255, 252, 249, 0.95);
  color: #8a7a6d;
}

.search-input {
  flex: 1;
  min-width: 0;
  border: none;
  outline: none;
  background: transparent;
  font-size: 14.5px;
  color: #5c4f45;
}

/*
.search-input::placeholder {
  color: #b3a79c;
}
*/

.search-go {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border: none;
  border-radius: 50%;
  background: #f6e8dc;
  color: #a08063;
  cursor: pointer;
}

/* 筛选下拉按钮: 盖住背景图上的三个筛选胶囊 */
.filter-wrap {
  position: absolute;
  top: 20.4%;
  height: 4.3%;
}

.filter-space {
  left: 36.8%;
  width: 10.3%;
}

.filter-type {
  left: 48.2%;
  width: 9.4%;
}

.filter-time {
  left: 58.8%;
  width: 8.4%;
}

/* 谁关注我: 紧贴时间筛选右侧(同一套"盖住背景图"的定位体系) */
.filter-fans {
  left: 68.3%;
  width: 11.8%;
}

.fans-btn span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.filter-btn {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 0 8px;
  border: none;
  border-radius: 12px;
  background: rgba(255, 252, 249, 0.95);
  color: #5c4f45;
  /* 13.5px 而不是 14.5: 「全部记忆空间」「全部小岛」这种 4~6 字文案
     在 10% 宽的按钮里刚好一行放得下, 不会折成两行 */
  font-size: 13.5px;
  cursor: pointer;
}

/* 文字长了就省略，绝不再折行 */
.filter-btn > span {
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.filter-btn .chevron {
  margin-left: auto;
  width: 12px;
  height: 12px;
}

.menu {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  min-width: 100%;
  display: flex;
  flex-direction: column;
  padding: 4px;
  border-radius: 10px;
  background: #fffdfb;
  box-shadow: 0 10px 24px rgba(92, 79, 69, 0.18);
  z-index: 5;
}

.menu button {
  padding: 6px 10px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: #5c4f45;
  font-size: 14.5px;
  text-align: left;
  white-space: nowrap;
  cursor: pointer;
}

.menu button:hover {
  background: #f6efe7;
}

.menu button.on {
  color: #e0865a;
  font-weight: 600;
}

/* 筛选行与纸页之间的装饰带: 遮住模糊背景并承上启下 */
.band-deco {
  position: absolute;
  left: 4%;
  top: 25.4%;
  width: 82.4%;
  height: 7%;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 0 10px;
  background: linear-gradient(
    180deg,
    rgba(255, 248, 240, 0),
    rgba(255, 248, 240, 0.6) 35%,
    rgba(255, 248, 240, 0.6) 75%,
    rgba(255, 248, 240, 0)
  );
}

.band-line {
  flex: 1;
  height: 0;
  border-top: 1.5px dashed rgba(190, 160, 130, 0.45);
}

.band-spark {
  font-size: 13px;
  color: #e8b08a;
}

.band-motto {
  font-size: 14.5px;
  font-style: italic;
  letter-spacing: 3px;
  white-space: nowrap;
  color: #a08063;
}

/* 中间正文: 数据列表区, 与背景图白色面板重合; 做成点阵手账纸页 */
.body-panel {
  position: absolute;
  left: 4%;
  top: 32.6%;
  width: 66%;
  height: 51.9%;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px 16px;
  border-radius: 14px;
  background-color: rgba(255, 252, 247, 0.92);
  background-image: radial-gradient(rgba(214, 192, 164, 0.28) 1px, transparent 1.4px);
  background-size: 16px 16px;
  box-shadow: 0 10px 30px rgba(120, 90, 60, 0.12);
}

/* 纸页上缘的两条和纸胶带 */
.body-panel::before,
.body-panel::after {
  content: '';
  position: absolute;
  top: -9px;
  width: 64px;
  height: 18px;
  border-radius: 2px;
  opacity: 0.75;
}

.body-panel::before {
  left: 26px;
  background: rgba(242, 184, 198, 0.6);
  transform: rotate(-6deg);
}

.body-panel::after {
  right: 26px;
  background: rgba(160, 200, 230, 0.6);
  transform: rotate(5deg);
}

.body-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

/* 浏览他人公开记忆的只读横幅 */
.browse-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  /* 手机 310px 宽时"返回 + 标题 + 进房间"一行放不下：允许换行，
     标题用省略号收，绝不把按钮挤出屏幕 */
  flex-wrap: wrap;
  padding: 6px 12px;
  border-radius: 10px;
  background: rgba(255, 236, 214, 0.85);
}

.browse-back {
  flex: none;
  padding: 4px 12px;
  border: none;
  border-radius: 999px;
  background: #fff;
  box-shadow: inset 0 0 0 1px #eadfd2;
  color: #8a7a6d;
  font-size: 13px;
  cursor: pointer;
}

/* 「进 TA 的房间」：浏览条右侧，暖色小胶囊（和"返回我自己的记忆库"区分开） */
.browse-room {
  flex: none;
  margin-left: auto;
  padding: 5px 12px;
  border: 0;
  border-radius: 999px;
  background: linear-gradient(135deg, #f3b48d, #e8926a);
  color: #fff;
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
}
.browse-room:hover {
  filter: brightness(1.05);
}

.browse-title {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  font-size: 14.5px;
  letter-spacing: 1px;
  color: #a08063;
}

.body-count {
  font-size: 14.5px;
  letter-spacing: 1px;
  color: #8a7a6d;
}

.add-btn {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 7px 14px;
  border: none;
  border-radius: 999px;
  background: linear-gradient(135deg, #ffb27a, #ff9db1);
  color: #fff;
  font-size: 14.5px;
  letter-spacing: 1px;
  cursor: pointer;
  box-shadow: 0 6px 14px rgba(255, 158, 177, 0.35);
}

.entry-list {
  flex: 1;
  min-height: 0;
  overflow: auto;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
  gap: 10px;
  align-content: start;
}

/* 那年今日卡片：列表第一格、跨满整行。
   配色刻意比记忆卡"旧"一点（茶色描边 + 暖色底），像从旧本子里翻出来的一页，
   但不能抢过下面的真实记忆卡 —— 所以它没有缩略图，只给一句摘要。 */
.otd-card {
  grid-column: 1 / -1;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  border-radius: 12px;
  border: 1px solid rgba(206, 172, 128, 0.5);
  background: linear-gradient(135deg, #fff8ec, #fdefe2);
  box-shadow: 0 6px 16px rgba(150, 110, 70, 0.1);
}
.otd-main {
  flex: 1;
  min-width: 0;
}
.otd-tag {
  margin: 0 0 3px;
  font-size: 11.5px;
  font-weight: 600;
  letter-spacing: 0.4px;
  color: #b4794a;
}
.otd-spark {
  margin-right: 3px;
  color: #e0a256;
}
.otd-title {
  margin: 0;
  font-size: 14.5px;
  font-weight: 600;
  color: #46403a;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.otd-snippet {
  margin: 2px 0 0;
  font-size: 12.5px;
  line-height: 1.55;
  color: #86776a;
  display: -webkit-box;
  -webkit-line-clamp: 1;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.otd-more {
  margin: 2px 0 0;
  font-size: 11.5px;
  color: #a08c78;
}
.otd-acts {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: none;
}
.otd-go {
  padding: 6px 12px;
  border: none;
  border-radius: 999px;
  background: linear-gradient(135deg, #ffc08a, #ffa9a2);
  color: #fff;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
}
.otd-go:hover {
  filter: brightness(1.04);
}
.otd-x {
  padding: 6px 8px;
  border: none;
  border-radius: 999px;
  background: transparent;
  color: #a08c78;
  font-size: 12px;
  cursor: pointer;
}
.otd-x:hover {
  background: rgba(160, 120, 80, 0.1);
}

/* ---------- 记忆胶囊 ---------- */
/* 列表顶部那条「N 颗胶囊在发酵」：整行跨列，跟列表一起滚走 */
.cap-strip {
  grid-column: 1 / -1;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 12px;
  border: 1px dashed rgba(174, 143, 196, 0.55);
  background: linear-gradient(135deg, #f8f4ff, #f2f6ff);
  box-shadow: 0 6px 16px rgba(120, 100, 160, 0.08);
  cursor: pointer;
  transition: transform 0.18s ease, box-shadow 0.18s ease;
}
.cap-strip:hover {
  transform: translateY(-1px);
  box-shadow: 0 9px 20px rgba(120, 100, 160, 0.14);
}
.cap-strip-ic {
  flex: none;
  width: 30px;
  height: 30px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: rgba(174, 143, 196, 0.16);
  font-size: 15px;
}
.cap-strip-txt {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.cap-strip-txt b {
  font-size: 13.5px;
  font-weight: 600;
  color: #4a4358;
}
.cap-strip-txt span {
  font-size: 12px;
  color: #837a97;
}
.cap-strip-go {
  flex: none;
  font-size: 20px;
  line-height: 1;
  color: #a68fbe;
}

/* 胶囊开启后卡片上的三日标记 */
.entry-capsule {
  align-self: flex-start;
  padding: 1px 7px;
  border-radius: 999px;
  background: rgba(174, 143, 196, 0.16);
  color: #8a6ea8;
  font-size: 11px;
  font-weight: 600;
}

/* 写作弹窗里的胶囊区 */
.cap-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
}
.cap-chip {
  padding: 6px 11px;
  border-radius: 999px;
  border: 1px solid rgba(190, 175, 205, 0.7);
  background: #fffdfb;
  color: #7d7389;
  font-size: 12.5px;
  cursor: pointer;
  transition: background 0.15s ease, color 0.15s ease, border-color 0.15s ease;
}
.cap-chip:hover {
  background: #faf6ff;
}
.cap-chip.on {
  border-color: transparent;
  background: linear-gradient(135deg, #c3a7e0, #a9b8e8);
  color: #fff;
  font-weight: 600;
}
.cap-date {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 8px;
}
.cap-date input {
  flex: none;
  padding: 6px 8px;
  border-radius: 8px;
  border: 1px solid rgba(190, 175, 205, 0.7);
  background: #fffdfb;
  color: #5d5568;
  font-size: 12.5px;
}
.cap-date span {
  font-size: 12px;
  color: #9a90a8;
}
.cap-hint {
  margin: 8px 0 0;
  font-size: 12px;
  line-height: 1.6;
  color: #9a90a8;
}
.cap-hint.on {
  color: #7e6b95;
}
.cap-hint b {
  color: #6a5480;
}

/* 胶囊面板 */
.capsule-dialog {
  max-width: 420px;
}
/* ---- 问拾光 ---- */
/* 搜索框里的星钮：点上它就从「找字」切到「问话」 */
.ask-btn {
  flex: none;
  width: 30px;
  height: 30px;
  display: grid;
  place-items: center;
  border: none;
  border-radius: 50%;
  background: linear-gradient(145deg, #fff3d8, #ffe3c0);
  color: #b4772f;
  font-size: 14px;
  line-height: 1;
  cursor: pointer;
  box-shadow: inset 0 0 0 1px rgba(214, 171, 111, 0.4);
  transition: transform 0.18s ease, box-shadow 0.18s ease;
}
.ask-btn:hover {
  transform: scale(1.08);
  box-shadow: 0 4px 12px rgba(196, 140, 74, 0.3);
}
.ask-btn:active {
  transform: scale(0.95);
}
/* AI 被管理员/隐私关掉时：保留位置但明确"不可用"，比直接消失更好 ——
   用户至少知道这个入口存在、以及去哪儿开 */
.ask-btn.off {
  filter: grayscale(1);
  opacity: 0.5;
  cursor: not-allowed;
}
.ask-btn.off:hover {
  transform: none;
  box-shadow: inset 0 0 0 1px rgba(214, 171, 111, 0.4);
}
/* .ask-dialog 不单独设宽度：基础 .dialog 的 420px / 86% 更统一。
   （之前写 min(480px,90%) 会被后面的 .dialog 规则压回去，看着像"没生效"。） */
.ask-lead {
  margin: -4px 0 0;
  font-size: 12.5px;
  line-height: 1.65;
  color: #9a8b7d;
}
.ask-row {
  display: flex;
  gap: 8px;
}
.ask-input {
  flex: 1;
  min-width: 0;
  height: 40px;
  padding: 0 12px;
  border: 1px solid #eaddcd;
  border-radius: 10px;
  background: #fffaf5;
  font-size: 14px;
  color: #5c4f45;
  outline: none;
  transition: border-color 0.18s ease, box-shadow 0.18s ease;
}
.ask-input:focus {
  border-color: #d9b78c;
  box-shadow: 0 0 0 3px rgba(214, 171, 111, 0.16);
}
/* 语音提问：默认低调（灰线话筒），录音时变红并显示计时 —— 状态必须一眼看出来，
   否则用户不知道该不该再点一下 */
.ask-mic {
  position: relative;
  flex: none;
  width: 40px;
  height: 40px;
  display: grid;
  place-items: center;
  border: 1px solid #eaddcd;
  border-radius: 10px;
  background: #fffaf5;
  color: #a8937c;
  cursor: pointer;
  transition: background 0.16s ease, color 0.16s ease, border-color 0.16s ease;
}
.ask-mic svg {
  width: 19px;
  height: 19px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.7;
  stroke-linecap: round;
}
.ask-mic:hover:not(:disabled) {
  border-color: #d9b78c;
  color: #8a6a4d;
}
.ask-mic.rec {
  border-color: #d98b83;
  background: #fff1ef;
  color: #c4625b;
  animation: ask-mic-pulse 1.1s infinite ease-in-out;
}
.ask-mic.busy {
  opacity: 0.7;
}
.ask-mic:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
/* 秒数贴在话筒右下角，不占布局 */
.ask-mic-sec {
  position: absolute;
  right: -3px;
  bottom: -6px;
  padding: 0 4px;
  border-radius: 999px;
  background: #c4625b;
  color: #fff;
  font-size: 10px;
  font-style: normal;
  line-height: 14px;
}
@keyframes ask-mic-pulse {
  0%,
  100% {
    box-shadow: 0 0 0 0 rgba(196, 98, 91, 0.32);
  }
  50% {
    box-shadow: 0 0 0 6px rgba(196, 98, 91, 0);
  }
}
.ask-go {
  flex: none;
  min-width: 58px;
  height: 40px;
  border: none;
  border-radius: 10px;
  background: #c98f52;
  color: #fff;
  font-size: 14px;
  letter-spacing: 1px;
  cursor: pointer;
  transition: filter 0.18s ease;
}
.ask-go:hover:not(:disabled) {
  filter: brightness(1.06);
}
.ask-go:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
/* 示例：一行能说完的三种真实问法，点了直接发问 */
.ask-samples {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.ask-samples button {
  padding: 5px 11px;
  border: 1px dashed #e2cdb4;
  border-radius: 999px;
  background: #fffdf9;
  color: #a4846a;
  font-size: 12.5px;
  cursor: pointer;
  transition: background 0.16s ease, border-color 0.16s ease;
}
.ask-samples button:hover {
  background: #fff7ec;
  border-color: #d8bc98;
}
.ask-loading {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 13px;
  color: #9a8b7d;
}
.ask-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: #c9a06b;
  animation: ask-blink 1.1s infinite ease-in-out;
}
.ask-dot:nth-child(2) {
  animation-delay: 0.16s;
}
.ask-dot:nth-child(3) {
  animation-delay: 0.32s;
}
@keyframes ask-blink {
  0%,
  100% {
    opacity: 0.25;
    transform: translateY(0);
  }
  50% {
    opacity: 1;
    transform: translateY(-2px);
  }
}
.ask-err {
  margin: 0;
  padding: 9px 11px;
  border-radius: 10px;
  background: #fff2f0;
  box-shadow: inset 0 0 0 1px rgba(192, 96, 92, 0.22);
  font-size: 12.5px;
  line-height: 1.6;
  color: #b65550;
}
.ask-priv {
  margin-left: 6px;
  padding: 2px 9px;
  border: none;
  border-radius: 999px;
  background: #fff0ee;
  color: #c0605c;
  font-size: 12px;
  cursor: pointer;
  box-shadow: inset 0 0 0 1px rgba(192, 96, 92, 0.3);
}
.ask-result {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
/* 回答做成一张"便签"，和聊天气泡区分开：这是读过的结果，不是对话 */
.ask-text {
  margin: 0;
  padding: 12px 14px;
  border-radius: 12px;
  background: #fff7ea;
  box-shadow: inset 0 0 0 1px rgba(214, 171, 111, 0.22);
  font-size: 14px;
  line-height: 1.78;
  color: #57483c;
  white-space: pre-wrap;
}
.ask-meta {
  margin: 0;
  font-size: 11.5px;
  color: #a89a8b;
}
.ask-sources {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
/* 卡片本身不再是按钮：右侧多了一个 ×（"别拿这条当依据"），
   按钮里套按钮在 HTML 里是非法的，所以拆成 外层 div + 主按钮 + 小 × */
.ask-src {
  position: relative;
  display: flex;
  border-radius: 10px;
  background: #fbf5ee;
  transition: background 0.16s ease;
}
.ask-src:hover {
  background: #f5ebde;
}
.ask-src-main {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px 32px 8px 10px;
  border: none;
  background: transparent;
  text-align: left;
  cursor: pointer;
}
.ask-src-x {
  position: absolute;
  top: 4px;
  right: 4px;
  width: 22px;
  height: 22px;
  display: grid;
  place-items: center;
  border: none;
  border-radius: 50%;
  background: transparent;
  color: #b9a898;
  font-size: 14px;
  line-height: 1;
  cursor: pointer;
}
.ask-src-x:hover {
  background: rgba(180, 140, 100, 0.16);
  color: #8a6a4d;
}
/* 小热区用透明 ::before 扩（视觉不变，手机上更好点） */
.ask-src-x::before {
  content: '';
  position: absolute;
  inset: -6px;
}
.ask-src b {
  font-size: 13px;
  font-weight: 600;
  color: #6b5847;
}
.ask-src i {
  font-style: normal;
  font-size: 11.5px;
  color: #a08a75;
}
.ask-src span {
  display: -webkit-box;
  overflow: hidden;
  font-size: 11.5px;
  line-height: 1.55;
  color: #ab9c8d;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 1;
}
/* 流式回答的收尾光标：让"还在打字"这件事看得见 */
.ask-caret {
  display: inline-block;
  width: 2px;
  height: 14px;
  margin-left: 2px;
  vertical-align: -2px;
  background: #c9a06b;
  animation: ask-caret 0.9s steps(1) infinite;
}
@keyframes ask-caret {
  0%,
  49% {
    opacity: 1;
  }
  50%,
  100% {
    opacity: 0;
  }
}
.ask-live .ask-text {
  min-height: 42px;
}
/* 详情里被"引用定位"命中的词：淡黄底 + 一点下划线，不刺眼但一眼能找到 */
.detail-content mark.hl {
  padding: 0 1px;
  border-radius: 3px;
  background: rgba(240, 199, 120, 0.45);
  color: inherit;
}
.cap-lead {
  margin: 0 0 12px;
  font-size: 12.5px;
  line-height: 1.65;
  color: #8a7f95;
}
.cap-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 46vh;
  overflow-y: auto;
}
.cap-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 11px;
  border: 1px solid rgba(190, 175, 205, 0.5);
  background: linear-gradient(135deg, #fbf8ff, #f6f8ff);
}
.cap-item-ic {
  flex: none;
  width: 28px;
  height: 28px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: rgba(174, 143, 196, 0.16);
  font-size: 14px;
}
.cap-item-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.cap-item-info b {
  font-size: 13px;
  color: #4a4358;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.cap-item-info span {
  font-size: 11.5px;
  color: #8f86a0;
}
.cap-item-open {
  flex: none;
  padding: 5px 10px;
  border-radius: 999px;
  border: 1px solid rgba(174, 143, 196, 0.5);
  background: transparent;
  color: #8768a8;
  font-size: 12px;
  cursor: pointer;
}
.cap-item-open:hover {
  background: rgba(174, 143, 196, 0.12);
}
.cap-empty {
  margin: 4px 0 0;
  padding: 14px 12px;
  border-radius: 11px;
  background: rgba(174, 143, 196, 0.08);
  font-size: 12.5px;
  line-height: 1.65;
  color: #8a7f95;
}

/* ---------- 记忆星座 ---------- */
.bh-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  justify-content: flex-end;
}
.sky-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 8px 12px;
  border-radius: 999px;
  border: 1px solid rgba(174, 143, 196, 0.55);
  background: linear-gradient(135deg, #f7f2ff, #eef4ff);
  color: #6f5c8c;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  transition: transform 0.16s ease, box-shadow 0.16s ease;
}
.sky-btn:hover {
  transform: translateY(-1px);
  box-shadow: 0 6px 14px rgba(120, 100, 160, 0.16);
}
.sky-btn-ic {
  color: #b389e0;
}

/* 本周回顾入口：与「记忆星座」并排，但用暖色区分 —— 星座是海量的过去，回顾是最近这一周 */
.weekly-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 8px 12px;
  border-radius: 999px;
  border: 1px solid rgba(201, 163, 116, 0.55);
  background: linear-gradient(135deg, #fdf6ec, #fbf1e4);
  color: #8a6a45;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  transition: transform 0.16s ease, box-shadow 0.16s ease;
}
.weekly-btn:hover {
  transform: translateY(-1px);
  box-shadow: 0 6px 14px rgba(160, 120, 70, 0.16);
}
.weekly-btn-ic {
  color: #cf9a52;
}

/* 回顾弹层：一张纸，一段话，三条值得回看的原文 */
/* ★ 用 .dialog.weekly-dialog 而不是 .weekly-dialog：.dialog 的 width 在文件更后面声明，
   同优先级会被它反压回 420px（ask 面板踩过同一个坑） */
.dialog.weekly-dialog {
  width: min(520px, 92%);
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.weekly-loading {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 18px 4px;
  font-size: 13px;
  color: #9a8b7c;
}
.weekly-kicker {
  margin: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: #a4937f;
}
.weekly-ai {
  padding: 1px 7px;
  border-radius: 999px;
  background: #f6ede2;
  color: #b3854d;
  font-size: 11px;
}
.weekly-title {
  margin: 0;
  font-size: 19px;
  font-weight: 700;
  line-height: 1.4;
  color: #5d4a38;
}
.weekly-text {
  margin: 0;
  font-size: 14px;
  line-height: 1.85;
  color: #6b5847;
  white-space: pre-wrap;
}
.weekly-hl {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 2px;
}
.weekly-hl-head {
  margin: 0;
  font-size: 12px;
  color: #a4937f;
}
.weekly-hl-card {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 9px 11px;
  border: none;
  border-radius: 11px;
  background: #fbf5ee;
  text-align: left;
  cursor: pointer;
  transition: background 0.16s ease;
}
.weekly-hl-card:hover {
  background: #f5ebde;
}
.weekly-hl-card b {
  font-size: 13px;
  font-weight: 600;
  color: #6b5847;
}
.weekly-hl-card i {
  font-style: normal;
  font-size: 11.5px;
  color: #a08a75;
}
.weekly-hl-card span {
  overflow: hidden;
  font-size: 11.5px;
  line-height: 1.55;
  color: #ab9c8d;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 1;
}
.weekly-empty {
  margin: 6px 0 0;
  font-size: 14px;
  line-height: 1.7;
  color: #6b5847;
}
.weekly-empty-sub {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.7;
  color: #a4937f;
}
.weekly-retry {
  align-self: flex-start;
  margin-top: 8px;
  padding: 7px 14px;
  border: 1px solid #e0cdb6;
  border-radius: 999px;
  background: #fdf9f3;
  color: #9c7c58;
  font-size: 12.5px;
  cursor: pointer;
}

.sky-mask {
  position: fixed;
  inset: 0;
  /* 低于详情弹窗(100)：点星之后详情要盖在星空上面 */
  z-index: 92;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  background: rgba(24, 20, 40, 0.5);
  backdrop-filter: blur(3px);
  /* 弹层内滚不动时也不要把 overscroll 传给根元素（会触发浏览器的滑动后退） */
  overscroll-behavior: contain;
}

/* ★★ 「星空铺满屏幕」：坐火箭上来之后，星空不该还缩在一张卡片里。
   12 个月都铺满 —— 实测 SVG 星座放大到整屏也不空（轨道环会把边缘撑住）。 */
.sky-mask.mask-full {
  padding: 0;
  background: #0f0b1e;
  backdrop-filter: none;
}
.sky-mask.mask-full .sky {
  width: 100%;
  height: 100%;
  border-radius: 0;
  box-shadow: none;
}
/* 手机仍留一点边：全屏后右侧记忆栏没地方放，手指也没有"退出"的余地 */
@media (max-width: 767.98px) {
  .sky-mask.mask-full {
    padding: 8px;
    background: rgba(20, 16, 36, 0.72);
    backdrop-filter: blur(3px);
  }
  .sky-mask.mask-full .sky {
    width: 100%;
    height: min(88vh, 780px);
    border-radius: 16px;
  }
}
.sky {
  /* ★ AI 面板是 .sky 的绝对定位子元素 */
  position: relative;
  width: min(920px, 100%);
  /* ★ 必须给确定高度：body / stage / svg 三层都是 flex:1，
     只写 max-height 时 svg 的 basis 是 0，会被压成 0 高（桌面上就是一整块空白） */
  height: min(86vh, 760px);
  display: flex;
  flex-direction: column;
  border-radius: 18px;
  overflow: hidden;
  overscroll-behavior: contain;
  /* 外投影压住浮层，内描边跟项目里那些暖米色卡片接一下色 */
  box-shadow: 0 24px 60px rgba(16, 12, 32, 0.5), inset 0 0 0 1px rgba(255, 226, 180, 0.13);
  /* 夜空底色：偏暖的紫褐（跟项目里那套暖米 + 淡紫对齐），
     上面一层冷紫、右下角一层琥珀，星空才有纵深而不是一块死黑 */
  background:
    radial-gradient(120% 82% at 50% -8%, rgba(146, 118, 198, 0.2), transparent 62%),
    radial-gradient(86% 72% at 84% 106%, rgba(255, 190, 120, 0.12), transparent 66%),
    linear-gradient(158deg, #1a142c, #171026 52%, #1e1633);
  color: #efe9ff;
}
/* ---- ✦ AI 星导：入口 + 面板 ----
   面板是深色玻璃卡，位置贴着右上（避开顶部标题行和关闭按钮），
   宽度上限 340 —— 再宽就压住右侧记忆栏了。 */
.sky-ai-btn {
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 28px;
  padding: 0 10px;
  border-radius: 999px;
  border: 1px solid rgba(255, 226, 180, 0.28);
  background: rgba(255, 226, 180, 0.07);
  color: #ffe2b4;
  font-size: 11.5px;
  font-weight: 600;
  letter-spacing: 0.04em;
  cursor: pointer;
  transition: background 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease;
}
.sky-ai-btn b {
  font-size: 12px;
  line-height: 1;
}
/* 桌面把「星导」两个字带上，光一个 AI 太像装饰 */
.sky-ai-btn .t-long {
  margin-left: 1px;
  letter-spacing: 0.06em;
}
/* 呼吸感只做光晕，不做 scale —— 常驻 scale 会把这块提成独立合成层，
   周围文字跟着发虚。 */
.sky-ai-btn:not(.on) {
  animation: aiBtnGlow 3.6s ease-in-out infinite;
}
@keyframes aiBtnGlow {
  0%, 100% { box-shadow: 0 0 0 rgba(255, 200, 130, 0); }
  50% { box-shadow: 0 0 16px rgba(255, 200, 130, 0.3); }
}
.sky-ai-btn:hover,
.sky-ai-btn.on {
  background: rgba(255, 214, 150, 0.17);
  border-color: rgba(255, 226, 180, 0.52);
  box-shadow: 0 0 14px rgba(255, 200, 130, 0.24);
}
/* 面板打开时右栏整条退场：布局一点不动（visibility 不占位、不重排），
   只是看不见 —— 露半截被压暗的列表比彻底藏起来更乱。 */
.sky-side {
  transition: opacity 0.18s ease;
}
.sky-side.ai-dim {
  opacity: 0;
  visibility: hidden;
  transition: opacity 0.18s ease, visibility 0s linear 0.18s;
}
.sky-ai {
  position: absolute;
  top: 62px;
  right: 16px;
  z-index: 5;
  width: min(340px, calc(100% - 32px));
  max-height: calc(100% - 110px);
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 13px 14px 12px;
  border-radius: 14px;
  border: 1px solid rgba(255, 226, 180, 0.2);
  /* ★ 必须是**实色**底：面板压在右侧记忆栏上，半透明的话栏里的标题会透出来
     （实测 0.976 的渐变仍然看得见字，像一块脏玻璃）。 */
  background-color: #241c3c;
  background-image: linear-gradient(160deg, #2b2247 0%, #211a35 100%);
  box-shadow: 0 18px 44px rgba(8, 5, 18, 0.58), inset 0 1px 0 rgba(255, 232, 190, 0.08);
  color: #efe9ff;
  cursor: default;
}
.ai-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 9px;
  font-size: 12.5px;
  font-weight: 700;
  letter-spacing: 0.06em;
  color: #ffe2b4;
}
.ai-x {
  width: 22px;
  height: 22px;
  margin-right: -4px;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: rgba(239, 233, 255, 0.55);
  font-size: 15px;
  line-height: 1;
  cursor: pointer;
}
.ai-x:hover {
  background: rgba(255, 255, 255, 0.09);
  color: #ffe2b4;
}
/* ★ 必须写成 `.sky-ai .ai-lead`：文件后面「问拾光」弹窗里还有一份 `.ai-lead`
   （浅色底、深褐字 #5c4f45），同权重靠后生效，会把这块压成几乎看不见的暗字。 */
.sky-ai .ai-lead {
  margin: 0 0 9px;
  font-size: 12px;
  line-height: 1.65;
  color: rgba(239, 233, 255, 0.8);
}
.ai-act {
  display: block;
  width: 100%;
  text-align: left;
  margin-bottom: 7px;
  padding: 9px 11px;
  border-radius: 10px;
  border: 1px solid rgba(255, 255, 255, 0.09);
  background: rgba(255, 255, 255, 0.045);
  color: #efe9ff;
  cursor: pointer;
  transition: background 0.18s ease, border-color 0.18s ease, transform 0.18s ease;
}
.ai-act:hover {
  background: rgba(255, 214, 150, 0.12);
  border-color: rgba(255, 226, 180, 0.34);
}
.ai-act b {
  display: block;
  margin-bottom: 2px;
  font-size: 12.5px;
  font-weight: 700;
  color: #ffe2b4;
}
.ai-act span {
  display: block;
  font-size: 11.5px;
  line-height: 1.55;
  color: rgba(239, 233, 255, 0.68);
}
.ai-tip {
  margin: 9px 0 0;
  padding-top: 9px;
  border-top: 1px dashed rgba(255, 255, 255, 0.1);
  font-size: 11px;
  line-height: 1.65;
  color: rgba(239, 233, 255, 0.62);
}
.ai-tip b {
  color: rgba(255, 226, 180, 0.85);
  font-weight: 600;
}
.ai-busy {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 14px 2px;
  font-size: 12px;
  color: rgba(239, 233, 255, 0.66);
}
.ai-title {
  margin: 0 0 6px;
  font-size: 13.5px;
  font-weight: 700;
  letter-spacing: 0.02em;
  color: #ffe9c6;
}
.ai-text {
  margin: 0 0 10px;
  font-size: 12.5px;
  line-height: 1.78;
  color: rgba(239, 233, 255, 0.86);
  white-space: pre-wrap;
}
.ai-pick {
  display: block;
  width: 100%;
  text-align: left;
  padding: 9px 11px;
  border-radius: 10px;
  border: 1px solid rgba(255, 214, 150, 0.28);
  background: rgba(255, 214, 150, 0.09);
  color: #efe9ff;
  cursor: pointer;
  transition: background 0.18s ease, box-shadow 0.18s ease;
}
.ai-pick:hover {
  background: rgba(255, 214, 150, 0.17);
  box-shadow: 0 0 16px rgba(255, 200, 130, 0.18);
}
.ai-pick i {
  display: block;
  margin-bottom: 3px;
  font-size: 10.5px;
  font-style: normal;
  letter-spacing: 0.08em;
  color: rgba(255, 226, 180, 0.72);
}
.ai-pick b {
  display: block;
  font-size: 12.5px;
  font-weight: 700;
}
.ai-pick span {
  display: block;
  margin-top: 2px;
  font-size: 11px;
  line-height: 1.5;
  color: rgba(239, 233, 255, 0.56);
}
.ai-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 9px;
  font-size: 10.5px;
  color: rgba(239, 233, 255, 0.45);
}
.ai-foot button {
  flex: 0 0 auto;
  padding: 3px 8px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: transparent;
  color: rgba(239, 233, 255, 0.7);
  font-size: 10.5px;
  cursor: pointer;
}
.ai-foot button:hover {
  border-color: rgba(255, 226, 180, 0.4);
  color: #ffe2b4;
}
.ai-err {
  margin: 0 0 8px;
  padding: 7px 9px;
  border-radius: 8px;
  background: rgba(255, 110, 110, 0.12);
  font-size: 11.5px;
  line-height: 1.6;
  color: #ffc9c2;
}
.ai-more {
  padding: 6px 12px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: transparent;
  color: rgba(239, 233, 255, 0.78);
  font-size: 11.5px;
  cursor: pointer;
}
.ai-more:hover {
  border-color: rgba(255, 226, 180, 0.44);
  color: #ffe2b4;
}

.sky-head {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 16px 10px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}
.sky-head-txt {
  flex: 1;
  min-width: 0;
}
.sky-title {
  margin: 0;
  font-size: 15.5px;
  font-weight: 700;
  letter-spacing: 0.5px;
  color: #f6ecd8;
}
.sky-sub {
  margin: 3px 0 0;
  font-size: 12px;
  color: rgba(226, 220, 250, 0.7);
}
.sky-years {
  display: flex;
  gap: 6px;
  flex: none;
}
.sky-year {
  padding: 4px 9px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  background: transparent;
  color: rgba(236, 230, 255, 0.75);
  font-size: 11.5px;
  cursor: pointer;
}
.sky-year.on {
  border-color: rgba(255, 224, 160, 0.7);
  background: rgba(255, 224, 160, 0.16);
  color: #ffe6b0;
}
/* 全年 / 单月：全年视图是"这一年怎么过来的"，单月是"这个月有什么" */
.sky-mode {
  flex: none;
  padding: 5px 11px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  background: transparent;
  color: rgba(236, 230, 255, 0.82);
  font-size: 11.5px;
  line-height: 1.2;
  cursor: pointer;
  transition: background 0.16s ease, border-color 0.16s ease, color 0.16s ease;
}
.sky-mode:hover {
  border-color: rgba(255, 224, 160, 0.45);
}
.sky-mode.on {
  border-color: rgba(255, 224, 160, 0.7);
  background: rgba(255, 224, 160, 0.16);
  color: #ffe6b0;
}
.sky-x {
  flex: none;
  width: 28px;
  height: 28px;
  border: none;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.1);
  color: #efe9ff;
  font-size: 16px;
  line-height: 1;
  cursor: pointer;
}
.sky-body {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  padding: 10px 16px 4px;
}
/* 单月视图：左边是星空，右边是这个月的记忆清单。
   左右必须能互相指认（划过一行，星空里那颗就亮），否则清单只是个列表。 */
.sky-main {
  flex: 1;
  min-height: 0;
  display: flex;
  gap: 12px;
}
.sky-col {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  min-height: 0;
}
.sky-side {
  flex: none;
  width: 218px;
  min-height: 0;
  display: flex;
  flex-direction: column;
  padding-left: 12px;
  border-left: 1px solid rgba(255, 255, 255, 0.07);
}
.side-head {
  flex: none;
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 6px;
  padding: 2px 0 8px;
  font-size: 11.5px;
  color: rgba(255, 230, 176, 0.82);
}
.side-head em {
  font-style: normal;
  font-size: 10.5px;
  color: rgba(226, 220, 250, 0.42);
}
.side-list {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding-right: 2px;
}
/* ★ 滚动条只在列表里出现，而且要细到几乎看不见：这块是夜空，不是表单 */
.side-list::-webkit-scrollbar {
  width: 3px;
}
.side-list::-webkit-scrollbar-thumb {
  background: rgba(255, 226, 180, 0.22);
  border-radius: 999px;
}
.side-row {
  display: grid;
  grid-template-columns: 9px minmax(0, 1fr);
  grid-template-rows: auto auto;
  column-gap: 8px;
  align-items: center;
  padding: 6px 8px;
  border-radius: 9px;
  border: 1px solid transparent;
  background: transparent;
  color: inherit;
  font-family: inherit;
  text-align: left;
  cursor: pointer;
  transition: background 0.15s ease, border-color 0.15s ease, transform 0.15s ease;
}
.side-row:hover,
.side-row.hot {
  background: rgba(255, 226, 180, 0.09);
  border-color: rgba(255, 226, 180, 0.22);
  transform: translateX(-2px);
}
.side-dot {
  grid-column: 1;
  grid-row: 1 / span 2;
  width: 5px;
  height: 5px;
  border-radius: 999px;
  background: #ffedc2;
  box-shadow: 0 0 5px rgba(255, 220, 150, 0.85);
}
.side-row.hero .side-dot {
  width: 7px;
  height: 7px;
  margin-left: -1px;
  background: #fff8e6;
  box-shadow: 0 0 9px rgba(255, 226, 160, 1);
}
.side-t {
  grid-column: 2;
  grid-row: 1;
  font-size: 12.5px;
  color: rgba(248, 243, 255, 0.9);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.side-row.hero .side-t {
  color: #ffe6b0;
  font-weight: 600;
}
.side-m {
  grid-column: 2;
  grid-row: 2;
  font-size: 10.5px;
  color: rgba(226, 220, 250, 0.44);
}
.side-empty {
  margin: 14px 4px 0;
  font-size: 11.5px;
  line-height: 1.8;
  color: rgba(226, 220, 250, 0.4);
}

/* ===== 12 月 · 粒子实验室模式（只在 .sky.lab 下生效，其余月份完全不受影响） ===== */
/* ★ 三维舞台要"进得去"：12 月的弹层比矢量星图那套更宽更高 ——
   同样的 920×760 里，多出来的月份条 + 右侧栏会把画布挤到 660 宽，
   恒星只有 28px，整幅像一张缩略图。放宽到 1180 之后画布约 920 宽，
   恒星接近参考图里的体量，星座也铺得开。 */
.sky.lab {
  width: min(1180px, 100%);
  height: min(90vh, 820px);
}
/* 星座标签浮在画布上方，不占布局：3D 场景要铺满整块舞台 */
.sky-stage.lab-mode {
  /* ★ 触摸拖动只属于星座：不交给浏览器判成"滚动/滑动后退" */
  touch-action: none;
}

/* ★ 长按恒星弹出的「星语」卡。整体 pointer-events:none —— 盖在画布上却不拦
   鼠标，否则按住一颗星再想拖星座时会被这张卡吃掉按键；只有按钮可点。
   位置由 script 夹在舞台内，卡片底端用小细线连回那颗星。 */
.star-say {
  position: absolute;
  z-index: 7;
  max-width: 224px;
  padding: 11px 13px 10px;
  border-radius: 13px;
  border: 1px solid rgba(255, 214, 150, 0.26);
  background: linear-gradient(180deg, rgba(32, 25, 47, 0.9), rgba(15, 11, 24, 0.93));
  box-shadow:
    0 16px 34px rgba(0, 0, 0, 0.5),
    inset 0 1px 0 rgba(255, 229, 190, 0.08);
  color: #f6ecdc;
  pointer-events: none;
  transform: translate(-50%, calc(-100% - 22px));
  animation: ssIn 0.22s ease-out backwards;
}
.star-say::after {
  content: '';
  position: absolute;
  /* 卡片被夹到画布边缘时，牵引线要跟着那颗星偏移（否则线指在半空中） */
  left: calc(50% + var(--ss-tail, 0px));
  top: 100%;
  width: 1px;
  height: 22px;
  background: linear-gradient(rgba(255, 214, 150, 0.5), rgba(255, 214, 150, 0));
}
.ss-title {
  margin: 0 0 5px;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.01em;
  color: #ffd9a2;
  /* 标题只留一行：卡片是"一句话"，标题长了就抢戏 */
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.ss-text {
  margin: 0;
  font-size: 13px;
  line-height: 1.65;
  word-break: break-word;
}
.ss-dim {
  color: rgba(238, 229, 214, 0.68);
}
.ss-dots {
  display: inline-flex;
  gap: 3px;
  margin-right: 5px;
  vertical-align: 1px;
}
.ss-dots b {
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: rgba(255, 214, 150, 0.85);
  animation: ssDot 1.1s ease-in-out infinite;
}
.ss-dots b:nth-child(2) {
  animation-delay: 0.16s;
}
.ss-dots b:nth-child(3) {
  animation-delay: 0.32s;
}
.ss-open {
  margin-top: 8px;
  padding: 4px 9px;
  border-radius: 8px;
  border: 1px solid rgba(255, 214, 150, 0.32);
  background: rgba(255, 214, 150, 0.1);
  color: #ffd9a2;
  font-size: 12px;
  cursor: pointer;
  pointer-events: auto;
}
.ss-open:hover {
  background: rgba(255, 214, 150, 0.18);
}
@keyframes ssIn {
  from {
    opacity: 0;
    transform: translate(-50%, calc(-100% - 8px)) scale(0.94);
  }
  to {
    opacity: 1;
    transform: translate(-50%, calc(-100% - 22px)) scale(1);
  }
}
@keyframes ssDot {
  0%,
  100% {
    opacity: 0.25;
  }
  50% {
    opacity: 1;
  }
}
.sky-stage.lab-mode .sky-zodiac {
  position: absolute;
  top: 0;
  left: 0;
  z-index: 4;
  pointer-events: none;
}
.sky-zchip {
  align-self: center;
  margin-left: 2px;
  padding: 1px 6px;
  border-radius: 999px;
  border: 1px solid rgba(125, 211, 252, 0.32);
  background: rgba(56, 189, 248, 0.1);
  font-size: 9.5px;
  letter-spacing: 0.08em;
  color: rgba(186, 230, 253, 0.9);
}
.sky-stage.lab-mode .sky-void {
  z-index: 4;
}
.sky-stage.lab-mode .sky-void-act {
  border-color: rgba(125, 211, 252, 0.5);
  background: rgba(56, 189, 248, 0.14);
  color: #cfeaff;
}
.sky-stage.lab-mode .sky-nav {
  z-index: 4;
  background: rgba(10, 12, 34, 0.42);
  border: 1px solid rgba(125, 211, 252, 0.14);
  backdrop-filter: blur(4px);
}
.sky-stage.lab-mode .sky-nav:hover {
  background: rgba(30, 38, 82, 0.72);
  border-color: rgba(125, 211, 252, 0.4);
  color: #e0f2fe;
}
/* 12 月的"选中"要像天文台的当前观测目标：一圈冷光 + 左侧轨道色条 + 右侧指向 */
.sky.lab .sky-side {
  border-left-color: rgba(140, 150, 255, 0.14);
}
.sky.lab .side-head {
  color: rgba(196, 208, 255, 0.82);
}
.sky.lab .side-head em {
  color: rgba(160, 176, 224, 0.5);
}
.sky.lab .side-row {
  position: relative;
  transition:
    background 0.18s ease,
    border-color 0.18s ease,
    box-shadow 0.18s ease,
    transform 0.18s ease;
}
.sky.lab .side-row.hot {
  background: rgba(90, 120, 255, 0.1);
  border-color: rgba(125, 160, 255, 0.28);
  transform: translateX(-2px);
}
.sky.lab .side-row.on {
  background: linear-gradient(90deg, rgba(110, 120, 255, 0.26), rgba(80, 96, 220, 0.06));
  border-color: rgba(150, 160, 255, 0.5);
  box-shadow:
    inset 0 0 0 1px rgba(160, 170, 255, 0.14),
    0 0 16px rgba(90, 110, 255, 0.22);
  transform: translateX(-2px);
}
.sky.lab .side-row.on::before {
  content: '';
  position: absolute;
  left: 0;
  top: 6px;
  bottom: 6px;
  width: 2px;
  border-radius: 2px;
  background: linear-gradient(180deg, #7dd3fc, #8b8bf7);
  box-shadow: 0 0 8px rgba(125, 211, 252, 0.9);
}
.sky.lab .side-row.on::after {
  content: '›';
  position: absolute;
  right: 6px;
  top: 50%;
  transform: translateY(-50%);
  font-size: 13px;
  color: rgba(186, 230, 253, 0.85);
}
.sky.lab .side-row.on .side-t,
.sky.lab .side-row.hot .side-t {
  color: #f2f5ff;
}
.sky.lab .side-row.on .side-t {
  font-weight: 600;
}
.sky.lab .side-row.on .side-m {
  color: rgba(186, 200, 255, 0.68);
}
/* 点：平时是"行星"，选中时是一颗带环的亮星 */
.sky.lab .side-dot {
  width: 6px;
  height: 6px;
  background: #cbd5ff;
  box-shadow: 0 0 6px rgba(129, 140, 248, 0.9);
}
.sky.lab .side-row.on .side-dot,
.sky.lab .side-row.hero .side-dot {
  width: 8px;
  height: 8px;
  margin-left: -1px;
  background: #ffffff;
  box-shadow:
    0 0 0 2px rgba(125, 211, 252, 0.22),
    0 0 12px rgba(165, 180, 252, 1);
}
.sky.lab .side-row.hero:not(.on) .side-t {
  color: rgba(214, 224, 255, 0.95);
}
.sky.lab .sky-foot b {
  color: #e0e9ff;
}
/* 全年星图：12 个星座缩略同屏。空的月份故意压暗 —— 空白本身也是信息 */
.sky-ov {
  flex: 1;
  min-height: 0;
  overflow: auto;
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px;
  padding: 2px 0 10px;
  align-content: start;
}
.ov-cell {
  display: flex;
  flex-direction: column;
  gap: 1px;
  padding: 7px 8px 6px;
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.09);
  background: rgba(255, 255, 255, 0.035);
  color: inherit;
  font-family: inherit;
  cursor: pointer;
  text-align: left;
  transition: background 0.18s ease, border-color 0.18s ease, transform 0.18s ease;
}
.ov-cell:hover {
  background: rgba(255, 226, 180, 0.08);
  border-color: rgba(255, 226, 180, 0.34);
  transform: translateY(-2px);
}
.ov-cell.empty {
  opacity: 0.62;
}
/* 有星的月份：格子里泛一层暖光 —— 一眼扫过去就知道"这个月有东西" */
.ov-cell:not(.empty) {
  background: rgba(255, 226, 180, 0.05);
  border-color: rgba(255, 226, 180, 0.18);
}
.ov-cell.now {
  border-color: rgba(255, 224, 160, 0.5);
  background: rgba(255, 224, 160, 0.07);
}
.ov-m {
  font-size: 12px;
  font-weight: 700;
  color: #ffe6b0;
}
.ov-m i {
  font-style: normal;
  margin-left: 1px;
  font-size: 10px;
  opacity: 0.75;
}
.ov-svg {
  display: block;
  width: 100%;
  height: auto;
  aspect-ratio: 100 / 62;
  margin: 1px 0;
}
.ov-svg polyline {
  fill: none;
  stroke: rgba(244, 247, 255, 0.55);
  stroke-width: 0.7;
  stroke-dasharray: 2.6 1.6;
  stroke-linejoin: round;
}
.ov-svg circle {
  fill: #fff6e4;
}
.ov-svg circle.hero {
  fill: #fffaf0;
}
.ov-b {
  font-size: 10.5px;
  color: rgba(236, 232, 255, 0.6);
}
.ov-n {
  font-size: 10px;
  color: rgba(255, 224, 160, 0.72);
}
/* 月份条：12 个月各一页。有星的月份点更实，当前页是亮的 */
.sky-months {
  flex: none;
  display: flex;
  gap: 4px;
  justify-content: center;
  padding: 2px 0 8px;
}
.sky-mbtn {
  width: 27px;
  height: 27px;
  border-radius: 999px;
  border: 1px solid transparent;
  background: rgba(255, 255, 255, 0.06);
  color: rgba(226, 220, 250, 0.42);
  font-size: 11.5px;
  font-weight: 600;
  line-height: 1;
  cursor: pointer;
  transition: background 0.16s ease, color 0.16s ease, transform 0.16s ease;
}
.sky-mbtn.has {
  background: rgba(255, 214, 140, 0.14);
  color: #ffe6b0;
}
.sky-mbtn.on {
  background: #ffe4a3;
  color: #2a2350;
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(255, 214, 140, 0.3);
}
.sky-stage {
  position: relative;
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  border-radius: 14px;
  /* 手机拖视差时不能同时滚页面（这个弹层里本来也没有可滚的东西） */
  touch-action: none;
  /* 星星附近那团暖光：没有它，深底上的星像贴纸；有了它，才像"发光的夜空" */
  background:
    /* 天底：近黑（不是纯黑，留一点冷紫），星星才亮得起来、也才像"外面是天" */
    radial-gradient(96% 74% at 50% 42%, rgba(58, 46, 92, 0.55), transparent 72%),
    radial-gradient(58% 48% at 18% 106%, rgba(120, 96, 170, 0.22), transparent 72%),
    /* 暗角：四周压暗、中心留亮 —— 视线自然收进星座里 */
    radial-gradient(112% 94% at 50% 46%, transparent 40%, rgba(5, 3, 12, 0.82) 100%),
    linear-gradient(#0d0a18, #0a0714);
}
.sky-zodiac {
  flex: none;
  display: flex;
  align-items: baseline;
  gap: 8px;
  padding: 6px 12px 0;
}
.sky-glyph {
  font-size: 17px;
  line-height: 1;
  color: #ffe4a3;
}
.sky-zname {
  font-size: 13px;
  font-weight: 600;
  color: #ffe6b0;
  letter-spacing: 0.5px;
}

.sky-svg {
  display: block;
  flex: 1 1 0;
  min-height: 0;
  width: 100%;
  overflow: visible;
  /* ★ 3D 俯仰必须写在这里、而不是给内部各层：SVG 是矢量，
     转 3° 还是锐利的；真改成三维场景要把 12 个星座全部重画成三维坐标。
     角度小、幅度小，才有"平面浮在空间里"的感觉，而不是"整块布在晃"。 */
  transform-origin: 50% 50%;
  transition: transform 0.45s cubic-bezier(0.22, 0.61, 0.36, 1);
  will-change: transform;
}
/* ★ 视差层：每层的 --k 就是它在"空间里有多近"。
   银河 0.34 → 流星 0.52 → 星尘 0.86 → 星座与记忆星 1.55。
   位移是 SVG 用户单位（1 单位 ≈ 9px 桌面），最大也就十几像素 ——
   再多就变成"整块布在晃"，那是晕，不是星空。 */
.sky-depth {
  transform: translate(
    calc(var(--px, 0) * var(--k, 0) * 1px),
    calc(var(--py, 0) * var(--k, 0) * 1px)
  );
  /* 指针一直在动，给一点阻尼：各层不是硬跟，而是像云一样慢慢让开 */
  transition: transform 0.5s cubic-bezier(0.22, 0.61, 0.36, 1);
}
.sky-mist {
  pointer-events: none;
  animation: skyMistBreath 21s ease-in-out infinite;
}
/* 轨道：三圈倾斜椭圆。倾角（-14°）和扁率（ry/rx=0.4）是一致的 ——
   同一套透视才像一个平面上的同心圆，随便歪就是三条画的圈。
   虚线极细、极淡，慢慢流动：它是"空间"的暗示，不是主体。 */
/* 底环：细、连续、极淡。★ 原来用虚线，在满是星尘的底上会被当成噪点；
   轨道本来就该是一根干净的线，动的东西交给上面那段亮弧。 */
.sky-orbits .ring {
  fill: none;
  /* ★ 0.075 单位在 1x 屏上只有 0.67px，实测"看不见"——她是环境线，
     但环境线看不见就等于没做。0.11（≈1px）是能看见又不抢的下限。 */
  stroke: rgba(150, 176, 236, 0.95);
  stroke-width: 0.11;
}
/* 游走的亮弧：只有一小段，沿轨道慢慢跑一圈 —— "这个星系在转" */
.sky-orbits .arc {
  fill: none;
  stroke: rgba(214, 230, 255, 0.95);
  stroke-width: 0.11;
  stroke-linecap: round;
  stroke-dasharray: 9 999;
  animation-name: skyOrbitSpin;
  animation-timing-function: linear;
  animation-iteration-count: infinite;
}
@keyframes skyOrbitSpin {
  to {
    stroke-dashoffset: calc(var(--per, 120) * -1);
  }
}
.sky-orbits circle {
  fill: #d9e4ff;
}

/* 银河带：缓慢横漂 + 明暗呼吸。幅度很小，但整片背景因此一直在动 */
.sky-galaxy {
  animation: skyGalaxyDrift 38s ease-in-out infinite alternate;
  pointer-events: none;
}
@keyframes skyGalaxyDrift {
  0% {
    transform: translate(-2.4px, 1.4px);
    opacity: 0.8;
  }
  100% {
    transform: translate(2.4px, -1.4px);
    opacity: 1;
  }
}
@keyframes skyMistBreath {
  0%,
  100% {
    opacity: 0.78;
  }
  50% {
    opacity: 1;
  }
}
.sky-dust circle {
  fill: #cfc0ff;
}
/* 亮尘：带芒的小星，撑起"深空里有亮星"的层次 */
.dust-star {
  fill: #f3e9ff;
  filter: drop-shadow(0 0 0.9px rgba(226, 208, 255, 0.9));
}
/* 三分之一的暗星自己会眨：原来的背景是一张死图，加了这层才像夜空 */
/* ★ 选择器要写 .sky-dust .tw，不能写 .sky-dust circle.tw ——
   亮尘是 <path>，只写 circle 的话它们永远不闪（实测 swing=0） */
.sky-dust .tw {
  animation-name: skyDustTwinkle;
  animation-timing-function: ease-in-out;
  animation-iteration-count: infinite;
}
@keyframes skyDustTwinkle {
  0%,
  100% {
    opacity: var(--o);
  }
  48% {
    opacity: calc(var(--o) * 3.2);
  }
}
/* 浮尘：慢慢往上飘，到顶时已经淡成 0，回位看不见 */
.sky-particles circle {
  fill: #ffe9c0;
  animation-name: skyFloat;
  animation-timing-function: ease-in-out;
  animation-iteration-count: infinite;
}
@keyframes skyFloat {
  0% {
    transform: translate(0, 0);
    opacity: 0;
  }
  18% {
    opacity: 0.55;
  }
  70% {
    opacity: 0.4;
  }
  100% {
    transform: translate(0, var(--dy));
    opacity: 0;
  }
}
/* 星座轮廓：先画好的暗淡线。虚线 + 极细 —— 是"这几颗是一组"的示意，
   不是折线图；空月份靠 .dim 退到几乎看不见，但形状仍在那儿。 */
.sky-rail {
  fill: none;
  stroke: rgba(246, 249, 255, 0.6);
  stroke-width: 0.075;
  stroke-dasharray: 0.46 0.13;
  stroke-linejoin: round;
  stroke-linecap: round;
  /* 虚线缓慢游走：骨架是"先画好的"，但不该是一张死线稿 */
  animation: skyRailFlow 11s linear infinite;
}
@keyframes skyRailFlow {
  to {
    stroke-dashoffset: -1.5;
  }
}
/* 空月份：轮廓退暗，但不像原来那样几乎看不见 —— 用户要的是
   "星座先画在那儿，写一条就点亮一颗"，骨架得看得见 */
/* 空月：线略粗一点。极细的线在空页上没有星点作参照，
   很容易被当成"没画"，粗一档才看得出轮廓已经等在那儿了 */
.sky-rail.dim {
  stroke-width: 0.085;
}
/* 轮廓锚点：星座本来就有的那几个主星位，暗到只是骨架上的小记号 */
.sky-anchors path {
  fill: #f2f4ff;
  opacity: 0.78;
}
/* 亮星的十字星芒：呼吸着亮，和星点错开节奏 */
.sky-flare {
  stroke: rgba(255, 250, 236, 0.6);
  stroke-width: 0.075;
  stroke-linecap: round;
  pointer-events: none;
  animation-name: skyFlare;
  animation-timing-function: ease-in-out;
  animation-iteration-count: infinite;
}
@keyframes skyFlare {
  0%,
  100% {
    opacity: 0.18;
  }
  46% {
    opacity: 0.85;
  }
  74% {
    opacity: 0.34;
  }
}
/* 流星：拖尾透明、头亮，斜着划过；周期各自错开，看起来才是随机的。
   压在最底层 + 峰值只有 0.55 —— 它是背景，不能比记忆星点还抢眼。 */
.sky-meteor {
  opacity: 0;
  animation-name: skyShoot;
  /* ★ 必须 linear：分段关键帧各自套缓动时，会在 11% 那一帧"前段刚加速完、
     后段又从零速起步"，看起来就是划过一半卡一下。真流星本来就是匀速。 */
  animation-timing-function: linear;
  animation-iteration-count: infinite;
}
.sky-meteor line {
  stroke: url(#skyMet);
  stroke-width: var(--w, 0.3);
  stroke-linecap: round;
}
.sky-met-core {
  fill: #fffdf2;
}
@keyframes skyShoot {
  /* 0~4% 待机（完全透明，别在原地闪），4%~13% 匀速走完全程，之后停在终点等下一轮 */
  0%,
  4% {
    opacity: 0;
    transform: translate(0, 0);
  }
  4.6% {
    opacity: 0.85;
    transform: translate(calc(var(--fx) * 0.07), calc(var(--fy) * 0.07));
  }
  7% {
    opacity: 0.82;
    transform: translate(calc(var(--fx) * 0.33), calc(var(--fy) * 0.33));
  }
  10% {
    opacity: 0.6;
    transform: translate(calc(var(--fx) * 0.67), calc(var(--fy) * 0.67));
  }
  13%,
  100% {
    opacity: 0;
    transform: translate(var(--fx), var(--fy));
  }
}
.sky-star {
  cursor: pointer;
  /* 一页的星星依次亮起。★ 只能用 backwards：用 both 会把末帧的 opacity 钉住，
     之后 hover 想提亮就提不动了（跟卡片入场动画是同一个坑）。 */
  animation: skyStarIn 0.72s cubic-bezier(0.2, 0.7, 0.3, 1) backwards;
}
@keyframes skyStarIn {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}
/* 当月最亮的一颗：星芒更长更白，光晕更大 —— 一页里有一个主角，视线才有落点 */
.sky-star.hero .sky-flare {
  stroke: rgba(255, 252, 240, 0.9);
  stroke-width: 0.1;
}
.sky-star.hero .sky-dot {
  filter: drop-shadow(0 0 2.2px rgba(255, 238, 190, 1));
}
/* 主角外围的一层极淡辉光：有它才不像"一个画得大一点的图标" */
/* 48 小时内写的：一圈往外扩散的光环，放两遍就收 —— 不是常驻装饰，
   是"你刚点亮了这一颗"的回执 */
.sky-fresh {
  fill: none;
  stroke: rgba(255, 244, 210, 0.9);
  stroke-width: 0.09;
  opacity: 0;
  pointer-events: none;
  transform-box: fill-box;
  transform-origin: center;
  animation: skyFresh 2.8s cubic-bezier(0.2, 0.6, 0.3, 1) 2;
}
@keyframes skyFresh {
  0% {
    opacity: 0;
    transform: scale(0.5);
    stroke-width: 0.16;
  }
  22% {
    opacity: 0.9;
  }
  100% {
    opacity: 0;
    transform: scale(2.4);
    stroke-width: 0.03;
  }
}
.sky-hero-haze {
  fill: url(#skyGlow);
  /* skyBreath 的透明度是按 --a 算的：这里不写 --a 的话动画里的 calc() 非法，
     声明被丢掉，那圈辉光就一直是死的（看着像"没做"） */
  --a: 0.5;
  opacity: 0.2;
  pointer-events: none;
  animation: skyBreath 6.5s ease-in-out infinite;
}
.sky-halo {
  fill: url(#skyGlow);
  opacity: calc(var(--a) * 0.42);
  animation-name: skyBreath;
  animation-timing-function: ease-in-out;
  animation-iteration-count: infinite;
  pointer-events: none;
}
.sky-dot {
  fill: #fff6e4;
  opacity: var(--a);
  /* 星星是"亮"的：实心暖白 + 一圈琥珀光，深底上才不像贴纸 */
  filter: drop-shadow(0 0 1.1px rgba(255, 232, 178, 0.95));
  animation-name: skyTwinkle;
  animation-timing-function: ease-in-out;
  animation-iteration-count: infinite;
}
/* 闪烁幅度做到 0.62 ↔ 1：太小整页像静止的截图，太大又晃眼 */
@keyframes skyTwinkle {
  0%,
  100% {
    opacity: calc(var(--a) * 0.62);
  }
  50% {
    opacity: 1;
  }
}
@keyframes skyBreath {
  0%,
  100% {
    opacity: calc(var(--a) * 0.3);
  }
  50% {
    opacity: calc(var(--a) * 0.8);
  }
}
.sky-hit {
  fill: transparent;
}
/* 星上标题：字号走 SVG 用户单位（100 宽画布里 1.26 ≈ 桌面 11px） */
.sky-label {
  font-size: 1.26px;
  font-weight: 500;
  fill: rgba(255, 243, 219, 0.84);
  /* 描边压在字下面，文字落在星点上也不糊 */
  paint-order: stroke;
  stroke: rgba(15, 11, 30, 0.88);
  stroke-width: 0.32px;
  stroke-linejoin: round;
  letter-spacing: 0.01px;
  pointer-events: none;
}
/* 列表划过时，那颗星"站出来"一点：只是变色的话，在 20 颗星里找不到它 */
.sky-star.hot .sky-dot,
.sky-star.hot .sky-flare {
  transform-box: fill-box;
  transform-origin: center;
  transform: scale(1.5);
}
.sky-star:hover .sky-dot,
.sky-star.hot .sky-dot {
  fill: #fffaf0;
  animation: none;
  opacity: 1;
  filter: drop-shadow(0 0 2.6px rgba(255, 236, 180, 1));
}
.sky-star:hover .sky-halo,
.sky-star.hot .sky-halo {
  animation: none;
  opacity: 0.85;
}
.sky-star:hover .sky-label,
.sky-star.hot .sky-label {
  fill: #fff8e4;
  stroke: rgba(15, 11, 30, 0.96);
}
/* ★ 星座是「内容型动效」：全站低动效档（html[data-motion=low]）会把
   所有 animation-duration 压成 0.001s，星星就变成一片静止的点 ——
   可这个沉浸视图里，星光本身就是内容（哪颗是活的记忆）。
   所以这里单独放行，低动效档只放慢、减量，不做成静止。 */
html[data-motion='low'] .sky-svg .sky-dot,
html[data-motion='low'] .sky-svg .sky-halo {
  animation-duration: 5s !important;
  animation-iteration-count: infinite !important;
}
html[data-motion='low'] .sky-svg .sky-particles circle {
  animation-duration: 15s !important;
  animation-iteration-count: infinite !important;
}
html[data-motion='low'] .sky-svg .sky-meteor {
  animation-duration: 22s !important;
  animation-iteration-count: infinite !important;
}
/* 星芒是"这颗星活着"的信息，不是装饰，低动效档放慢但不关 */
html[data-motion='low'] .sky-svg .sky-flare {
  animation-duration: 8s !important;
  animation-iteration-count: infinite !important;
}
/* ★ 星座页整块是"沉浸星空"：背景星尘/银河/骨架线在低动效档也保留，
   只是放到很慢 —— 否则用户选了"低"，这一页就变成一张静止的截图，
   而他要的恰恰是"星空的感觉"。 */
html[data-motion='low'] .sky-svg .sky-dust .tw,
html[data-motion='low'] .sky-svg .dust-star {
  animation-duration: 10s !important;
  animation-iteration-count: infinite !important;
}
html[data-motion='low'] .sky-svg .sky-rail {
  animation-duration: 30s !important;
  animation-iteration-count: infinite !important;
}
html[data-motion='low'] .sky-svg .sky-galaxy {
  animation-duration: 120s !important;
  animation-iteration-count: infinite !important;
}
/* 轨道流动是"空间感"的信息，低动效档放慢，不关 */
html[data-motion='low'] .sky-svg .sky-orbits .arc {
  animation-duration: 120s !important;
  animation-iteration-count: infinite !important;
}
html[data-motion='low'] .sky-svg .sky-fresh {
  animation-duration: 6s !important;
  animation-iteration-count: 2 !important;
}
html[data-motion='low'] .sky-svg .sky-mist {
  animation-duration: 48s !important;
  animation-iteration-count: infinite !important;
}
/* 系统开了"减少动态效果"就全部停下来（无障碍，也省电）。
   选择器故意写成跟上面 low 档同样的权重，靠顺序压在它后面。 */
@media (prefers-reduced-motion: reduce) {
  html .sky-svg .sky-dot,
  html .sky-svg .sky-halo,
  html .sky-svg .sky-flare,
  html .sky-svg .sky-particles circle,
  html .sky-svg .sky-meteor,
  html .sky-svg .sky-rail,
  html .sky-svg .sky-dust .tw,
  html .sky-svg .dust-star,
  html .sky-svg .sky-galaxy,
  html .sky-svg .sky-mist {
    animation: none !important;
  }
  html .sky-svg .sky-orbits .arc,
  html .sky-svg .sky-fresh {
    animation: none !important;
  }
  html .sky-svg {
    transform: none !important;
    transition: none !important;
  }
  html .sky-star.hot .sky-dot,
  html .sky-star.hot .sky-flare {
    transform: none !important;
  }
  /* 入场与视差也跟着停：开了"减少动态效果"的人不想再被画面带着动 */
  html .sky-star,
  html .sky-star .sky-hero-haze {
    animation: none !important;
  }
  html .sky-star .sky-hero-haze {
    opacity: 0.2;
  }
  html .sky-depth {
    transform: none !important;
    transition: none !important;
  }
  html .sky-svg .sky-meteor {
    display: none;
  }
}
.sky-void {
  position: absolute;
  left: 0;
  right: 0;
  top: 74%;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 9px;
  pointer-events: none;
}
.sky-void p {
  margin: 0;
  font-size: 12.5px;
  color: rgba(236, 232, 255, 0.72);
  /* 空月的星座骨架是亮着的，提示文字压上去要有底，不然糊在一起 */
  text-shadow: 0 1px 7px rgba(20, 14, 34, 0.95), 0 0 3px rgba(20, 14, 34, 0.9);
}
.sky-void-act {
  pointer-events: auto;
  padding: 7px 15px;
  border-radius: 999px;
  border: 1px solid rgba(255, 224, 160, 0.55);
  background: rgba(255, 224, 160, 0.14);
  color: #ffe6b0;
  font-size: 12px;
  font-family: inherit;
  cursor: pointer;
  transition: background 0.18s ease, border-color 0.18s ease, transform 0.18s ease;
}
.sky-void-act:hover {
  background: rgba(255, 224, 160, 0.26);
  border-color: rgba(255, 224, 160, 0.8);
  transform: translateY(-1px);
}
.sky-nav {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  width: 34px;
  height: 58px;
  border: none;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.055);
  color: rgba(240, 234, 255, 0.65);
  font-size: 21px;
  line-height: 1;
  cursor: pointer;
  transition: background 0.16s ease, color 0.16s ease;
}
.sky-nav:hover {
  background: rgba(255, 255, 255, 0.13);
  color: #fff6d8;
}
.sky-nav.prev {
  left: 2px;
}
.sky-nav.next {
  right: 2px;
}
.sky-foot {
  flex: none;
  /* ★ 高度必须写死：悬停时这里会多出标题+摘要（两行），一旦它变高，
     flex:1 的星空区就被压扁 —— 鼠标下的星点跟着往上跑，
     mousedown 和 mouseup 落在不同的星上，点击直接失效（实测就是这么挂的）。 */
  height: 64px;
  box-sizing: border-box;
  overflow: hidden;
  padding: 10px 16px calc(14px + env(safe-area-inset-bottom, 0px));
  border-top: 1px solid rgba(255, 255, 255, 0.08);
  font-size: 12.5px;
  line-height: 1.6;
  color: rgba(226, 220, 250, 0.72);
  display: flex;
  gap: 8px;
  align-items: baseline;
  flex-wrap: wrap;
  align-content: flex-start;
}
.sky-foot b {
  color: #fff0cf;
  font-weight: 600;
}
/* 键盘/操作提示：桌面才显示，手机上没有键盘，写了也没用 */
.sky-keys {
  margin-left: 4px;
  font-style: normal;
  font-size: 11px;
  color: rgba(226, 220, 250, 0.42);
  letter-spacing: 0.3px;
}
.sky-foot span {
  color: rgba(226, 220, 250, 0.62);
}
/* 底部常驻的 AI 引子：不是提示文字，是能点的按钮 */
.sky-ai-nudge {
  flex: 0 0 auto;
  align-self: center;
  margin-left: auto;
  height: 26px;
  padding: 0 12px;
  border-radius: 999px;
  border: 1px solid rgba(255, 214, 150, 0.34);
  background: rgba(255, 214, 150, 0.1);
  color: #ffe2b4;
  font-size: 11.5px;
  font-weight: 600;
  letter-spacing: 0.02em;
  cursor: pointer;
  transition: background 0.2s ease, border-color 0.2s ease;
}
.sky-ai-nudge:hover {
  background: rgba(255, 214, 150, 0.2);
  border-color: rgba(255, 226, 180, 0.6);
}

.entry-card {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px 12px;
  border-radius: 12px;
  background: #fffdfb;
  box-shadow: 0 6px 16px rgba(92, 79, 69, 0.1);
  /* 入场：按序号错峰升起（--i 由模板下发，封顶 12 档，否则 50 条会排到 2 秒多）。
     ★ fill-mode 用 backwards 而不是 both：both 会把末帧的 transform:none 一直保持，
       直接把下面 :hover 的 translateY 压掉，悬停就没反应了。 */
  animation: entry-rise 0.46s cubic-bezier(0.22, 0.9, 0.28, 1) backwards;
  animation-delay: calc(var(--i, 0) * 42ms);
  transition:
    transform 0.26s cubic-bezier(0.2, 0.8, 0.3, 1),
    box-shadow 0.26s ease;
}
@keyframes entry-rise {
  from {
    opacity: 0;
    transform: translateY(20px) scale(0.97);
  }
}
.entry-card:hover {
  transform: translateY(-3px);
  box-shadow: 0 12px 26px rgba(92, 79, 69, 0.16);
  /* 抬起来时压住邻卡，别被后排盖住 */
  z-index: 2;
}
 
.entry-photo {
  width: 100%;
  /* flex: none —— 卡片是 column flex，同一行里内容最多那张会把行高撑到 max，
     其他卡片的照片区就被 flex-shrink 压扁（加了一行分享提示后实测 96 → 60px）。
     照片区高度是设计值，不该随内容缩放。 */
  flex: none;
  height: 96px;
  border-radius: 10px;
  overflow: hidden;
}

.entry-photo img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  /* ★ 照片只做「悬停时推近」，不做常驻动画。
     试过给 img 挂 16s 的 scale 动画：它会成为合成层，连带整张卡片一起层化，
     卡片里的文字按低分辨率重采样再放大 → 整页发虚（实测截图对比确认）。
     常驻的"活"交给入场错峰和岛屿漂浮，阅读页保持锐利更重要。 */
  transition: transform 0.6s cubic-bezier(0.2, 0.8, 0.3, 1);
}
.entry-card:hover .entry-photo img {
  transform: scale(1.045);
}

/* 没有照片时的占位块 */
.entry-no-photo {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 96px;
  border: 1px dashed #e0d4c4;
  border-radius: 10px;
  background: #fbf7f1;
  font-size: 13px;
  letter-spacing: 2px;
  color: #c9bbae;
}

.entry-title {
  font-size: 15.5px;
  font-weight: 600;
  color: #4a3f37;
}

/* 卡片底部: 修改 / 公开隐私 / 删除 */
.entry-actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  margin-top: auto;
}

.entry-edit,
.entry-del,
.entry-vis {
  border: none;
  background: transparent;
  font-size: 13px;
  letter-spacing: 1px;
  cursor: pointer;
}

.entry-edit {
  color: #a08063;
}

.entry-vis {
  color: #6b8e6b;
}

.entry-del {
  color: #c9bbae;
}

.entry-edit:hover,
.entry-del:hover,
.entry-vis:hover {
  color: #e0865a;
}

/* 首次分享提示：卡片顶部一行浅橙说明，不是一个"教程"，而是一个能直接点的按钮。
   手机上卡片只有约 100px 宽，长文案会折成四行，所以用 tip-short 换成短句。 */
.entry-tip {
  /* 用 block + 绝对定位的 ×，而不是 flex 两列：
     flex 版里按钮被压成 60px 宽的窄条，一句话折成四行、右边留一大片空白。 */
  position: relative;
  padding: 6px 24px 6px 8px;
  /* 卡片右上角的「↗」胶囊是绝对定位（top:8 / 高 22），提示泡必须让开，
     否则第一行字正好被它压住 */
  margin: 24px 0 2px;
  /* 卡片是 column flex + grid 拉齐行高：提示泡一出现，下面的照片区会被
     挤矮（实测 96px → 48px）。这一行必须不能被收缩。 */
  flex: none;
  border: 1px dashed #f0bc92;
  border-radius: 8px;
  background: #fff6ec;
  color: #c96f34;
  font-size: 11.5px;
  line-height: 1.4;
}

.entry-tip-go {
  display: block;
  width: 100%;
  padding: 0;
  border: none;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.entry-tip-x {
  position: absolute;
  top: 4px;
  right: 4px;
  width: 16px;
  height: 16px;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: rgba(201, 111, 52, 0.12);
  color: #c96f34;
  font-size: 12px;
  line-height: 16px;
  text-align: center;
  cursor: pointer;
}

.tip-short {
  display: none;
}

/* 分享到广场: 卡片右上角胶囊。未分享时暖橙底强调, 已分享后退为绿色淡底表示「已在广场」 */
.entry-share {
  position: absolute;
  top: 8px;
  right: 8px;
  z-index: 1;
  padding: 3px 9px;
  border: none;
  border-radius: 999px;
  background: rgba(255, 245, 236, 0.94);
  color: #cf7a45;
  font-size: 12px;
  letter-spacing: 0.5px;
  cursor: pointer;
  box-shadow: 0 2px 8px rgba(207, 138, 83, 0.25);
  transition: background 0.18s, color 0.18s;
}

.entry-share:hover {
  background: #ffe9d6;
  color: #e0865a;
}

/* 文案单独包一层：手机上卡片只有 118px 宽，胶囊要退化成只有一个箭头的圆点，
   桌面上补回原来那个空格（模板里把「↗ 分享到广场」拆成了图标 + 文字两段）。 */
.entry-share-t {
  margin-left: 3px;
}

.entry-share.on {
  background: rgba(238, 245, 238, 0.94);
  color: #6b8e6b;
  box-shadow: 0 2px 8px rgba(107, 142, 107, 0.2);
}

.entry-share.on:hover {
  background: #f6e6e0;
  color: #d2714f;
}

.entry-meta {
  font-size: 13px;
  color: #a08063;
}

/* 「≈ 意思相近」标记：字面搜不到、靠语义找出来的卡片才显示 */
.entry-sem {
  align-self: flex-start;
  padding: 2px 9px;
  border-radius: 999px;
  background: rgba(240, 145, 124, 0.12);
  border: 1px solid rgba(240, 145, 124, 0.28);
  font-size: 11.5px;
  letter-spacing: 0.3px;
  color: #c9705c;
}

.entry-content {
  margin: 0;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  font-size: 13px;
  color: #8a7a6d;
}

.entry-detail-btn {
  align-self: flex-start;
  border: none;
  background: none;
  color: #c9a87c;
  font-size: 12px;
  cursor: pointer;
  padding: 0;
}

.entry-detail-btn:hover {
  color: #e0865a;
}

/* 空态: 漂浮拍立得小插画 + 引导按钮 */
.entry-empty {
  grid-column: 1 / -1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 18px 0;
}

.empty-art {
  position: relative;
  width: 118px;
  height: 108px;
  animation: floaty 3.2s ease-in-out infinite;
}

.empty-polaroid {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 8px 8px 6px;
  background: #fff;
  box-shadow: 0 8px 20px rgba(120, 90, 60, 0.16);
  transform: rotate(-4deg);
}

.empty-photo {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1.5px dashed #e8c8cf;
  border-radius: 6px;
  background: #fdf7f4;
}

.empty-photo svg {
  width: 26px;
  height: 26px;
  fill: none;
  stroke: #eba7b6;
  stroke-width: 1.6;
  stroke-linejoin: round;
}

.empty-caption {
  font-size: 11px;
  font-style: italic;
  letter-spacing: 1px;
  text-align: center;
  color: #c9bbae;
}

.spark {
  position: absolute;
  font-size: 14.5px;
  color: #f2b8c6;
  animation: twinkle 2.4s ease-in-out infinite;
}

.spark.s1 {
  top: -6px;
  left: -14px;
}

.spark.s2 {
  top: 18px;
  right: -16px;
  color: #f6c99a;
  animation-delay: 0.8s;
}

.spark.s3 {
  bottom: -4px;
  left: -6px;
  color: #a8c6e8;
  animation-delay: 1.6s;
}

.empty-title {
  margin: 4px 0 0;
  font-size: 17px;
  font-weight: 700;
  letter-spacing: 3px;
  color: #8a7a6d;
}

.empty-sub {
  margin: 0;
  font-size: 13px;
  letter-spacing: 1px;
  color: #b3a79c;
}

.empty-cta {
  margin-top: 6px;
  padding: 8px 20px;
  border: none;
  border-radius: 999px;
  /* ★ 空状态是唯一的主行动按钮，而全屏宠物（z-index 40）会游走到卡片中央把它压住 ——
     截图里猫正好盖住按钮右半边。抬到 45 让它始终在猫之上、始终点得到。 */
  position: relative;
  z-index: 45;
  background: linear-gradient(135deg, #ffb27a, #ff9db1);
  box-shadow: 0 6px 16px rgba(255, 157, 177, 0.35);
  color: #fff;
  font-size: 14.5px;
  letter-spacing: 2px;
  cursor: pointer;
  transition: transform 0.15s ease;
}

.empty-cta:hover {
  transform: translateY(-1px);
}
/* 搜不到时的两个出口：主按钮是"换句话问 AI"，次按钮才是清空。
   空状态只放一个按钮时，用户只能"退出搜索"，而这时候他真正想要的是"换个找法"。 */
.empty-acts {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
  margin-top: 6px;
}
.empty-acts .empty-cta {
  margin-top: 0;
}
.empty-cta.ask-cta {
  background: linear-gradient(135deg, #ffd9a5, #ffc17e);
  box-shadow: 0 6px 16px rgba(255, 178, 122, 0.32);
  color: #7d5320;
}
.empty-cta.ghost {
  background: #fffdfb;
  box-shadow: inset 0 0 0 1px #eadfd2;
  color: #9a8b7d;
}

@keyframes floaty {
  0%,
  100% {
    transform: translateY(0);
  }
  50% {
    transform: translateY(-6px);
  }
}

@keyframes twinkle {
  0%,
  100% {
    opacity: 0.25;
    transform: scale(0.9);
  }
  50% {
    opacity: 1;
    transform: scale(1.15);
  }
}

/* 右侧统计面板: 有数据后盖住背景图上的空状态占位 */
.stats-panel {
  position: absolute;
  left: 70.9%;
  top: 32.6%;
  width: 15.5%;
  height: 40.4%;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 14px;
  border-radius: 16px;
  background: #f8f4ee;
  overflow: auto;
}

.stats-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 15.5px;
  font-weight: 700;
  color: #3d6bd8;
}

.stats-total {
  font-size: 14.5px;
  color: #8a7a6d;
}

.stats-row {
  display: flex;
  justify-content: space-between;
  font-size: 14.5px;
  color: #5c4f45;
}

/* ---- 添加/修改小弹窗 ---- */
.dialog-mask {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  /* ★ 原来 20，低于全屏宠物层（40），猫会压在弹窗上并抢走上传区的点击 */
  z-index: 100;
  background: rgba(43, 35, 29, 0.35);
}

.dialog {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: min(420px, 86%);
  max-height: 86%;
  overflow: auto;
  padding: 18px 20px;
  /* border-radius: 14px; */
  background: #fffdfb;
  box-shadow: 0 20px 50px rgba(60, 45, 35, 0.3);
}

.dialog-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  cursor: grab;
  touch-action: none;
  user-select: none;
}

.dialog-head:active {
  cursor: grabbing;
}

.dialog-title {
  font-size: 16.5px;
  font-weight: 700;
  letter-spacing: 1px;
  color: #4a3f37;
}

.dialog-close {
  border: none;
  background: transparent;
  font-size: 20px;
  line-height: 1;
  color: #c9bbae;
  cursor: pointer;
}

/* ---- 详情弹窗 ---- */
.detail-dialog {
  max-height: 80%;
  overflow-y: auto;
}

.detail-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 13px;
  color: #a08063;
}

.detail-meta span::after {
  content: '·';
  margin-left: 8px;
  color: #d8c9b8;
}

.detail-meta span:last-child::after {
  content: '';
}

.detail-photo {
  width: 100%;
  max-height: 240px;
  overflow: hidden;
  border-radius: 10px;
}

.detail-photo img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

/* 多图详情: 超出部分滚轮滚动, 图片按原始比例完整显示 */
.detail-photo-scroll {
  max-height: 340px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 8px;
  scrollbar-width: thin;
}

.detail-photo-scroll img {
  width: 100%;
  height: auto;
  object-fit: contain;
  border-radius: 8px;
}

/* 照片的 AI 视角：一句描述 / 一个「让 AI 看看」的小按钮 */
.detail-note-wrap {
  margin-top: 8px;
}
.detail-note {
  display: flex;
  gap: 6px;
  padding: 8px 11px;
  margin: 0;
  border-radius: 10px;
  background: #fbf5ee;
  font-size: 12.5px;
  line-height: 1.6;
  color: #7a6552;
}
.dn-ic {
  flex: 0 0 auto;
  color: #c79a5f;
}
.detail-note-btn {
  width: 100%;
  padding: 8px 10px;
  border: 1px dashed #e0cdb6;
  border-radius: 10px;
  background: #fdf9f3;
  font-size: 12.5px;
  color: #9c7c58;
  cursor: pointer;
  transition: background 0.16s ease, border-color 0.16s ease;
}
.detail-note-btn:hover:not(:disabled) {
  background: #f8efe3;
  border-color: #d3b592;
}
.detail-note-btn:disabled {
  cursor: default;
  opacity: 0.7;
}

.detail-content {
  font-size: 15.5px;
  line-height: 1.8;
  color: #5c4f45;
  white-space: pre-wrap;
  word-break: break-word;
}

/* 详情底部：生成分享链接 */
.detail-acts {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px dashed #eadfd2;
}

.detail-share {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 14px;
  border: 1px solid #eadfd2;
  border-radius: 999px;
  background: #fff;
  font-size: 13.5px;
  color: #b5715a;
  cursor: pointer;
  transition: background 0.18s ease, border-color 0.18s ease;
}

.detail-share svg {
  width: 15px;
  height: 15px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.7;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.detail-share:hover:not(:disabled) {
  border-color: #f0917c;
  background: #fff7f3;
}

.detail-share:disabled {
  opacity: 0.55;
  cursor: default;
}

/* 分享链接弹层 */
.sl-mask {
  position: fixed;
  inset: 0;
  z-index: 90;
  display: grid;
  place-items: center;
  padding: 20px;
  background: rgba(40, 34, 28, 0.34);
  backdrop-filter: blur(2px);
}

.sl-card {
  width: 420px;
  max-width: 100%;
  padding: 22px 22px 16px;
  border-radius: 16px;
  background: rgba(255, 252, 248, 0.98);
  box-shadow: 0 22px 54px rgba(90, 70, 40, 0.28);
  animation: sl-in 0.22s cubic-bezier(0.22, 0.61, 0.36, 1);
}

@keyframes sl-in {
  from {
    opacity: 0;
    transform: translateY(12px) scale(0.97);
  }

  to {
    opacity: 1;
    transform: none;
  }
}

.sl-title {
  margin: 0 0 4px;
  font-size: 16.5px;
  font-weight: 700;
  color: #3d352e;
}

.sl-sub {
  margin: 0 0 12px;
  font-size: 13px;
  color: #a08d78;
}

.sl-input {
  width: 100%;
  padding: 9px 12px;
  border: 1px solid #eadfd2;
  border-radius: 10px;
  background: #fdf8f2;
  font-size: 13px;
  color: #5c4f45;
  outline: none;
}

.sl-input:focus {
  border-color: #f0917c;
}

.sl-acts {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 14px;
}

.sl-btn {
  padding: 7px 18px;
  border: 1px solid #eadfd2;
  border-radius: 999px;
  background: #fff;
  font-size: 13.5px;
  color: #8a7a6d;
  cursor: pointer;
}

.sl-btn.primary {
  border-color: transparent;
  background: linear-gradient(135deg, #f7a58f, #e0705a);
  color: #fff;
  font-weight: 600;
}

/* 删除确认框里的危险操作: 比「取消」更实, 但用低饱和砖红, 不抢整页的暖色调 */
.sl-btn.danger {
  border-color: transparent;
  background: linear-gradient(135deg, #e0866e, #c25b45);
  color: #fff;
  font-weight: 600;
}

.sl-btn.danger:disabled {
  opacity: 0.6;
  cursor: default;
}

.sl-tip {
  margin: 12px 0 0;
  font-size: 11.5px;
  line-height: 1.6;
  color: #b3a08d;
}

/* AI 生成区（封面 / 视频） */
.detail-ai {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 10px 0 4px;
  padding: 10px;
  border: 1px solid rgba(217, 145, 92, 0.28);
  border-radius: 12px;
  background: linear-gradient(180deg, rgba(255, 248, 238, 0.95), rgba(255, 252, 247, 0.95));
}

.detail-ai-head {
  margin: 0;
  font-size: 12.5px;
  font-weight: 600;
  letter-spacing: 0.04em;
  color: #c08a52;
}

.detail-ai img {
  width: 100%;
  max-height: 300px;
  object-fit: cover;
  border-radius: 10px;
}

.detail-ai video {
  width: 100%;
  border-radius: 10px;
  background: #000;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.field-label {
  font-size: 14.5px;
  letter-spacing: 1px;
  color: #8a7a6d;
}

/* ---- 新建时的可见范围（隐私设置「创建时手动选择」才出现）---- */
.vis-pick {
  display: flex;
  gap: 10px;
}
.vp-row {
  display: flex;
  flex: 1;
  align-items: flex-start;
  gap: 9px;
  padding: 9px 12px;
  border: 1.5px solid #eadfd2;
  border-radius: 12px;
  background: #fffdf9;
  text-align: left;
  cursor: pointer;
  transition: border-color 0.15s, background-color 0.15s, box-shadow 0.15s;
}
.vp-row:hover {
  border-color: #f0c6b2;
}
/* 选中：暖色描边 + 淡淡底，和隐私设置页的同款单选保持一致 */
.vp-row.on {
  border-color: #e0705a;
  background: #fff6f1;
  box-shadow: 0 2px 8px rgba(224, 112, 90, 0.12);
}
.vp-dot {
  flex: none;
  width: 15px;
  height: 15px;
  margin-top: 2px;
  border: 1.5px solid #d9c8b8;
  border-radius: 50%;
  background: #fff;
}
.vp-row.on .vp-dot {
  border: 4px solid #e0705a;
}
.vp-text {
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.vp-text b {
  font-size: 14px;
  font-weight: 600;
  color: #5c4f45;
}
.vp-text span {
  font-size: 12px;
  line-height: 1.5;
  color: #a2938a;
}
.vp-text span:empty {
  display: none;
}

/* 仅自己可见模式下的一句说明，压成一条浅色小字，别抢内容栏的注意力 */
.vis-note {
  margin: -2px 0 0;
  padding: 8px 12px;
  border-left: 3px solid #e8d6c4;
  border-radius: 0 8px 8px 0;
  background: #fdf7f0;
  color: #9d8b7c;
  font-size: 12.5px;
  line-height: 1.65;
}
@media (max-width: 620px) {
  /* 窄屏两列会挤成两行字，改成上下堆叠 */
  .vis-pick {
    flex-direction: column;
  }
}
/* 「必填」小角标（弹窗里只有内容这一项需要） */
.req {
  padding: 1px 6px;
  border-radius: 6px;
  background: #ffeef0;
  color: #d2657a;
  font-size: 11.5px;
  font-style: normal;
  font-weight: 600;
  letter-spacing: 0;
}

/* 「可选」标记：和必填的红底区分开，不抢注意力 */
.opt {
  padding: 1px 6px;
  border-radius: 6px;
  background: rgba(174, 143, 196, 0.14);
  color: #8a6ea8;
  font-size: 11.5px;
  font-style: normal;
  font-weight: 600;
  letter-spacing: 0;
}

.field input,
.field select,
.field textarea {
  padding: 8px 10px;
  border: 1px solid #eadfd2;
  border-radius: 10px;
  background: #fff;
  font-size: 14.5px;
  font-family: inherit;
  color: #5c4f45;
  outline: none;
}

.field textarea {
  resize: vertical;
}

/* ---- 语音输入 ---- */
.voice-box {
  position: relative;
  display: flex;
  flex-direction: column;
}

/* 正文右下角留出按钮位，长文本不会压到话筒 */
.voice-box textarea {
  padding-bottom: 34px;
}

.voice-btn {
  position: absolute;
  right: 6px;
  bottom: 6px;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 10px;
  border: 1px solid #e8dccb;
  border-radius: 999px;
  background: #fdf7ef;
  color: #8a6f5b;
  font-family: inherit;
  font-size: 12.5px;
  line-height: 1.5;
  cursor: pointer;
  transition: background 0.16s, border-color 0.16s, color 0.16s, transform 0.12s;
}
.voice-btn:hover {
  background: #fff1e0;
  border-color: #e5c9a6;
  color: #7a5b45;
}
.voice-btn:active {
  transform: translateY(1px);
}
.voice-btn:disabled {
  cursor: progress;
  opacity: 0.75;
}
.voice-mic {
  font-size: 13px;
  line-height: 1;
}
.voice-txt {
  font-variant-numeric: tabular-nums;
}

/* 录音中：红一点 + 呼吸，一眼能看出在听 */
.voice-box.rec .voice-btn {
  background: #ffe9e6;
  border-color: #f0b9ae;
  color: #c0453a;
  animation: voice-breathe 1.1s ease-in-out infinite;
}
@keyframes voice-breathe {
  0%,
  100% {
    box-shadow: 0 0 0 0 rgba(224, 88, 74, 0);
  }
  50% {
    box-shadow: 0 0 0 4px rgba(224, 88, 74, 0.16);
  }
}
.voice-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #e0584a;
}
.voice-hint {
  margin: 5px 0 0;
  color: #b0806a;
  font-size: 12px;
  line-height: 1.5;
}

.voice-spin {
  width: 11px;
  height: 11px;
  border: 2px solid #e0c9ae;
  border-top-color: #b0806a;
  border-radius: 50%;
  animation: voice-spin 0.7s linear infinite;
}
@keyframes voice-spin {
  to {
    transform: rotate(360deg);
  }
}

/* 两步选岛控件 */
.space-target {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.st-tabs {
  display: flex;
  gap: 8px;
}

.st-tabs button {
  flex: 1;
  padding: 8px 10px;
  border: 1px solid #eadfd2;
  border-radius: 10px;
  background: #fff;
  font-size: 14.5px;
  color: #8a7a6d;
  cursor: pointer;
}

.st-tabs button.on {
  border-color: #ff9db1;
  background: #fff0f8;
  color: #e0865a;
  font-weight: 600;
}

.space-target input {
  padding: 8px 10px;
  border: 1px solid #eadfd2;
  border-radius: 10px;
  background: #fff;
  font-size: 14.5px;
  font-family: inherit;
  color: #5c4f45;
  outline: none;
}

/* ---- 自定义岛屿下拉（2026-10-27 / 13:20 再调）----
   ★ 触发器不再用蓝紫底：改成和「新建岛屿」输入框**完全一致**的白底 + 米色边框，
     同一个字段的两种模式（新建 / 已有）才是同一套控件，切过去不会像换了皮肤。*/
.st-dd {
  position: relative;
}

.st-dd-trigger {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 8px 10px;
  border: 1px solid #eadfd2;
  border-radius: 10px;
  background: #fff;
  color: #5c4f45;
  font-size: 14.5px;
  font-family: inherit;
  text-align: left;
  cursor: pointer;
  transition: background 0.16s ease, border-color 0.16s ease, box-shadow 0.16s ease;
}
.st-dd-trigger:hover {
  background: #fffaf4;
  border-color: #e3cfbb;
}
/*控制已有记忆岛选择主背景颜色*/ 
.st-dd-trigger:focus-visible {
  outline: none;
  box-shadow: 0 0 0 3px rgba(125, 199, 248, 0.55);
}
.st-dd-cur {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.st-dd-chev {
  flex: none;
  width: 16px;
  height: 16px;
  transition: transform 0.2s ease;
}
.st-dd-chev.up {
  transform: rotate(180deg);
}
/*控制已有记忆岛选择主背景颜色*/
.st-dd-list {
  position: absolute;
  left: 0;
  right: 0;
  top: calc(100% + 6px);
  z-index: 40;
  margin: 0;
  padding: 5px;
  list-style: none;
  border: 1px solid rgba(125, 199, 248, 0.55);;
  border-radius: 12px;

  background: #bfe8fc;
  box-shadow: 0 12px 28px rgba(60, 120, 160, 0.2);
  max-height: 232px;
  overflow-y: auto;
}
.st-dd-list li {
  padding: 9px 10px;
  border-radius: 8px;
  /* color: #16405c; */
  font-size: 14px;
  letter-spacing: 0.2px;
  cursor: pointer;
  transition: background 0.14s ease, color 0.14s ease;
}
.st-dd-list li:hover {
  background: #bfe8fc;
  color: #0f3348;
}

.st-dd-list li.on {
  /* background: #8ed3f6; */
  color: #0b2a3c;
  font-weight: 600;
}

.dd-pop-enter-active,
.dd-pop-leave-active {
  transition: opacity 0.14s ease, transform 0.14s ease;
}
.dd-pop-enter-from,
.dd-pop-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

.st-empty {
  margin: 0;
  padding: 8px 10px;
  border: 1px dashed #e0d4c4;
  border-radius: 10px;
  background: #fbf7f1;
  font-size: 14px;
  letter-spacing: 1px;
  color: #c9bbae;
}

.photo-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.photo-preview {
  width: 64px;
  height: 64px;
  border-radius: 10px;
  object-fit: cover;
}

/* 多图缩略图: 右上角一个 × 可单张移除 */
.photo-thumb {
  position: relative;
  display: inline-flex;
}

.thumb-x {
  position: absolute;
  top: -6px;
  right: -6px;
  width: 18px;
  height: 18px;
  border: none;
  border-radius: 50%;
  background: rgba(90, 70, 60, 0.75);
  color: #fff;
  font-size: 12px;
  line-height: 1;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
}

.thumb-x:hover {
  background: #e0865a;
}

.photo-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 64px;
  height: 64px;
  border: 1px dashed #d8c9b8;
  border-radius: 10px;
  font-size: 12px;
  color: #b3a79c;
}

.photo-pick {
  position: relative;
  overflow: hidden;
  padding: 6px 12px;
  border-radius: 999px;
  background: #f6e8dc;
  color: #a08063;
  font-size: 14.5px;
  cursor: pointer;
}

.photo-pick input {
  position: absolute;
  inset: 0;
  opacity: 0;
  cursor: pointer;
}

.photo-remove {
  border: none;
  background: transparent;
  font-size: 14.5px;
  color: #c9bbae;
  cursor: pointer;
}

.audio-name {
  max-width: 160px;
  overflow: hidden;
  font-size: 13px;
  color: #8a7a6d;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 底部「这条会去哪」的说明（2026-10-27，照广场 .sq-dialog-hint 的版式）：
   上方一条淡虚线把媒体区和按钮隔开，字比正文小一号、灰色，岛名用暖棕加粗。 */
.dlg-dest {
  margin: 6px 0 0;
  padding-top: 12px;
  border-top: 1px dashed #eadfd2;
  font-size: 12.5px;
  line-height: 1.75;
  color: #a89c90;
}

.dlg-dest b {
  color: #b9714a;
  font-weight: 600;
}

.dialog-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  /* ★ 弹窗内容高于 max-height 时（桌面 86%、手机 88dvh）内部要滚动，
     「保存」会被滚到可视区之外 —— 实测点它根本点不到（点中的是遮罩）。
     这里把操作栏钉在弹窗底边：内容照滚，按钮恒在。背景必须不透明，
     否则滚上来的字段会从按钮底下透出来。 */
  position: sticky;
  bottom: 0;
  z-index: 3;
  margin-top: auto;
  /* ★★ 本项目没有全局 box-sizing（.dialog 的 width 是内容宽）。负 margin 抵消
     .dialog 的左右 padding 后，若这里仍是 content-box，背景宽会变成"父宽+40"，
     右边 40px 被 .dialog 的 overflow 裁掉 → 底栏只盖住半屏，两侧露出字段文字
     （用户截图：白条盖住"请添加与记忆有关的视频"的中间，两边透出来）。 */
  box-sizing: border-box;
  margin-inline: -20px; /* 抵消 .dialog 的左右 padding，背景铺满 */
  /* ★ 不留负 margin-bottom：那会让底栏上沿比内容末尾高 18px，滚到底时
     最后一行（视频/音频字段）永远被压住。改成让 .dialog 自己的
     padding-bottom 变成底栏下方的同色留白，滚到底也一行不遮。 */
  margin-bottom: 0;
  padding: 10px 20px 18px;
  background: #fffdfb;
  box-shadow: 0 -10px 18px rgba(60, 45, 35, 0.06);
}

.btn-cancel,
.btn-save {
  padding: 8px 18px;
  /* ★ 2026-10-27 用户要求：保存/取消各带一条下边框，按下去和下边框会一起变深，
     这样"能点"和"已经点到了"一眼分得清。 */
  border: none;
  border-bottom: 3px solid transparent;
  border-radius: 999px;
  font-size: 14.5px;
  letter-spacing: 1px;
  cursor: pointer;
  transition:
    border-bottom-color 0.15s,
    background 0.15s,
    transform 0.08s,
    box-shadow 0.15s;
}

.btn-cancel {
  background: #f0e8de;
  color: #8a7a6d;
  border-bottom-color: #d6c7b5;
}

.btn-cancel:hover {
  background: #eae0d4;
  border-bottom-color: #c2ae98;
}

/* 按下：下边框压深 + 轻微下沉，像真的被按了一下 */
.btn-cancel.pressed,
.btn-cancel:active {
  transform: translateY(1px);
  background: #e2d7c9;
  border-bottom-color: #a9947d;
}

.btn-save {
  background: linear-gradient(135deg, #ffb27a, #ff9db1);
  color: #fff;
  border-bottom-color: #e0705a;
}

.btn-save:hover {
  border-bottom-color: #d05a44;
}

.btn-save.pressed,
.btn-save:active {
  transform: translateY(1px);
  border-bottom-color: #b8492f;
  box-shadow: 0 0 0 3px rgba(240, 145, 124, 0.22);
}

/* 不符合条件：红色下边框 + 红字 + 抖两下，与"按下"明显不同 */
.btn-save.warn {
  background: #ffe3de;
  color: #c0453a;
  border-bottom-color: #e0453a;
  animation: save-warn-shake 0.34s ease;
}

@keyframes save-warn-shake {
  0%, 100% { transform: translateX(0); }
  20% { transform: translateX(-4px); }
  45% { transform: translateX(4px); }
  70% { transform: translateX(-2px); }
}

/* 不可点（例如 AI 增强弹窗一个都没勾）：灰底灰字 + 下边框同步变浅，
   和"可点/按下/不符合条件"三种状态区分得开 */
.btn-save:disabled,
.btn-save:disabled:hover,
.btn-save:disabled:active {
  background: #f2e9e2;
  color: #bcab9d;
  border-bottom-color: #ded1c5;
  cursor: not-allowed;
  transform: none;
  box-shadow: none;
  animation: none;
}

.save-hint {
  /* 提示现在排在按钮**上方**（见模板注释），所以间距改到下面 */
  margin: 0 2px 6px;
  text-align: right;
  font-size: 12.5px;
  color: #d1574a;
}

/* ---- 满岛提示 / 保存后 AI 增强选项 ---- */
.ai-dialog {
  width: min(468px, 90%);
}
.ai-lead {
  margin: 2px 0 6px;
  font-size: 14.5px;
  line-height: 1.8;
  color: #5c4f45;
}
.ai-sub {
  margin: 0;
  font-size: 13.5px;
  line-height: 1.7;
  color: #8a7a6d;
}
.ai-opts {
  margin: 4px 0;
  padding: 0;
  list-style: none;
}
.ai-opt {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 10px 12px;
  margin-bottom: 8px;
  border: 1px solid #efe3d6;
  border-radius: 12px;
  background: #fffaf4;
  cursor: pointer;
}
.ai-opt input {
  flex: none;
  width: 16px;
  height: 16px;
  margin-top: 3px;
  accent-color: #d9915c;
}
.ai-opt-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.ai-opt-text b {
  font-size: 14px;
  font-weight: 700;
  color: #4a3f37;
}
.ai-opt-text i {
  font-size: 12.5px;
  font-style: normal;
  color: #a08063;
}
/* 管理员没开通的能力：仍可勾选，但视觉上弱化并标注 */
.ai-opt.off {
  background: #f3efe9;
  border-color: #e6ddd2;
  /* 没权限时整条变成"不可点"的样子：勾选框已经 disabled，鼠标/手指也不该显示可点 */
  cursor: not-allowed;
}
.ai-opt.off .ai-opt-text b,
.ai-opt.off .ai-opt-text i {
  color: #a39a90;
}
.ai-opt-off {
  margin-top: 2px;
  font-size: 11.5px;
  font-style: normal;
  color: #b08968;
}
.btn-save:disabled {
  /* 视觉细节（灰底灰字/浅下边框）见上方统一的 .btn-save:disabled 规则；
     这里只保留一点整体弱化，两者叠加后"不可点"一眼可辨 */
  opacity: 0.9;
  cursor: not-allowed;
}

/* 粉丝名单弹窗: 仅本人可打开 */
.fans-mask {
  position: fixed;
  inset: 0;
  z-index: 60;
  display: grid;
  place-items: center;
  background: rgba(60, 48, 38, 0.34);
  backdrop-filter: blur(2px);
}

.fans-card {
  display: flex;
  flex-direction: column;
  width: min(340px, 88vw);
  max-height: 70vh;
  padding: 18px 20px;
  border-radius: 16px;
  background: #fffdfb;
  box-shadow: 0 24px 60px rgba(90, 70, 40, 0.28);
}

.fans-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.fans-title {
  font-size: 17.5px;
  color: #4a3f37;
}

.fans-close {
  padding: 0 4px;
  border: none;
  background: transparent;
  color: #b3a79b;
  font-size: 22px;
  line-height: 1;
  cursor: pointer;
}

.fans-sub {
  margin: 4px 0 12px;
  color: #a08063;
  font-size: 13px;
}

.fans-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  overflow-y: auto;
}

.fans-empty {
  margin: 12px 0;
  color: #b3a79c;
  font-size: 14.5px;
  text-align: center;
}

.fans-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  border-radius: 12px;
  background: #fdf6ef;
}

.fans-ava {
  flex: none;
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  color: #fff;
  font-size: 17px;
  font-weight: 700;
}

.fans-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  color: #4a3f37;
  font-size: 15.5px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.fans-mutual {
  flex: none;
  padding: 2px 8px;
  border-radius: 999px;
  background: #e8f0e6;
  color: #6b8e6b;
  font-size: 12px;
  font-style: normal;
}

.fans-visit {
  flex: none;
  padding: 4px 10px;
  border: none;
  border-radius: 999px;
  background: #fff;
  box-shadow: inset 0 0 0 1px #eadfd2;
  color: #8a7a6d;
  font-size: 13px;
  cursor: pointer;
}

.fans-visit:hover {
  color: #e0865a;
}

/* 每行右侧的两个操作: 私信 / 记忆空间 */
.fans-ops {
  flex: none;
  display: flex;
  gap: 6px;
}

.fans-dm {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 10px;
  border: none;
  border-radius: 999px;
  background: #fdeee3;
  color: #d9764a;
  font-size: 13px;
  cursor: pointer;
}

.fans-dm:hover {
  background: #f8ddc9;
}

/* TA 发来还没读的条数 */
.fans-dm-dot {
  padding: 0 4px;
  border-radius: 999px;
  background: #e0574f;
  color: #fff;
  font-size: 11px;
  font-style: normal;
  line-height: 14px;
}

/* 私信面板: 盖在粉丝名单之上(z-index 高于 .fans-mask 的 60) */
.dm-mask {
  position: fixed;
  inset: 0;
  z-index: 70;
  display: grid;
  place-items: center;
  background: rgba(60, 48, 38, 0.42);
  backdrop-filter: blur(2px);
}

.dm-card {
  display: flex;
  flex-direction: column;
  width: min(360px, 90vw);
  max-height: 74vh;
  padding: 16px 18px 12px;
  border-radius: 16px;
  background: #fffdfb;
  box-shadow: 0 24px 60px rgba(90, 70, 40, 0.3);
  animation: dm-pop 0.22s cubic-bezier(0.22, 0.61, 0.36, 1) both;
}

@keyframes dm-pop {
  from {
    opacity: 0;
    transform: translateY(10px) scale(0.98);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

.dm-head {
  display: flex;
  align-items: center;
  gap: 10px;
  padding-bottom: 10px;
  border-bottom: 1px solid #f3e7da;
}

.dm-ava {
  flex: none;
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  color: #fff;
  font-size: 16.5px;
  font-weight: 700;
}

.dm-meta {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.dm-meta b {
  overflow: hidden;
  color: #4a3f37;
  font-size: 15.5px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dm-meta span {
  color: #a08063;
  font-size: 12px;
}

.dm-close {
  flex: none;
  padding: 0 4px;
  border: none;
  background: transparent;
  color: #b3a79b;
  font-size: 22px;
  line-height: 1;
  cursor: pointer;
}

.dm-thread {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-height: 120px;
  max-height: 46vh;
  margin: 10px 0;
  padding-right: 2px;
  overflow-y: auto;
}

.dm-hint {
  margin: 24px 0;
  color: #b3a79c;
  font-size: 14.5px;
  text-align: center;
}

/* 气泡: 对方靠左浅色, 自己靠右品牌色 */
.dm-bubble {
  align-self: flex-start;
  max-width: 80%;
  padding: 7px 11px;
  border-radius: 12px 12px 12px 4px;
  background: #fdf2e8;
}

.dm-bubble.mine {
  align-self: flex-end;
  border-radius: 12px 12px 4px 12px;
  background: #f6d9c4;
}

.dm-bubble p {
  margin: 0;
  color: #4a3f37;
  font-size: 14.5px;
  line-height: 1.6;
  white-space: pre-wrap;
  word-break: break-word;
}

.dm-bubble time {
  display: block;
  margin-top: 2px;
  color: #b0917a;
  font-size: 11px;
}

.dm-compose {
  display: flex;
  align-items: flex-end;
  gap: 8px;
}

.dm-input {
  flex: 1;
  padding: 8px 10px;
  border: 1px solid #eddfd0;
  border-radius: 10px;
  background: #fffaf5;
  color: #4a3f37;
  font-size: 14.5px;
  font-family: inherit;
  line-height: 1.6;
  resize: none;
  outline: none;
}

.dm-input:focus {
  border-color: #e0a984;
  background: #fff;
}

.dm-send {
  flex: none;
  padding: 8px 14px;
  border: none;
  border-radius: 10px;
  background: #e0865a;
  color: #fff;
  font-size: 14.5px;
  cursor: pointer;
}

.dm-send:disabled {
  background: #eadfd4;
  color: #b5a79b;
  cursor: not-allowed;
}

.dm-count {
  margin: 4px 0 0;
  color: #c4b5a8;
  font-size: 12px;
  text-align: right;
}

.dm-count.over {
  color: #e0574f;
}

/* 操作提示: 原先是顶部全宽蓝色横幅(#3d6bd8)，已按要求去掉，
   改成右上角一枚不抢视线的小胶囊 */
.mem-toast {
  position: fixed;
  top: 84px;
  right: 22px;
  z-index: 2600;
  max-width: min(78vw, 340px);
  padding: 9px 15px;
  border: 1px solid rgba(217, 145, 92, 0.32);
  border-radius: 999px;
  background: rgba(255, 250, 242, 0.96);
  color: #6a5544;
  font-size: 13.5px;
  line-height: 1.45;
  box-shadow: 0 8px 22px rgba(78, 52, 24, 0.14);
  backdrop-filter: blur(6px);
}

.mem-toast-enter-active,
.mem-toast-leave-active {
  transition: all 0.22s ease;
}
.mem-toast-enter-from,
.mem-toast-leave-to {
  opacity: 0;
  transform: translateY(-8px);
}

/* AI 生成进度卡: 图片 / 视频 / 润色的「开始生成 → 生成中 → 生成完成」 */
/* 位置：页面正中间上方（原来钉在右下角，用户要求挪到顶部居中）。
   宽度固定 268px，用 margin-left:-134px 做水平居中 —— 不用 translateX，
   是为了不和 mem-toast 的 translateY 过渡互相覆盖。 */
.ai-progress {
  position: fixed;
  top: 84px;
  left: 50%;
  margin-left: -134px;
  z-index: 2600;
  width: 268px;
  padding: 12px 14px 10px;
  border: 1px solid rgba(217, 145, 92, 0.34);
  border-radius: 14px;
  background: rgba(255, 250, 242, 0.97);
  box-shadow: 0 12px 30px rgba(78, 52, 24, 0.18);
  backdrop-filter: blur(8px);
}

.ap-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 0 8px;
}

.ap-title {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  color: #5c4a3c;
  font-size: 13px;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ap-close {
  flex: none;
  width: 20px;
  height: 20px;
  border: 0;
  border-radius: 50%;
  background: rgba(120, 96, 74, 0.12);
  color: #6a5544;
  font-size: 15px;
  line-height: 1;
  cursor: pointer;
}
.ap-close:hover {
  background: rgba(120, 96, 74, 0.22);
}

.ap-list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.ap-item {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 5px 0;
  font-size: 13px;
  color: #6a5544;
}

/* 失败原因另起一行，别把状态文字挤成一团 */
.ap-err {
  flex-basis: 100%;
  font-style: normal;
  font-size: 11.5px;
  line-height: 1.5;
  color: #c9554c;
  word-break: break-word;
}

.ap-item + .ap-item {
  border-top: 1px dashed rgba(190, 165, 140, 0.32);
}

.ap-dot {
  flex: none;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #d8c6b4;
}

.ap-label {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ap-state {
  flex: none;
  font-size: 12px;
  color: #a08a76;
}

/* 开始生成 / 生成中：暖色呼吸；完成：绿色；失败：红色 */
.ap-item.is-run .ap-dot {
  background: #f0b357;
  animation: ap-breathe 1.4s ease-in-out infinite;
}
.ap-item.is-run .ap-state {
  color: #c98a2e;
}
.ap-item.is-done .ap-dot {
  background: #6cc08a;
}
.ap-item.is-done .ap-state {
  color: #4f9d6b;
}
.ap-item.is-fail .ap-dot {
  background: #e8756c;
}
.ap-item.is-fail .ap-state {
  color: #c9554c;
}
@keyframes ap-breathe {
  0%,
  100% {
    opacity: 0.45;
    transform: scale(0.85);
  }
  50% {
    opacity: 1;
    transform: scale(1.25);
  }
}

/* ============================================================================
   手机版式（≤767.98）
   ★ 桌面是「1452×941 海报 + 百分比热点」的整页版式：手机上整张海报被 contain 成
     390×253，所有控件按百分比挤进那个盒子 —— 筛选按钮只有 9px 高、搜索框 18px，
     内容区缩成中间一条。这里改的是一整套布局：
       · 海报退成顶部 128px 装饰条（只取插画最下面的书桌一段，避开烤进图里的标题）
       · 标题/副标题用真实文字重画（见模板 .mem-m-head）
       · 搜索 + 四个筛选回到文档流，排成一行（自动换行）
       · 纸页面板、统计卡变整宽、随页面滚动
   ★ 所有规则都在断点里，桌面一条都不匹配。
   ============================================================================ */
@media (max-width: 767.98px), (max-width: 1024px) and (orientation: portrait) {
  .memory {
    /* 手机上整页可滚：桌面靠 fixed 海报 + 面板内部滚动，竖屏没有那么高 */
    overflow-x: hidden;
    overflow-y: auto;
    -webkit-overflow-scrolling: touch;
    overscroll-behavior-y: contain;
    background: #fdf7ef;
  }

  .memory-figure {
    position: relative;
    display: block;
    height: auto;
    min-height: 100%;
  }

  /* 手机端是竖屏流式排版，没有"整页海报留白"的问题，桌面那层延伸底色反而是多余的 */
  .memory-figure::before {
    display: none;
  }

  /* 标题条跟着收紧：128px 在竖屏上等于一整屏的 1/6，只用来放两个字太亏 */
  .memory-figure-inner {
    display: flex;
    flex-wrap: wrap;
    align-content: flex-start;
    gap: 8px;
    width: 100%;
    height: auto;
    max-height: none;
    aspect-ratio: auto;
    /* 顶部让出装饰条的位置（装饰条是绝对定位的） */
    padding: 104px 6px calc(18px + env(safe-area-inset-bottom));
  }

  /* 装饰条：只取插画底部的书桌一段（书本/拍立得/手账），完全避开烤在图里的标题字。
     width 262% + object-position 左下 = 放大 2.6 倍后只看到左侧书桌，右侧超出部分被裁掉。 */
  .memory-bg {
    width: 262%;
    height: 104px;
    max-width: none;
    object-fit: cover;
    object-position: 0% 100%;
    /* 底边渐隐到米色，接住下面的内容，不然是一条硬边 */
    -webkit-mask-image: linear-gradient(180deg, #000 54%, rgba(0, 0, 0, 0.35) 82%, transparent 100%);
    mask-image: linear-gradient(180deg, #000 54%, rgba(0, 0, 0, 0.35) 82%, transparent 100%);
    pointer-events: none;
  }

  /* 标题压在装饰条上：左侧米色渐隐做底，保证文字可读，右侧留出插画 */
  .mem-m-head {
    position: absolute;
    left: 0;
    right: 0;
    top: 0;
    z-index: 2;
    height: 104px;
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 4px;
    padding: 0 16px;
    background: linear-gradient(
      90deg,
      rgba(253, 247, 239, 0.97) 0%,
      rgba(253, 247, 239, 0.9) 42%,
      rgba(253, 247, 239, 0.2) 74%,
      rgba(253, 247, 239, 0) 100%
    );
    pointer-events: none;
  }

  .mem-m-head h1 {
    margin: 0;
    font-size: 23px;
    font-weight: 700;
    letter-spacing: 3px;
    color: #57402f;
    font-family: 'Songti SC', 'STSong', 'SimSun', serif;
  }

  .mem-m-head p {
    margin: 0;
    font-size: 11.5px;
    letter-spacing: 0.4px;
    color: #967f6a;
  }

  /* 搜索：整宽、38px 高（44px 在竖屏上白占一截，圆钮跟着缩） */
  .search-pill {
    position: static;
    flex: 1 1 100%;
    width: auto;
    height: 38px;
    padding: 0 6px 0 12px;
    background: rgba(255, 253, 250, 0.96);
    box-shadow: inset 0 0 0 1px #eaddcd;
    order: 1;
  }

  .search-input {
    /* ★ 必须 16px：iOS 上小于 16px 的输入框聚焦时整页会被放大 */
    font-size: 16px;
    height: 100%; /* 整条胶囊都能点进输入框, 不用瞄准中间那 20px */
  }

  .search-go {
    width: 28px;
    height: 28px;
  }

  /* 四个筛选：回到流里，和搜索同一行自动换行，每个 32px 高 */
  .filter-wrap {
    position: relative;
    top: auto;
    left: auto;
    width: auto;
    height: 32px;
    order: 2;
  }

  .filter-btn {
    height: 32px;
    padding: 0 8px;
    gap: 4px;
    font-size: 12px;
  }

  /* 下拉菜单：贴住自己的按钮，宽度按内容走（原来的 100% 只有 80px 宽，选项被截） */
  .filter-wrap .menu {
    width: max-content;
    min-width: 132px;
    max-width: 70vw;
    max-height: 46dvh;
    overflow: auto;
  }

  .filter-wrap .menu button {
    min-height: 40px;
    font-size: 14px;
  }

  /* 海报上那条「把日子过成值得收藏的样子」装饰带在手机上会挤在筛选和纸页之间，去掉 */
  .band-deco {
    display: none;
  }

  /* 纸页面板：整宽、高度随内容、不再内部滚动（页面整体滚） */
  .body-panel {
    position: static;
    flex: 1 1 100%;
    width: auto;
    height: auto;
    min-height: 0;
    margin-top: 4px;
    padding: 8px;
    order: 3;
  }

  .body-head {
    gap: 8px;
  }

  .add-btn {
    min-height: 32px;
    padding: 0 10px;
    font-size: 12.5px;
  }

  /* ★ 一行三张（2026-11-11 用户要求）：竖屏 390 宽、面板内边距 10，减去两处 6px 间隙，
     每张约 116px。下面所有卡片内元素都按这个宽度重新定尺寸，改了列数一定要一起看。 */
  .entry-list {
    overflow: visible;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 5px;
  }

  .entry-card {
    gap: 3px;
    padding: 6px;
    border-radius: 10px;
  }

  .entry-photo {
    height: 62px;
    border-radius: 7px;
  }

  .entry-no-photo {
    height: 62px;
    border-radius: 7px;
    font-size: 10px;
    letter-spacing: 1px;
  }

  .entry-title {
    font-size: 12px;
    line-height: 1.3;
    /* 标题最长就是 AI 起的 4 个字，但仍然兜一层省略，别把卡片撑歪 */
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  /* 首次分享提示：100px 宽的卡片塞不下长句，换短句 + 缩字号，一行放得下 */
  .entry-tip {
    margin-top: 20px;
    padding: 3px 15px 3px 4px;
    font-size: 9.5px;
  }

  .entry-tip-go {
    font-size: 9.5px;
    line-height: 1.35;
  }

  .tip-long {
    display: none;
  }

  .tip-short {
    display: inline;
  }

  .entry-tip-x {
    width: 14px;
    height: 14px;
    font-size: 10px;
    line-height: 14px;
  }

  /* 卡片右上角「已分享」：116px 宽放不下五个字，退化成只有一个箭头/对勾的圆点 */
  .entry-share {
    top: 3px;
    right: 3px;
    min-height: 18px;
    padding: 0 4px;
    font-size: 10px;
    letter-spacing: 0;
    line-height: 18px;
    box-shadow: 0 1px 4px rgba(207, 138, 83, 0.22);
  }

  .entry-share-t {
    display: none;
  }

  .entry-meta {
    font-size: 9.5px;
    line-height: 1.3;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: #ad9784;
  }

  .entry-sem {
    padding: 0 5px;
    font-size: 9px;
  }

  .entry-content {
    -webkit-line-clamp: 2;
    font-size: 10px;
    line-height: 1.35;
  }

  .entry-detail-btn {
    min-height: 20px;
    padding: 0;
    font-size: 10px;
  }

  .entry-actions {
    gap: 2px;
    margin-top: 2px;
  }

  .entry-actions button {
    flex: 1 1 0;
    min-height: 24px;
    padding: 0 1px;
    font-size: 10px;
    letter-spacing: 0;
  }

  /* 统计卡：从右侧浮层变成列表下面的一块横排 */
  .stats-panel {
    position: static;
    flex: 1 1 100%;
    width: auto;
    height: auto;
    padding: 12px 14px;
    order: 4;
  }

  .stats-row {
    display: inline-flex;
    gap: 6px;
    margin-right: 12px;
  }

  /* 写日记 / 详情的弹窗：底部抽屉，高度封在 88dvh，底部留安全区 */
  .dialog-mask {
    position: fixed;
    align-items: flex-end;
    z-index: 60;
  }

  .dialog {
    width: 100%;
    max-width: 100%;
    max-height: 88dvh;
    border-radius: 18px 18px 0 0;
    padding: 14px 16px calc(14px + env(safe-area-inset-bottom));
  }

  /* 弹窗里的日期/空间等小控件也抬到 40px */
  .field input,
  .field select,
  .field textarea {
    min-height: 40px;
  }

  .dialog-actions button {
    min-height: 44px;
  }

  /* ★ 底层粘贴规则见上方全局 .dialog-actions；手机端只是把抵消量换成 16px 的 padding
     和底部安全区（刘海屏/手势条），其余保持一致（含 box-sizing 与不留负 margin）。 */
  .dialog-actions {
    box-sizing: border-box;
    margin-inline: -16px;
    margin-bottom: 0;
    padding: 10px 16px calc(14px + env(safe-area-inset-bottom));
  }

  /* 详情弹窗/满岛弹窗的底栏同样贴底，免得"生成分享链接"被滚走 */
  .detail-dialog .detail-acts {
    position: sticky;
    bottom: 0;
    margin-top: auto;
  }

  /* 手机上没有 hover，睡猫的想法气泡会浮在卡片上，藏掉 */
  .idle-thought {
    display: none;
  }

  /* 那年今日：手机上一行放不下「摘要 + 两个按钮」，按钮换到下一行右侧 */
  .otd-card {
    flex-wrap: wrap;
    gap: 8px;
    padding: 9px 10px;
  }
  .otd-acts {
    width: 100%;
    justify-content: flex-end;
  }

  /* ★ 手机上的关键一条：SVG 必须按 viewBox 比例定高（100:62），
     否则 flex:1 会把容器撑到剩余高度，星座按宽度等比缩完只占中间一小条，
     上下一大片空 —— 看着就是"星座小得看不清"，标签也全挤在一起。 */
  .sky-svg {
    flex: none;
    height: auto;
    min-height: 0;
    aspect-ratio: 100 / 62;
  }

  /* ★ 星座线宽是按用户单位画的（0.06 ≈ 桌面 0.5px）。手机画布只有 366 宽，
     1 单位 ≈ 3.7px，同一条线会细到看不见 —— 手机单独加粗。 */
  .sky-rail {
    stroke-width: 0.15;
  }

  /* 记忆星座：手机上是底部抽屉，一个月一页，12 个月用一行圆点翻。
     星点热区靠 SVG 里那层透明 circle（r+5），不然 1~2px 的星根本点不中。 */
  .sky-mask {
    padding: 0;
    align-items: flex-end;
    backdrop-filter: none;
    /* ★ 手机上 .dialog-mask 的层级是 60，星空必须压在它**下面**（55），
       否则点开一颗星，详情弹窗会藏在星空后面 —— 看着像"点了没反应"。 */
    z-index: 55;
  }
  .sky {
    width: 100%;
    /* 手机上让抽屉高度跟着内容走：星座按宽度定高（366→241），
       硬撑 90dvh 会在星座上下留出两百多像素的空白 */
    height: auto;
    max-height: 90dvh;
    border-radius: 18px 18px 0 0;
  }
  .sky-head {
    flex-wrap: wrap;
    padding: 12px 14px 8px;
  }
  .sky-head-txt {
    flex: 1 1 auto;
    min-width: 0;
    order: 1;
  }
  /* ★ 手机上头部是 flex-wrap + order 排的：新加的 AI 按钮不写 order 就是 0，
     会排到标题**前面**去（实测直接贴在左边缘）。 */
  .sky-ai-btn {
    order: 2;
    height: 26px;
    padding: 0 8px;
    font-size: 11px;
  }
  /* 手机上只留「✦ AI」，两个字挤不出位置 */
  .sky-ai-btn .t-long {
    display: none;
  }
  .sky-ai-nudge {
    height: 24px;
    padding: 0 10px;
    font-size: 10.5px;
  }
  .sky-mode {
    order: 3;
    padding: 5px 10px;
    font-size: 11px;
  }
  .sky-x {
    order: 4;
    width: 34px;
    height: 34px;
  }
  .sky-years {
    order: 5;
    flex: 1 1 100%;
  }
  /* 手机上面板几乎占满卡片，高度跟着视口走（卡片的 height:auto，百分比 max-height 会算错） */
  .sky-ai {
    top: 56px;
    right: 10px;
    width: calc(100% - 20px);
    max-height: 68vh;
  }
  /* 全年星图：手机 3 列 × 4 行，一格 106px 正好放得下星座缩略 */
  .sky-ov {
    grid-template-columns: repeat(3, 1fr);
    gap: 6px;
    padding: 2px 0 8px;
  }
  .ov-cell {
    padding: 6px 6px 5px;
    border-radius: 10px;
  }
  .ov-m {
    font-size: 11px;
  }
  .ov-b,
  .ov-n {
    font-size: 9.5px;
  }
  /* 主角在手机上也要比其它星大一号（桌面靠 r 属性，手机被统一压到 0.9 了） */
  .sky-star.hero .sky-dot {
    r: 1.5;
  }
  .sky-keys {
    display: none;
  }
  /* 星点热区在手机上再放大一圈（CSS 的 r 走的是 SVG 用户单位） */
  .sky-hit {
    r: 13.5;
  }
  /* 手机屏窄，星点按相对单位算出来只有 3~5px，统一提到 0.9（约 7px） */
  .sky-dot {
    r: 0.9;
  }
  /* 星上标题：手机上画布只有 366 宽，1.26 单位 ≈ 4.6px 根本看不清。
     放大到 3 单位（≈11px），并且只留最松的前 3 条（t2 隐藏），
     否则 8 个字的标签会互相压成一片。 */
  .sky-label {
    font-size: 3px;
    stroke-width: 0.46px;
  }
  .sky-label.t2 {
    display: none;
  }
  .sky-body {
    padding: 8px 12px 2px;
  }
  /* ★ 手机上不能留一列 218px 的记忆栏：366 宽的画布被吃掉一半，星座就废了。
     改成星空在上、清单在下横着滑 —— 星空是主角，清单是索引，主次不能反。 */
  .sky-main {
    flex-direction: column;
    gap: 8px;
  }
  .sky-side {
    width: auto;
    flex: none;
    max-height: 92px;
    padding: 7px 0 0;
    border-left: none;
    border-top: 1px solid rgba(255, 255, 255, 0.07);
  }
  .side-head {
    padding: 0 2px 6px;
    font-size: 11px;
  }
  .side-list {
    flex-direction: row;
    overflow-x: auto;
    overflow-y: hidden;
    gap: 6px;
    padding-bottom: 3px;
  }
  .side-row {
    flex: none;
    width: 148px;
    padding: 5px 7px;
    background: rgba(255, 255, 255, 0.04);
  }
  .side-row:hover,
  .side-row.hot {
    transform: none;
  }
  .side-t {
    font-size: 11.5px;
  }
  .side-m {
    font-size: 9.5px;
  }
  .side-empty {
    margin: 2px 2px 0;
    font-size: 11px;
    line-height: 1.6;
  }
  /* 轨道线在 366 宽的画布上是 1 单位≈3.7px，0.075 会细到看不见 */
  .sky-orbits .ring {
    stroke-width: 0.14;
  }
  .sky-orbits .arc {
    stroke-width: 0.2;
  }
  /* 12 个月点：10/11/12 是两位数，固定 24px 宽会把"12"拆成上下两行，
     所以宽度改成自适应（min-width + padding），一排 333px 在 366px 内刚好放下 */
  .sky-months {
    gap: 3px;
    padding-bottom: 6px;
  }
  .sky-mbtn {
    width: auto;
    min-width: 24px;
    height: 24px;
    padding: 0 3px;
    font-size: 10px;
    white-space: nowrap;
    flex: none;
  }
  .sky-stage {
    min-height: 0;
  }
  /* 12 月的 3D 舞台是绝对定位铺满的，没有 SVG 撑高度：手机上必须自己给一屏 */
  .sky-stage.lab-mode {
    min-height: min(54vh, 380px);
  }
  /* 手机：高度跟着宽度走，星座正好铺满一屏宽 */
  .sky-svg {
    flex: none;
    height: auto;
    aspect-ratio: 100 / 62;
  }
  .sky-zodiac {
    padding: 4px 8px 0;
  }
  .sky-zname {
    font-size: 12px;
  }
  .sky-nav {
    width: 30px;
    height: 50px;
    font-size: 18px;
  }
  .sky-foot {
    height: calc(62px + env(safe-area-inset-bottom));
    padding: 8px 14px calc(10px + env(safe-area-inset-bottom));
  }
  .bh-right {
    gap: 6px;
  }
  .sky-btn {
    min-height: 40px;
    padding: 8px 11px;
  }
}

/* ★ 窄屏（真正的手机：≤480）再收一档。
   上面那套 3 列 / 9.5px 字号是按"整屏 390 全给内容"设计的，
   但左侧图标栏常驻 56px，内容只剩约 310px —— 3 列每张 99px，
   标题、正文、三个操作按钮全挤在一起（截图里 5 个字就要省略号）。
   这里退成 2 列并把字号补回来，可点区域同时放大到 34px 以上。
   必须放在 <style> 最末尾：同属性覆盖靠"同优先级靠后生效"，放中段会被反压。 */
@media (max-width: 480px) {
  .entry-list {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }
  .entry-card {
    padding: 8px 9px;
    gap: 5px;
  }
  .entry-photo {
    height: 88px;
  }
  .entry-no-photo {
    height: 88px;
    font-size: 11px;
  }
  .entry-title {
    font-size: 13px;
  }
  .entry-meta {
    font-size: 10.5px;
  }
  .entry-content {
    font-size: 11.5px;
    -webkit-line-clamp: 3;
  }
  /* 卡片上的按钮：字号 + 热区一起放大（原来只有 28×24） */
  .entry-detail-btn,
  .entry-edit,
  .entry-vis,
  .entry-del {
    position: relative;
    min-height: 32px;
    display: inline-flex;
    align-items: center;
    font-size: 12px;
  }
  .entry-detail-btn::before,
  .entry-edit::before,
  .entry-vis::before,
  .entry-del::before {
    content: '';
    position: absolute;
    inset: -6px -5px;
  }
  .entry-actions {
    gap: 10px;
    margin-top: 4px;
  }
  /* ⚠ 必须写成 `.entry-actions button`：上面那套三列样式用
     `.entry-actions button { min-height: 24px }`（类+标签，特异性更高），
     只写 `.entry-edit { min-height: 32px }` 会被它反压，热区一点没变大。 */
  .entry-actions button {
    min-height: 32px;
    padding: 0 2px;
    font-size: 12px;
    letter-spacing: 0;
  }
  .entry-share {
    min-height: 26px;
    padding: 0 8px;
    font-size: 11px;
  }
  .entry-share::before {
    content: '';
    position: absolute;
    inset: -6px;
  }
  .entry-tip {
    margin-top: 0;
    padding: 4px 24px 4px 6px;
    font-size: 11px;
  }
  .entry-tip-go {
    font-size: 11px;
  }
  .entry-tip-x {
    width: 22px;
    height: 22px;
    font-size: 12px;
    line-height: 22px;
  }
  /* 那年今日的标题在窄屏折两行，别一句话看到一半就被省略号切掉 */
  .otd-title {
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    white-space: normal;
  }
  .otd-x {
    min-height: 30px;
    padding: 5px 12px;
  }
}

/* ============================================================================
   手机端细化（PC 一律不受影响）：这一页在 390 宽上最乱的是顶部三行
   ——「共 14 条记忆」自己一行、两个胶囊按钮一行、「去写一篇日记」再一行，
   下面还有四条筛选占两行。这里压到两行：计数 + 一行三个按钮；筛选缩成 28px。
   ============================================================================ */
@media (max-width: 767.98px), (max-width: 1024px) and (orientation: portrait) {
  /* 搜索胶囊 38 → 32，和筛选条同高 */
  .search-pill {
    height: 32px;
    padding: 0 4px 0 11px;
  }

  .search-pill .ico {
    width: 15px;
    height: 15px;
  }

  .ask-btn,
  .search-go {
    width: 24px;
    height: 24px;
  }

  .filter-wrap,
  .filter-btn {
    height: 28px;
  }

  .filter-btn {
    padding: 0 6px;
    gap: 2px;
    font-size: 11px;
  }

  .filter-btn .ico {
    width: 11px;
    height: 11px;
  }

  /* 四条筛选压到一行（390 宽扣掉边栏后 334）：
     去掉每条前面的装饰图标（保留右侧的"可展开"小箭头，不然看不出是下拉），
     字 11px、内边距 6px —— 四个加起来 ≈ 300，正好一行。 */
  .filter-btn > .ico:not(.chevron) {
    display: none;
  }

  .filter-wrap {
    flex: 0 1 auto;
  }

  /* 年度/那年今日卡的字原来跟正文一样大，手机上比卡片标题还抢眼 */
  .otd-title {
    font-size: 13px;
    line-height: 1.45;
  }

  .otd-tag {
    margin-bottom: 2px;
    font-size: 10.5px;
  }

  .otd-snippet {
    font-size: 11px;
    line-height: 1.5;
  }

  /* 「共 N 条记忆」独占一行，三个按钮挤到下一行并均分 */
  .body-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    row-gap: 6px;
  }

  .body-count {
    flex: 1 1 100%;
    font-size: 11.5px;
    letter-spacing: 0.4px;
  }

  .bh-right {
    flex: 1 1 100%;
    gap: 5px;
    flex-wrap: nowrap;
    justify-content: flex-start;
  }

  .weekly-btn,
  .sky-btn,
  .add-btn {
    flex: 1 1 0;
    min-width: 0;
    min-height: 28px;
    padding: 0 6px;
    gap: 3px;
    justify-content: center;
    font-size: 11px;
    letter-spacing: 0;
    white-space: nowrap;
  }

  .weekly-btn-ic,
  .sky-btn-ic {
    font-size: 11px;
  }

  .add-btn .ico {
    width: 13px;
    height: 13px;
  }

  /* 卡片底部那排（详情 → / 修改 / 隐私 / 删除）挤在一行，字号再小一档 */
  .entry-actions {
    gap: 6px;
    flex-wrap: nowrap;
    justify-content: space-between;
  }

  .entry-actions button {
    min-height: 24px;
    padding: 0;
    font-size: 10.5px;
    letter-spacing: 0;
    white-space: nowrap;
  }

  .entry-detail-btn {
    font-size: 10.5px;
  }

  .body-panel {
    padding: 7px;
  }
}
</style>

<style>
/* 星空弹层打开期间（html.sky-lock）禁掉纵向/横向 overscroll：
   触控板双指横滑本来会触发浏览器"后退"，在星图上拖星座时一划就退回欢迎页。
   只在这个弹层开着时生效，其他页面不受影响。 */
html.sky-lock,
html.sky-lock body {
  overscroll-behavior: none;
}
</style>

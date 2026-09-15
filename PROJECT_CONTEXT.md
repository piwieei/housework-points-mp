# 家务打卡小达人 · 微信小程序项目上下文

> 给新会话的快速上手文档。读完本文件即可直接继续开发。

## 1. 项目概况

- **项目名**：家务打卡小达人（儿童家务积分/零花钱管理系统，2026-09-02 由「家庭赚¥指南」更名）
- **路径**：`C:\Users\Administrator\WorkBuddy\2026-08-05-11-16-42\housework-points-mp\`
- **形态**：微信原生小程序（无框架，原生 Page/Component + wx.storage）
- **风格**：neobrutalism —— 白卡 + 2px 黑边 `#1A1A1A` + 硬投影 `4px 4px 0 #1A1A1A` + 主黄 `#FFC93C` + 背景蓝 `#4D9DE0` + 插画背景 `assets/bg.jpg`
- **GitHub**：`https://github.com/piwieei/housework-points-mp`（public，分支 master）
- **配套 Web 版**（旧版，独立）：`housework-points/` 目录（静态 HTML）

## 2. 运行方式

- 微信开发者工具 → 导入项目 → 选择 `housework-points-mp` 目录
- AppID 用测试号或自有（无云开发依赖）
- 首次启动走新手引导（强制自建成员）；**清缓存 = 重新走引导**
- 所有数据存 wx.storage，无后端

## 3. 目录结构

```
housework-points-mp/
├── app.js / app.json / app.wxss     # 全局：入口、页面注册、设计令牌
├── custom-tab-bar/                  # 自定义底部 TabBar（上圆角贴底样式）
├── assets/
│   ├── bg.jpg                       # 插画背景
│   └── sound/                       # 合成音效（Python wave 生成）
│       ├── coin.wav                 # 赚取金币：C6→E6 单音"叮"
│       ├── redeem.wav               # 兑换奖品：C6→E6 双音"叮-咚"
│       └── achieve.wav              # 心愿达成：C6→E6→G6 三音琶音
├── utils/store.js                   # 数据层（唯一数据源，wx.storage 封装）
├── utils/task-templates.js          # 任务模板库（64 条：8 分类，preset=true 同时用于引导预置；2026-09-14 新增）
├── utils/privacy.js                 # 隐私接口错误识别与统一指引（errno 112/103/104；2026-09-14 新增，见 §14）
├── components/
│   ├── member-bar/                  # 首页顶部成员横栏（scroll-x + 头像 chips + ➕）
│   ├── member-avatar/               # 通用成员头像（src 图片优先 + emoji 兜底；externalClasses 支持各页边框差异）
│   ├── member-modal/                # 添加/编辑成员弹窗（居中卡片 + 大头像📷 + 昵称 + 取消/保存；2026-08-20 重写）
│   ├── password-modal/              # 家长模式 4 位密码键盘弹窗（verify/set 双模式；app.json 全局注册）
│   ├── wish-modal/                  # 心愿/奖品 增改公共弹窗（emoji 网格 8 列；rewards 与 profile-detail 共用）
│   └── checkin-calendar/            # 月度打卡日历（7×6 网格 + 切月）
└── pages/
    ├── onboarding/                  # 新手引导（3 步：欢迎→建成员→完成；Step2 为说明卡不设金额）
    ├── home/                        # 首页（核心页）
    ├── achievements/                # 成就墙
    ├── ranking/                     # 排行
    ├── rewards/                     # 奖励中心（心愿大卡+兑换+已达成）
    ├── profile/                     # 我的（资料卡+三栏+菜单入口）
    ├── profile-detail/              # 我的子页（?type=members|tasks|basic|rewards|feedback|maintenance）
    ├── weekly/                      # 家长周报（周切换 + 家庭总览 + 成员卡片 + 环比 + 热门任务；2026-09-14 新增）
    └── agreement/                   # 协议静态页（用户协议/隐私政策 双 Tab；2026-08-21 新增）
```

> 注：`components/task-modal/` 已于 2026-09-02 全量修复时删除（全项目无引用死组件）。

## 4. 数据模型（utils/store.js）

Store 单例封装 wx.storage，所有页面通过 `Store.xxx()` 读写。Key 常量在 `Store.KEYS`。

| 集合 | 字段 | 说明 |
|---|---|---|
| `members` | id, name, avatar(emoji), avatarFile(图片路径), color, createdAt | 家庭成员；新增自动带默认心愿 |
| `tasks` | id, name, icon, amount, type(earn/penalty), category, createdAt | 赚/罚任务（金额可独立配置） |
| `basicTasks` | id, name, icon | 每日必做任务**清单**（本身**不标注金额**；领取额统一取 settings.dailyBaseAmount）；读取层 `getBasicTasks()` 自动过滤历史遗留「💵 每日基础零花钱」虚拟项（2026-09-14） |
| `rewards` | id, name, icon, amount, description | 兑换奖品 |
| `wishes` | id, memberId, name, icon, targetAmount, description, createdAt | 心愿（**按成员隔离**） |
| `records` | id, memberId, taskId, taskName, taskIcon, amount, recordType(earn/basic/achievement), date, time, note | 打卡记录 |
| `redemptions` | id, memberId, rewardId, rewardName, rewardIcon, amount, date | 兑换记录 |
| `wishAchievements` | id, memberId, wishId, wishName, wishIcon, amount, date | 心愿达成记录 |
| `achievements` | achievementId, memberId, unlockedAt | 成就解锁（checkAchievements 自动判定） |
| `streaks` | currentStreak, bestStreak, lastActiveDate | 连续打卡 |
| `settings` | dailyBaseAmount(默认 **3** 元，2026-09-02 起为唯一金额源) | 设置（每日基础零花钱统一金额；weeklyBaseAmount 旧字段自动迁移后不再用） |
| `feedbacks` | _id, openid, content, status, reply, replyTime, createdAt | 用户反馈（**全局共享**，不按成员隔离；2026-08-20 新增；2026-09-09 改云库收集 + 可选作者回复） |

**金额口径（2026-09-02 统一，重要）**：
- 全项目金额以「元」存储；**余额源头取整到分**（`getMemberBalance` 返回 `Math.round((earned-spent+EPS)*100)/100`）
- 门槛比较用**分级比较** `Store._cents(n)`（转分后比大小）—— 消除 0.5-0.4=0.0999... 误拒 0.1 兑换
- 展示统一 `Store.fmt(n)`（取整到分去尾零，`0.30000000000000004 → "0.3"`）；**WXML 严禁内联 `.toFixed()`/函数调用**（渲染期不执行），须 JS 预格式化
- 任务数口径（`getLeaderboard.taskCount` / `getMemberStats.totalTasks` / `getTodayStats.todayTasks`）一律 **只计 `recordType === 'earn'`**（排除 basic / achievement / penalty）
- **打卡口径（2026-09-03 修正）**：打卡 = 赚钱任务打卡（earn）或领取基础零花钱（basic）；**扣款任务（penalty）不算打卡**——不更新 streak、不进打卡日历、不计任务数与成就（初次打卡/勤劳类）。成就系统奖励（achievement）不计任务数也不更新 streak
- **统计口径（2026-09-14 修正）**：`getWeekStats / getMonthStats / getYearStats` 的 `totalTasks` 统一走 `Store._countCheckins(records)`（= earn/basic），修复此前把 penalty 也算作"打卡次数"、导致周报打卡数/环比/分享文案虚高的问题；周报「热门任务」额外过滤 `type==='penalty'`。**与上面的"任务数口径"（仅 earn，供成就判定）区别：打卡次数含 basic，任务数不含 basic**
- **旧数据兼容（2026-09-14）**：任务缺 `type` 字段（v5 之前的历史任务）时 `addRecord` 按 `earn` 兜底，避免这批记录因 `recordType === undefined` 而不计入打卡日历/统计/streak
- **删除一致性（2026-09-14 补）**：`deleteRecord(id)` 删除的是打卡类记录（earn/basic）时，自动调 `_rebuildStreak(memberId)` 按**现存记录重放**重算 currentStreak / bestStreak / lastActiveDate（相邻日 +1、断档重置 1、bestStreak 取最长连续段；该成员已无任何打卡记录时移除其 streak 条目）。修复此前"打卡日历已变但 🔥streak 仍虚高、下次打卡在虚高值上继续累加、可能提前解锁 streak_3/7/30/full_week"的问题。删除 penalty / achievement 记录**不**影响 streak。注意：**已解锁的成就不回滚**（成就为一次性永久记录，金币已入账）
- **成员下限（2026-09-14 补）**：`deleteMember` 与成员管理页删除按钮均拦截"最后一个成员"（`getMembers().length <= 1` → 提示「至少需要保留一位家庭成员」，不执行删除）。原因：`isEmpty()` 判据是「成员+任务+必做项」三者同时为空，而任务/必做项为家庭级数据不随成员删除，删光成员后冷启动不会回流 onboarding，且引导页无任何 UI 入口，用户会被卡死在无成员状态。全量重置走 `clearAll()`（维护卡「重置系统」）
- 兑换/心愿达成快照：删除任务/心愿不影响已入账记录与余额（`deleteWish` 保留达成记录防余额回涨）

**关键方法**（常用）：
- 成员：`getMembers / addMember / updateMember(id, updates) / deleteMember`（**≥2 人时才允许；仅剩 1 人时返回 `false` 且不删**）/ `getSelectedMemberId / setSelectedMemberId`
- 打卡：`addRecord({memberId, taskId})`（自动记余额/streak/成就）；`deleteRecord(id)` 删打卡类记录时自动重算 streak
- 心愿：`getWishesByMember / addWish / achieveWish({memberId, wishId}) / getWishAchievementsByMember`
- 成就：`checkAchievements(memberId)` → 返回新解锁成就数组；**4 个发金币成就**（初次打卡¥5 / 周冠军¥10 / 理财达人¥10 / 梦想成真¥10），解锁即 `addAchievementReward` 写收入记录（recordType='achievement'，**不计任务数、不更新 streak**，一次性不可重复领）
- 统计：`getMemberBalance / getMemberEarned / getWeekStats / getLeaderboard / getCheckinDatesByMember`

**注意**：`achieveWish` 检查余额并写入达成记录，**余额实时扣减**（`getMemberBalance = 累计收入 − 奖励兑换 − 心愿达成`）；**同一成员 + 同一心愿只能达成一次**（2026-09-14 加幂等防护，防连点/重复调用把余额重复扣掉）；删除心愿**不**删除达成记录（保留消费历史，防余额回涨）

## 5. 页面功能清单

### onboarding（新手引导）
- 无成员时 app.js reLaunch 进入；强制自建（无示例数据入口）
- Step2 为**说明卡**（"完成全部必做任务后统一领取基础零花钱，默认 ¥3/天；必做清单与金额可在设置中调整"），不再设金额输入
- 完成时 `preloadContent()` 幂等预置任务/奖励/基础任务（**预置两条必做任务**：按时刷牙洗脸 / 7:00起床 22:30前睡觉；统一金额默认 ¥3/天）
- `.ob-btn` 200px 紧凑居中按钮
- 默认头像 👤（2026-09-14 修复：此前预览显示占位 ❓ 而保存成 👤，现在所见即所得）

### home（首页，从上到下）
1. **成员栏**（member-bar 组件）
2. **问候区右侧「📣 分享给家人」按钮**（button open-type=share，黄色药丸；转发家庭群）
3. **连续打卡药丸**（可点击展开打卡日历；`onToggleCalendar`）
3. **打卡日历**（checkin-calendar，默认收起）
4. **概览卡片**（可用余额/本周收支；余额闪动 `balanceFlash`）
5. **心愿进度**（最多 3 个，按 progress 排序；`full = balance >= targetAmount` 显示"🎉 达成心愿！"按钮）
6. **基础零花钱**（白卡任务列表 + 领取三态按钮；折叠 `basicCollapsed`；`claimBasicAllowanceFlow` 与 `Store.claimBasicAllowance` 双守卫——无选中成员时提示「请先选择成员」并中止，避免落到"必做任务未完成"的错误分支，2026-09-14 补）
7. **赚与罚**（双栏任务列表，点击打卡；折叠 `earnCollapsed`）
8. **今日动态**（双列绿勾卡片，含金额；折叠 `feedCollapsed`）

### rewards（奖励中心）
- 心愿大卡（进度 + "🎉 达成心愿！"按钮，achievable = balance ≥ target；**负余额时 saved 按 0 展示**）
- 兑换中心（双列卡片 + 兑换按钮；`affordable` 控制 disabled）
- 已达成心愿列表（带达成日期）
- 心愿/奖品 CRUD 统一走 **wish-modal 组件**（wish/reward 双模式 + emoji 网格 8 列）；**增删改已接家长守卫**（见家长模式节）；兑换/达成心愿免密
- 金额展示统一 `Store.fmt`（原 toFixed(0) 把 ¥5.0 显示成 ¥5 的口径 bug 已修）

### profile（我的）
- **资料卡**：头像（支持图片/emoji 双渲染）+ 昵称 + 等级徽章 + 进度条；右侧「改头像」（微信官方 chooseAvatar）+「改昵称」（居中弹窗双按钮）
- **三栏数据**：本周打卡 / 连续天数 / 家庭排名
- **菜单入口**（右滑子页）：家庭成员 / 任务管理 / 基础零花钱任务 / 奖励设置 / 设置 / 用户反馈
- **家长模式**（🔒 菜单项）：4 位数字密码锁。未设置 → 设置流程（两次输入确认）；已开启 → 修改密码 / 关闭（均需原密码验证）。状态显示"家长模式（已开启）"
- 底部协议链接（可点击跳转 `pages/agreement`：用户协议/隐私政策 双 Tab 静态页，含儿童保护条款）

### 家长周报（pages/weekly，2026-09-14 新增）
- 入口：「我的」菜单「📊 家长周报」（onGoDetail 特判 type=weekly 跳独立页）；**查看类不加家长锁**（与排行/成就口径一致）
- 周切换条：‹ › 翻周，未来周禁用（offset ≥ 0 时右箭头 disabled）；中间标签为**状态胶囊**——本周（offset=0）黄底 `#FFC93C` + 硬阴影 + 「· 本周」，历史周浅灰 `#F3F4F6` 无阴影、文字降透明度后退（黄=状态而非装饰，扫一眼即知所在周）
- 家庭总览卡：打卡次数 / 赚取 / 兑换·心愿支出 / 罚扣（数据源 `getWeekStats(offset)`）
- 成员卡：头像+昵称+🔥streak；打卡 X 天 · Y 次（口径=earn/basic，与打卡日历一致）；环比上周打卡次数（↑绿/↓红/持平灰）；**四栏 本周赚取 / 本周罚扣 / 本周支出（兑换+心愿）/ 当前余额**（2026-09-14 由"罚扣+支出合并"拆开，与家庭总览口径一一对应；余额为 `getMemberBalance` 累计口径）
- 家庭总览「打卡次数」= `getWeekStats.totalTasks`（口径 earn/basic；2026-09-14 修正，此前误把扣款也计入）
- 本周热门任务 top3（taskStats 按 count 排序取前 3；**已过滤扣款任务**，避免"说脏话"之类混进榜单）
- 金额全部 JS 预格式化 `Store.fmt`；空态「这一周还没有打卡记录」
- mock 回归 9/9（getWeekStats 周窗口、打卡口径、环比、余额累计口径）

### 家长模式（2026-09-02 新增，敏感操作统一守卫；同日全量修复后再次收窄/扩围）
- 数据层：`utils/store.js` 新增 `setParentPassword / hasParentPassword / verifyParentPassword / clearParentPassword`（KEY `hw2_parent_password`，纯本地、仅 4 位数字）
- 组件：`components/password-modal/`（4 位数字键盘弹窗，`mode='verify'` 自动比对 / `mode='set'` 回调携带 pwd；错误密码抖动+清空），app.json 全局注册
- 守卫模式：各页面 `guardSensitive(cb)` —— 未开启直接放行；开启后弹密码窗，验证通过才执行待办
- **锁定范围**：撤销扣款（home）、删除流水记录（achievements）、删除成员（profile-detail）、任务/基础任务/心愿/奖品**增删改**与金额设置保存（profile-detail onSaveModal）、**系统维护：清除所有记录 / 重置系统**（profile-detail；2026-09-09 新增，替代原"清缓存"危险操作位）、**心愿/奖品 新增/编辑/删除（rewards 页——孩子日常 Tab，P1-1 修复补漏）**
- **不锁**：打卡、领基础零花钱、查看/排行/成就、改昵称头像、**兑换奖励与达成心愿**（2026-09-02 调整：仅保留二次确认，无需密码——孩子自主消费闭环）
- **找回（2026-09-14 新增）**：password-modal verify 模式底部「忘记密码？」→ 两次红色确认弹窗 → `clearParentPassword()` 重置（数据不受影响）→ toast + triggerEvent('close')。**本次待办操作不执行**（close 走各页 onPwdCancel 清 _pendingAction，防孩子一次流程绕过守卫）；profile 页 onPwdCancel 顺带刷新 parentModeOn。无后端身份体系下的取舍：重置通道本身无需验证（防君子不防小人口径不变），靠高摩擦（两次确认）+ 不执行待办降低滥用
- 局限：本地密码为明文 4 位数字存 storage，"防君子不防小人"

### profile-detail（右滑子页，?type= 分发）
- `members`：成员全量列表（头像/昵称/身份徽章/等级 + ✏️🗑️ + 全宽添加按钮；删除级联清理 records/redemptions/wishes/wishAchievements/streaks/achievements；**至少保留一位成员**——删最后一位时弹「无法删除 / 至少需要保留一位家庭成员」且不执行，2026-09-14 补）
- `tasks`：任务管理 = **搜索框固定顶 + 左侧固定分类（💰赚钱/🔴罚钱）+ 右侧 scroll-view 连续分段滚动联动高亮 + 吸底新增按钮**；行含 ✏️ 编辑 + ✅ 打卡（**打卡触发 checkAchievements**）；删除文案=「历史打卡记录为快照将保留，已入账余额不受影响」；**编辑时保留任务原分类**（2026-09-14 修复：模板库导入的"洗碗"=厨房餐饮 编辑后不再被重置为"日常清洁"；仅赚↔罚类型变更或新建时才回落该类型默认分类）
- `basic`：必做任务 = 搜索 + 滚动列表 + 吸底新增（**必做项本身不标注金额**）；**顶部卡「每日基础零花钱 ¥{{dailyBaseAmount}}/天（完成全部必做项后统一领取）」带 ✏️ 可直接改统一金额**（settings.dailyBaseAmount；新增/编辑必做任务弹窗仅名称+图标，无金额输入）
- `rewards`：奖励设置 = 心愿（按成员+过滤已达成）+ 奖品双栏，搜索 + 联动 + 吸底双新增按钮（增删改均有家长守卫）
- `feedback`：**textarea(500字限制+计数) + 提交反馈(品牌黄) + 联系作者(button open-type=contact 微信客服，保留) + 我的反馈(弹窗列表，云端拉取，可显示作者回复)**。2026-08-20 占位升级；**2026-09-09「提交反馈」改双写：本地留档 + 云函数 collectFeedback 写入云库 feedbacks 集合**（作者控制台批量查看/导出）；同日「我的反馈」改由云函数 getMyFeedbacks 拉取（含作者 reply/replyTime，见 §10）；**2026-09-09 移除联系方式选填输入框 + 我的反馈中的联系方式行**（作者回复直接显示在气泡里，无需绕路联系）
- `tasks`（**2026-09-14 新增模板库**）：底部 `.pd-task-actions` 双按钮「📚 模板库」/「＋ 新增自定义」；模板库弹窗按 8 大分类列 64 条模板（日常清洁/厨房餐饮/洗衣收纳/学习成长/宠物绿植/带娃&家务/好习惯/坏习惯），多选后 `Store.addTasksFromTemplates()` 一键导入；**已有同名任务显示为禁用态**（按 name 去重，不会重复添加）；弹窗滚动区为 `scroll-view`（真机普通 view 不产生滚动，见 §7 踩坑 15）
- `maintenance`：**系统维护** = **两张危险操作卡（红字红边按钮）**——「🧹 清除所有记录」`Store.clearAllRecords()` 只清 records/redemptions/wish_achievements/streaks/achievements（成员/任务/奖励/心愿/设置/密码保留，余额归零）→ toast+返回；「♻️ 重置系统」`Store.clearAll()` → reLaunch onboarding（恢复出厂）。两者均 **wx.showModal 二次确认 → guardSensitive 家长验证** 后才执行。（原「数据备份与恢复」卡已于 2026-09-14 按需求移除，见 §12）

### 反馈系统（获得感设计，重要）
| 事件 | 视觉 | 听觉 | 触觉 |
|---|---|---|---|
| 赚取任务打卡 | 🪙 绿色气泡上浮 + 行按压弹性 + 余额金色闪动 | coin.wav 单音 | light 震动 |
| 兑换奖品 | 🎁 黄色居中大气泡（redeemPop 1.3s） | redeem.wav 双音 | medium 震动 |
| 心愿达成 | 🏆 绿色居中大气泡（.achieve 变体 19px） | achieve.wav 三音琶音 | medium 震动 |

- 气泡层 z-index **1750**（必须高于撒花 1700）；撒花 `pointer-events: none`
- 气泡坐标用 `e.changedTouches[0].clientX/Y`（视口坐标；`detail.x/y` 是文档坐标会出界）

## 6. 设计规范（UI Designer 视角，重要）

### 色彩
- 黑边 `#1A1A1A` / 主黄 `#FFC93C` / 背景蓝 `#4D9DE0` / 成功绿 `#16A34A` / 错误红 `#DC2626` / 强调橙 `#FF8A3D`
- 赚=绿、罚=红（中国习惯）
- **全站"确认/保存"按钮统一品牌黄 #FFC93C + 黑字**（勿用其他颜色）

### 字号体系（7 级，文字无 10px）
xs 12px(辅助) / sm 14px(正文) / base 16px(主文) / lg 20px / xl 24px / xxl 28px / display 42px
- emoji/图标字号不受限（22-64px）
- 首页四个区块标题统一 18px（home/index.wxss 局部覆盖 `.section-header-title{font-size:18px}`）

### 按钮/触摸规范
- 主交互图标按钮 ≥36px（icon-btn/btn-add/checkin/modal-close/cal-nav）
- 行内次要按钮 ≥32px（record-delete/basic-task-check/icon-btn.small）
- 药丸类紧凑按钮 `width: 120rpx` 固定等宽（改头像/改昵称；2026-08-20 定为 120rpx，3 字 + 宽松留白）
- 弹窗底部确认按钮 120px!important / 160-200px 居中，**不撑满全宽**
- hover-class 按压反馈：`btn-pressed` / `streak-pressed`（transform translate(2px,2px)）

### 弹窗（modal）规范
- 底部 sheet 风格（`.modal-overlay` flex-end）+ 黑边 + 硬投影 + 向上阴影
- `modal-body` 必须是 `<scroll-view scroll-y="true">`（**不能是 view**），且**必须有确定高度**：`flex:1 1 auto; min-height:0; max-height: calc(88vh - 250px)`（居中卡片 `calc(80vh - 170px)`；`profile-detail` 因无 TabBar 用 `calc(88vh - 220px)`；`wish-modal` 250px；`member-modal` `calc(100vh - 440rpx)`）。三个条件缺一个就「滑不动」，详见 §7-15
- **长列表弹窗**（内容必然超一屏，如任务模板库 64 条）在 `.modal` 上加 **`.modal-tall`**：`height: 88vh` 拿**确定高度**，header / 滚动区 / footer 三段尺寸全交给 flex 精确分配，滚动区 `max-height: none` —— 不再依赖 px 预留值去猜，按钮永不被裁切。⚠️ 与 `.modal-card` 互斥，别同时加
- `modal-header` / `modal-footer` 一律 `flex-shrink: 0` + `position: relative; z-index: 2`，永远压在滚动内容之上
- ⚠️ `.modal-body` 的 `max-height` 预留值 = header + footer 实际高度之和，**必须大于**（不能等于/小于）：`.modal` 上的 `overflow:hidden` 兜底会把总和超出 88vh 的部分从底部裁掉，现象就是「底部按钮被切掉一半」，手机字体放大后更严重。宁可多留 30~50px 余量
- 禁背景滚动用**兄弟层** `.modal-scroll-blocker`（`catchtouchmove="noop"` 挂在蒙层上会连弹窗内滚动一起锁死）
- emoji/color 网格统一 **8 列 grid** + `aspect-ratio: 1/1` + `overflow: hidden`
- **overlay 勿设 pointer-events: none**（会阻断子元素按钮 hit test）
- 居中弹窗（改昵称）用独立类覆盖 `align-items: center`

### 折叠模式
- 区块标题三角：`.collapse-arrow`（12px、收起 rotate(-90deg)）
- 内容隐藏：`xxx.collapsed { display: none }`

### 其他
- 底部 TabBar：上圆角 24px 贴底、`border-top 2px`、安全区适配
- `.page-content` padding-bottom = `calc(80px + env(safe-area-inset-bottom))`（防 TabBar 遮挡）
- 卡片描述区固定 `min-height: 34px`（2 行）保证下方元素水平对齐
- 进度条动画用 `transform: scaleX()`（勿用 width 动画）

## 7. 踩坑记录（高频复发）

1. **弹窗滚动失效**：scroll-view 靠 max-height 限高时"微超临界"滚动不可靠 → 压缩内容（8 列网格）+ max-height 提到 75vh
2. **气泡被撒花遮挡**：全屏透明 confetti-layer(1700) 会盖住低 z 层 → 气泡 z-index 必须 1750+
3. **气泡位置错**：`e.detail.x/y` 是文档坐标 → 用 `changedTouches[0].clientX/Y`
4. **pointer-events: none 陷阱**：设在全屏 overlay 上会阻断子元素按钮点击（成就 toast bug）
5. **组件样式不继承**：自包含组件（member-modal 等）样式需与全局同步，`styleIsolation: apply-shared` 不可靠
6. **WXML 标签配对**：改完 WXML 用 Python 正则数开闭标签
7. **button 默认样式**：小程序 button 有 min-width/padding/::after 边框 → 需显式重置
8. **描述区行数不等 → 下方元素错位**：固定 min-height
9. **TabBar 遮挡内容**：page-content 底部留白要含安全区
10. **首页标题字号**：全局 16px，首页局部覆盖 18px（勿改全局影响其他页）
11. **金额浮点（高频复发）**：0.5-0.4=0.0999... 会把"兑 0.1"误判余额不足。铁律：门槛比较用 `Store._cents()` 分级比较；余额取 `getMemberBalance`（源头取整到分）；展示一律 `Store.fmt()`。禁止裸 `x < y` 比较金额、禁止裸 `toFixed` 拼装展示（首页任务金额曾 toFixed(0) 把 ¥0.5 显示成 ¥1）
12. **WXML 内联函数调用不执行**：`{{item.earned.toFixed(1)}}` 在渲染期是隐性 BUG（微信 WXML 表达式不支持函数调用）→ 一律 JS 预格式化字段 + WXML 只做插值
13. **大段代码删除勿用短锚 + 重复粘贴**：一次 Edit 的 old_string 过短（如仅 `onAchieveWish(e) {`）再贴长块会造成重复插入 → 删除用唯一完整 old_string 或脚本按起止锚点整段切（曾把 quickAddTask 复制成 4 份）
14. **隐私接口未声明 = 静默「点击没反应」（2026-09-14，真机才暴露）**：`chooseMedia`（以及备份功能曾用的 `chooseMessageFile` / `getClipboardData` / `setClipboardData`）等属隐私接口，未在后台《用户隐私保护指引》声明对应隐私类型时，微信**直接禁用接口**并返回 `errno 112 / api scope is not declared in the privacy agreement`。开发者工具不拦、真机才拦；若 `fail` 是空回调就是「点了完全没反应」 → 统一走 `utils/privacy.js`（详见 §14）
15. **弹窗「滑不动」= 三件事同时不满足（2026-09-14 连续两轮真机反馈后定稿，务必三条一起看）**
    - **① 滚动区必须是 `<scroll-view scroll-y="true">`**：普通 `view` 的 CSS 溢出滚动**只在开发者工具（Chromium）生效，真机不产生滚动**。
    - **② 滚动区必须有「确定高度」**：scroll-view 没有确定高度就拿不到滚动区。**只写 `flex:1` 不够** —— 父级 `.modal` 用的是 `max-height`（高度不确定），真机上 flex 拿不到确定高度，滚动依旧失效；补 `max-height: calc(88vh - 预留)` 兜底（内容超出即得到确定高度，内容少则自然收紧）。预留值必须 ≥ header + footer 实际之和（§7-16）。长列表改用 `.modal-tall` 的 `height: 88vh` + flex 分配，彻底不用猜 px。
    - **③ 滚动区祖先链上不能有 `catchtouchmove`**：`catchtouchmove` 相当于 `preventDefault`，**挂在蒙层上会把弹窗内的滚动一起锁死**（它同时也会让 `overflow:auto` 失效，这正是①的由来）。故遮罩改用**兄弟层** `.modal-scroll-blocker`（绝对定位铺满、`catchtouchmove="noop"`），它不在面板的祖先链上 → 背景仍不跟手滚动，弹窗内照常滚。
    - 表现共性：**「内容明显超出一屏却怎么也滑不动」，且模拟器/真机表现可能相反，务必真机验收**。别只改一条就以为修好了（2026-09-14 只改了①，真机仍滑不动）。
    - 已按三条标准落地的位置：`profile-detail`（模板库 / 我的反馈 / 通用表单）、`components/wish-modal`、`components/member-modal`（`mm-blocker` + `mm-body`）；`app.wxss` / 两个组件 wxss 均有 `.modal-body` 确定高度与 `.modal { overflow:hidden }` 兜底（防止高度异常时内容溢出盖住 footer）。

16. **弹窗底部按钮被裁切 / 被遮挡 = 高度预留值算小了（2026-09-14，接 §7-15 第三轮反馈）**
    - 现象：能滑了，但底部主按钮（如模板库「请选择模板」）**下半截被切掉**；内容越长越明显，手机字体放大后更严重。
    - 根因：`.modal-body` 的 `max-height: calc(88vh - Npx)` 里 **N 写小了** —— N 必须 ≥ header + footer 的**实际**高度之和。N 不足时 header + body + footer 总和 > 88vh，而 `.modal { overflow:hidden }`（本是防内容溢出盖住 footer 的兜底）会**从底部把 footer 裁掉**。实测本项目的真实值：header 66px（padding 14×2 + 36 关闭按钮 + 2 边框）、底部抽屉 footer ≈149px（padding 12 + 按钮 ≈40 + 12 + TabBar 留位 50 + 安全区 34 + 边框 2）= **215px**，而当时 `profile-detail` 只留了 150px → 差 65px，正好切掉半个按钮。
    - 修复两条腿：① **长列表弹窗改用 `.modal-tall`**（`height: 88vh` 确定高度 + flex 精确分配，与字号无关，永不裁切）；② 其余短内容弹窗把预留值整体上调并留 30~50px 余量（`app.wxss` 250 / `wish-modal` 250 / `profile-detail` 220 / 居中卡片 170 / `member-modal` `100vh - 440rpx`，后者要把 80rpx 蒙层留白一起算进去）。
    - 同时把 `modal-header` / `modal-footer` 加上 `position: relative; z-index: 2`，保证标题栏与底部按钮**始终显示在最上层**，不会被滚动的列表压住（用户原话：「应该始终显示在最上方」）。
    - **沉淀口径**：以后调弹窗高度，只回答两个问题 ——「内容会不会超一屏？会 → 上 `.modal-tall`」/「不会 → 预留值比 header+footer 之和多留 30px 以上」。**不要**再去精算一个刚好够用的 px 值。

## 8. 当前进度与待办

**已完成**：新手引导 / 打卡日历 / 心愿按成员隔离 / 我的页右滑子页体系 / 任务管理联动 UI / 奖励设置 / 全部反馈系统（气泡+音效+震动）/ 成就 toast 修复 / 改头像(微信官方)+改昵称 / GitHub 上传 / 隐私协议页 / 分享传播 / 成就发金币 / 家长模式 / **全量 Bug 修复（2026-09-02，见下）**

**2026-09-02 全量修复清单**（审查 3P1/5P2/6P3 全修 + mock 71 项断言回归）：
- P1-1 家长模式补漏：rewards 页（孩子 Tab）+ profile-detail 的心愿/奖品**增删改**全部接入 guardSensitive；删除=确认弹窗→密码→删；增改=密码→开 wish-modal；兑换/达成心愿维持免密
- P1-2 金额浮点：`_cents()` 分级比较 + `getMemberBalance` 源头取整 + `fmt()` 展示三层防护（0.5→兑0.4→兑0.1 全链路通过）
- P1-3 weeklyBaseAmount 死配置移除：引导 Step2 与基础任务金额独立入口删除（已并入 basic 项金额输入）；唯一口径 = 基础任务金额和（每项可配，P2-5 合并解决）
- P2：deleteMember 级联清 wishes/wishAchievements/streaks/achievements；home/rewards/ranking/achievements 金额显示 fmt 归一（修 WXML 内联 toFixed 隐性 bug）；排行榜 taskCount 排除 basic/achievement；删任务文案改快照说明；基础任务金额可配
- P3：死代码清理（profile 通用面板/home quickAddTask×4 副本/rewards onModal*/task-modal 组件）；基础零花钱领取后一次性折叠；profile-detail 打卡触发成就；今日动态空态拆两行；心愿负余额 saved 钳 0；打卡 toast 尾缀"分"清理
- 复核澄清：P3-6 昵称 maxlength 审查为误报——onboarding/member-modal 原本即有 `maxlength="12"`

**2026-09-14 第三阶段（增长）**：
- 任务模板库：`utils/task-templates.js`（64 条）+ `Store.addTasksFromTemplates()`；`preloadContent()` 改为从模板文件取 `preset` 项（预置行为不变：23 任务 + 2 基础任务）
- 反馈回复触达：`Store` 新增 `FEEDBACK_SEEN`（"id|replyTime" 已读标识，上限 200）/`FEEDBACK_NOTICE`（未读提示数）/`FEEDBACK_CHECK_AT`（30 分钟节流）；首页 `onShow → syncFeedbackNotice()` 查云端 `getMyFeedbacks`，有新回复显示顶部横幅，点击直达反馈列表并清零；`profile-detail?type=feedback&openFeedback=1` 自动展开「我的反馈」并标记已读
- 分享落地：首页/排行/成就/奖励/周报分享文案**动态带真实数据**（本周打卡数、赚取金额、领先者、徽章数、心愿差额）；分享 path 统一 `?from=share`；`app.js _markShareEntry()` 识别来源 → 引导页 Step1 显示「朋友推荐你来的」；周报页新增「📣 分享本周战报」按钮

**遗留**：
- ~~profile-detail `feedback` 类型仍是占位~~ ✅ **2026-08-20 已实现**：输入+计数(500) + 提交反馈 + 联系作者(微信客服) + 我的反馈(历史弹窗)；**2026-09-09** 提交反馈增加选填联系方式并接入云库收集（联系作者客服后台补配客服人员后已可接收）
- ~~成员头像图片仅 profile 资料卡显示~~ ✅ **2026-08-20 已全站支持**：新建 `components/member-avatar/` 通用组件（src 图片优先 + emoji 兜底），member-bar / profile-detail / achievements / ranking / onboarding 全部接入
- ~~心愿达成不扣余额~~ ✅ **2026-09-02 确认**：代码一直扣余额（wishAchievements 计入 spent），文档口径已修正；`deleteWish` 不再连带删除达成记录（防余额回涨）
- Web 版（housework-points/）与小程序版功能不同步

## 9. 验证命令

```bash
cd "C:\Users\Administrator\WorkBuddy\2026-08-05-11-16-42\housework-points-mp"
# JS 语法检查
NODE="C:\Users\Administrator\.workbuddy\binaries\node\versions\22.22.2\node.exe"
for f in app.js utils/store.js custom-tab-bar/index.js components/*/index.js pages/*/index.js; do
  "$NODE" --check "$f" && echo "OK $f"
done
# WXML 配对检查（Python）
# 用 python 正则统计 <view>/</view> 数量一致
# CSS 花括号配对
# 提交
git add -A && git commit -m "..." && git push origin master
```

## 10. 云函数 collectFeedback / getMyFeedbacks（用户反馈收集 + 作者回复回显，2026-09-09 新增）

**背景**：反馈定位为「单向收集」——作者无需逐条回复，只需批量汇总。「联系作者」微信客服保留（后台补配客服人员后已可接收）用于实时对话；「提交反馈」= **本地留档 + 云函数写入云数据库 `feedbacks` 集合**。无 SMTP/无密钥。

**结构**
- 云函数：`cloudfunctions/collectFeedback/`（index.js + package.json，依赖 `wx-server-sdk`）
- 前端：app.js `onLaunch` 做 `wx.cloud.init({ traceUser: true })`（try/catch 兜底）；profile-detail `onSubmitFeedback` = `Store.addFeedback({ content })` 本地留档 → `wx.cloud.callFunction('collectFeedback', { content })` → 按结果 toast。云未开通/函数未部署/发送失败**均不影响本地「我的反馈」**
- 记录字段：`openid`（微信身份，云函数自动注入）/ `content`（≤500）/ `status`（默认 `new`，作者可在控制台改）/ `reply`（可选，作者在控制台手填）/ `replyTime`（可选，YYYY-MM-DD HH:mm 本地时间）/ `createdAt`（serverDate）
- 作者侧查看：云开发控制台 → 数据库 → feedbacks 集合（可导出）；纯收集无推送，不打扰作者

**作者回复 + 用户端回显（同日新增）**
- 作者想回复某条：控制台 → feedbacks → 打开该记录 → 编辑 → 加字段 `reply`（回复文字）与 `replyTime`（建议填 `YYYY-MM-DD HH:mm` 或标准时间）→ 保存。**无需逐条回，大部分可忽略。**
- 云函数 2：`cloudfunctions/getMyFeedbacks/`（index.js + package.json，依赖 `wx-server-sdk`）——按调用者 `OPENID` 查 feedbacks，倒序返回 content/contact/reply/replyTime/status/createdAt（仅本人可见，limit 50）。
- 前端「我的反馈」`onShowMyFeedbacks` = 调 getMyFeedbacks 渲染：每条 = 用户内容 + 📇联系方式 + 时间 + （有 reply →「👤 作者回复」黄底气泡 + 回复时间 / 无 reply →「已收录 ✓」灰标签）。**云端不可用/未部署 → 降级显示本地历史并提示「仅本机历史，作者回复不可见」**（弹窗顶部 .fb-source-hint 橙字）。
- 时间兼容：`replyTime` 若手填 `YYYY-MM-DD HH:mm` 直接展示；标准时间走 `_formatDate` 转本地（iOS 不认 `YYYY-MM-DD HH:mm` 字符串，勿存该格式给 Date 用，见 `_fmtReplyTime`）。
- 旧数据：改造前本地存储的反馈无云端副本 → 不在新列表显示（用户侧接受）。

**首次部署步骤**（一次性）
1. 微信开发者工具 → 顶部「云开发」→ 按引导开通环境（留意套餐/免费额度）
2. 云开发控制台 → 数据库 → **手动创建集合 `feedbacks`**（权限默认即可——云函数以管理端写入，不受集合权限限制；集合不存在时 add 会报错）
3. 工具左侧资源管理器右键 `cloudfunctions/collectFeedback` → 「上传并部署：云端安装依赖」（部署到与小程序绑定的**默认环境**）
4. 真机/体验版 → 「我的 → 用户反馈」→ 输入内容（可留联系方式）→ 提交 → toast「反馈已送达」→ 控制台 feedbacks 集合即可见

> ✅ **2026-09-09 已用 CloudBase CLI 完成两个云函数部署并验证**（环境 cloud1-d1gh33ocm6a23db04，个人版）：`collectFeedback`（invoke 空参 → `{"ok":false,"msg":"反馈内容为空"}`）与 `getMyFeedbacks`（invoke 空参 → `{"ok":false,"msg":"未获取到用户身份"}`）。IDE 右键上传若报「cloudfunctionRoot 请选择云环境」可忽略——直接走 CLI 更快：
> ```bash
> cd 项目根 && npx --yes @cloudbase/cli cloudbase login   # 浏览器授权
> # 部署需 cloudbaserc.json（envId/functionRoot/functions）或进入函数目录 + --force：
> cd cloudfunctions/collectFeedback && npx --yes @cloudbase/cli cloudbase fn deploy collectFeedback -e <envId> --force --install-dependency true
> # 验证：
> npx --yes @cloudbase/cli cloudbase fn invoke collectFeedback   # 空参预期 {"ok":false,"msg":"反馈内容为空"}
> ```
> 坑：fn deploy 无配置文件时走交互（select action/overwrite），管道无法应答 → 必须给 `--force` 或提供 cloudbaserc.json；包目录错乱报 `zip code format error / filename not matched: index.js` 时，需 cd 进函数目录（或配置 functionRoot）再部署。

**坑**：① 必须先在控制台建集合 feedbacks，否则云函数 add 报 collection not exists；② wx.cloud.init 不带 env=默认环境，函数也须部署到该环境，否则 callFunction 找不到；③ `status` 字段供作者标记已处理（new→done 手动改）。

## 11. 运维：模拟器本地数据清理（测新手引导用）

前端「设置 → 清缓存」入口已于 2026-09-02 删除，重置数据只能走文件层。wx storage 落盘位置：

```
C:\Users\Administrator\AppData\Local\微信开发者工具\User Data\<hash>\WeappSimulator\WeappStorage\storage_<appid>_<openid>.json
```

- `<hash>` 有多个（不同版本/登录）；以 `WeappLocalData\hash_key_map_2.json` 中 `project2_<项目绝对路径>` 反查项目对应 hash；**两个 hash 目录里同名的 storage 都要清**（一份是旧版本残留）
- 顶层结构：`{"0": {业务key}, "2": {}}` —— 业务 key（`hw2_members` 等）全在 `"0"` 下
- **必须完全退出开发者工具（含托盘右键退出）再清**，否则内存缓存会把旧数据写回
- 清理 = 把各 context 置 `{}` 后写回（JSON 结构保留）；备份放 `E:\WorkBuddy\2026-08-20-19-34-28\.backup_storage\`
- 清理后重开工具编译 → 无成员 → app.js 自动 reLaunch 到 onboarding

## 12. 数据备份与恢复（2026-09-14 按需求移除）

**现状**：该功能已整体下架，不留入口、不留代码。

- 已删除（`utils/store.js`）：`BACKUP_APP` / `BACKUP_VERSION` / `exportAll()` / `summarizeBackup()` / `validateBackup()` / `importAll()`
- 已删除（`pages/profile-detail`）：`_fmtTime` / `_shareBackup` / `_copyBackup` / `onExportBackup` / `onImportBackup` / `onRestoreFromClipboard` / `_restoreFromRaw` + WXML「💾 数据备份与恢复」卡 + WXSS 的 `.mt-btn-primary` / `.mt-btn-plain`（已无引用）+ `utils/privacy.js` 的 require
- 已改写（`pages/agreement`）：5.2 / 5.3 中引用「导出功能备份数据」的条款，改为「数据仅存本地，请知悉」与「删除数据 / 重置系统」
- 「系统维护」页现只剩「⚠️ 危险操作区」：🧹 清除所有记录、♻️ 重置系统（均为二次确认 + 家长守卫）
- 连带效果：全项目**不再调用** `chooseMessageFile` / `getClipboardData` / `setClipboardData` → 后台隐私声明**只需勾「相册、摄像头」**（见 §14）

**保留的历史结论（仍然有效，勿重复踩坑）**
- `wx.shareFileMessage` 必须在用户 tap 事件里**同步**调用（放进 `wx.showModal` 回调 / `setTimeout` / 网络回调必失败，报 `can only be invoked by user TAP gesture`）；开发者工具与电脑版微信**根本不支持**（`:fail :not supported`）
- 小程序沙箱文件在清缓存/卸载时同样丢失 →「静默自动备份到本机」是假安全
- 若日后要重新引入：需同时恢复「数据层 4 方法 + 页面 3 个入口 + 后台隐私声明『选中的文件』『剪切板』」，且保持「任何失败都有可见反馈」

## 13. 第三阶段：模板库 / 反馈触达 / 分享落地（2026-09-14 新增）

**任务模板库**
- 数据源 `utils/task-templates.js`：`TASK_TEMPLATES`（64 条，`category` 分 8 类，其中 `preset:true` 的 23 条即新手引导预置内容）、`BASIC_TEMPLATES`（7 条，`preset` 2 条）、`EARN_CATEGORIES` / `PENALTY_CATEGORY`
- `Store.addTasksFromTemplates(list)`：**按 name 去重**（trim 后全等比较），返回 `{added, skipped, addedNames, skippedNames}`；`added=0` 时不写库
- 页面：底部双按钮 + `.tpl-*` 系列样式；`_buildTplGroups()` 构建分组，`disabled = 已有同名任务`

**作者回复触达（不依赖订阅消息）**
- 已读标识 `feedbackReplyKey(f) = "<id>|<replyTime||'na'>"` —— **同一条反馈被再次回复（回复时间变化）会重新提醒**
- 首页 `syncFeedbackNotice()`：先按本地 `FEEDBACK_NOTICE` 渲染横幅 → 距上次检查 ≥30 分钟且本地有反馈记录才调 `getMyFeedbacks` 计算未读 → 更新横幅；云不可用时静默失败
- 打开反馈列表后 `markFeedbacksSeen()` + `setFeedbackNotice(0)`，横幅消失

**分享落地**
- 各页 `onShareAppMessage/onShareTimeline` 动态文案；**分享回调里只能用同步的 Store 方法**（`getWeekStats` / `getAllAchievements` / `getWishesByMember` 均同步，可放心调用）
- path 统一 `/pages/home/index?from=share` → `app.js onLaunch/onShow` 的 `_markShareEntry(options)` 写入 `globalData.fromShare` → 新用户被 reLaunch 到 onboarding 后读到，Step1 显示黄色推荐提示条

**验证**：mock 回归 39/39（预置内容保真 23/2/15/8、模板导入与去重、扣款字段、异常入参、已读标识与上限 200、未读提示钳位、检查时间读写）

## 14. 微信隐私接口声明（平台配置，2026-09-14 新增）

**背景**：微信要求小程序若使用隐私接口，必须先在后台声明对应隐私类型，否则接口被**直接禁用**。这是**平台配置项，改代码无法绕过**。

**症状**：真机上点按钮完全没反应、或弹错误。返回
`{ errno: 112, errMsg: 'xxx:fail api scope is not declared in the privacy agreement' }`
（开发者工具通常不拦截，只有真机 / 体验版才暴露 → **极易漏测**）

**配置路径**：mp.weixin.qq.com → 设置 → 服务内容声明 → 用户隐私保护指引 → 更新 → 勾选对应隐私类型 → 提交审核。审核通过后约 **5 分钟生效**，开发版 / 体验版 / 正式版均生效。

**本项目用到的隐私接口与隐私类型对照（改动前务必核对）**

| 接口 | 用在哪 | 隐私类型 |
|---|---|---|
| `wx.chooseMedia` | 选成员头像（onboarding / 我的 / member-modal） | 相册、摄像头 |

> 2026-09-14 备份/恢复功能移除后，`chooseMessageFile` / `getClipboardData` / `setClipboardData` **已无任何调用点** → 后台**只需勾选「相册、摄像头」**，无需再声明「选中的文件」「剪切板」。`utils/privacy.js` 中保留这三项映射（通用对照表），未来若重新引入备份功能可直接复用。

**代码侧（`utils/privacy.js`，2026-09-14 新增）**
- `isNoScope(err)` → errno 112 或 errMsg 命中 `api scope is not declared...`
- `isUserDenied(err)` → errno 103/104（用户在授权弹窗点了拒绝；拒绝后 10 秒内平台不再弹窗）
- `isCancel(err)` → 用户主动取消（取消选文件 / 取消选图），应静默
- `describe(err, api, action)` → 翻译为 `{kind, title, content}`；**no-scope 的 content 直接给出后台配置路径与隐私类型名**
- `alertIfNeeded(err, api, action)` → 识别 + 弹窗（cancel 不弹），返回是否弹了窗
- 调用点（2026-09-14 备份功能移除后）：`profile` / `onboarding` / `member-modal` 三处 `chooseMedia`（选头像）。**全部 3 处都有 fail 回调，无空 `fail: () => {}` 残留**

**授权流程无需自研**：2023-10-17 起隐私功能默认启用；未接入 `wx.onNeedPrivacyAuthorization` 时微信会**自动弹出官方隐私授权弹窗**，用户同意后接口即可调用。`app.json` 无需（也不应）再配置 `__usePrivacyCheck__` —— 当前项目未配置，是正确状态。

**验证**：`utils/privacy.js` 回归 43/43 —— 三类错误识别（含 null / undefined / 字符串入参兜底）、翻译内容含隐私类型与配置路径、`alertIfNeeded` 弹窗行为、全项目隐私接口调用点均带 fail 回调且无空 fail 残留、全文件 JS 语法。

## 15. 记忆/日志

- 工作日志：`C:\Users\Administrator\WorkBuddy\2026-08-05-11-16-42\.workbuddy\memory\2026-08-19.md`（含每日改动明细）
- 长期项目记忆：同目录 `MEMORY.md`
- 用户偏好：**先描述方案再动手**；UI 用截图迭代；按钮只包文字不铺满；确认按钮统一品牌黄

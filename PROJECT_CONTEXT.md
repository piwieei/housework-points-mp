# 家庭赚¥指南 · 微信小程序项目上下文

> 给新会话的快速上手文档。读完本文件即可直接继续开发。

## 1. 项目概况

- **项目名**：家庭赚¥指南（儿童家务积分/零花钱管理系统）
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
├── components/
│   ├── member-bar/                  # 首页顶部成员横栏（scroll-x + 头像 chips + ➕）
│   ├── member-avatar/               # 通用成员头像（src 图片优先 + emoji 兜底；externalClasses 支持各页边框差异）
│   ├── member-modal/                # 添加/编辑成员弹窗（居中卡片 + 大头像📷 + 昵称 + 取消/保存；2026-08-20 重写）
│   ├── task-modal/                  # 添加任务弹窗（自包含样式，已无引用保留）
│   └── checkin-calendar/            # 月度打卡日历（7×6 网格 + 切月）
└── pages/
    ├── onboarding/                  # 新手引导（3 步：欢迎→建成员+基础零花钱→完成）
    ├── home/                        # 首页（核心页）
    ├── achievements/                # 成就墙
    ├── ranking/                     # 排行
    ├── rewards/                     # 奖励中心（心愿大卡+兑换+已达成）
    ├── profile/                     # 我的（资料卡+三栏+菜单入口）
    └── profile-detail/              # 我的子页（?type=members|tasks|basic|rewards|settings|feedback）
```

## 4. 数据模型（utils/store.js）

Store 单例封装 wx.storage，所有页面通过 `Store.xxx()` 读写。Key 常量在 `Store.KEYS`。

| 集合 | 字段 | 说明 |
|---|---|---|
| `members` | id, name, avatar(emoji), avatarFile(图片路径), color, createdAt | 家庭成员；新增自动带默认心愿 |
| `tasks` | id, name, icon, amount, type(earn/penalty), category, createdAt | 赚/罚任务 |
| `basicTasks` | id, name, icon, amount | 每日基础零花钱必完成项 |
| `rewards` | id, name, icon, amount, description | 兑换奖品 |
| `wishes` | id, memberId, name, icon, targetAmount, description, createdAt | 心愿（**按成员隔离**） |
| `records` | id, memberId, taskId, taskName, taskIcon, amount, date, time, note | 打卡记录 |
| `redemptions` | id, memberId, rewardId, rewardName, rewardIcon, amount, date | 兑换记录 |
| `wishAchievements` | id, memberId, wishId, wishName, wishIcon, amount, date | 心愿达成记录 |
| `achievements` | — | 成就检测（checkAchievements 自动判定） |
| `streaks` | currentStreak, bestStreak, lastActiveDate | 连续打卡 |
| `settings` | weeklyBaseAmount(默认2) | 基础零花钱设置 |
| `feedbacks` | id, content, createdAt | 用户反馈（**全局共享**，不按成员隔离；2026-08-20 新增） |

**关键方法**（常用）：
- 成员：`getMembers / addMember / updateMember(id, updates) / deleteMember / getSelectedMemberId / setSelectedMemberId`
- 打卡：`addRecord({memberId, taskId})`（自动记余额/streak/成就）
- 心愿：`getWishesByMember / addWish / achieveWish({memberId, wishId}) / getWishAchievementsByMember`
- 成就：`checkAchievements(memberId)` → 返回新解锁成就数组
- 统计：`getMemberBalance / getMemberEarned / getWeekStats / getLeaderboard / getCheckinDatesByMember`

**注意**：`achieveWish` 只写达成记录，**不扣减余额**（业务决策，保持一致性）

## 5. 页面功能清单

### onboarding（新手引导）
- 无成员时 app.js reLaunch 进入；强制自建（无示例数据入口）
- Step2 设置每日基础零花钱；完成时 `preloadContent()` 幂等预置任务/奖励/基础任务
- `.ob-btn` 200px 紧凑居中按钮

### home（首页，从上到下）
1. **成员栏**（member-bar 组件）
2. **连续打卡药丸**（可点击展开打卡日历；`onToggleCalendar`）
3. **打卡日历**（checkin-calendar，默认收起）
4. **概览卡片**（可用余额/本周收支；余额闪动 `balanceFlash`）
5. **心愿进度**（最多 3 个，按 progress 排序；`full = balance >= targetAmount` 显示"🎉 达成心愿！"按钮）
6. **基础零花钱**（白卡任务列表 + 领取三态按钮；折叠 `basicCollapsed`）
7. **赚与罚**（双栏任务列表，点击打卡；折叠 `earnCollapsed`）
8. **今日动态**（双列绿勾卡片，含金额；折叠 `feedCollapsed`）

### rewards（奖励中心）
- 心愿大卡（进度 + "🎉 达成心愿！"按钮，achievable = balance ≥ target）
- 兑换中心（双列卡片 + 兑换按钮；`affordable` 控制 disabled）
- 已达成心愿列表（带达成日期）
- 心愿/奖品 CRUD 弹窗（通用 modal + emoji 网格 8 列）

### profile（我的）
- **资料卡**：头像（支持图片/emoji 双渲染）+ 昵称 + 等级徽章 + 进度条；右侧「改头像」（微信官方 chooseAvatar）+「改昵称」（居中弹窗双按钮）
- **三栏数据**：本周打卡 / 连续天数 / 家庭排名
- **菜单入口**（右滑子页）：家庭成员 / 任务管理 / 基础零花钱任务 / 奖励设置 / 设置 / 用户反馈
- 底部协议链接占位

### profile-detail（右滑子页，?type= 分发）
- `members`：成员全量列表（头像/昵称/身份徽章/等级 + ✏️🗑️ + 全宽添加按钮）
- `tasks`：任务管理 = **搜索框固定顶 + 左侧固定分类（💰赚钱/🔴罚钱）+ 右侧 scroll-view 连续分段滚动联动高亮 + 吸底新增按钮**；行含 ✏️ 编辑 + ✅ 打卡
- `basic`：基础任务 = 搜索 + 滚动列表 + 吸底新增（同 tasks 骨架无左栏）
- `rewards`：奖励设置 = 心愿（按成员+过滤已达成）+ 奖品双栏，搜索 + 联动 + 吸底双新增按钮
- `settings`：基础零花钱金额 / 导出 / 导入 / 清缓存（每日基础零花钱已迁移至 basic 页）
- `feedback`：**输入框(500字限制+计数) + 提交反馈(品牌黄) + 联系作者(button open-type=contact 微信客服) + 我的反馈(历史列表弹窗)**（2026-08-20 从占位升级为完整功能）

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
- `modal-body` 必须是 `<scroll-view scroll-y>`（**不能是 view**），`max-height: 75vh`（CSS 控制，勿加内联覆盖）
- emoji/color 网格统一 **8 列 grid** + `aspect-ratio: 1/1` + `overflow: hidden`
- `catchtouchmove="noop"` 只在 overlay 上；**overlay 勿设 pointer-events: none**（会阻断子元素按钮 hit test）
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

## 8. 当前进度与待办

**已完成**：新手引导 / 打卡日历 / 心愿按成员隔离 / 我的页右滑子页体系 / 任务管理联动 UI / 奖励设置 / 全部反馈系统（气泡+音效+震动）/ 成就 toast 修复 / 改头像(微信官方)+改昵称 / GitHub 上传

**遗留**：
- ~~profile-detail `feedback` 类型仍是占位~~ ✅ **2026-08-20 已实现**：输入+计数(500) + 提交反馈 + 联系作者(微信客服) + 我的反馈(历史弹窗)
- ~~成员头像图片仅 profile 资料卡显示~~ ✅ **2026-08-20 已全站支持**：新建 `components/member-avatar/` 通用组件（src 图片优先 + emoji 兜底），member-bar / profile-detail / achievements / ranking / onboarding 全部接入
- 心愿达成不扣余额（业务决策，如要改需同步余额/进度逻辑）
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

## 10. 记忆/日志

- 工作日志：`C:\Users\Administrator\WorkBuddy\2026-08-05-11-16-42\.workbuddy\memory\2026-08-19.md`（含每日改动明细）
- 长期项目记忆：同目录 `MEMORY.md`
- 用户偏好：**先描述方案再动手**；UI 用截图迭代；按钮只包文字不铺满；确认按钮统一品牌黄

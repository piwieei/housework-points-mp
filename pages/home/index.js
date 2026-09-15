const Store = require('../../utils/store.js');

const CONFETTI_EMOJIS = ['🎉', '🎊', '⭐', '✨', '💛', '🧡', '🎈', '🌟'];

function pad(n) {
  return String(n).padStart(2, '0');
}

Page({
  // 分享：转发家庭群 / 朋友圈（文案带真实家庭数据，提升被点开的概率）
  onShareAppMessage() {
    const week = Store.getWeekStats(0);
    const memberCount = Store.getMembers().length;
    let title = '我家在用的零花钱小程序，孩子打卡赚零花钱💰';
    if (week.totalTasks > 0) {
      title = `我家娃这周做了 ${week.totalTasks} 件家务，赚了 ¥${Store.fmt(week.totalEarned)} 💰`;
    } else if (memberCount > 0) {
      title = `用这个小程序给 ${memberCount} 个娃记家务零花钱，超省心 💰`;
    }
    return {
      title,
      path: '/pages/home/index?from=share',
    };
  },
  onShareTimeline() {
    const week = Store.getWeekStats(0);
    return {
      title: week.totalTasks > 0
        ? `家务打卡小达人｜本周家庭打卡 ${week.totalTasks} 次`
        : '家务打卡小达人｜孩子打卡赚零花钱',
    };
  },

  data: {
    members: [],
    selectedMemberId: '',
    // 作者回复触达横幅
    feedbackNoticeShow: false,
    // 问候
    greetingPrefix: '早上好，',
    greetingName: '宝宝',
    greetingSuffix: '',
    greetingSub: '选择成员开始赚零花钱吧 ✨',
    greetingDate: '',
    // 打卡条
    streakShow: false,
    streakClass: '',
    streakFlame: '🔥',
    streakFlameClass: '',
    streakText1: '',
    streakText2: '',
    calendarExpanded: false,
    // 概览
    balance: '0.0',
    balanceClass: 'earn',
    totalEarned: '0.0',
    totalPenalty: '0.0',
    weekEarned: '0.0',
    weekPenaltyText: '暂无罚款 🎉',
    // 心愿
    wishMode: 'empty',
    wishEmptyText: '',
    wishes: [],
    wishTotal: 0,
    wishMore: false,
    // 基础零花钱
    basicBadge: '0/0',
    basicTasks: [],
    basicTotalAmount: '0.0',
    claimBtnText: '完成全部领零花钱',
    claimBtnState: 'inactive',
    basicDone: 0,
    basicTotal: 0,
    basicCollapsed: false,
    // 赚与罚（默认展开）
    earnCollapsed: false,
    // 今日动态（默认展开）
    feedCollapsed: false,
    // 家长模式：敏感操作守卫弹窗
    pwdModalShow: false,
    pwdModalTitle: '家长验证',
    // 赚与罚
    earnTasks: [],
    penaltyTasks: [],
    // 今日动态
    todayFeed: [],
    // 成员弹窗（统一 member-modal 组件）
    memberModalShow: false,
    memberModalEditId: '',
    // 效果层
    claimToast: { show: false, amount: '0' },
    achToast: { show: false, icon: '🏅', name: '', desc: '', color: '#FF6B35' },
    // 任务打卡获得感反馈
    coinBubbles: [],
    balanceFlash: false,
    // 心愿达成气泡
    achieveBubbles: [],
    confetti: { show: false, pieces: [] },
    toast: { show: false, text: '' },
  },

  onLoad() {
    // 同步 Store 中的选中成员：仅在 sel 为空（首次/冷启动）时回退第一个并写入 Store；
    // 若 sel 对应的成员已删除，**不覆盖**为第一个（避免把用户在其他 Tab 的选择冲掉）
    const members = Store.getMembers();
    let sel = Store.getSelectedMemberId();
    if (!sel && members.length) {
      sel = members[0].id;
      Store.setSelectedMemberId(sel);
    }
    this.setData({ selectedMemberId: sel || '' });
    // 金币音效（复用单个实例，连续播放不叠加）
    this._coinSound = wx.createInnerAudioContext();
    this._coinSound.src = '/assets/sound/coin.wav';
    this._coinSound.volume = 0.9;
  },

  onShow() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: 0 });
    }
    // 同步 Store 中的选中成员：从"我的"等页面切换成员后返回，首页要跟随最新选择
    const sel = Store.getSelectedMemberId();
    if (sel && sel !== this.data.selectedMemberId) {
      this.setData({ selectedMemberId: sel });
    }
    this.renderAll();
    this.syncFeedbackNotice();
  },

  // ==================== 作者回复触达 ====================

  // 先按本地未读状态渲染横幅；超过节流间隔才去云端复查
  syncFeedbackNotice() {
    this.setData({ feedbackNoticeShow: Store.getFeedbackNotice() > 0 });
    const FEEDBACK_CHECK_INTERVAL = 30 * 60 * 1000; // 30 分钟
    if (!wx.cloud) return;
    // 从没提交过反馈就不必查询
    if (Store.getFeedbacks().length === 0) return;
    if (Date.now() - Store.getFeedbackCheckAt() < FEEDBACK_CHECK_INTERVAL) return;
    Store.setFeedbackCheckAt(Date.now());

    wx.cloud.callFunction({ name: 'getMyFeedbacks' }).then(res => {
      const r = (res && res.result) || {};
      if (!r.ok) return;
      const seen = Store.getSeenFeedbackKeys();
      const unread = (r.list || []).filter(f => {
        if (!f || !f.reply || !String(f.reply).trim()) return false;
        return seen.indexOf(Store.feedbackReplyKey(f)) === -1;
      }).length;
      Store.setFeedbackNotice(unread);
      this.setData({ feedbackNoticeShow: unread > 0 });
    }).catch(() => {
      // 云服务不可用时静默忽略，不打扰用户
    });
  },

  onTapFeedbackNotice() {
    this.setData({ feedbackNoticeShow: false });
    Store.setFeedbackNotice(0);
    wx.navigateTo({ url: '/pages/profile-detail/index?type=feedback&openFeedback=1' });
  },

  // ==================== 渲染 ====================

  renderAll() {
    this.renderMemberBar();
    this.renderGreeting();
    this.renderStreakBar();
    this.renderOverview();
    this.renderHomeWishProgress();
    this.renderHomeBasicTasks();
    this.renderHomeTasks();
    this.renderHomeTodayFeed();
  },

  renderMemberBar() {
    const members = Store.getMembers();
    const list = members.map(m => ({
      id: m.id,
      avatar: m.avatar,
      avatarFile: m.avatarFile || '',
      name: m.name,
      color: m.color,
      balance: Store.fmt(Store.getMemberBalance(m.id)),
      active: m.id === this.data.selectedMemberId,
    }));
    this.setData({ members: list });
  },

  renderGreeting() {
    const hour = new Date().getHours();
    let g = '早上好';
    if (hour >= 11 && hour < 13) g = '中午好';
    else if (hour >= 13 && hour < 18) g = '下午好';
    else if (hour >= 18) g = '晚上好';
    const member = this.data.selectedMemberId ? Store.getMember(this.data.selectedMemberId) : null;
    const name = member ? member.name : '宝宝';
    const sub = member ? `今天也要帮 ${member.name} 赚零花钱呀 ✨` : '选择成员开始赚零花钱吧 ✨';
    const now = new Date();
    const weekDays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
    const date = `📅 ${pad(now.getMonth() + 1)}/${pad(now.getDate())} ${weekDays[now.getDay()]}`;
    this.setData({
      greetingPrefix: `${g}，`,
      greetingName: name,
      greetingSuffix: '',
      greetingSub: sub,
      greetingDate: date,
    });
  },

  renderStreakBar() {
    const memberId = this.data.selectedMemberId;
    if (!memberId) {
      this.setData({ streakShow: false });
      return;
    }
    const streak = Store.getMemberStreak(memberId);
    const { currentStreak, bestStreak, lastActiveDate } = streak;
    const today = Store._todayStr();
    const isActiveToday = lastActiveDate === today;
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = `${yesterday.getFullYear()}-${pad(yesterday.getMonth() + 1)}-${pad(yesterday.getDate())}`;
    const wasActiveYesterday = lastActiveDate === yesterdayStr;
    const isBroken = !isActiveToday && !wasActiveYesterday && lastActiveDate !== null;

    let streakClass = '';
    let flame = '🔥';
    let flameClass = '';
    let text1 = '';
    let text2 = '';
    if (currentStreak === 0 && !lastActiveDate) {
      streakClass = 'streak-idle';
      text1 = '今天还没打卡哦～开始赚零花钱吧！';
    } else if (isActiveToday) {
      streakClass = 'streak-active';
      flameClass = 'pulse';
      text1 = `连续打卡 ${currentStreak} 天`;
      text2 = `👑 最佳 ${bestStreak} 天`;
    } else if (isBroken) {
      streakClass = 'streak-broken';
      flame = '😢';
      text1 = '昨日未打卡，重新开始吧';
      text2 = `👑 最佳 ${bestStreak} 天`;
    } else {
      streakClass = 'streak-active';
      flameClass = 'pulse';
      text1 = `连续打卡 ${currentStreak} 天`;
      text2 = `👑 最佳 ${bestStreak} 天`;
    }
    this.setData({
      streakShow: true,
      streakClass,
      streakFlame: flame,
      streakFlameClass: flameClass,
      streakText1: text1,
      streakText2: text2,
    });
  },

  renderOverview() {
    const memberId = this.data.selectedMemberId;
    if (!memberId) return;
    const weekStats = Store.getWeekStats(0);
    const memberWeek = weekStats.memberStats.find(m => m.id === memberId);
    const balance = Store.getMemberBalance(memberId);
    const weekEarned = memberWeek ? memberWeek.earned : 0;
    const weekPenalty = memberWeek ? memberWeek.penalty : 0;
    this.setData({
      balance: Store.fmt(balance),
      balanceClass: balance >= 0 ? 'earn' : 'penalty',
      totalEarned: Store.fmt(Store.getMemberEarned(memberId)),
      totalPenalty: Store.fmt(Store.getMemberPenalties(memberId)),
      weekEarned: Store.fmt(weekEarned),
      weekPenaltyText: weekPenalty > 0 ? `罚款 -¥${Store.fmt(weekPenalty)}` : '暂无罚款 🎉',
    });
  },

  renderHomeWishProgress() {
    const memberId = this.data.selectedMemberId;
    if (!memberId) {
      this.setData({ wishMode: 'empty', wishEmptyText: '👆 请先选择一位成员查看心愿进度' });
      return;
    }
    const wishes = Store.getWishesByMember(memberId);
    if (!wishes || wishes.length === 0) {
      this.setData({ wishMode: 'empty', wishEmptyText: '还没有设置心愿，去「奖励」页添加吧' });
      return;
    }
    const balance = Store.getMemberBalance(memberId);
    const achievements = Store.getWishAchievementsByMember(memberId);
    const achievedIds = new Set((achievements || []).map(a => a.wishId));
    const active = wishes.filter(w => !achievedIds.has(w.id));
    if (active.length === 0) {
      this.setData({ wishMode: 'empty', wishEmptyText: '🎉 所有心愿都已达成！太棒了！' });
      return;
    }
    const sorted = active
      .map(w => ({ ...w, progress: Math.min(balance / w.targetAmount, 1) }))
      .sort((a, b) => b.progress - a.progress);
    const show = sorted.slice(0, 3);
    const list = show.map(w => ({
      id: w.id,
      icon: w.icon,
      name: w.name,
      pct: Math.round(Math.min(balance, w.targetAmount) / w.targetAmount * 100),
      remaining: Math.max(0, w.targetAmount - balance).toFixed(1),
      target: w.targetAmount.toFixed(1),
      // 与奖励页 achievable 口径完全一致：余额 ≥ 目标即显示达成按钮
      full: balance >= w.targetAmount,
    }));
    this.setData({
      wishMode: 'list',
      wishes: list,
      wishTotal: active.length,
      wishMore: active.length > 3,
    });
  },

  renderHomeBasicTasks() {
    const memberId = this.data.selectedMemberId;
    const basicTasks = Store.getBasicTasks();

    let completedCount = 0;
    let allDone = false;
    if (memberId) {
      const progress = Store.getBasicTaskProgress(memberId);
      completedCount = progress.completed;
      allDone = progress.allDone;
    }

    // 必做任务 = 纯清单（不标金额）；领取金额 = 统一每日基础零花钱
    const tasks = basicTasks.map(t => ({
      id: t.id,
      icon: t.icon,
      name: t.name,
      done: memberId ? Store.isBasicTaskCompletedThisWeek(t.id, memberId) : false,
    }));
    const totalAmount = Store.getDailyBaseAmount();

    const alreadyClaimed = memberId && Store.getRecords().some(r =>
      r.memberId === memberId && r.recordType === 'basic' && r.date === Store._todayStr()
    );

    // 底部按钮三态：未完成(inactive) / 可领取(active) / 已领取(claimed)
    let claimBtnText = '完成全部领零花钱';
    let claimBtnState = 'inactive';
    if (memberId && basicTasks.length > 0) {
      if (alreadyClaimed) {
        claimBtnText = `今日已领取 ¥${totalAmount.toFixed(1)} ✓`;
        claimBtnState = 'claimed';
      } else if (allDone) {
        claimBtnText = `领取 ¥${totalAmount.toFixed(1)}`;
        claimBtnState = 'active';
      } else {
        claimBtnText = '完成全部领零花钱';
        claimBtnState = 'inactive';
      }
    } else if (!memberId) {
      claimBtnText = '👆 请先选择成员';
      claimBtnState = 'inactive';
    }

    this.setData({
      basicTasks: tasks,
      basicBadge: `${completedCount}/${basicTasks.length}`,
      basicTotalAmount: totalAmount.toFixed(1),
      claimBtnText,
      claimBtnState,
      basicDone: completedCount,
      basicTotal: basicTasks.length,
      // 领取状态不再强制覆盖折叠（折叠状态由用户手动控制；领取瞬间的折叠在领取流程里一次性处理）
    });
  },

  renderHomeTasks() {
    const allTasks = Store.getTasks();
    const earn = allTasks.filter(t => t.type !== 'penalty').map(t => ({
      id: t.id,
      icon: t.icon,
      name: t.name,
      // 金额显示与其他位置一致：整数不带小数、小数保留（避免 0.5 显示成 1）
      amount: Store.fmt(Math.abs(t.amount)),
    }));
    const penalty = allTasks.filter(t => t.type === 'penalty').map(t => ({
      id: t.id,
      icon: t.icon,
      name: t.name,
      amount: Store.fmt(Math.abs(t.amount)),
    }));
    this.setData({ earnTasks: earn, penaltyTasks: penalty });
  },

  renderHomeTodayFeed() {
    const memberId = this.data.selectedMemberId;
    if (!memberId) {
      this.setData({ todayFeed: [] });
      return;
    }
    const todayRecords = Store.getRecordsByDate(Store._todayStr()).filter(r => r.memberId === memberId);
    const sorted = todayRecords.slice().sort((a, b) => b.timestamp - a.timestamp);
    const member = Store.getMember(memberId);
    const feed = sorted.map(r => {
      const isEarn = r.amount >= 0;
      const d = new Date(r.timestamp);
      const time = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
      return {
        id: r.id,
        icon: r.taskIcon,
        memberIcon: member ? member.avatar : '👤',
        name: `${member ? member.name : ''} ${r.taskName}`,
        time: time + (r.note ? ` · ${r.note}` : ''),
        amountText: `${isEarn ? '+' : '-'}¥${Math.abs(r.amount).toFixed(1)}`,
        amount: r.amount,
        // 仅扣款记录提供撤销（赚钱记录误触无损失，减少视觉噪音）
        undoable: r.amount < 0,
      };
    });
    this.setData({ todayFeed: feed });
  },

  // ==================== 交互 ====================

  onSelectMember(e) {
    // 兼容多路径取 id：优先 e.detail.id（triggerEvent 传入）；备选 currentTarget dataset
    const id = (e.detail && e.detail.id)
            || (e.currentTarget && (e.currentTarget.dataset.id || e.currentTarget.dataset.memberId))
            || (e.target && (e.target.dataset.id || e.target.dataset.memberId));
    if (!id || id === this.data.selectedMemberId) return;
    Store.setSelectedMemberId(id);
    this.setData({ selectedMemberId: id });
    this.renderAll();
  },

  // 点击打卡条：展开/收起打卡日历
  onToggleCalendar() {
    this.setData({ calendarExpanded: !this.data.calendarExpanded });
  },

  onToggleBasic() {
    this.setData({ basicCollapsed: !this.data.basicCollapsed });
  },

  // 赚与罚折叠
  onToggleEarn() {
    this.setData({ earnCollapsed: !this.data.earnCollapsed });
  },

  // 今日动态折叠
  onToggleFeed() {
    this.setData({ feedCollapsed: !this.data.feedCollapsed });
  },

  onToggleBasicTask(e) {
    const memberId = this.data.selectedMemberId;
    if (!memberId) {
      this.showToast('请先选择成员');
      return;
    }
    const taskId = e.currentTarget.dataset.taskId;
    Store.toggleBasicTaskThisWeek(taskId, memberId);
    this.renderMemberBar();
    const progress = Store.getBasicTaskProgress(memberId);
    const claimedToday = Store.getRecords().some(r =>
      r.memberId === memberId && r.recordType === 'basic' && r.date === Store._todayStr()
    );
    if (progress.allDone && !claimedToday) {
      this.claimBasicAllowanceFlow();
    } else {
      this.renderHomeBasicTasks();
      this.renderOverview();
      this.renderStreakBar();
      this.renderHomeTodayFeed();
    }
  },

  claimBasicAllowanceFlow() {
    const memberId = this.data.selectedMemberId;
    // 无成员时按钮虽显示「请先选择成员」但仍可点，须在此拦下，
    // 否则会落到 Store.claimBasicAllowance 的「必做任务未完成」分支，提示错位
    if (!memberId) {
      this.showToast('请先选择成员');
      return;
    }
    const result = Store.claimBasicAllowance(memberId);
    if (result.error) {
      this.showToast(result.error);
      return;
    }
    const amount = result.amount;
    this.showClaimToast(amount);
    this.showToast(`¥${amount.toFixed(1)} 今日基础零花钱已到账！`);
    this.showConfetti();
    // 领取成功：基础零花钱区折叠为一行（只此一次，不覆盖后续手动展开）
    this.setData({ basicCollapsed: true });
    this.renderAll();
    this.checkAndNotify(memberId);
  },

  onClaimBasic() {
    this.claimBasicAllowanceFlow();
  },

  onEarnTask(e) {
    this.quickCheckin(e.currentTarget.dataset.taskId, e);
  },

  onPenaltyTask(e) {
    this.quickCheckin(e.currentTarget.dataset.taskId, e);
  },

  quickCheckin(taskId, ev) {
    const memberId = this.data.selectedMemberId;
    if (!memberId) {
      this.showToast('请先选择成员');
      return;
    }
    const task = Store.getTask(taskId);
    if (!task) return;
    const isPenalty = task.type === 'penalty' || task.amount < 0;
    // 坐标必须用视口坐标（clientX/clientY）—— fixed 定位；detail.x/y 是文档坐标，滚动后会跑到屏幕外
    const t = ev && ev.changedTouches && ev.changedTouches[0];
    const x = t ? t.clientX : 150;
    const y = t ? t.clientY : 150;
    // 扣款任务一键打卡（不做二次确认，误触可走今日动态「撤销」），赚钱任务同路径
    this.doCheckin(taskId, x, y, isPenalty);
  },

  doCheckin(taskId, x, y, isPenalty) {
    const memberId = this.data.selectedMemberId;
    if (!memberId) return;
    const record = Store.addRecord({ memberId, taskId });
    const amountText = isPenalty ? `-¥${Math.abs(record.amount).toFixed(1)}` : `+¥${record.amount.toFixed(1)}`;
    // 获得感反馈：赚钱 = 金币气泡 + 轻震动 + 余额闪动；扣款 = 红色气泡（克制）
    if (isPenalty) {
      this.showCoinBubble(amountText, x, y, true);
    } else {
      this.showCoinBubble(`🪙 ${amountText}`, x, y, false);
      this.playCoinSound();
      wx.vibrateShort({ type: 'light' });
      this.flashBalance();
    }
    this.renderAll();
    this.checkAndNotify(memberId);
  },

  // 撤销扣款记录：余额实时回退（收入-支出公式），删记录即回涨
  onUndoRecord(e) {
    const { id, amount } = e.currentTarget.dataset;
    wx.showModal({
      title: '撤销扣款',
      content: `撤销这条扣款？余额将退回 ¥${Math.abs(parseFloat(amount)).toFixed(1)}。`,
      confirmText: '撤销',
      confirmColor: '#DC2626',
      cancelText: '保留',
      success: (res) => {
        if (!res.confirm) return;
        this.guardSensitive(() => {
          Store.deleteRecord(id);
          this.showToast('已撤销，余额已退回');
          this.renderAll();
        });
      },
    });
  },

  onAchieveWish(e) {
    const memberId = this.data.selectedMemberId;
    if (!memberId) {
      this.showToast('请先选择成员');
      return;
    }
    const wishId = e.currentTarget.dataset.wishId;
    const wish = Store.getWish(wishId);
    if (!wish) return;
    // 心愿达成扣整个心愿金额：二次确认防误触（绿色确认钮，正面语义）
    wx.showModal({
      title: '确认达成心愿',
      content: `达成「${wish.name}」将扣除 ¥${Number(wish.targetAmount).toFixed(1)}，确定吗？`,
      confirmText: '确认达成',
      confirmColor: '#16A34A',
      cancelText: '再想想',
      success: (res) => {
        if (res.confirm) this.doAchieveWish(wish);
      },
    });
  },

  doAchieveWish(wish) {
    const memberId = this.data.selectedMemberId;
    const result = Store.achieveWish({ memberId, wishId: wish.id });
    if (result.error) {
      this.showToast(result.error);
      return;
    }
    // 心愿达成：绿色居中气泡 + 撒花 + 三音琶音（与奖励页一致）
    this.showAchieveBubble(`🏆 心愿达成！「${wish.name}」`);
    this.showConfetti();
    this.playAchieveSound();
    this.renderAll();
    this.checkAndNotify(memberId);
  },

  onGotoRewards() {
    wx.switchTab({ url: '/pages/rewards/index' });
  },

  // ==================== 成员弹窗（统一走 member-modal 组件） ====================

  // 首页 member-bar "＋" → 打开新增成员弹窗
  onOpenMemberModal() {
    this.setData({ memberModalShow: true, memberModalEditId: '' });
  },

  onCloseMemberModal() {
    this.setData({ memberModalShow: false });
  },

  onMemberSaved() {
    this.setData({ memberModalShow: false, selectedMemberId: Store.getSelectedMemberId() });
    this.renderAll();
  },

  // ==================== 效果层 ====================

  onCloseClaimToast() {
    this.setData({ 'claimToast.show': false });
  },

  onCloseAchToast() {
    this.setData({ 'achToast.show': false });
  },

  showClaimToast(amount) {
    this.setData({ claimToast: { show: true, amount: amount.toFixed(1) } });
    if (this._claimTimer) clearTimeout(this._claimTimer);
    this._claimTimer = setTimeout(() => this.setData({ 'claimToast.show': false }), 3000);
  },

  showConfetti() {
    const pieces = [];
    for (let i = 0; i < 14; i++) {
      pieces.push({
        left: (5 + Math.random() * 90).toFixed(1),
        top: (12 + Math.random() * 45).toFixed(1),
        delay: (Math.random() * 0.4).toFixed(2),
        size: 16 + Math.floor(Math.random() * 18),
        emoji: CONFETTI_EMOJIS[Math.floor(Math.random() * CONFETTI_EMOJIS.length)],
      });
    }
    this.setData({ confetti: { show: true, pieces } });
    if (this._confettiTimer) clearTimeout(this._confettiTimer);
    this._confettiTimer = setTimeout(() => this.setData({ 'confetti.show': false }), 1800);
  },

  showToast(text) {
    this.setData({ toast: { show: true, text } });
    if (this._toastTimer) clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => this.setData({ 'toast.show': false }), 2200);
  },

  // 金币音效：赚钱打卡时播放（重新从 0 开始，快速连点也能连续叮）
  playCoinSound() {
    if (!this._coinSound) return;
    try {
      this._coinSound.stop();
      this._coinSound.play();
    } catch (err) {
      // 某些环境下 stop 未初始化会抛错，忽略
    }
  },

  // 心愿达成音效（与奖励页同款三音琶音）
  playAchieveSound() {
    if (!this._achieveSound) {
      this._achieveSound = wx.createInnerAudioContext();
      this._achieveSound.src = '/assets/sound/achieve.wav';
      this._achieveSound.volume = 0.9;
    }
    try {
      this._achieveSound.stop();
      this._achieveSound.play();
    } catch (err) {
      // 忽略未初始化异常
    }
  },

  // 金币气泡：任务打卡到账反馈（点击位置上方飘浮）
  showCoinBubble(text, x, y, isPenalty) {
    const id = `cb_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    // 顶部至少留 80px（气泡在点击点上方飘），防止超出视口顶部
    const top = Math.max(80, y - 50);
    const bubbles = [
      ...this.data.coinBubbles,
      {
        id,
        text,
        x: x + (Math.random() * 36 - 18), // 随机水平偏移避免重叠
        y: top,
        cls: isPenalty ? 'penalty' : 'earn',
      },
    ].slice(-4); // 同一时刻最多 4 个，防连点堆积
    this.setData({ coinBubbles: bubbles });
    setTimeout(() => {
      this.setData({ coinBubbles: this.data.coinBubbles.filter(b => b.id !== id) });
    }, 950);
  },

  // 心愿达成气泡（屏幕居中绿色，与奖励页同款）
  showAchieveBubble(text) {
    const id = `ab_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    const bubbles = [...this.data.achieveBubbles, { id, text, cls: 'achieve' }].slice(-2);
    this.setData({ achieveBubbles: bubbles });
    setTimeout(() => {
      this.setData({ achieveBubbles: this.data.achieveBubbles.filter(b => b.id !== id) });
    }, 1300);
  },

  // 余额闪动：到账瞬间金色放大
  flashBalance() {
    this.setData({ balanceFlash: true });
    if (this._flashTimer) clearTimeout(this._flashTimer);
    this._flashTimer = setTimeout(() => this.setData({ balanceFlash: false }), 350);
  },

  checkAndNotify(memberId) {
    const newly = Store.checkAchievements(memberId);
    if (newly && newly.length > 0) {
      const ach = newly[newly.length - 1];
      const show = () => {
        this.setData({
          achToast: { show: true, icon: ach.icon, name: ach.name, desc: ach.desc, reward: ach.reward || 0, color: ach.color },
        });
        if (this._achTimer) clearTimeout(this._achTimer);
        this._achTimer = setTimeout(() => this.setData({ 'achToast.show': false }), 3500);
      };
      if (this.data.claimToast.show) {
        setTimeout(show, 3000);
      } else {
        show();
      }
    }
  },

  // ==================== 家长模式守卫 ====================
  // 已开启家长模式时，敏感操作先弹密码验证；未开启直接放行

  guardSensitive(cb) {
    if (!Store.hasParentPassword()) {
      cb();
      return;
    }
    this._pendingAction = cb;
    this.setData({ pwdModalShow: true, pwdModalTitle: '家长验证' });
  },

  onPwdSuccess() {
    this.setData({ pwdModalShow: false });
    if (this._pendingAction) {
      const fn = this._pendingAction;
      this._pendingAction = null;
      fn();
    }
  },

  onPwdCancel() {
    this.setData({ pwdModalShow: false });
    this._pendingAction = null;
  },

  noop() {},
});

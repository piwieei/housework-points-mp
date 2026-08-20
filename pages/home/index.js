const Store = require('../../utils/store.js');

const TASK_EMOJIS = ['🧹', '🍽️', '🚿', '👕', '🍳', '🛏️', '🗑️', '🪟', '🌿', '🐶', '📦', '🧽', '🪣', '🧺', '🔧', '🚗', '📚', '🧑‍🍳', '💧', '🪞'];
const PENALTY_EMOJIS = ['🤐', '🚽', '✏️', '😤', '🧸', '⏰', '🙀', '📢', '😡', '👊', '💢', '📱', '🖥️', '🎮', '🍬', '💤'];
const CONFETTI_EMOJIS = ['🎉', '🎊', '⭐', '✨', '💛', '🧡', '🎈', '🌟'];
const MASCOTS = ['🦊', '🐰', '🐻', '🐱', '🐶', '🐼', '🐯', '🐸'];

function pad(n) {
  return String(n).padStart(2, '0');
}

Page({
  data: {
    members: [],
    selectedMemberId: '',
    // 问候
    greetingPrefix: '早上好，',
    greetingName: '宝宝',
    greetingSuffix: ' 🖐️',
    greetingSub: '选择成员开始赚零花钱吧 ✨',
    greetingDate: '',
    mascot: '🐰',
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
    // 快速任务
    quickName: '',
    quickAmount: '1',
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
      balance: Store.getMemberBalance(m.id).toFixed(1),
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
    const mascot = MASCOTS[Math.floor(Math.random() * MASCOTS.length)];
    this.setData({
      greetingPrefix: `${g}，`,
      greetingName: name,
      greetingSuffix: ' 🖐️',
      greetingSub: sub,
      greetingDate: date,
      mascot,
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
      balance: balance.toFixed(1),
      balanceClass: balance >= 0 ? 'earn' : 'penalty',
      totalEarned: Store.getMemberEarned(memberId).toFixed(1),
      totalPenalty: Store.getMemberPenalties(memberId).toFixed(1),
      weekEarned: weekEarned.toFixed(1),
      weekPenaltyText: weekPenalty > 0 ? `罚款 -¥${weekPenalty.toFixed(1)}` : '暂无罚款 🎉',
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

    // 每项独立金额 + 总金额
    const tasks = basicTasks.map(t => ({
      id: t.id,
      icon: t.icon,
      name: t.name,
      amount: (t.amount || 0).toFixed(1),
      done: memberId ? Store.isBasicTaskCompletedThisWeek(t.id, memberId) : false,
    }));
    const totalAmount = basicTasks.reduce((s, t) => s + (t.amount || 0), 0);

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
      basicCollapsed: !!alreadyClaimed,
    });
  },

  renderHomeTasks() {
    const allTasks = Store.getTasks();
    const earn = allTasks.filter(t => t.type !== 'penalty').map(t => ({
      id: t.id,
      icon: t.icon,
      name: t.name,
      amount: Math.abs(t.amount).toFixed(0),
    }));
    const penalty = allTasks.filter(t => t.type === 'penalty').map(t => ({
      id: t.id,
      icon: t.icon,
      name: t.name,
      amount: Math.abs(t.amount).toFixed(0),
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
    console.log('[home] onSelectMember', { resolvedId: id, currentSel: this.data.selectedMemberId, event: e });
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
    const result = Store.claimBasicAllowance(memberId);
    if (result.error) {
      this.showToast(result.error);
      return;
    }
    const amount = result.amount;
    this.showClaimToast(amount);
    this.showToast(`¥${amount.toFixed(1)} 今日基础零花钱已到账！`);
    this.showConfetti();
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
    const record = Store.addRecord({ memberId, taskId });
    const isPenalty = record.amount < 0;
    const amountText = isPenalty ? `-¥${Math.abs(record.amount).toFixed(1)}` : `+¥${record.amount.toFixed(1)}`;
    // 获得感反馈：赚钱 = 金币气泡 + 轻震动 + 余额闪动；扣款 = 红色气泡（克制）
    // 坐标必须用视口坐标（clientX/clientY）—— fixed 定位；detail.x/y 是文档坐标，滚动后会跑到屏幕外
    const t = ev && ev.changedTouches && ev.changedTouches[0];
    const x = t ? t.clientX : 150;
    const y = t ? t.clientY : 150;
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

  onQuickName(e) {
    this.setData({ quickName: e.detail.value });
  },

  onQuickAmount(e) {
    this.setData({ quickAmount: e.detail.value });
  },

  onQuickEarn() {
    this.quickAddTask('earn');
  },

  onQuickPenalty() {
    this.quickAddTask('penalty');
  },

  quickAddTask(type) {
    const name = this.data.quickName.trim();
    if (!name) {
      this.showToast('请输入任务名称');
      return;
    }
    const amount = parseFloat(this.data.quickAmount);
    if (isNaN(amount) || amount <= 0) {
      this.showToast('请输入有效金额');
      return;
    }
    const finalAmount = type === 'penalty' ? -Math.abs(amount) : Math.abs(amount);
    const icons = type === 'penalty' ? PENALTY_EMOJIS : TASK_EMOJIS;
    Store.addTask({
      name,
      icon: icons[Math.floor(Math.random() * icons.length)],
      amount: finalAmount,
      type,
    });
    this.showToast(`"${name}" 已添加`);
    this.setData({ quickName: '', quickAmount: '1' });
    this.renderHomeTasks();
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
    const result = Store.achieveWish({ memberId, wishId });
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
          achToast: { show: true, icon: ach.icon, name: ach.name, desc: ach.desc, color: ach.color },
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

  noop() {},
});

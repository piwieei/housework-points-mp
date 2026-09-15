const Store = require('../../utils/store.js');

Page({
  // 分享：转发家庭群 / 朋友圈
  onShareAppMessage() {
    const week = Store.getWeekStats(0);
    const top = week.memberStats.slice().sort((a, b) => b.earned - a.earned)[0];
    const title = (top && top.earned > 0)
      ? `🏆 我家零花钱排行：${top.name} 这周赚了 ¥${Store.fmt(top.earned)}`
      : '家庭排行榜：这周谁赚的零花钱最多？';
    return {
      title,
      path: '/pages/home/index?from=share',
    };
  },
  onShareTimeline() {
    const week = Store.getWeekStats(0);
    const top = week.memberStats.slice().sort((a, b) => b.earned - a.earned)[0];
    return {
      title: (top && top.earned > 0)
        ? `家务打卡小达人｜${top.name} 这周赚了 ¥${Store.fmt(top.earned)}`
        : '家务打卡小达人｜本周零花钱排行榜',
    };
  },

  data: {
    subTab: 'ranking',
    period: 'week',
    rankList: [],
    members: [],
    selectedMemberId: '',
    memberModalShow: false,
    income: { totalEarned: '0.0', totalSpent: '0.0', netIncome: '0.0', memberStats: [], taskStats: [] },
  },

  onShow() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: 2 });
    }
    this.refreshMemberBar();
    this.render();
  },

  // 成员栏：数据 + 切换 + 添加
  refreshMemberBar() {
    const members = Store.getMembers();
    let sel = Store.getSelectedMemberId();
    // 仅在 sel 为空（首次/冷启动）时回退第一个；不覆盖已有选择（避免把用户在其他 Tab 的选择冲掉）
    if (!sel && members.length) {
      sel = members[0].id;
      Store.setSelectedMemberId(sel);
    }
    this.setData({
      members: members.map(m => ({
        id: m.id,
        avatar: m.avatar,
        avatarFile: m.avatarFile || '',
        name: m.name,
        color: m.color,
        balance: Store.fmt(Store.getMemberBalance(m.id)),
      })),
      selectedMemberId: sel,
    });
  },

  onMemberSelect(e) {
    const id = e.detail && e.detail.id;
    if (!id || id === this.data.selectedMemberId) return;
    Store.setSelectedMemberId(id);
    this.setData({ selectedMemberId: id });
    this.render();
  },

  onMemberAdd() {
    // 本页直接弹出添加成员弹窗
    this.setData({ memberModalShow: true });
  },

  onCloseMemberModal() {
    this.setData({ memberModalShow: false });
  },

  onMemberSaved() {
    this.setData({ memberModalShow: false });
    this.refreshMemberBar();
    this.render();
  },

  onTab(e) {
    const tab = e.currentTarget.dataset.tab;
    if (tab === this.data.subTab) return;
    this.setData({ subTab: tab });
    this.render();
  },

  onPeriod(e) {
    const period = e.currentTarget.dataset.period;
    if (period === this.data.period) return;
    this.setData({ period });
    this.renderIncome();
  },

  render() {
    if (this.data.subTab === 'ranking') {
      this.renderRanking();
    } else {
      this.renderIncome();
    }
  },

  renderRanking() {
    const lb = Store.getLeaderboard();
    const weekStats = Store.getWeekStats(0);
    const weekById = {};
    weekStats.memberStats.forEach(ms => { weekById[ms.id] = ms; });
    const rankList = lb.map((m, i) => {
      const w = weekById[m.id] || {};
      const weekEarned = Store.fmt((w.earned || 0) - (w.spent || 0));
      return {
        id: m.id,
        rank: i + 1,
        isFirst: i === 0,
        avatar: m.avatar,
        avatarFile: m.avatarFile || '',
        color: m.color,
        name: m.name,
        weekEarned,
        balance: Store.fmt(m.balance),
      };
    });
    this.setData({ rankList });
  },

  renderIncome() {
    const period = this.data.period;
    let stats;
    if (period === 'week') stats = Store.getWeekStats(0);
    else if (period === 'month') stats = Store.getMonthStats(0);
    else stats = Store.getYearStats(0);

    const memberStats = stats.memberStats.map(m => ({
      id: m.id,
      avatar: m.avatar,
      avatarFile: m.avatarFile || '',
      color: m.color,
      name: m.name,
      // 金额在 JS 侧格式化为字符串（WXML 不支持方法调用如 toFixed）
      earned: Store.fmt(m.earned),
      penalty: Store.fmt(m.penalty),
      balance: Store.fmt(m.balance),
      hasPenalty: m.penalty > 0,
    }));
    const taskStats = stats.taskStats.slice(0, 8).map(t => ({
      id: t.id,
      icon: t.icon,
      name: t.name,
      count: t.count,
      totalAmount: t.totalAmount,
      absAmount: Store.fmt(Math.abs(t.totalAmount)),
    }));

    this.setData({
      income: {
        totalEarned: Store.fmt(stats.totalEarned),
        totalSpent: Store.fmt(stats.totalSpent),
        netIncome: Store.fmt(stats.netIncome),
        memberStats,
        taskStats,
      },
    });
  },
});

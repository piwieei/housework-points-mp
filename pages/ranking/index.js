const Store = require('../../utils/store.js');

Page({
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
        balance: Store.getMemberBalance(m.id).toFixed(1),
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
      const weekEarned = ((w.earned || 0) - (w.spent || 0)).toFixed(0);
      return {
        id: m.id,
        rank: i + 1,
        isFirst: i === 0,
        avatar: m.avatar,
        avatarFile: m.avatarFile || '',
        color: m.color,
        name: m.name,
        weekEarned,
        balance: m.balance.toFixed(0),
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
      earned: m.earned,
      penalty: m.penalty,
      balance: m.balance,
    }));
    const taskStats = stats.taskStats.slice(0, 8).map(t => ({
      id: t.id,
      icon: t.icon,
      name: t.name,
      count: t.count,
      totalAmount: t.totalAmount,
      absAmount: Math.abs(t.totalAmount).toFixed(1),
    }));

    this.setData({
      income: {
        totalEarned: stats.totalEarned.toFixed(1),
        totalSpent: stats.totalSpent.toFixed(1),
        netIncome: stats.netIncome.toFixed(1),
        memberStats,
        taskStats,
      },
    });
  },
});

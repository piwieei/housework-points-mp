const Store = require('../../utils/store.js');

const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

function pad(n) {
  return String(n).padStart(2, '0');
}

Page({
  // 分享：转发家庭群 / 朋友圈
  onShareAppMessage() {
    const info = this._shareBadgeInfo();
    return {
      title: info
        ? `我家${info.name}已经集齐 ${info.unlocked} 枚成就徽章 🏅`
        : '我家娃的成就墙，攒了多少枚徽章？🏅',
      path: '/pages/home/index?from=share',
    };
  },
  onShareTimeline() {
    const info = this._shareBadgeInfo();
    return {
      title: info
        ? `家务打卡小达人｜${info.name} 的 ${info.unlocked} 枚成就徽章`
        : '家务打卡小达人｜孩子的成就徽章墙',
    };
  },

  // 分享文案用的徽章数据（取当前选中成员）
  _shareBadgeInfo() {
    try {
      const id = Store.getSelectedMemberId() || (Store.getMembers()[0] || {}).id;
      if (!id) return null;
      const member = Store.getMembers().find(m => m.id === id);
      const unlocked = Store.getAllAchievements(id).filter(a => a.unlocked).length;
      if (!member || unlocked <= 0) return null;
      return { name: member.name, unlocked };
    } catch (e) {
      return null;
    }
  },

  data: {
    subTab: 'achievements',
    stats: { unlocked: 0, bestStreak: 0, totalEarned: '0.0' },
    badges: [],
    collected: '0/12',
    members: [],
    selectedMemberId: '',
    memberModalShow: false,
    recordFilterMember: '',
    recordFilterType: '',
    recordDates: [],
    // 家长模式：敏感操作守卫弹窗
    pwdModalShow: false,
    pwdModalTitle: '家长验证',
  },

  onShow() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: 1 });
    }
    this.refreshMemberBar();
    this.render();
  },

  // 成员栏：数据 + 切换 + 添加
  refreshMemberBar() {
    const sel = this.ensureMember();
    this.setData({
      members: Store.getMembers().map(m => ({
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

  onRecordFilter(e) {
    const { kind, val } = e.currentTarget.dataset;
    if (kind === 'member') {
      this.setData({ recordFilterMember: val });
    } else {
      this.setData({ recordFilterType: val });
    }
    this.renderRecords();
  },

  onTab(e) {
    const tab = e.currentTarget.dataset.tab;
    if (tab === this.data.subTab) return;
    this.setData({ subTab: tab });
    this.render();
  },

  render() {
    if (this.data.subTab === 'achievements') {
      this.renderAchievements();
    } else {
      this.renderRecords();
    }
  },

  renderAchievements() {
    const memberId = this.ensureMember();
    if (!memberId) {
      this.setData({ badges: [], stats: { unlocked: 0, bestStreak: 0, totalEarned: '0.0' }, collected: '0/12' });
      return;
    }
    const stats = Store.getMemberStats(memberId);
    const all = Store.getAllAchievements(memberId);
    const unlocked = all.filter(a => a.unlocked).length;
    this.setData({
      stats: {
        unlocked,
        bestStreak: stats.bestStreak,
        totalEarned: stats.totalEarned.toFixed(1),
      },
      badges: all,
      collected: `${unlocked}/${all.length}`,
    });
  },

  renderRecords() {
    const members = Store.getMembers();
    const memberMap = {};
    members.forEach(m => { memberMap[m.id] = m; });

    let items = [];
    Store.getRecords().forEach(r => {
      items.push({
        type: r.amount >= 0 ? 'earn' : 'penalty',
        sign: r.amount >= 0 ? '+' : '-',
        amount: Math.abs(r.amount).toFixed(1),
        icon: r.taskIcon,
        name: r.taskName,
        date: r.date,
        timestamp: r.timestamp,
        id: r.id,
        note: r.note || '',
        memberId: r.memberId,
        source: 'record',
      });
    });
    Store.getRedemptions().forEach(r => {
      items.push({
        type: 'redeem',
        sign: '-',
        amount: r.amount.toFixed(1),
        icon: r.rewardIcon,
        name: r.rewardName,
        date: r.date,
        timestamp: r.timestamp,
        id: r.id,
        note: '',
        memberId: r.memberId,
        source: 'redeem',
      });
    });
    Store.getWishAchievements().forEach(a => {
      items.push({
        type: 'wish',
        sign: '-',
        amount: a.amount.toFixed(1),
        icon: a.wishIcon,
        name: '心愿：' + a.wishName,
        date: a.date,
        timestamp: a.timestamp,
        id: a.id,
        note: '',
        memberId: a.memberId,
        source: 'wish',
      });
    });

    // 筛选：成员 + 类型
    const fm = this.data.recordFilterMember;
    const ft = this.data.recordFilterType;
    if (fm) items = items.filter(r => r.memberId === fm);
    if (ft) items = items.filter(r => r.type === ft);

    items.sort((a, b) => b.timestamp - a.timestamp);
    items.forEach(it => {
      const m = memberMap[it.memberId];
      it.memberName = m ? m.name : '';
      it.color = m ? m.color : '#999';
      it.avatar = m ? m.avatar : '👤';
      it.avatarFile = m ? (m.avatarFile || '') : '';
    });

    const grouped = {};
    items.forEach(r => {
      if (!grouped[r.date]) grouped[r.date] = [];
      grouped[r.date].push(r);
    });
    const dates = Object.keys(grouped).sort((a, b) => b.localeCompare(a));
    const recordDates = dates.map(date => {
      const day = grouped[date];
      const dEarn = day.filter(r => r.type === 'earn').reduce((s, r) => s + parseFloat(r.amount), 0);
      const dSpend = day.filter(r => r.type !== 'earn').reduce((s, r) => s + parseFloat(r.amount), 0);
      let summary = '';
      if (dEarn > 0 && dSpend > 0) summary = `+¥${dEarn.toFixed(1)} / -¥${dSpend.toFixed(1)}`;
      else if (dEarn > 0) summary = `+¥${dEarn.toFixed(1)}`;
      else if (dSpend > 0) summary = `-¥${dSpend.toFixed(1)}`;
      return {
        date,
        label: this.formatDateLabel(date),
        summary,
        items: day,
      };
    });
    this.setData({ recordDates });
  },

  formatDateLabel(dateStr) {
    const now = new Date();
    const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    if (dateStr === today) return '今天';
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yStr = `${yesterday.getFullYear()}-${pad(yesterday.getMonth() + 1)}-${pad(yesterday.getDate())}`;
    if (dateStr === yStr) return '昨天';
    const d = new Date(dateStr + 'T00:00:00');
    if (isNaN(d.getTime())) return dateStr;
    return `${d.getMonth() + 1}/${d.getDate()} ${WEEKDAYS[d.getDay()]}`;
  },

  ensureMember() {
    const members = Store.getMembers();
    let sel = Store.getSelectedMemberId();
    // 仅在 sel 为空（首次/冷启动）时回退第一个；不覆盖已有选择
    if (!sel && members.length) {
      sel = members[0].id;
      Store.setSelectedMemberId(sel);
    }
    return sel;
  },

  // ==================== 家长模式守卫 ====================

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

  onDeleteRecord(e) {
    const { id, source } = e.currentTarget.dataset;
    wx.showModal({
      title: '删除记录',
      content: '确定删除这条记录？',
      confirmText: '删除',
      confirmColor: '#DC2626',
      success: (res) => {
        if (!res.confirm) return;
        this.guardSensitive(() => {
          if (source === 'record') Store.deleteRecord(id);
          else if (source === 'redeem') Store.deleteRedemption(id);
          else if (source === 'wish') Store.deleteWishAchievement(id);
          this.renderRecords();
        });
      },
    });
  },
});

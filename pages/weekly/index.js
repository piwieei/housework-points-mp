const Store = require('../../utils/store.js');

// 家长周报：按周查看家庭打卡/收支情况（查看类功能，不加家长锁，与排行/成就口径一致）
Page({
  data: {
    offset: 0,        // 0=本周，-1=上周，-2=上上周…
    canNext: false,   // 未来周不可看
    week: null,       // { label, totals, members, hotTasks, hasRecords }
  },

  onLoad() {
    this.loadWeek(0);
  },

  // 分享周报：文案带上本周真实数据
  onShareAppMessage() {
    const w = this.data.week;
    return {
      title: (w && w.hasRecords)
        ? `我家这周打卡 ${w.totals.tasks} 次家务，赚了 ¥${w.totals.earnedText} 💪`
        : '家务打卡小达人｜孩子做家务赚零花钱，一起试试？',
      path: '/pages/home/index?from=share',
    };
  },

  onShareTimeline() {
    const w = this.data.week;
    return {
      title: (w && w.hasRecords)
        ? `家务打卡小达人｜本周家庭打卡 ${w.totals.tasks} 次`
        : '家务打卡小达人｜家庭周报',
    };
  },

  loadWeek(offset) {
    const stats = Store.getWeekStats(offset);
    const prev = Store.getWeekStats(offset - 1);

    // 打卡统计：口径与打卡日历一致（earn/basic 才算打卡，penalty/achievement 不算）
    const countCheckins = (s) => {
      const map = {};
      Store.getRecords().forEach((r) => {
        if (r.date >= s.startStr && r.date <= s.endStr && (r.recordType === 'earn' || r.recordType === 'basic')) {
          if (!map[r.memberId]) map[r.memberId] = { count: 0, daySet: new Set() };
          map[r.memberId].count += 1;
          map[r.memberId].daySet.add(r.date);
        }
      });
      Object.keys(map).forEach((k) => { map[k].days = map[k].daySet.size; });
      return map;
    };
    const cur = countCheckins(stats);
    const last = countCheckins(prev);

    const members = Store.getMembers().map((m) => {
      const s = stats.memberStats.find((x) => x.id === m.id) || { earned: 0, penalty: 0, spent: 0 };
      const ck = cur[m.id] || { count: 0, days: 0 };
      const lastCount = (last[m.id] || { count: 0 }).count;
      const delta = ck.count - lastCount;
      const streak = Store.getMemberStreak(m.id);
      return {
        id: m.id,
        name: m.name,
        avatarFile: m.avatarFile || '',
        avatar: m.avatar || '👤',
        color: m.color || '#F3F4F6',
        streak: streak.currentStreak,
        checkinDays: ck.days,
        checkinCount: ck.count,
        earnedText: Store.fmt(s.earned || 0),
        penaltyText: Store.fmt(s.penalty || 0),
        spentText: Store.fmt(s.spent || 0),
        balanceText: Store.fmt(Store.getMemberBalance(m.id)),
        delta,
        deltaClass: delta > 0 ? 'up' : delta < 0 ? 'down' : 'flat',
        deltaText: delta > 0 ? `↑ 比上周多 ${delta} 次` : delta < 0 ? `↓ 比上周少 ${Math.abs(delta)} 次` : '与上周持平',
      };
    });

    const totals = {
      tasks: stats.totalTasks,
      earnedText: Store.fmt(stats.totalEarned),
      penaltyText: Store.fmt(stats.totalPenalty),
      spentText: Store.fmt(stats.totalSpent),
    };

    // 热门任务：只统计"赚钱"任务（扣款任务不算热门，避免"说脏话"之类混进榜单）
    const hotTasks = stats.taskStats
      .filter((t) => t.count > 0 && t.type !== 'penalty')
      .slice(0, 3)
      .map((t) => ({ icon: t.icon, name: t.name, count: t.count, amountText: Store.fmt(t.totalAmount) }));

    const hasRecords = totals.tasks > 0 || members.some((m) => m.checkinCount > 0);

    this.setData({
      offset,
      canNext: offset < 0,
      week: { label: stats.label, totals, members, hotTasks, hasRecords },
    });
  },

  onPrevWeek() {
    this.loadWeek(this.data.offset - 1);
  },

  onNextWeek() {
    // 已经在看本周：右侧箭头是禁用态，给一句反馈，避免「点了没反应」的错觉
    if (this.data.offset >= 0) {
      if (typeof wx !== 'undefined' && wx.showToast) wx.showToast({ title: '已经是本周啦', icon: 'none' });
      return;
    }
    this.loadWeek(this.data.offset + 1);
  },
});

const Store = require('../../utils/store.js');

const CONFETTI_EMOJIS = ['🎉', '🎊', '⭐', '✨', '💛', '🧡', '🎈', '🌟'];

const ICON_COLORS = [
  '#FFD93D', '#6CC3D5', '#F7B267', '#82E0AA',
  '#BB8FCE', '#F1948A', '#85C1E9', '#F8C471',
];
// WISH_EMOJIS / REWARD_EMOJIS 已迁移到 components/wish-modal 内部（两页共用）

Page({
  // 分享：转发家庭群 / 朋友圈
  onShareAppMessage() {
    const info = this._shareWishInfo();
    return {
      title: info
        ? `${info.name}的心愿「${info.wish}」还差 ¥${info.gap}，一起打卡帮 TA 实现 🎁`
        : '孩子的心愿清单，攒零花钱实现它🎁',
      path: '/pages/home/index?from=share',
    };
  },
  onShareTimeline() {
    const info = this._shareWishInfo();
    return {
      title: info
        ? `家务打卡小达人｜${info.name}的心愿：${info.wish}`
        : '家务打卡小达人｜孩子的心愿清单',
    };
  },

  // 分享文案用的心愿数据（取选中成员最接近达成的心愿）
  _shareWishInfo() {
    try {
      const id = Store.getSelectedMemberId() || (Store.getMembers()[0] || {}).id;
      if (!id) return null;
      const member = Store.getMembers().find(m => m.id === id);
      const balance = Store.getMemberBalance(id);
      const list = Store.getWishesByMember(id)
        .filter(w => w.targetAmount > balance)
        .sort((a, b) => (a.targetAmount - balance) - (b.targetAmount - balance));
      if (!member || list.length === 0) return null;
      return {
        name: member.name,
        wish: list[0].name,
        gap: Store.fmt(list[0].targetAmount - balance),
      };
    } catch (e) {
      return null;
    }
  },

  data: {
    memberId: '',
    members: [],
    selectedMemberId: '',
    memberModalShow: false,
    balance: '0',
    wishes: [],
    rewards: [],
    achievedWishes: [],
    // wish-modal 弹窗控制（替换原通用 modal）
    wishModal: { show: false, mode: 'wish', editId: '' },
    toast: { show: false, text: '' },
    // 兑换成功反馈
    redeemBubbles: [],
    confetti: { show: false, pieces: [] },
    // 家长模式：敏感操作守卫弹窗（心愿/奖品增删改）
    pwdModalShow: false,
    pwdModalTitle: '家长验证',
  },

  onShow() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: 3 });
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

  render() {
    const memberId = this.ensureMember();
    if (!memberId) {
      this.setData({ wishes: [], rewards: [], achievedWishes: [], balance: '0.0' });
      return;
    }
    const balance = Store.getMemberBalance(memberId);
    const wishes = Store.getWishesByMember(memberId);
    const achievements = Store.getWishAchievementsByMember(memberId);
    const achievedMap = {};
    achievements.forEach(a => { achievedMap[a.wishId] = a; });
    const achievedIds = new Set(achievements.map(a => a.wishId));

    // 心愿大卡（未达成）
    const wishList = wishes.filter(w => !achievedIds.has(w.id)).map(w => {
      // 余额为负时"已存"按 0 展示（不显示负数）
      const saved = Math.max(0, Math.min(balance, w.targetAmount));
      const pct = Math.round((saved / w.targetAmount) * 100);
      return {
        id: w.id,
        icon: w.icon,
        name: w.name,
        description: w.description,
        target: Store.fmt(w.targetAmount),
        saved: Store.fmt(saved),
        pct,
        achievable: balance >= w.targetAmount,
      };
    });

    // 奖励商店
    const rewards = Store.getRewards().map((r, i) => ({
      id: r.id,
      icon: r.icon,
      name: r.name,
      description: r.description,
      amount: Store.fmt(r.amount),
      iconBg: ICON_COLORS[i % ICON_COLORS.length],
      affordable: balance >= r.amount,
    }));

    // 已达成心愿
    const achievedWishes = achievements.map(a => {
      const d = new Date(a.timestamp);
      return {
        id: a.id,
        icon: a.wishIcon,
        name: a.wishName,
        amount: Store.fmt(a.amount),
        dateLabel: `${d.getMonth() + 1}/${d.getDate()}`,
      };
    });

    this.setData({
      memberId,
      balance: Store.fmt(balance),
      wishes: wishList,
      rewards,
      achievedWishes,
    });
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

  onAchieveWish(e) {
    const wishId = e.currentTarget.dataset.wishId;
    const memberId = this.data.memberId;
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
    const memberId = this.data.memberId;
    const result = Store.achieveWish({ memberId, wishId: wish.id });
    if (result.error) {
      this.showToast(result.error);
      return;
    }
    // 心愿达成：绿色气泡 + 20 片撒花 + 震动 + 三音琶音（全场最隆重）
    this.showRedeemBubble(`🏆 心愿达成！「${wish.name}」`, 'achieve');
    this.showConfetti(20);
    wx.vibrateShort({ type: 'medium' });
    this.playAchieveSound();
    this.render();
    this.checkAchievements();
  },

  onRedeem(e) {
    const rewardId = e.currentTarget.dataset.rewardId;
    const reward = Store.getReward(rewardId);
    if (!reward) return;
    // 兑换扣余额：二次确认防误触（红色确认钮）
    wx.showModal({
      title: '确认兑换',
      content: `兑换「${reward.name}」将扣除 ¥${Number(reward.amount).toFixed(1)}，确定吗？`,
      confirmText: '确认兑换',
      confirmColor: '#DC2626',
      cancelText: '再想想',
      success: (res) => {
        if (res.confirm) this.doRedeem(reward);
      },
    });
  },

  doRedeem(reward) {
    const memberId = this.data.memberId;
    const result = Store.addRedemption({ memberId, rewardId: reward.id });
    if (result.error) {
      this.showToast(result.error || '兑换失败');
      return;
    }
    // 兑换成功：气泡 + 撒花 + 震动 + 音效（隆重庆祝）
    this.showRedeemBubble(`🎁 兑换成功！已领取「${reward.name}」`);
    this.showConfetti();
    wx.vibrateShort({ type: 'medium' });
    this.playRedeemSound();
    this.render();
    this.checkAchievements();
  },

  // 兑换/达成成功气泡（屏幕中部上方飘浮；cls: 'redeem' 黄 / 'achieve' 绿）
  showRedeemBubble(text, cls) {
    const id = `rb_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    const bubbles = [...this.data.redeemBubbles, { id, text, cls: cls || 'redeem' }].slice(-2);
    this.setData({ redeemBubbles: bubbles });
    setTimeout(() => {
      this.setData({ redeemBubbles: this.data.redeemBubbles.filter(b => b.id !== id) });
    }, 1300);
  },

  // 兑换音效（"叮-咚"双音，区别于金币单音）
  playRedeemSound() {
    if (!this._redeemSound) {
      this._redeemSound = wx.createInnerAudioContext();
      this._redeemSound.src = '/assets/sound/redeem.wav';
      this._redeemSound.volume = 0.9;
    }
    try {
      this._redeemSound.stop();
      this._redeemSound.play();
    } catch (err) {
      // 忽略未初始化异常
    }
  },

  // 心愿达成音效（C6→E6→G6 三音琶音，最隆重）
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

  // 撒花（count 控制片数：兑换 16 / 心愿达成 20）
  showConfetti(count) {
    const n = count || 16;
    const pieces = [];
    for (let i = 0; i < n; i++) {
      pieces.push({
        left: (5 + Math.random() * 90).toFixed(1),
        top: (10 + Math.random() * 50).toFixed(1),
        delay: (Math.random() * 0.4).toFixed(2),
        size: 18 + Math.floor(Math.random() * 20),
        emoji: CONFETTI_EMOJIS[Math.floor(Math.random() * CONFETTI_EMOJIS.length)],
      });
    }
    this.setData({ confetti: { show: true, pieces } });
    if (this._confettiTimer) clearTimeout(this._confettiTimer);
    this._confettiTimer = setTimeout(() => this.setData({ 'confetti.show': false }), 1800);
  },

  checkAchievements() {
    const newly = Store.checkAchievements(this.data.memberId);
    if (newly && newly.length > 0) {
      const ach = newly[newly.length - 1];
      this.showToast(ach.reward ? `🏅 解锁成就：${ach.name} +¥${ach.reward}` : `🏅 解锁成就：${ach.name}`);
    }
  },

  // ==================== 心愿/奖励 增删改 ====================
  // 心愿与奖励的金额决定孩子能兑换什么，增删改需家长验证（未设密码直接放行）
  // openModal 已废弃：心愿/奖励弹窗统一由 wish-modal 公共组件处理（见 wishModal + onWishModal*）

  onAddWish() {
    this.guardSensitive(() => {
      this.setData({ 'wishModal.show': true, 'wishModal.mode': 'wish', 'wishModal.editId': '' });
    });
  },

  onEditWish(e) {
    const id = e.currentTarget.dataset.wishId;
    if (!Store.getWish(id)) return;
    this.guardSensitive(() => {
      this.setData({ 'wishModal.show': true, 'wishModal.mode': 'wish', 'wishModal.editId': id });
    });
  },

  onDeleteWish(e) {
    const id = e.currentTarget.dataset.wishId;
    const w = Store.getWish(id);
    wx.showModal({
      title: '删除心愿',
      content: `确定删除「${w ? w.name : ''}」？历史达成记录将保留，已扣余额不退回。`,
      confirmText: '删除',
      confirmColor: '#DC2626',
      success: (res) => {
        if (!res.confirm) return;
        this.guardSensitive(() => {
          Store.deleteWish(id);
          this.showToast('已删除');
          this.render();
        });
      },
    });
  },

  onAddReward() {
    this.guardSensitive(() => {
      this.setData({ 'wishModal.show': true, 'wishModal.mode': 'reward', 'wishModal.editId': '' });
    });
  },

  onEditReward(e) {
    const id = e.currentTarget.dataset.rewardId;
    if (!Store.getReward(id)) return;
    this.guardSensitive(() => {
      this.setData({ 'wishModal.show': true, 'wishModal.mode': 'reward', 'wishModal.editId': id });
    });
  },

  onDeleteReward(e) {
    const id = e.currentTarget.dataset.rewardId;
    const r = Store.getReward(id);
    wx.showModal({
      title: '删除奖励',
      content: `确定删除「${r ? r.name : ''}」？`,
      confirmText: '删除',
      confirmColor: '#DC2626',
      success: (res) => {
        if (!res.confirm) return;
        this.guardSensitive(() => {
          Store.deleteReward(id);
          this.showToast('已删除');
          this.render();
        });
      },
    });
  },

  // wish-modal 组件事件（公共弹窗的关闭/保存）
  onWishModalClose() {
    this.setData({ 'wishModal.show': false });
  },
  onWishModalSaved() {
    this.setData({ 'wishModal.show': false });
    this.render();
  },

  showToast(text) {
    this.setData({ toast: { show: true, text } });
    if (this._t) clearTimeout(this._t);
    this._t = setTimeout(() => this.setData({ 'toast.show': false }), 2200);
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

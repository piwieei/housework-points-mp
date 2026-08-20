const Store = require('../../utils/store.js');

Page({
  data: {
    step: 1,
    members: [],
    formName: '',
    formAvatar: '🧒',
    formColor: '#FF8B94',
    baseAmount: '2',
    memberEmojis: ['👤', '👨', '👩', '🧒', '👶', '👴', '👵', '🧑', '👦', '👧', '🧔', '👨‍🦰', '👩‍🦰', '🧑‍🦱', '👩‍🦱'],
    memberColors: ['#FF8B94', '#6CC3D5', '#F7DC6F', '#82E0AA', '#BB8FCE', '#F1948A', '#85C1E9', '#F8C471'],
  },

  onLoad() {
    // 调试：定位 onboarding 空白问题
    console.log('[onboarding] onLoad', { members: Store.getMembers().length, isEmpty: Store.isEmpty() });
    // 已有成员（异常进入）则直接去首页
    if (Store.getMembers().length > 0) {
      wx.switchTab({ url: '/pages/home/index' });
      return;
    }
    // 初始基础零花钱沿用设置值
    this.setData({ baseAmount: String(Store.getSettings().weeklyBaseAmount) });
    this.refreshMembers();
  },

  refreshMembers() {
    this.setData({
      members: Store.getMembers().map(m => ({
        id: m.id,
        avatar: m.avatar,
        avatarFile: m.avatarFile || '',
        name: m.name,
        color: m.color,
      })),
    });
  },

  // ============ Step 1 ============

  onStep1Next() {
    this.setData({ step: 2 });
  },

  // ============ Step 2 表单 ============

  onName(e) { this.setData({ formName: e.detail.value }); },
  onAvatar(e) { this.setData({ formAvatar: e.currentTarget.dataset.avatar }); },
  onColor(e) { this.setData({ formColor: e.currentTarget.dataset.color }); },
  onBaseAmount(e) { this.setData({ baseAmount: e.detail.value }); },

  onAddMember() {
    const name = this.data.formName.trim();
    if (!name) {
      wx.showToast({ title: '请输入名字', icon: 'none' });
      return;
    }
    Store.addMember({
      name,
      avatar: this.data.formAvatar,
      color: this.data.formColor,
    });
    // 保存基础零花钱设置
    const v = parseFloat(this.data.baseAmount);
    if (!isNaN(v) && v > 0) {
      Store.updateSettings({ weeklyBaseAmount: v });
    }
    this.refreshMembers();
    // 清空表单，准备下一位成员
    this.setData({ formName: '', formAvatar: '🧒', formColor: '#FF8B94' });
    wx.showToast({ title: `已添加「${name}」`, icon: 'none' });
  },

  onStep2Next() {
    if (this.data.members.length === 0) {
      wx.showToast({ title: '请先添加至少一位成员', icon: 'none' });
      return;
    }
    // 保存基础零花钱设置
    const v = parseFloat(this.data.baseAmount);
    if (!isNaN(v) && v > 0) {
      Store.updateSettings({ weeklyBaseAmount: v });
    }
    this.setData({ step: 3 });
  },

  // ============ Step 3 完成 ============

  onFinish() {
    // 自动预置常用任务/奖励/基础任务（幂等）
    Store.preloadContent();
    // 默认选中第一位成员
    const members = Store.getMembers();
    if (members.length > 0) {
      Store.setSelectedMemberId(members[0].id);
    }
    wx.switchTab({ url: '/pages/home/index' });
  },
});

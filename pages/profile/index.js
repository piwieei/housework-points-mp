const Store = require('../../utils/store.js');

const TASK_EMOJIS = ['🧹', '🍽️', '🚿', '👕', '🍳', '🛏️', '🗑️', '🪟', '🌿', '🐶', '📦', '🧽', '🪣', '🧺', '🔧', '🚗', '📚', '🧑‍🍳', '💧', '🪞'];
const PENALTY_EMOJIS = ['🤐', '🚽', '✏️', '😤', '🧸', '⏰', '🙀', '📢', '😡', '👊', '💢', '📱', '🖥️', '🎮', '🍬', '💤'];
const BASIC_EMOJIS = ['✅', '🌙', '🧸', '🧦', '🍽️', '🪥', '📚', '🚿', '👕', '🛏️', '💧', '🪞'];
const WISH_EMOJIS = ['🌟', '🧱', '🎡', '📚', '🚲', '🎮', '🧸', '🏖️', '✈️', '🎨', '🎸', '⚽', '🏊', '🎢', '🎂', '🎁', '📱', '💻'];
const REWARD_EMOJIS = ['🎁', '🎬', '🎮', '🍦', '💰', '📱', '🎯', '🍕', '🎠', '🛍️', '🎪', '⭐', '🏆', '🍫', '🎈', '🎟️', '📺', '🧸'];

Page({
  data: {
    members: [],
    selectedMemberId: '',
    tasks: [],
    basicTasks: [],
    wishes: [],
    rewards: [],
    baseAmount: 2,
    quickName: '',
    quickAmount: '1',
    // 个人资料卡 + 三栏数据 + 手风琴
    menuOpen: 'members',
    profile: { avatar: '👤', avatarFile: '', name: '', color: '#F3F4F6', balance: '0.0', levelBadge: '家务萌新', levelProgress: 0, levelText: '' },
    // 改昵称弹窗
    editNameShow: false,
    editNameValue: '',
    stats: { weekCheckin: 0, streak: 0, rank: '--' },
    modal: {
      show: false,
      mode: '',
      title: '',
      id: '',
      name: '',
      amount: '',
      type: 'earn',
      icon: '',
      desc: '',
      amountLabel: '金额',
      emojis: [],
      colors: [],
      withAmount: false,
      withType: false,
      withIcon: false,
      withColor: false,
      withDesc: false,
    },
    memberEmojis: ['👤', '👨', '👩', '🧒', '👶', '👴', '👵', '🧑', '👦', '👧', '🧔', '👨‍🦰', '👩‍🦰', '🧑‍🦱', '👩‍🦱'],
    memberColors: ['#FF8B94', '#6CC3D5', '#F7DC6F', '#82E0AA', '#BB8FCE', '#F1948A', '#85C1E9', '#F8C471'],
    toast: { show: false, text: '' },
    memberModalShow: false,
    memberModalEditId: '',
  },

  onShow() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: 4 });
    }
    this.refreshMemberBar();
    this.render();
    // 从成就/排行/奖励"成员栏＋"跳转而来：自动打开添加成员弹窗
    if (getApp().globalData.openMemberModal) {
      getApp().globalData.openMemberModal = false;
      this.onAddMember();
    }
  },

  // 成员栏：数据 + 切换（「＋」直接复用 onAddMember 弹窗）
  refreshMemberBar() {
    const members = Store.getMembers();
    let sel = Store.getSelectedMemberId();
    // 仅在 sel 为空（首次/冷启动）时回退第一个；不覆盖已有选择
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
    this.render(); // 资料卡/三栏随成员切换刷新
  },

  render() {
    const memberId = this.data.selectedMemberId;
    const members = Store.getMembers().map(m => ({
      id: m.id,
      avatar: m.avatar,
      avatarFile: m.avatarFile || '',
      name: m.name,
      color: m.color,
      balance: Store.getMemberBalance(m.id).toFixed(1),
    }));
    const tasks = Store.getTasks().map(t => ({
      id: t.id,
      icon: t.icon,
      name: t.name,
      amount: t.amount,
      absAmount: Math.abs(t.amount).toFixed(1),
    }));
    const basicTasks = Store.getBasicTasks().map(t => ({ id: t.id, icon: t.icon, name: t.name }));
    const wishes = Store.getWishesByMember(memberId).map(w => ({
      id: w.id,
      icon: w.icon,
      name: w.name,
      targetAmount: (w.targetAmount || 0).toFixed(1),
    }));
    const rewards = Store.getRewards().map(r => ({
      id: r.id,
      icon: r.icon,
      name: r.name,
      amount: (r.amount || 0).toFixed(1),
    }));

    // 个人资料卡 + 三栏数据（仅当已选成员）
    let profile = this.data.profile;
    let stats = this.data.stats;
    if (memberId) {
      const m = Store.getMember(memberId);
      const earned = Store.getMemberEarned(memberId);
      const threshold = 100; // 升级阈值
      const isMaster = earned >= threshold;
      const progress = Math.min(100, Math.round((earned / threshold) * 100));
      const remain = Math.max(0, Math.ceil(threshold - earned));
      profile = {
        avatar: m.avatar,
        avatarFile: m.avatarFile || '',
        name: m.name,
        color: m.color,
        balance: Store.getMemberBalance(memberId).toFixed(1),
        levelBadge: isMaster ? '家务小帮手' : '家务萌新',
        levelProgress: progress,
        levelText: isMaster ? '已达「家务小帮手」🏆' : `还差 ${remain} 分升级「家务小帮手」🌱`,
      };
      const streak = Store.getMemberStreak(memberId).currentStreak;
      const weekCheckin = Store.getCheckinDatesByMember(memberId)
        .filter(d => d >= weekStartStr()).length;
      const lb = Store.getLeaderboard();
      const idx = lb.findIndex(x => x.id === memberId);
      stats = {
        weekCheckin,
        streak,
        rank: idx >= 0 ? `#${idx + 1} / ${lb.length} 人` : '--',
      };
    }

    this.setData({
      members,
      tasks,
      basicTasks,
      wishes,
      rewards,
      baseAmount: Store.getSettings().weeklyBaseAmount,
      profile,
      stats,
    });
  },

  // ==================== 菜单手风琴 ====================

  onToggleMenu(e) {
    // 已废弃：菜单项改为 navigateTo 右侧滑入子页面
  },

  // 跳转到右侧滑入子页面（profile-detail）
  onGoDetail(e) {
    const type = e.currentTarget.dataset.type;
    wx.navigateTo({ url: '/pages/profile-detail/index?type=' + type });
  },

  // ==================== 快速添加任务 ====================

  onQuickName(e) { this.setData({ quickName: e.detail.value }); },
  onQuickAmount(e) { this.setData({ quickAmount: e.detail.value }); },
  onQuickEarn() { this.quickAddTask('earn'); },
  onQuickPenalty() { this.quickAddTask('penalty'); },

  quickAddTask(type) {
    const name = this.data.quickName.trim();
    if (!name) { this.showToast('请输入任务名称'); return; }
    const amount = parseFloat(this.data.quickAmount);
    if (isNaN(amount) || amount <= 0) { this.showToast('请输入有效金额'); return; }
    const finalAmount = type === 'penalty' ? -Math.abs(amount) : Math.abs(amount);
    const icons = type === 'penalty' ? PENALTY_EMOJIS : TASK_EMOJIS;
    Store.addTask({ name, icon: icons[Math.floor(Math.random() * icons.length)], amount: finalAmount, type });
    this.showToast(`"${name}" 已添加`);
    this.setData({ quickName: '', quickAmount: '1' });
    this.render();
  },

  // ==================== 弹窗开关 ====================

  openModal(cfg) {
    this.setData({ modal: { show: true, id: '', name: '', amount: '', type: 'earn', icon: '', desc: '', amountLabel: '金额', emojis: [], colors: [], withAmount: false, withType: false, withIcon: false, withColor: false, withDesc: false, ...cfg } });
  },

  onCloseModal() {
    this.setData({ 'modal.show': false });
  },

  onModalName(e) { this.setData({ 'modal.name': e.detail.value }); },
  onModalAmount(e) { this.setData({ 'modal.amount': e.detail.value }); },
  onModalType(e) { this.setData({ 'modal.type': e.currentTarget.dataset.type }); },
  onModalIcon(e) { this.setData({ 'modal.icon': e.currentTarget.dataset.icon }); },
  onModalColor(e) { this.setData({ 'modal.color': e.currentTarget.dataset.color }); },
  onModalDesc(e) { this.setData({ 'modal.desc': e.detail.value }); },

  // ==================== 成员 ====================

  // 添加成员：打开 member-modal 组件（新增模式）
  onAddMember() {
    this.setData({ memberModalShow: true, memberModalEditId: '' });
  },

  // 编辑成员：打开 member-modal 组件（编辑模式，回填数据）
  onEditMember(e) {
    const id = e && e.currentTarget && e.currentTarget.dataset.id;
    if (!id) return;
    this.setData({ memberModalShow: true, memberModalEditId: id });
  },

  onCloseMemberModal() {
    this.setData({ memberModalShow: false });
  },

  onMemberSaved() {
    this.setData({ memberModalShow: false });
    this.refreshMemberBar();
    this.render();
  },

  onDeleteMember(e) {
    const id = e.currentTarget.dataset.id;
    const m = Store.getMember(id);
    wx.showModal({
      title: '删除成员',
      content: `确定删除「${m ? m.name : ''}」？其所有记录也会删除。`,
      confirmText: '删除',
      confirmColor: '#DC2626',
      success: (res) => {
        if (!res.confirm) return;
        Store.deleteMember(id);
        const members = Store.getMembers();
        if (members.length > 0) {
          Store.setSelectedMemberId(members[0].id);
        } else {
          Store.setSelectedMemberId('');
        }
        this.showToast('已删除');
        this.refreshMemberBar();
        this.render();
      },
    });
  },

  // ==================== 任务 ====================

  onAddTask() {
    this.openModal({
      mode: 'task',
      title: '添加任务',
      name: '',
      amount: '1',
      icon: '🧹',
      withAmount: true,
      withType: true,
      withIcon: true,
      emojis: TASK_EMOJIS,
    });
  },

  onDeleteTask(e) {
    const id = e.currentTarget.dataset.id;
    wx.showModal({
      title: '删除任务',
      content: '确定删除这个任务？',
      confirmText: '删除',
      confirmColor: '#DC2626',
      success: (res) => {
        if (!res.confirm) return;
        Store.deleteTask(id);
        this.showToast('已删除');
        this.render();
      },
    });
  },

  // ==================== 基础任务 ====================

  onAddBasicTask() {
    this.openModal({
      mode: 'basic',
      title: '添加基础任务',
      name: '',
      icon: '✅',
      withIcon: true,
      emojis: BASIC_EMOJIS,
    });
  },

  onDeleteBasicTask(e) {
    const id = e.currentTarget.dataset.id;
    wx.showModal({
      title: '删除任务',
      content: '确定删除这个基础任务？',
      confirmText: '删除',
      confirmColor: '#DC2626',
      success: (res) => {
        if (!res.confirm) return;
        Store.deleteBasicTask(id);
        this.showToast('已删除');
        this.render();
      },
    });
  },

  // ==================== 心愿设置 ====================

  onAddWish() {
    this.openModal({
      mode: 'wish',
      title: '添加心愿',
      name: '',
      amount: '50',
      desc: '',
      icon: '🌟',
      amountLabel: '目标金额',
      withAmount: true,
      withIcon: true,
      withDesc: true,
      emojis: WISH_EMOJIS,
    });
  },

  onEditWish(e) {
    const w = Store.getWish(e.currentTarget.dataset.wishId);
    if (!w) return;
    this.openModal({
      mode: 'wish',
      title: '编辑心愿',
      id: w.id,
      name: w.name,
      amount: String(w.targetAmount),
      desc: w.description || '',
      icon: w.icon,
      amountLabel: '目标金额',
      withAmount: true,
      withIcon: true,
      withDesc: true,
      emojis: WISH_EMOJIS,
    });
  },

  onDeleteWish(e) {
    const id = e.currentTarget.dataset.wishId;
    const w = Store.getWish(id);
    wx.showModal({
      title: '删除心愿',
      content: `确定删除「${w ? w.name : ''}」？相关达成记录也会删除。`,
      confirmText: '删除',
      confirmColor: '#DC2626',
      success: (res) => {
        if (!res.confirm) return;
        Store.deleteWish(id);
        this.showToast('已删除');
        this.render();
      },
    });
  },

  // ==================== 奖品兑换设置 ====================

  onAddReward() {
    this.openModal({
      mode: 'reward',
      title: '添加奖品',
      name: '',
      amount: '5',
      desc: '',
      icon: '🎁',
      amountLabel: '兑换金额',
      withAmount: true,
      withIcon: true,
      withDesc: true,
      emojis: REWARD_EMOJIS,
    });
  },

  onEditReward(e) {
    const r = Store.getReward(e.currentTarget.dataset.rewardId);
    if (!r) return;
    this.openModal({
      mode: 'reward',
      title: '编辑奖品',
      id: r.id,
      name: r.name,
      amount: String(r.amount),
      desc: r.description || '',
      icon: r.icon,
      amountLabel: '兑换金额',
      withAmount: true,
      withIcon: true,
      withDesc: true,
      emojis: REWARD_EMOJIS,
    });
  },

  onDeleteReward(e) {
    const id = e.currentTarget.dataset.rewardId;
    const r = Store.getReward(id);
    wx.showModal({
      title: '删除奖品',
      content: `确定删除「${r ? r.name : ''}」？`,
      confirmText: '删除',
      confirmColor: '#DC2626',
      success: (res) => {
        if (!res.confirm) return;
        Store.deleteReward(id);
        this.showToast('已删除');
        this.render();
      },
    });
  },

  // ==================== 设置 ====================

  onEditBaseAmount() {
    this.openModal({
      mode: 'setting',
      title: '每日基础零花钱',
      name: '',
      amount: String(this.data.baseAmount),
      withAmount: true,
    });
  },

  onExport() {
    const json = JSON.stringify(Store.exportAll(), null, 2);
    wx.setClipboardData({
      data: json,
      success: () => this.showToast('数据已复制到剪贴板'),
    });
  },

  onImport() {
    wx.chooseMessageFile({
      count: 1,
      type: 'file',
      extension: ['json'],
      success: (res) => {
        const file = res.tempFiles && res.tempFiles[0];
        if (!file) return;
        wx.getFileSystemManager().readFile({
          filePath: file.path,
          encoding: 'utf8',
          success: (r) => {
            if (Store.importAll(r.data)) {
              this.showToast('导入成功');
              this.render();
            } else {
              this.showToast('导入失败，文件格式不对');
            }
          },
          fail: () => this.showToast('读取文件失败'),
        });
      },
    });
  },

  onClearCache() {
    wx.showModal({
      title: '清除全部缓存',
      content: '将删除所有成员、任务、记录、奖励数据，确定？',
      confirmText: '清除',
      confirmColor: '#DC2626',
      success: (res) => {
        if (!res.confirm) return;
        Store.clearAll();
        // 清空后重新进入新手引导（强制自建成员）
        wx.reLaunch({ url: '/pages/onboarding/index' });
      },
    });
  },

  // ==================== 保存弹窗 ====================

  onSaveModal() {
    const m = this.data.modal;
    if (m.mode === 'member') {
      if (!m.name.trim()) { this.showToast('请输入名字'); return; }
      if (m.id) {
        Store.updateMember(m.id, { name: m.name, avatar: m.icon, color: m.color });
        this.showToast('成员已更新');
      } else {
        const member = Store.addMember({ name: m.name, avatar: m.icon, color: m.color });
        Store.setSelectedMemberId(member.id);
        this.showToast(`已添加成员「${member.name}」`);
      }
    } else if (m.mode === 'task') {
      if (!m.name.trim()) { this.showToast('请输入任务名称'); return; }
      const amount = parseFloat(m.amount);
      if (isNaN(amount) || amount <= 0) { this.showToast('请输入有效金额'); return; }
      const finalAmount = m.type === 'penalty' ? -Math.abs(amount) : Math.abs(amount);
      if (m.id) {
        Store.updateTask(m.id, { name: m.name, icon: m.icon, amount: finalAmount, type: m.type });
        this.showToast('任务已更新');
      } else {
        Store.addTask({ name: m.name, icon: m.icon, amount: finalAmount, type: m.type });
        this.showToast('任务已添加');
      }
    } else if (m.mode === 'basic') {
      if (!m.name.trim()) { this.showToast('请输入任务名称'); return; }
      if (m.id) {
        Store.updateBasicTask(m.id, { name: m.name, icon: m.icon });
        this.showToast('任务已更新');
      } else {
        Store.addBasicTask({ name: m.name, icon: m.icon });
        this.showToast('任务已添加');
      }
    } else if (m.mode === 'setting') {
      const v = parseFloat(m.amount);
      Store.updateSettings({ weeklyBaseAmount: isNaN(v) || v <= 0 ? 2 : v });
      this.showToast('已更新');
    } else if (m.mode === 'wish') {
      if (!m.name.trim()) { this.showToast('请输入心愿名称'); return; }
      const target = parseFloat(m.amount);
      if (isNaN(target) || target <= 0) { this.showToast('请输入有效目标金额'); return; }
      if (m.id) {
        Store.updateWish(m.id, { name: m.name, icon: m.icon, targetAmount: target, description: m.desc });
        this.showToast('心愿已更新');
      } else {
        Store.addWish({ memberId: this.data.selectedMemberId, name: m.name, icon: m.icon, targetAmount: target, description: m.desc });
        this.showToast('心愿已添加');
      }
    } else if (m.mode === 'reward') {
      if (!m.name.trim()) { this.showToast('请输入奖品名称'); return; }
      const amount = parseFloat(m.amount);
      if (isNaN(amount) || amount <= 0) { this.showToast('请输入有效金额'); return; }
      if (m.id) {
        Store.updateReward(m.id, { name: m.name, icon: m.icon, amount, description: m.desc });
        this.showToast('奖品已更新');
      } else {
        Store.addReward({ name: m.name, icon: m.icon, amount, description: m.desc });
        this.showToast('奖品已添加');
      }
    }
    this.onCloseModal();
    this.refreshMemberBar();
    this.render();
  },

  // ==================== 改头像（view 按钮 + wx.chooseMedia）====================
  // 方案 A：改用 view 统一按钮宽度；自写 chooseMedia（相册/拍照）选图，
  // 不再依赖 open-type="chooseAvatar"（该能力需 button 元素，导致宽度不一致）
  onChooseAvatar() {
    const memberId = this.data.selectedMemberId;
    if (!memberId) return;
    wx.chooseMedia({
      count: 1,
      mediaType: ['image'],
      sourceType: ['album', 'camera'],
      sizeType: ['compressed'],
      success: (res) => {
        const tempPath = (res.tempFiles && res.tempFiles[0] && res.tempFiles[0].tempFilePath) || '';
        if (!tempPath) {
          this.showToast('未选择头像');
          return;
        }
        // 保存到本地文件系统（永久路径，避免临时路径过期）
        const fs = wx.getFileSystemManager();
        const savedPath = `${wx.env.USER_DATA_PATH}/avatar_${memberId}_${Date.now()}.jpg`;
        fs.saveFile({
          tempFilePath: tempPath,
          filePath: savedPath,
          success: () => {
            Store.updateMember(memberId, { avatarFile: savedPath });
            this.setData({ 'profile.avatarFile': savedPath });
            this.showToast('头像已更新');
            this.render();
            this.refreshMemberBar();
          },
          fail: () => {
            // 本地保存失败时直接用临时路径（本次会话有效）
            Store.updateMember(memberId, { avatarFile: tempPath });
            this.setData({ 'profile.avatarFile': tempPath });
            this.showToast('头像已更新');
            this.render();
            this.refreshMemberBar();
          },
        });
      },
      // 用户取消选择，无操作
      fail: () => {},
    });
  },

  // ==================== 改昵称 ====================
  onEditName() {
    const memberId = this.data.selectedMemberId;
    if (!memberId) return;
    this.setData({ editNameShow: true, editNameValue: this.data.profile.name || '' });
  },

  onCloseEditName() {
    this.setData({ editNameShow: false });
  },

  onEditNameInput(e) {
    this.setData({ editNameValue: e.detail.value });
  },

  onConfirmEditName() {
    const memberId = this.data.selectedMemberId;
    if (!memberId) return;
    const name = (this.data.editNameValue || '').trim();
    if (!name) { this.showToast('昵称不能为空'); return; }
    if (name.length > 12) { this.showToast('昵称最多 12 个字'); return; }
    Store.updateMember(memberId, { name });
    this.setData({ editNameShow: false });
    this.showToast('昵称已更新');
    this.render();
    this.refreshMemberBar();
  },

  // ==================== Toast ====================

  showToast(text) {
    this.setData({ toast: { show: true, text } });
    if (this._t) clearTimeout(this._t);
    this._t = setTimeout(() => this.setData({ 'toast.show': false }), 2200);
  },

  noop() {},
});

// 本周一日期（YYYY-MM-DD，周一为一周开始）
function weekStartStr() {
  const now = new Date();
  const day = now.getDay() || 7; // 周日=7
  const mon = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (day - 1));
  const p = n => String(n).padStart(2, '0');
  return `${mon.getFullYear()}-${p(mon.getMonth() + 1)}-${p(mon.getDate())}`;
}

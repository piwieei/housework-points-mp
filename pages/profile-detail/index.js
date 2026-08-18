const Store = require('../../utils/store.js');

const TASK_EMOJIS = ['🧹', '🍽️', '🚿', '👕', '🍳', '🛏️', '🗑️', '🪟', '🌿', '🐶', '📦', '🧽', '🪣', '🧺', '🔧', '🚗', '📚', '🧑‍🍳', '💧', '🪞'];
const PENALTY_EMOJIS = ['🤐', '🚽', '✏️', '😤', '🧸', '⏰', '🙀', '📢', '😡', '👊', '💢', '📱', '🖥️', '🎮', '🍬', '💤'];
const BASIC_EMOJIS = ['✅', '🌙', '🧸', '🧦', '🍽️', '🪥', '📚', '🚿', '👕', '🛏️', '💧', '🪞'];
const WISH_EMOJIS = ['🌟', '🧱', '🎡', '📚', '🚲', '🎮', '🧸', '🏖️', '✈️', '🎨', '🎸', '⚽', '🏊', '🎢', '🎂', '🎁', '📱', '💻'];
const REWARD_EMOJIS = ['🎁', '🎬', '🎮', '🍦', '💰', '📱', '🎯', '🍕', '🎠', '🛍️', '🎪', '⭐', '🏆', '🍫', '🎈', '🎟️', '📺', '🧸'];

// type → 导航栏标题
const TYPE_TITLE = {
  members: '成员管理',
  tasks: '任务管理',
  basic: '基础零花钱任务',
  rewards: '奖励设置',
  settings: '设置',
  feedback: '用户反馈',
};

Page({
  data: {
    type: 'members',
    title: '成员管理',
    members: [],
    tasks: [],
    basicTasks: [],
    wishes: [],
    rewards: [],
    currentMember: null,
    otherMembers: [],
    baseAmount: 2,
    // 任务管理（固定搜索/侧栏 + 右侧滚动联动）
    searchKeyword: '',
    activeCat: '赚钱',
    earnTasks: [],
    penaltyTasks: [],
    searchResults: [],
    scrollIntoId: '',
    selectedMemberId: '',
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
  },

  onLoad(options) {
    const type = options.type || 'members';
    this.setData({
      type,
      title: TYPE_TITLE[type] || '详情',
      selectedMemberId: Store.getSelectedMemberId(),
    });
    wx.setNavigationBarTitle({ title: this.data.title });
    this.render();
  },

  render() {
    const type = this.data.type;
    const memberId = this.data.selectedMemberId;
    if (type === 'members') {
      this.setData({
        members: Store.getMembers().map(m => {
          const earned = Store.getMemberEarned(m.id);
          return {
            id: m.id,
            avatar: m.avatar,
            name: m.name,
            color: m.color,
            balance: Store.getMemberBalance(m.id).toFixed(1),
            levelBadge: earned >= 100 ? '家务小帮手' : '家务萌新',
            role: getMemberRole(m.name).text,
            roleCls: getMemberRole(m.name).cls,
          };
        }),
      });
    } else if (type === 'tasks') {
      const kw = (this.data.searchKeyword || '').trim();
      const all = Store.getTasks().map(t => ({
        id: t.id, icon: t.icon, name: t.name,
        amount: t.amount, absAmount: Math.abs(t.amount).toFixed(1),
        type: t.type || 'earn',
      }));
      if (kw) {
        this.setData({ searchResults: all.filter(t => t.name.includes(kw)) });
      } else {
        this.setData({
          earnTasks: all.filter(t => t.type !== 'penalty'),
          penaltyTasks: all.filter(t => t.type === 'penalty'),
        });
      }
      // 渲染完成后重新测量赚钱段高度（用于滚动联动）
      setTimeout(() => this._measureSections(), 120);
    } else if (type === 'basic') {
      this.setData({
        basicTasks: Store.getBasicTasks().map(t => ({ id: t.id, icon: t.icon, name: t.name })),
      });
    } else if (type === 'rewards') {
      this.setData({
        wishes: Store.getWishesByMember(memberId).map(w => ({
          id: w.id, icon: w.icon, name: w.name,
          targetAmount: (w.targetAmount || 0).toFixed(1),
        })),
        rewards: Store.getRewards().map(r => ({
          id: r.id, icon: r.icon, name: r.name,
          amount: (r.amount || 0).toFixed(1),
        })),
      });
    } else if (type === 'settings') {
      this.setData({ baseAmount: Store.getSettings().weeklyBaseAmount });
    }
  },

  // ============ 模态框 ============

  openModal(cfg) {
    this.setData({ modal: { show: true, id: '', name: '', amount: '', type: 'earn', icon: '', desc: '', amountLabel: '金额', emojis: [], colors: [], withAmount: false, withType: false, withIcon: false, withColor: false, withDesc: false, ...cfg } });
  },

  onCloseModal() { this.setData({ 'modal.show': false }); },

  onModalName(e) { this.setData({ 'modal.name': e.detail.value }); },
  onModalAmount(e) { this.setData({ 'modal.amount': e.detail.value }); },
  onModalType(e) { this.setData({ 'modal.type': e.currentTarget.dataset.type }); },
  onModalIcon(e) { this.setData({ 'modal.icon': e.currentTarget.dataset.icon }); },
  onModalColor(e) { this.setData({ 'modal.color': e.currentTarget.dataset.color }); },
  onModalDesc(e) { this.setData({ 'modal.desc': e.detail.value }); },

  // ============ 成员 ============

  onAddMember() {
    this.openModal({
      mode: 'member',
      title: '添加成员',
      name: '',
      icon: '🧒',
      color: '#FF8B94',
      withIcon: true,
      withColor: true,
      emojis: this.data.memberEmojis,
      colors: this.data.memberColors,
    });
  },

  onEditMember(e) {
    const m = Store.getMember(e.currentTarget.dataset.id);
    if (!m) return;
    this.openModal({
      mode: 'member',
      title: '编辑成员',
      id: m.id,
      name: m.name,
      icon: m.avatar,
      color: m.color,
      withIcon: true,
      withColor: true,
      emojis: this.data.memberEmojis,
      colors: this.data.memberColors,
    });
  },

  onDeleteMember(e) {
    const id = e.currentTarget.dataset.id;
    const m = Store.getMember(id);
    wx.showModal({
      title: '删除成员',
      content: `确定删除「${m ? m.name : ''}」？其所有记录也会删除。`,
      confirmText: '删除', confirmColor: '#DC2626',
      success: (res) => {
        if (!res.confirm) return;
        Store.deleteMember(id);
        const members = Store.getMembers();
        if (members.length > 0) Store.setSelectedMemberId(members[0].id);
        else Store.setSelectedMemberId('');
        this.showToast('已删除');
        this.render();
      },
    });
  },

  // ============ 任务（赚钱/扣款） ============

  // ============ 任务管理（搜索 + 分类联动 + 打卡） ============

  onSearchKeyword(e) {
    this.setData({ searchKeyword: e.detail.value });
    this.render();
  },

  onClearSearch() {
    this.setData({ searchKeyword: '' });
    this.render();
  },

  // 点击左侧分类 → 右侧平滑滚动到对应分段
  onSelectCategory(e) {
    const cat = e.currentTarget.dataset.cat;
    this.setData({ activeCat: cat });
    const id = cat === '罚钱' ? 'cat-penalty' : 'cat-earn';
    this.setData({ scrollIntoId: '' });
    setTimeout(() => this.setData({ scrollIntoId: id }), 60);
  },

  // 右侧滚动 → 联动点亮左侧
  onTaskScroll(e) {
    const top = e.detail.scrollTop;
    if (this._earnH === undefined) return;
    const target = top >= this._earnH - 5 ? '罚钱' : '赚钱';
    if (target !== this.data.activeCat) {
      this.setData({ activeCat: target });
    }
  },

  // 测量赚钱段高度（用于滚动联动判断）
  _measureSections() {
    wx.createSelectorQuery()
      .in(this)
      .select('#cat-earn')
      .boundingClientRect(rect => {
        if (rect && rect.height > 0) this._earnH = rect.height;
      })
      .exec();
  },

  // 打卡 ✅：为当前选中成员记录一次任务
  onCheckinTask(e) {
    const taskId = e.currentTarget.dataset.id;
    const memberId = this.data.selectedMemberId;
    if (!memberId) {
      this.showToast('请先在首页选择成员');
      return;
    }
    Store.addRecord({ memberId, taskId });
    const t = Store.getTask(taskId);
    const sign = t.amount >= 0 ? '+' : '-';
    this.showToast(`已打卡 ${sign}¥${Math.abs(t.amount).toFixed(1)} 分`);
  },

  onAddTask() {
    this.openModal({
      mode: 'task',
      title: '新增自定义家务',
      name: '',
      amount: '1',
      type: 'earn',
      icon: '🧹',
      withAmount: true,
      withType: true,
      withIcon: true,
      emojis: TASK_EMOJIS.concat(PENALTY_EMOJIS),
    });
  },

  onEditTask(e) {
    const t = Store.getTask(e.currentTarget.dataset.id);
    if (!t) return;
    this.openModal({
      mode: 'task',
      title: '编辑任务',
      id: t.id,
      name: t.name,
      amount: String(Math.abs(t.amount)),
      type: t.type,
      icon: t.icon,
      withAmount: true,
      withType: true,
      withIcon: true,
      emojis: TASK_EMOJIS.concat(PENALTY_EMOJIS),
    });
  },

  onDeleteTask(e) {
    const id = e.currentTarget.dataset.id;
    wx.showModal({
      title: '删除任务',
      content: '确定删除这个任务？相关记录也会删除。',
      confirmText: '删除', confirmColor: '#DC2626',
      success: (res) => {
        if (!res.confirm) return;
        Store.deleteTask(id);
        this.showToast('已删除');
        this.render();
      },
    });
  },

  // ============ 基础任务 ============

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
      confirmText: '删除', confirmColor: '#DC2626',
      success: (res) => {
        if (!res.confirm) return;
        Store.deleteBasicTask(id);
        this.showToast('已删除');
        this.render();
      },
    });
  },

  // ============ 心愿 ============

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
      confirmText: '删除', confirmColor: '#DC2626',
      success: (res) => {
        if (!res.confirm) return;
        Store.deleteWish(id);
        this.showToast('已删除');
        this.render();
      },
    });
  },

  // ============ 奖品 ============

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
      confirmText: '删除', confirmColor: '#DC2626',
      success: (res) => {
        if (!res.confirm) return;
        Store.deleteReward(id);
        this.showToast('已删除');
        this.render();
      },
    });
  },

  // ============ 设置 ============

  onEditBaseAmount() {
    this.openModal({
      mode: 'setting',
      title: '每日基础零花钱',
      name: '',
      amount: String(this.data.baseAmount),
      withAmount: true,
    });
  },

  onExport() { /* 保留——从 profile 复用 */ this.showToast('请在主页使用导出'); },
  onImport() { this.showToast('请在主页使用导入'); },
  onClearCache() {
    wx.showModal({
      title: '清除全部缓存',
      content: '将删除所有成员、任务、记录、奖励数据，确定？',
      confirmText: '清除', confirmColor: '#DC2626',
      success: (res) => {
        if (!res.confirm) return;
        Store.clearAll();
        wx.reLaunch({ url: '/pages/onboarding/index' });
      },
    });
  },

  // ============ 保存（按 modal.mode 分发） ============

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
      // category 按类型映射（保留老数据结构兼容）
      const payload = {
        name: m.name,
        icon: m.icon,
        amount: finalAmount,
        type: m.type,
        category: m.type === 'penalty' ? '坏习惯' : '日常清洁',
      };
      if (m.id) {
        Store.updateTask(m.id, payload);
        this.showToast('任务已更新');
      } else {
        Store.addTask(payload);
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
    } else if (m.mode === 'setting') {
      const v = parseFloat(m.amount);
      Store.updateSettings({ weeklyBaseAmount: isNaN(v) || v <= 0 ? 2 : v });
      this.showToast('已更新');
    }
    this.onCloseModal();
    this.render();
  },

  showToast(text) {
    this.setData({ toast: { show: true, text } });
    if (this._t) clearTimeout(this._t);
    this._t = setTimeout(() => this.setData({ 'toast.show': false }), 2200);
  },

  noop() {},
});

// 成员身份标签（根据名字关键字）
function getMemberRole(name) {
  if (/宝贝|小宝|宝宝|小宝|娃|仔|崽/.test(name)) return { text: '宝贝', cls: 'role-baby' };
  if (/爷爷|奶奶|姥爷|姥姥|外公|外婆/.test(name)) return { text: '长辈', cls: 'role-elder' };
  return { text: '家人', cls: 'role-family' };
}
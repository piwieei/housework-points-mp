const Store = require('../../utils/store.js');
const { TASK_TEMPLATES, EARN_CATEGORIES, PENALTY_CATEGORY } = require('../../utils/task-templates.js');

const TASK_EMOJIS = ['🧹', '🍽️', '🚿', '👕', '🍳', '🛏️', '🗑️', '🪟', '🌿', '🐶', '📦', '🧽', '🪣', '🧺', '🔧', '🚗', '📚', '🧑‍🍳', '💧', '🪞'];
const PENALTY_EMOJIS = ['🤐', '🚽', '✏️', '😤', '🧸', '⏰', '🙀', '📢', '😡', '👊', '💢', '📱', '🖥️', '🎮', '🍬', '💤'];
const BASIC_EMOJIS = ['✅', '🌙', '🧸', '🧦', '🍽️', '🪥', '📚', '🚿', '👕', '🛏️', '💧', '🪞'];
// WISH_EMOJIS / REWARD_EMOJIS 已迁移到 components/wish-modal 内部（两页共用）

// type → 导航栏标题
const TYPE_TITLE = {
  members: '成员管理',
  tasks: '日常任务设置',
  basic: '基础零花钱设置',
  rewards: '兑换奖励设置',
  feedback: '用户反馈',
  maintenance: '系统维护',
};

Page({
  data: {
    type: 'members',
    title: '成员管理',
    members: [],
    tasks: [],
    wishes: [],
    rewards: [],
    currentMember: null,
    otherMembers: [],
    // 每日基础零花钱（统一金额，完成全部必做任务后领取）
    dailyBaseAmount: '3',
    // 任务管理（固定搜索/侧栏 + 右侧滚动联动）
    searchKeyword: '',
    activeCat: '赚钱',
    earnTasks: [],
    penaltyTasks: [],
    searchResults: [],
    scrollIntoId: '',
    // 任务模板库
    tplShow: false,
    tplGroups: [],
    tplSelectedCount: 0,
    // 奖励设置（心愿/奖品两栏，复用任务管理布局）
    wishList: [],
    prizeList: [],
    basicDisplay: [],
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
    memberModalShow: false,
    memberModalEditId: '',
    // wish-modal 弹窗控制（替换原通用 modal 的 wish/reward 模式）
    wishModal: { show: false, mode: 'wish', editId: '' },
    // 用户反馈
    feedbackContent: '',
    feedbackList: [],
    feedbackListShow: false,
    // 我的反馈列表弹窗内的来源/降级提示（正常拉云端时为空串）
    feedbackSourceHint: '',
    // 家长模式：敏感操作守卫弹窗
    pwdModalShow: false,
    pwdModalTitle: '家长验证',
  },

  onLoad(options) {
    const type = options.type || 'members';
    // 奖励设置默认选中"心愿"分类（与任务管理共用 activeCat）
    const initCat = type === 'rewards' ? '心愿' : '赚钱';
    this.setData({
      type,
      title: TYPE_TITLE[type] || '详情',
      activeCat: initCat,
      searchKeyword: '',
      selectedMemberId: Store.getSelectedMemberId(),
    });
    wx.setNavigationBarTitle({ title: this.data.title });
    this.render();
    // 从首页「作者回复了你的反馈」横幅跳入：自动打开我的反馈弹窗
    if (options.openFeedback === '1' && type === 'feedback') {
      setTimeout(() => this.onShowMyFeedbacks(), 60);
    }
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
            avatarFile: m.avatarFile || '',
            name: m.name,
            color: m.color,
            balance: Store.getMemberBalance(m.id).toFixed(1),
            levelBadge: earned >= 100 ? '家务小帮手' : '家务萌新',
            role: getMemberRole(m).text,
            roleCls: getMemberRole(m).cls,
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
      const kw = (this.data.searchKeyword || '').trim();
      const tasks = Store.getBasicTasks();
      // 必做任务 = 纯清单，本身不标注金额
      // 特殊项「💵 每日基础零花钱」是系统保留字段（顶部统一金额），
      // 历史版本可能残留一条同名任务在基础任务里，渲染时统一过滤掉，避免与顶部卡片功能重复
      const all = tasks
        .filter(t => !(t.name === '每日基础零花钱' && t.icon === '💵'))
        .map(t => ({ id: t.id, icon: t.icon, name: t.name }));
      this.setData({
        basicDisplay: kw ? all.filter(t => t.name.includes(kw)) : all,
        dailyBaseAmount: Store.fmt(Store.getDailyBaseAmount()),
      });
    } else if (type === 'rewards') {
      const kw = (this.data.searchKeyword || '').trim();
      // 已达成并领取的心愿不再显示（与 rewards 页口径一致）
      const achievedIds = new Set(Store.getWishAchievementsByMember(memberId).map(a => a.wishId));
      const wishList = Store.getWishesByMember(memberId)
        .filter(w => !achievedIds.has(w.id))
        .map(w => ({
          id: w.id, icon: w.icon, name: w.name,
          targetAmount: (w.targetAmount || 0).toFixed(1),
        }));
      const prizeList = Store.getRewards().map(r => ({
        id: r.id, icon: r.icon, name: r.name,
        amount: (r.amount || 0).toFixed(1),
      }));
      if (kw) {
        const searchResults = [
          ...wishList.filter(w => w.name.includes(kw)).map(w => ({ ...w, kind: 'wish', metaText: `目标 ¥${w.targetAmount}` })),
          ...prizeList.filter(p => p.name.includes(kw)).map(p => ({ ...p, kind: 'reward', metaText: `兑换 ¥${p.amount}` })),
        ];
        this.setData({ searchResults });
      } else {
        this.setData({ wishList, prizeList });
      }
      setTimeout(() => this._measureRewardSections(), 120);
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
    this.render();
  },

  onDeleteMember(e) {
    const id = e.currentTarget.dataset.id;
    // 至少保留一位家庭成员：删光成员会让 isEmpty() 判据失效（任务/必做项仍在），
    // 冷启动不会回流引导页，且引导页没有 UI 入口，用户会被卡在无成员状态
    if (Store.getMembers().length <= 1) {
      wx.showModal({
        title: '无法删除',
        content: '至少需要保留一位家庭成员。可以先添加新成员，再删除当前成员。',
        showCancel: false,
        confirmText: '知道了',
      });
      return;
    }
    const m = Store.getMember(id);
    wx.showModal({
      title: '删除成员',
      content: `确定删除「${m ? m.name : ''}」？其所有记录也会删除。`,
      confirmText: '删除', confirmColor: '#DC2626',
      success: (res) => {
        if (!res.confirm) return;
        this.guardSensitive(() => {
          Store.deleteMember(id);
          const members = Store.getMembers();
          if (members.length > 0) Store.setSelectedMemberId(members[0].id);
          else Store.setSelectedMemberId('');
          this.showToast('已删除');
          this.render();
        });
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

  // ==================== 任务模板库（一键批量导入） ====================

  onOpenTemplates() {
    this.setData({
      tplShow: true,
      tplGroups: this._buildTplGroups([]),
      tplSelectedCount: 0,
    });
  },

  onCloseTemplates() {
    this.setData({ tplShow: false, tplGroups: [], tplSelectedCount: 0 });
  },

  // 构建分组数据：disabled = 已有同名任务（避免重复添加）
  _buildTplGroups(selectedNames) {
    const selected = selectedNames || [];
    const existing = Store.getTasks().map(t => (t.name || '').trim());
    return EARN_CATEGORIES.concat([PENALTY_CATEGORY])
      .map(cat => ({
        cat,
        title: cat === PENALTY_CATEGORY ? `🔴 ${cat}（扣款）` : cat,
        items: TASK_TEMPLATES
          .filter(t => t.category === cat)
          .map(t => ({
            name: t.name,
            icon: t.icon,
            amount: t.amount,
            absAmount: Math.abs(t.amount).toFixed(1),
            checked: selected.indexOf(t.name) !== -1,
            disabled: existing.indexOf(t.name) !== -1,
          })),
      }))
      .filter(g => g.items.length > 0);
  },

  onToggleTemplate(e) {
    const name = e.currentTarget.dataset.name;
    const groups = this.data.tplGroups.map(g => ({
      ...g,
      items: g.items.map(it => {
        if (it.name !== name || it.disabled) return it;
        return { ...it, checked: !it.checked };
      }),
    }));
    let count = 0;
    groups.forEach(g => g.items.forEach(it => { if (it.checked) count++; }));
    this.setData({ tplGroups: groups, tplSelectedCount: count });
  },

  onConfirmTemplates() {
    // 一个模板都没勾时给提示，避免按钮「点了没反应」
    if (this.data.tplSelectedCount === 0) {
      this.showToast('请先选择要导入的模板');
      return;
    }
    const pickedNames = [];
    this.data.tplGroups.forEach(g => g.items.forEach(it => { if (it.checked) pickedNames.push(it.name); }));
    const payload = TASK_TEMPLATES.filter(t => pickedNames.indexOf(t.name) !== -1);

    const res = Store.addTasksFromTemplates(payload);
    this.setData({ tplShow: false, tplGroups: [], tplSelectedCount: 0 });
    this.render();
    if (res.added > 0) {
      this.showToast(res.skipped > 0
        ? `已添加 ${res.added} 项，跳过重复 ${res.skipped} 项`
        : `已添加 ${res.added} 项`);
    } else {
      this.showToast('所选模板均已在列表中');
    }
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
      content: '确定删除这个任务？历史打卡记录为快照将保留，已入账余额不受影响。',
      confirmText: '删除', confirmColor: '#DC2626',
      success: (res) => {
        if (!res.confirm) return;
        this.guardSensitive(() => {
          Store.deleteTask(id);
          this.showToast('已删除');
          this.render();
        });
      },
    });
  },

  // ============ 基础任务（搜索 + 编辑 + 删除 + 新增） ============

  // 顶部卡片：一键调整每日基础零花钱（统一金额，与各项必做任务金额无关）
  onEditDailyTotal() {
    this.openModal({
      mode: 'dailyBase',
      title: '调整每日基础零花钱',
      amount: Store.fmt(Store.getDailyBaseAmount()),
      // 顶部调整不需名字/图标字段
      withName: false,
      withAmount: true,
      amountLabel: '每日金额（完成全部必做任务后统一领取）',
    });
  },

  onBasicSearch(e) {
    this.setData({ searchKeyword: e.detail.value });
    this.render();
  },

  onBasicClearSearch() {
    this.setData({ searchKeyword: '' });
    this.render();
  },

  onAddBasicTask() {
    this.openModal({
      mode: 'basic',
      title: '添加必做任务',
      name: '',
      icon: '✅',
      withIcon: true,
      emojis: BASIC_EMOJIS,
    });
  },

  onEditBasicTask(e) {
    const t = Store.getBasicTask(e.currentTarget.dataset.id);
    if (!t) return;
    this.openModal({
      mode: 'basic',
      title: '编辑必做任务',
      id: t.id,
      name: t.name,
      icon: t.icon,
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
        this.guardSensitive(() => {
          Store.deleteBasicTask(id);
          this.showToast('已删除');
          this.render();
        });
      },
    });
  },

  // ============ 奖励设置（搜索 + 心愿/奖品两栏联动） ============

  onRewardSearch(e) {
    this.setData({ searchKeyword: e.detail.value });
    this.render();
  },

  onRewardClearSearch() {
    this.setData({ searchKeyword: '' });
    this.render();
  },

  // 点击左侧分类 → 右侧平滑滚动到对应分段
  onSelectRewardCat(e) {
    const cat = e.currentTarget.dataset.cat;
    this.setData({ activeCat: cat });
    const id = cat === '奖品' ? 'cat-prize' : 'cat-wish';
    this.setData({ scrollIntoId: '' });
    setTimeout(() => this.setData({ scrollIntoId: id }), 60);
  },

  // 右侧滚动 → 联动点亮左侧
  onRewardScroll(e) {
    const top = e.detail.scrollTop;
    if (this._wishH === undefined) return;
    const target = top >= this._wishH - 5 ? '奖品' : '心愿';
    if (target !== this.data.activeCat) {
      this.setData({ activeCat: target });
    }
  },

  // 测量心愿段高度（用于滚动联动判断）
  _measureRewardSections() {
    wx.createSelectorQuery()
      .in(this)
      .select('#cat-wish')
      .boundingClientRect(rect => {
        if (rect && rect.height > 0) this._wishH = rect.height;
      })
      .exec();
  },

  // 搜索结果行编辑：按 kind 分发
  onEditSearchItem(e) {
    const id = e.currentTarget.dataset.wishId;
    const found = this.data.searchResults.find(x => x.id === id);
    if (!found) return;
    if (found.kind === 'reward') {
      this.onEditReward({ currentTarget: { dataset: { rewardId: id } } });
    } else {
      this.onEditWish({ currentTarget: { dataset: { wishId: id } } });
    }
  },

  // 搜索结果行删除：按 kind 分发
  onDeleteSearchItem(e) {
    const id = e.currentTarget.dataset.wishId;
    const found = this.data.searchResults.find(x => x.id === id);
    if (!found) return;
    if (found.kind === 'reward') {
      this.onDeleteReward({ currentTarget: { dataset: { rewardId: id } } });
    } else {
      this.onDeleteWish({ currentTarget: { dataset: { wishId: id } } });
    }
  },

  // ============ 心愿 ============
  // 心愿/奖品增删改影响经济闭环（金额可被改成 0.1 钻空子），需家长验证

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
      confirmText: '删除', confirmColor: '#DC2626',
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

  // ============ 奖品 ============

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
      title: '删除奖品',
      content: `确定删除「${r ? r.name : ''}」？`,
      confirmText: '删除', confirmColor: '#DC2626',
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

  // wish-modal 公共组件事件
  onWishModalClose() {
    this.setData({ 'wishModal.show': false });
  },
  onWishModalSaved() {
    this.setData({ 'wishModal.show': false });
    this.render();
  },

  // ============ 保存（按 modal.mode 分发） ============
  // 改规则类操作（任务/基础任务/金额设置）需家长验证；member 兼容保留（实际走 member-modal）

  onSaveModal() {
    const m = this.data.modal;
    // 提前校验，避免无效输入也弹密码
    if (m.mode === 'member') {
      if (!m.name.trim()) { this.showToast('请输入名字'); return; }
    } else if (m.mode === 'task') {
      if (!m.name.trim()) { this.showToast('请输入任务名称'); return; }
      const amount = parseFloat(m.amount);
      if (isNaN(amount) || amount <= 0) { this.showToast('请输入有效金额'); return; }
    } else if (m.mode === 'basic') {
      if (!m.name.trim()) { this.showToast('请输入任务名称'); return; }
    } else if (m.mode === 'dailyBase') {
      const amount = parseFloat(m.amount);
      if (isNaN(amount) || amount <= 0) { this.showToast('请输入有效金额'); return; }
    }
    this.guardSensitive(() => this._doSaveModal());
  },

  _doSaveModal() {
    const m = this.data.modal;
    if (m.mode === 'member') {
      if (m.id) {
        Store.updateMember(m.id, { name: m.name, avatar: m.icon, color: m.color });
        this.showToast('成员已更新');
      } else {
        const member = Store.addMember({ name: m.name, avatar: m.icon, color: m.color });
        Store.setSelectedMemberId(member.id);
        this.showToast(`已添加成员「${member.name}」`);
      }
    } else if (m.mode === 'task') {
      const amount = parseFloat(m.amount);
      const finalAmount = m.type === 'penalty' ? -Math.abs(amount) : Math.abs(amount);
      // category：编辑时保留原分类（模板库导入的任务各自带分类，如"洗碗"=厨房餐饮），
      // 仅新增、或用户把类型从赚改扣（反之亦然）时才回落到该类型的默认分类
      const old = m.id ? Store.getTask(m.id) : null;
      // 旧数据可能没有 type 字段（视为 earn），避免误判为"类型变更"而重置分类
      const oldType = (old && old.type) || 'earn';
      const typeChanged = !!old && oldType !== m.type;
      const defaultCategory = m.type === 'penalty' ? '坏习惯' : '日常清洁';
      const payload = {
        name: m.name,
        icon: m.icon,
        amount: finalAmount,
        type: m.type,
        category: (!old || typeChanged) ? defaultCategory : (old.category || defaultCategory),
      };
      if (m.id) {
        Store.updateTask(m.id, payload);
        this.showToast('任务已更新');
      } else {
        Store.addTask(payload);
        this.showToast('任务已添加');
      }
    } else if (m.mode === 'basic') {
      const payload = { name: m.name, icon: m.icon };
      if (m.id) {
        Store.updateBasicTask(m.id, payload);
        this.showToast('任务已更新');
      } else {
        Store.addBasicTask(payload);
        this.showToast('任务已添加');
      }
    } else if (m.mode === 'dailyBase') {
      Store.setDailyBaseAmount(parseFloat(m.amount));
      this.showToast('已更新每日金额');
    } else if (m.mode === 'wish' || m.mode === 'reward') {
      // wish/reward 已迁移到 wish-modal 公共组件，不再走通用 modal（兼容历史调用）
    }
    this.onCloseModal();
    this.render();
  },

  // ==================== 用户反馈 ====================

  onFeedbackInput(e) {
    this.setData({ feedbackContent: e.detail.value });
  },

  // 提交反馈：本地留档（我的反馈）+ 云函数写入作者云端收集箱（未开通/失败不影响本地）
  onSubmitFeedback() {
    const content = (this.data.feedbackContent || '').trim();
    if (!content) {
      this.showToast('请先输入反馈内容');
      return;
    }
    // 1) 本地留档（历史可查，任何情况下都保存）
    Store.addFeedback({ content });
    this.setData({ feedbackContent: '' });

    // 2) 云端收集（可选能力，失败静默降级为仅本地）
    if (!wx.cloud) {
      this.showToast('反馈已保存（云服务未开启，作者可能收不到）');
      return;
    }
    wx.showLoading({ title: '发送中…', mask: true });
    wx.cloud.callFunction({
      name: 'collectFeedback',
      data: { content },
    }).then(res => {
      wx.hideLoading();
      const r = (res && res.result) || {};
      this.showToast(r.ok ? '反馈已送达，感谢！❤️' : `已存本地，上传失败：${r.msg || '未知错误'}`);
    }).catch(err => {
      wx.hideLoading();
      console.error('collectFeedback 调用失败', err);
      const detail = (err && err.errMsg) || '';
      const hint = detail.indexOf('FunctionName') >= 0 || detail.indexOf('not found') >= 0
        ? '收集功能未部署'
        : '云服务不可用';
      this.showToast(`已存本地，${hint}，未能上传`);
    });
  },

  // 我的反馈列表：优先拉云端（含作者回复），云端不可用时降级显示本地历史
  onShowMyFeedbacks() {
    // 云端查询前先把弹窗打开，避免加载时空白
    this.setData({ feedbackListShow: true });
    if (!wx.cloud) {
      this._showLocalFeedbacks('（云服务未开启，仅显示本机历史，作者回复不可见）');
      return;
    }
    wx.showLoading({ title: '加载中…' });
    wx.cloud.callFunction({ name: 'getMyFeedbacks' }).then(res => {
      wx.hideLoading();
      const r = (res && res.result) || {};
      if (r.ok) {
        const list = (r.list || []).map(f => ({
          id: f.id,
          content: f.content,
          dateText: this._formatDate(f.createdAt),
          reply: f.reply || '',
          hasReply: !!(f.reply && String(f.reply).trim()),
          replyDateText: this._fmtReplyTime(f.replyTime),
        }));
        this.setData({ feedbackList: list, feedbackSourceHint: '' });
        // 已展示过的回复标记为已读，首页横幅随之消失
        const repliedKeys = (r.list || [])
          .filter(f => f && f.reply && String(f.reply).trim())
          .map(f => Store.feedbackReplyKey(f));
        if (repliedKeys.length > 0) Store.markFeedbacksSeen(repliedKeys);
        Store.setFeedbackNotice(0);
      } else {
        this._showLocalFeedbacks(`（云端查询失败：${r.msg || '未知错误'}，已显示本机历史）`);
      }
    }).catch(err => {
      wx.hideLoading();
      console.error('getMyFeedbacks 调用失败', err);
      this._showLocalFeedbacks('（云服务不可用，已显示本机历史）');
    });
  },

  // 降级：显示本地历史反馈（无云端回复）
  _showLocalFeedbacks(hint) {
    const list = Store.getFeedbacks()
      .slice()
      .reverse()
      .map(f => ({
        id: f.id,
        content: f.content,
        dateText: this._formatDate(f.createdAt),
        reply: '',
        hasReply: false,
        replyDateText: '',
      }));
    this.setData({ feedbackList: list, feedbackSourceHint: hint });
  },

  onCloseFeedbackList() {
    this.setData({ feedbackListShow: false });
  },

  // ==================== 系统维护 ====================

  // 清除所有记录：删流水/兑换/心愿达成/成就/连击，保留成员与配置（确认 → 家长守卫 → 执行）
  onClearAllRecords() {
    wx.showModal({
      title: '清除所有记录',
      content: '将删除全部打卡与收支记录、兑换记录、心愿达成记录、成就解锁与连续打卡。\n\n成员与任务/奖励配置保留，各成员余额将归零。此操作不可恢复，确定继续吗？',
      confirmText: '清除',
      confirmColor: '#DC2626',
      cancelText: '取消',
      success: (res) => {
        if (!res.confirm) return;
        this.guardSensitive(() => {
          Store.clearAllRecords();
          this.showToast('已清除全部记录');
          setTimeout(() => wx.navigateBack(), 900);
        });
      },
    });
  },

  // 重置系统：清空全部数据并回到首次引导（确认 → 家长守卫 → 执行）
  onResetSystem() {
    wx.showModal({
      title: '重置系统',
      content: '将清空本机全部数据（成员、任务、奖励、记录、设置、家长密码等），并回到首次使用引导重新设置。\n\n此操作不可恢复，确定继续吗？',
      confirmText: '重置',
      confirmColor: '#DC2626',
      cancelText: '取消',
      success: (res) => {
        if (!res.confirm) return;
        this.guardSensitive(() => {
          Store.clearAll();
          wx.reLaunch({ url: '/pages/onboarding/index' });
        });
      },
    });
  },

  _formatDate(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    const p = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
  },

  // 作者回复时间：控制台手填 "YYYY-MM-DD HH:mm"（无时区，直接展示）或标准时间（带 Z/±HH:mm，转本地展示）
  _fmtReplyTime(t) {
    if (!t) return '';
    const s = String(t);
    // 带时区标记（UTC Z 或 ±HH:mm）→ Date 解析后转本地时区
    if (/[zZ]$/.test(s) || /[+-]\d{2}:\d{2}$/.test(s)) {
      return this._formatDate(s);
    }
    // 作者手填的本地时间（无时区信息）→ 原样展示
    if (/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}/.test(s)) return s.replace('T', ' ').slice(0, 16);
    return this._formatDate(s);
  },

  showToast(text) {
    this.setData({ toast: { show: true, text } });
    if (this._t) clearTimeout(this._t);
    this._t = setTimeout(() => this.setData({ 'toast.show': false }), 2200);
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

  noop() {},
});

// 成员身份标签（按名字关键字推断，纯展示用）
function getMemberRole(m) {
  const name = (m && m.name) || '';
  if (/宝贝|小宝|宝宝|娃|仔|崽/.test(name)) return { text: '宝贝', cls: 'role-baby' };
  if (/爷爷|奶奶|姥爷|姥姥|外公|外婆/.test(name)) return { text: '长辈', cls: 'role-elder' };
  return { text: '家人', cls: 'role-family' };
}
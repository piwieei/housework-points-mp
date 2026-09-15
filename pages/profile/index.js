const Store = require('../../utils/store.js');
const Privacy = require('../../utils/privacy.js');

Page({
  // 分享：转发家庭群 / 朋友圈
  onShareAppMessage() {
    return {
      title: '家务打卡小达人｜做家务赚零花钱',
      path: '/pages/home/index?from=share',
    };
  },
  onShareTimeline() {
    return {
      title: '家务打卡小达人｜做家务赚零花钱',
    };
  },

  data: {
    members: [],
    selectedMemberId: '',
    // 个人资料卡 + 三栏数据
    profile: { avatar: '👤', avatarFile: '', name: '', color: '#F3F4F6', balance: '0', levelBadge: '家务萌新', levelProgress: 0, levelText: '' },
    // 改昵称弹窗
    editNameShow: false,
    editNameValue: '',
    stats: { weekCheckin: 0, streak: 0, rank: '--' },
    toast: { show: false, text: '' },
    memberModalShow: false,
    memberModalEditId: '',
    // 家长模式：菜单状态 + 密码设置/验证弹窗
    parentModeOn: false,
    pwdModalShow: false,
    pwdModalTitle: '',
    pwdModalMode: 'set',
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
      balance: Store.fmt(Store.getMemberBalance(m.id)),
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
        balance: Store.fmt(Store.getMemberBalance(memberId)),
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
      profile,
      stats,
      parentModeOn: Store.hasParentPassword(),
    });
  },

  // ==================== 菜单手风琴 ====================

  // 跳转到右侧滑入子页面（profile-detail）
  onGoDetail(e) {
    const type = e.currentTarget.dataset.type;
    if (type === 'weekly') {
      wx.navigateTo({ url: '/pages/weekly/index' });
      return;
    }
    wx.navigateTo({ url: '/pages/profile-detail/index?type=' + type });
  },

  // 打开协议页（user=用户协议 / privacy=隐私政策）
  onOpenAgreement(e) {
    const type = e.currentTarget.dataset.type || 'user';
    wx.navigateTo({ url: '/pages/agreement/index?tab=' + type });
  },

  // ==================== 家长模式 ====================

  // 菜单入口：未设置 → 设置密码流程；已开启 → 修改密码 / 关闭家长模式
  onParentMode() {
    if (!Store.hasParentPassword()) {
      this._pwdStep = 'set1';
      this._newPwd = '';
      this.setData({ pwdModalShow: true, pwdModalMode: 'set', pwdModalTitle: '设置家长密码（4 位数字）' });
      return;
    }
    wx.showActionSheet({
      itemList: ['修改密码', '关闭家长模式'],
      success: (res) => {
        if (res.tapIndex === 0) {
          this._pwdStep = 'verifyOld';
          this.setData({ pwdModalShow: true, pwdModalMode: 'verify', pwdModalTitle: '输入原密码' });
        } else if (res.tapIndex === 1) {
          this._pwdStep = 'verifyDisable';
          this.setData({ pwdModalShow: true, pwdModalMode: 'verify', pwdModalTitle: '输入密码以关闭' });
        }
      },
    });
  },

  // 密码弹窗成功回调（verify 无 detail；set 携带 { pwd }）
  onPwdSuccess(e) {
    const step = this._pwdStep;
    if (step === 'set1') {
      this._newPwd = (e.detail && e.detail.pwd) || '';
      this._pwdStep = 'set2';
      this.setData({ pwdModalShow: true, pwdModalMode: 'set', pwdModalTitle: '再次输入以确认' });
    } else if (step === 'set2') {
      if ((e.detail && e.detail.pwd) === this._newPwd) {
        Store.setParentPassword(this._newPwd);
        this._pwdStep = '';
        this._newPwd = '';
        this.setData({ pwdModalShow: false, parentModeOn: true });
        this.showToast('家长模式已开启 🔒');
      } else {
        this._pwdStep = 'set1';
        this._newPwd = '';
        this.setData({ pwdModalShow: true, pwdModalMode: 'set', pwdModalTitle: '两次输入不一致，请重新设置' });
        this.showToast('两次输入不一致');
      }
    } else if (step === 'verifyOld') {
      this._pwdStep = 'set1';
      this._newPwd = '';
      this.setData({ pwdModalShow: true, pwdModalMode: 'set', pwdModalTitle: '设置新密码（4 位数字）' });
    } else if (step === 'verifyDisable') {
      Store.clearParentPassword();
      this._pwdStep = '';
      this._newPwd = '';
      this.setData({ pwdModalShow: false, parentModeOn: false });
      this.showToast('家长模式已关闭');
    }
  },

  onPwdCancel() {
    this._pwdStep = '';
    this._newPwd = '';
    this.setData({
      pwdModalShow: false,
      // 密码弹窗内「忘记密码」重置后，同步刷新家长模式开关状态
      parentModeOn: Store.hasParentPassword(),
    });
  },

  // ==================== 成员 ====================

  // 添加成员：打开 member-modal 组件（新增模式）
  onAddMember() {
    this.setData({ memberModalShow: true, memberModalEditId: '' });
  },

  onCloseMemberModal() {
    this.setData({ memberModalShow: false });
  },

  onMemberSaved() {
    this.setData({ memberModalShow: false });
    this.refreshMemberBar();
    this.render();
  },

  // ==================== 改头像（view 按钮 + wx.chooseMedia）====================
  // 方案 A：改用 view 统一按钮宽度；自写 chooseMedia（相册/拍照）选图，
  // 不再依赖 open-type="chooseAvatar"（该能力需 button 元素，导致宽度不一致）
  onChooseAvatar() {
    const memberId = this.data.selectedMemberId;
    if (!memberId) { this.showToast('请先选择成员'); return; }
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
      // 用户取消选择时静默；其余错误（如隐私类型「相册」未声明）必须显性提示
      fail: (err) => {
        console.error('chooseMedia 失败', err);
        Privacy.alertIfNeeded(err, 'chooseMedia', '从相册选择头像');
      },
    });
  },

  // ==================== 改昵称 ====================
  onEditName() {
    const memberId = this.data.selectedMemberId;
    if (!memberId) { this.showToast('请先选择成员'); return; }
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
    if (!memberId) { this.showToast('请先选择成员'); return; }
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

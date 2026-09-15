const Store = require('../../utils/store.js');
const Privacy = require('../../utils/privacy.js');

Page({
  data: {
    step: 1,
    members: [],
    formName: '',
    // 默认头像与保存兜底保持一致（不选图时：预览所见即保存所得，不再出现 ❓ → 👤 的跳变）
    avatar: '👤',
    avatarFile: '',
    // 从好友分享卡片进入 → 欢迎页多一行推荐说明
    fromShare: false,
  },

  onLoad() {
    // 已有成员（异常进入）则直接去首页
    if (Store.getMembers().length > 0) {
      wx.switchTab({ url: '/pages/home/index' });
      return;
    }
    const app = getApp();
    this.setData({ fromShare: !!(app && app.globalData && app.globalData.fromShare) });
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

  // 大头像点击 → 相册/拍照选图（与 member-modal 逻辑一致）
  onChooseAvatar() {
    wx.chooseMedia({
      count: 1,
      mediaType: ['image'],
      sourceType: ['album', 'camera'],
      sizeType: ['compressed'],
      success: (res) => {
        const tempPath = (res.tempFiles && res.tempFiles[0] && res.tempFiles[0].tempFilePath) || '';
        if (!tempPath) return;
        this.setData({ avatarFile: tempPath });
      },
      // 「相册」是隐私接口：未声明时 chooseMedia 会静默失败，必须显性提示
      fail: (err) => {
        console.error('chooseMedia 失败', err);
        Privacy.alertIfNeeded(err, 'chooseMedia', '从相册选择头像');
      },
    });
  },

  // 保存成员（内嵌表单：头像+名字+保存）
  onSaveMember() {
    const name = (this.data.formName || '').trim();
    if (!name) {
      wx.showToast({ title: '请输入昵称', icon: 'none' });
      return;
    }
    const data = {
      name,
      avatar: this.data.avatar || '👤',
    };
    if (this.data.avatarFile) {
      this.saveAvatarFile(this.data.avatarFile, (savedPath) => {
        if (savedPath) data.avatarFile = savedPath;
        this.finishSave(data);
      });
    } else {
      data.avatarFile = '';
      this.finishSave(data);
    }
  },

  // 临时图 → 本地缓存文件（长期有效；官方推荐不传 filePath，用 res.savedFilePath）
  saveAvatarFile(tempPath, cb) {
    const fs = wx.getFileSystemManager();
    fs.saveFile({
      tempFilePath: tempPath,
      success: (res) => cb(res.savedFilePath),
      fail: (err) => {
        console.error('[onboarding] saveFile fail:', err);
        cb(tempPath);
      },
    });
  },

  finishSave(data) {
    Store.addMember(data);
    Store.setSelectedMemberId(Store.getMembers()[Store.getMembers().length - 1].id);
    this.refreshMembers();
    // 清空表单，准备下一位成员
    this.setData({ formName: '', avatar: '👤', avatarFile: '' });
    wx.showToast({ title: `已添加「${data.name}」`, icon: 'none' });
  },

  onStep2Next() {
    if (this.data.members.length === 0) {
      wx.showToast({ title: '请先添加至少一位成员', icon: 'none' });
      return;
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

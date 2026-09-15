const Store = require('../../utils/store.js');
const Privacy = require('../../utils/privacy.js');

Component({
  properties: {
    show: { type: Boolean, value: false },
    // 传入成员 id 则进入编辑模式（回填数据）；空 = 新增
    editId: { type: String, value: '' },
  },

  data: {
    name: '',
    avatar: '',
    avatarFile: '',
  },

  observers: {
    'show, editId'(nv) {
      if (!nv) return;
      // 打开时：编辑模式回填 / 新增模式重置
      if (this.data.editId) {
        const m = Store.getMember(this.data.editId);
        if (m) {
          this.setData({
            name: m.name || '',
            avatar: m.avatar || '',
            avatarFile: m.avatarFile || '',
          });
        }
      } else {
        this.setData({ name: '', avatar: '', avatarFile: '' });
      }
    },
  },

  methods: {
    onClose() {
      this.triggerEvent('close');
    },

    onName(e) {
      this.setData({ name: e.detail.value });
    },

    // 大头像点击 → 相册/拍照选图（与 profile 页头像逻辑一致）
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

    onSave() {
      const name = (this.data.name || '').trim();
      if (!name) {
        wx.showToast({ title: '请输入昵称', icon: 'none' });
        return;
      }
      const data = {
        name,
        avatar: this.data.avatar || '👤',
      };
      // 已选图片 → 永久保存到本地文件系统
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

    // 临时图 → 本地缓存文件（长期有效，不会随会话过期）
    // 官方推荐：不传 filePath，用 res.savedFilePath 自动生成的路径（避免 USER_DATA_PATH 拼接/目录问题）
    saveAvatarFile(tempPath, cb) {
      const fs = wx.getFileSystemManager();
      fs.saveFile({
        tempFilePath: tempPath,
        success: (res) => cb(res.savedFilePath),
        fail: (err) => {
          // 保存失败：回落临时路径（本次会话有效），并打印原因便于排查
          console.error('[member-modal] saveFile fail:', err);
          cb(tempPath);
        },
      });
    },

    finishSave(data) {
      let member;
      if (this.data.editId) {
        member = Store.updateMember(this.data.editId, data);
        if (member) wx.showToast({ title: '成员已更新', icon: 'none' });
      } else {
        member = Store.addMember(data);
        Store.setSelectedMemberId(member.id);
        wx.showToast({ title: `已添加「${member.name}」`, icon: 'none' });
      }
      this.triggerEvent('saved', { member });
    },

    noop() {},
  },
});

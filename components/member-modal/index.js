const Store = require('../../utils/store.js');

Component({
  properties: {
    show: { type: Boolean, value: false },
  },

  data: {
    name: '',
    avatar: '🧒',
    color: '#FF8B94',
    memberEmojis: ['👤', '👨', '👩', '🧒', '👶', '👴', '👵', '🧑', '👦', '👧', '🧔', '👨‍🦰', '👩‍🦰', '🧑‍🦱', '👩‍🦱'],
    memberColors: ['#FF8B94', '#6CC3D5', '#F7DC6F', '#82E0AA', '#BB8FCE', '#F1948A', '#85C1E9', '#F8C471'],
  },

  observers: {
    show(nv) {
      if (nv) {
        // 每次打开重置表单
        this.setData({ name: '', avatar: '🧒', color: '#FF8B94' });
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
    onAvatar(e) {
      this.setData({ avatar: e.currentTarget.dataset.avatar });
    },
    onColor(e) {
      this.setData({ color: e.currentTarget.dataset.color });
    },
    onSave() {
      const name = this.data.name.trim();
      if (!name) {
        wx.showToast({ title: '请输入名字', icon: 'none' });
        return;
      }
      const member = Store.addMember({
        name,
        avatar: this.data.avatar,
        color: this.data.color,
      });
      Store.setSelectedMemberId(member.id);
      this.triggerEvent('saved', { member });
      wx.showToast({ title: `已添加「${member.name}」`, icon: 'none' });
    },
    noop() {},
  },
});

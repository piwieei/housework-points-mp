const Store = require('../../utils/store.js');

Component({
  properties: {
    show: { type: Boolean, value: false },
  },

  data: {
    name: '',
    amount: '1',
    type: 'earn',
    icon: '🧹',
    taskEmojis: ['🧹', '🍽️', '🚿', '👕', '🍳', '🛏️', '🗑️', '🪟', '🌿', '🐶', '📦', '🧽', '🪣', '🧺', '🔧', '🚗', '📚', '🧑‍🍳', '💧', '🪞'],
  },

  observers: {
    show(nv) {
      if (nv) {
        // 每次打开重置表单
        this.setData({ name: '', amount: '1', type: 'earn', icon: '🧹' });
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
    onAmount(e) {
      this.setData({ amount: e.detail.value });
    },
    onType(e) {
      this.setData({ type: e.currentTarget.dataset.type });
    },
    onIcon(e) {
      this.setData({ icon: e.currentTarget.dataset.icon });
    },
    onSave() {
      const name = this.data.name.trim();
      if (!name) {
        wx.showToast({ title: '请输入任务名称', icon: 'none' });
        return;
      }
      const amount = parseFloat(this.data.amount);
      if (isNaN(amount) || amount <= 0) {
        wx.showToast({ title: '请输入有效金额', icon: 'none' });
        return;
      }
      const finalAmount = this.data.type === 'penalty' ? -Math.abs(amount) : Math.abs(amount);
      Store.addTask({
        name,
        icon: this.data.icon,
        amount: finalAmount,
        type: this.data.type,
      });
      this.triggerEvent('saved', {});
      wx.showToast({ title: `"${name}" 已添加`, icon: 'none' });
    },
    noop() {},
  },
});

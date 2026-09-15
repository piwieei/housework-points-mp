const Store = require('../../utils/store.js');

// 公共 emoji 池（wish 和 reward 共用）
const WISH_EMOJIS = ['🌟', '🧱', '🎡', '📚', '🚲', '🎮', '🧸', '🏖️', '✈️', '🎨', '🎸', '⚽', '🏊', '🎢', '🎂', '🎁', '📱', '💻'];
const REWARD_EMOJIS = ['🎁', '🎬', '🎮', '🍦', '💰', '📱', '🎯', '🍕', '🎠', '🛍️', '🎪', '⭐', '🏆', '🍫', '🎈', '🎟️', '📺', '🧸'];

Component({
  properties: {
    show: { type: Boolean, value: false },
    editId: { type: String, value: '' },
    mode: { type: String, value: 'wish' },         // 'wish' | 'reward'
    // 字段控制（与原通用弹窗一致的条件渲染）
    withName: { type: null, value: true },
    withAmount: { type: Boolean, value: true },
    withDesc: { type: Boolean, value: true },
    withIcon: { type: Boolean, value: true },
  },

  data: {
    name: '',
    amount: '',
    desc: '',
    icon: '',
    title: '',
    amountLabel: '金额',
    emojis: [],
  },

  observers: {
    'show, editId, mode': function (show, editId, mode) {
      if (show) this._loadForm(editId, mode);
    },
  },

  methods: {
    // 加载表单数据：编辑模式从 Store 读，新增模式用默认值
    _loadForm(editId, mode) {
      const isReward = mode === 'reward';
      const emojis = isReward ? REWARD_EMOJIS : WISH_EMOJIS;
      const amountLabel = isReward ? '兑换金额' : '目标金额';
      this.setData({
        title: editId ? (isReward ? '编辑奖励' : '编辑心愿') : (isReward ? '添加奖励' : '添加心愿'),
        amountLabel,
        emojis,
      });
      if (editId) {
        const item = isReward ? Store.getReward(editId) : Store.getWish(editId);
        if (item) {
          this.setData({
            name: item.name || '',
            amount: String(isReward ? item.amount : item.targetAmount),
            desc: item.description || '',
            icon: item.icon || '',
          });
        }
      } else {
        // 新增模式默认值
        this.setData({
          name: '',
          amount: String(isReward ? 5 : 50),
          desc: '',
          icon: isReward ? '🎁' : '🌟',
        });
      }
    },

    onClose() { this.triggerEvent('close'); },
    noop() {},  // 阻止遮罩层触摸冒泡
    onName(e) { this.setData({ name: e.detail.value }); },
    onAmount(e) { this.setData({ amount: e.detail.value }); },
    onDesc(e) { this.setData({ desc: e.detail.value }); },
    onIcon(e) { this.setData({ icon: e.currentTarget.dataset.icon }); },

    onSave() {
      const name = (this.data.name || '').trim();
      if (!name) {
        wx.showToast({ title: this.data.mode === 'reward' ? '请输入奖励名称' : '请输入心愿名称', icon: 'none' });
        return;
      }
      if (this.data.withAmount) {
        const amount = parseFloat(this.data.amount);
        if (isNaN(amount) || amount <= 0) {
          wx.showToast({ title: '请输入有效金额', icon: 'none' });
          return;
        }
      }
      const data = { name, icon: this.data.icon, description: this.data.desc || '' };
      const isReward = this.data.mode === 'reward';
      if (this.data.withAmount) {
        data[isReward ? 'amount' : 'targetAmount'] = parseFloat(this.data.amount);
      }
      // 保存结果对象（新增返回新实体；编辑为 null），最后统一 emit saved 让父层关闭弹窗
      let created = null;
      if (this.data.editId) {
        if (isReward) Store.updateReward(this.data.editId, data);
        else Store.updateWish(this.data.editId, data);
        wx.showToast({ title: isReward ? '奖励已更新' : '心愿已更新', icon: 'none' });
      } else {
        // 新增心愿需要当前选中成员 id
        if (!isReward) data.memberId = Store.getSelectedMemberId();
        created = isReward ? Store.addReward(data) : Store.addWish(data);
        wx.showToast({ title: `已添加「${name}」`, icon: 'none' });
      }
      this.triggerEvent('saved', { item: created });
    },
  },
});

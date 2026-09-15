const Store = require('../../utils/store.js');

// 家长密码弹窗（4 位数字键盘）
// mode='verify'：内部自动比对密码，验证通过才回调 success（失败抖动+清空）
// mode='set'：输入满 4 位回调 success 并携带 { pwd }，由页面做设置/确认流程
Component({
  properties: {
    show: { type: Boolean, value: false },
    title: { type: String, value: '家长验证' },
    mode: { type: String, value: 'verify' },
  },

  data: {
    pwd: '',
    shaking: false,
  },

  observers: {
    show(nv) {
      if (nv) this.setData({ pwd: '', shaking: false });
    },
  },

  methods: {
    onDigit(e) {
      const d = e.currentTarget.dataset.d;
      const pwd = this.data.pwd;
      if (pwd.length >= 4) return;
      this.setData({ pwd: pwd + d });
      if (pwd.length === 3) {
        // 输满 4 位：稍作停顿（让最后一个圆点填上）再判定
        setTimeout(() => this._onComplete(pwd + d), 150);
      }
    },

    onDelete() {
      this.setData({ pwd: this.data.pwd.slice(0, -1) });
    },

    onClose() {
      this.triggerEvent('close');
    },

    // 忘记密码：无后端身份体系，采用高摩擦重置通道（两次确认）
    // 重置 = 清除家长密码并关闭家长模式；本次待办操作不执行（防绕过）
    onForgotPassword() {
      wx.showModal({
        title: '忘记密码？',
        content: '重置将清除家长密码并关闭家长模式（打卡记录与余额不受影响）。重置后可在「我的 → 家长模式」重新设置。',
        confirmText: '继续',
        confirmColor: '#DC2626',
        cancelText: '取消',
        success: (r1) => {
          if (!r1.confirm) return;
          wx.showModal({
            title: '请再次确认',
            content: '重置后任何人都可以修改任务、金额等敏感设置，建议由家长本人操作。确定重置吗？',
            confirmText: '确认重置',
            confirmColor: '#DC2626',
            cancelText: '取消',
            success: (r2) => {
              if (!r2.confirm) return;
              Store.clearParentPassword();
              wx.showToast({ title: '已重置，家长模式已关闭', icon: 'none', duration: 2000 });
              setTimeout(() => this.triggerEvent('close'), 300);
            },
          });
        },
      });
    },

    _onComplete(pwd) {
      if (this.data.mode === 'set') {
        this.triggerEvent('success', { pwd });
        return;
      }
      if (Store.verifyParentPassword(pwd)) {
        this.triggerEvent('success');
      } else {
        this._shake();
        wx.showToast({ title: '密码错误', icon: 'none' });
        this.setData({ pwd: '' });
      }
    },

    _shake() {
      this.setData({ shaking: true });
      setTimeout(() => this.setData({ shaking: false }), 400);
    },

    noop() {},
  },
});

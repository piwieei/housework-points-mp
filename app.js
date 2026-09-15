// 家务打卡小达人 - 小程序入口
const Store = require('./utils/store.js');

App({
  globalData: {
    // 成就/排行/奖励"成员栏＋"→ 我的页自动打开添加成员弹窗
    openMemberModal: false,
    // 从好友分享卡片进入（分享 path 带 from=share）：引导页显示推荐欢迎语
    fromShare: false,
  },

  onLaunch(options) {
    this._markShareEntry(options);
    // 首次打开（无任何成员）→ 进入新手引导，强制自建成员
    if (Store.isEmpty()) {
      wx.reLaunch({ url: '/pages/onboarding/index' });
    }
    // 云开发初始化（可选能力：反馈收集 collectFeedback 写库）。未开通云开发时 callFunction 会失败，前端已做兜底。
    if (wx.cloud) {
      try {
        wx.cloud.init({ traceUser: true });
      } catch (e) {
        // 云开发不可用时静默忽略，反馈仍走本地保存
      }
    }
  },

  onShow(options) {
    this._markShareEntry(options);
  },

  // 记录本次是否是「从分享卡片进入」
  _markShareEntry(options) {
    const query = (options && options.query) || {};
    if (query.from === 'share') this.globalData.fromShare = true;
  },
});

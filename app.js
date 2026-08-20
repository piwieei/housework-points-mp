// 家庭赚¥指南 - 小程序入口
const Store = require('./utils/store.js');

App({
  globalData: {
    // 成就/排行/奖励"成员栏＋"→ 我的页自动打开添加成员弹窗
    openMemberModal: false,
  },

  onLaunch() {
    // 首次打开（无任何成员）→ 进入新手引导，强制自建成员
    if (Store.isEmpty()) {
      wx.reLaunch({ url: '/pages/onboarding/index' });
    }
  },
});

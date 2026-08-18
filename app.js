// 家庭赚¥指南 - 小程序入口
const Store = require('./utils/store.js');

App({
  globalData: {
    // 当前选中成员 id（各页面读取/写入 wx storage 持久化）
    openTaskModal: false,   // 首页"赚与罚＋"→ 我的页自动打开添加任务弹窗
    openMemberModal: false, // 成就/排行/奖励"成员栏＋"→ 我的页自动打开添加成员弹窗
  },

  onLaunch() {
    // 首次打开（无任何成员）→ 进入新手引导，强制自建成员
    if (Store.isEmpty()) {
      wx.reLaunch({ url: '/pages/onboarding/index' });
    }
  },
});

Component({
  data: {
    selected: 0,
    list: [
      { pagePath: '/pages/home/index', text: '首页', icon: '🏡' },
      { pagePath: '/pages/achievements/index', text: '成就', icon: '🥇' },
      { pagePath: '/pages/ranking/index', text: '排行', icon: '👑' },
      { pagePath: '/pages/rewards/index', text: '奖励', icon: '🎁' },
      { pagePath: '/pages/profile/index', text: '我的', icon: '👦' }
    ]
  },
  methods: {
    switchTab(e) {
      const { index, path } = e.currentTarget.dataset;
      if (index === this.data.selected) return;
      wx.switchTab({ url: path });
    }
  }
});

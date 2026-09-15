Page({
  data: {
    activeTab: 'user', // 'user' | 'privacy'
  },

  onLoad(options) {
    if (options && options.tab === 'privacy') {
      this.setData({ activeTab: 'privacy' });
    }
  },

  onSwitchTab(e) {
    const tab = e.currentTarget.dataset.tab;
    if (tab !== this.data.activeTab) {
      this.setData({ activeTab: tab });
    }
  },
});

App({
  onLaunch() {
    const stats = wx.getStorageSync('squishy_stats');
    if (!stats) {
      wx.setStorageSync('squishy_stats', {
        totalCracks: 0,
        totalCompleted: 0,
        todayDate: this.getTodayStr(),
        todayCracks: 0,
        favoriteId: 'strawberry_paw'
      });
    }
  },
  getTodayStr() {
    const d = new Date();
    return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  }
});

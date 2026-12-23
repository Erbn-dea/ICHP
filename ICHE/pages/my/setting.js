// pages/my/setting.js
/**
 * 设置页
 *  - 清空本地缓存（保留登录态）
 *  - 退出登录（清除 token 与用户信息）
 *  - 查看关于信息 / 意见反馈
 */
const auth = require('../../utils/auth');

// 退出登录时需保留的 key（避免误清登录态以外的必要数据）
const KEEP_KEYS = ['token', 'user'];

Page({
  data: {
    statusBarHeight: 20,
    version: '1.0.0',
    nickname: '非遗爱好者',
    avatarText: '非'
  },

  onLoad() {
    const sys = wx.getWindowInfo();
    const user = auth.getUser() || null;
    const nickname = (user && user.nickname) || '未登录';
    this.setData({
      statusBarHeight: (sys && sys.statusBarHeight) || 20,
      nickname,
      avatarText: nickname.charAt(0) || '未'
    });
  },

  // ===== 返回 =====
  onBack() {
    wx.navigateBack();
  },

  // ===== 清空本地缓存（保留登录态）=====
  onClearCache() {
    wx.showModal({
      title: '清空缓存',
      content: '将清除搜索历史、题库缓存等本地数据，登录状态不受影响。',
      confirmText: '清空',
      confirmColor: '#b8541f',
      success: (res) => {
        if (!res.confirm) return;
        const info = wx.getStorageInfoSync();
        (info.keys || []).forEach((key) => {
          if (KEEP_KEYS.indexOf(key) < 0) {
            wx.removeStorageSync(key);
          }
        });
        wx.showToast({ title: '已清空缓存', icon: 'success' });
      }
    });
  },

  // ===== 退出登录 =====
  onLogout() {
    wx.showModal({
      title: '退出登录',
      content: '退出后将清除登录状态，需要重新登录才能使用收藏、答题记录等功能。',
      confirmText: '退出',
      confirmColor: '#c22d10',
      success: (res) => {
        if (!res.confirm) return;
        auth.logout();
        this.setData({ nickname: '未登录', avatarText: '未' });
        wx.showToast({ title: '已退出登录', icon: 'success' });
        // 退出后直接进登录页让他选登录方式；
        // 用 redirectTo 替换本页，这样登录完返回时不会又落回设置页
        setTimeout(() => {
          wx.redirectTo({ url: '/pages/auth/login' });
        }, 700);
      }
    });
  },

  // ===== 关于我们 =====
  onAbout() {
    wx.showModal({
      title: '关于非遗小百科',
      content:
        '非遗小百科是一款非遗文化科普与研学小程序，' +
        '提供非遗项目浏览、体验路线、答题闯关与笔记收藏等功能。\n\n' +
        `版本 v${this.data.version}`,
      showCancel: false,
      confirmText: '知道了',
      confirmColor: '#b8541f'
    });
  },

  // ===== 意见反馈 =====
  onFeedback() {
    wx.showModal({
      title: '意见反馈',
      content: '如有建议或问题，欢迎通过小程序客服留言，我们会尽快处理。',
      showCancel: false,
      confirmText: '知道了',
      confirmColor: '#b8541f'
    });
  },

  // ===== 分享 =====
  onShareAppMessage() {
    return {
      title: '非遗小百科 · 发现匠心之美',
      path: '/pages/index/index'
    };
  }
});

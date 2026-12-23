// pages/mine/mine.js
const service = require('../../utils/service');
const auth = require('../../utils/auth');
const config = require('../../utils/config');

// tabBar 页面路径（仅这些页可用 switchTab 打开）
const TAB_PAGES = [
  '/pages/index/index',
  '/pages/route/route',
  '/pages/question/question',
  '/pages/mine/mine'
];

Page({
  /**
   * 页面的初始数据
   */
  data: {
    nickname: '非遗爱好者',
    avatarText: '非',
    avatar: '',
    // 真实收藏数（收藏夹接口统计）
    favNum: 0,
    // 学习时长（秒，后端 SUM(duration) 真实统计）
    studySeconds: 0,
    studyText: '0 分钟',
    // 答题积分（答对题数 × 10）
    points: 0,
    // 已答题数 / 答对题数（详情补充展示）
    doneCount: 0,
    correctCount: 0,
    // 待复习错题数（后端 stats.wrong，与学习记录页口径一致）
    wrongCount: 0,
    // 完整菜单（不含登录入口）
    allMenus: [
      { key: 'question', label: '我的题库', icon: '📝', url: '/pages/question/question' },
      { key: 'record', label: '学习记录', icon: '🕓', url: '/pages/my/record' },
      { key: 'certificate', label: '证书成就', icon: '🏅', url: '/pages/my/achievement' },
      { key: 'favorite', label: '收藏夹', icon: '❤️', url: '/pages/my/favorite' },
      { key: 'setting', label: '设置', icon: '⚙️', url: '/pages/my/setting' }
    ],
    // 登录入口：只在未登录时追加到菜单末尾（已登录就没必要再显示）
    loginMenu: { key: 'account', label: '微信登录', icon: '🔑', url: '/pages/auth/login' },
    // 当前展示的菜单，由 applyProfile / applyGuest 推导
    menus: []
  },

  /**
   * 生命周期函数--监听页面显示
   * 每次显示都刷新登录态、用户资料、收藏数与学习统计
   */
  onShow() {
    // 未登录（含主动退出登录）：不发需要凭证的请求，直接按「未登录」展示，
    // 既不会连续弹登录引导，也不会莫名出现一串报错提示
    if (!auth.getToken()) {
      this.applyGuest();
      return;
    }
    this.initUser();
    this.loadFavNum();
    this.loadStats();
  },

  /**
   * 未登录状态下的默认展示：清空统计，并在菜单末尾补一个登录入口
   */
  applyGuest() {
    this.setData({
      nickname: '未登录',
      avatarText: '未',
      avatar: '',
      favNum: 0,
      studyText: '0 分钟',
      points: 0,
      doneCount: 0,
      correctCount: 0,
      wrongCount: 0,
      menus: this.data.allMenus.concat([this.data.loginMenu])
    });
  },

  /**
   * 初始化用户：确保登录并拉取个人资料
   */
  async initUser() {
    try {
      await auth.ensureLogin();
      const profile = await service.userProfile();
      this.applyProfile(profile);
    } catch (e) {
      // 登录失败保持默认展示，不阻塞页面
    }
  },

  /**
   * 将后端用户资料应用到页面数据
   */
  applyProfile(profile) {
    if (!profile) return;
    const nickname = profile.nickname || '非遗爱好者';
    this.setData({
      nickname,
      avatarText: (nickname || '非').charAt(0),
      // 后端返回的 avatar 可能是相对路径（/static/uploads/xxx），需补全为可访问地址
      avatar: config.resolveImage(profile.avatar || ''),
      // 已登录：菜单里不再出现登录入口
      menus: this.data.allMenus
    });
  },

  /**
   * 进入编辑资料页
   */
  goProfile() {
    wx.navigateTo({ url: '/pages/my/profile' });
  },

  /**
   * 拉取真实收藏数量
   */
  async loadFavNum() {
    try {
      await auth.ensureLogin();
      const list = await service.favoriteList();
      const num = (list && list.length) || 0;
      this.setData({ favNum: num });
    } catch (e) {
      // 忽略，保持默认 0
    }
  },

  /**
   * 拉取真实学习统计（答题积分 / 学习时长）
   *  - 积分 = 答对题数 × 10（后端计算）
   *  - 学习时长 = 累计作答耗时（秒），由后端 SUM(duration) 得出并格式化为 studyText
   */
  async loadStats() {
    try {
      await auth.ensureLogin();
      const stats = await service.userStats();
      if (!stats) return;
      const done = Number(stats.done) || 0;
      const correct = Number(stats.correct) || 0;
      const wrong = Number(stats.wrong) || 0;
      const points = Number(stats.points) || 0;
      const duration = Number(stats.duration) || 0;

      this.setData({
        studySeconds: duration,
        studyText: stats.studyText || this.formatDuration(duration),
        points,
        doneCount: done,
        correctCount: correct,
        wrongCount: wrong
      });
    } catch (e) {
      // 忽略，保持默认 0
    }
  },

  /**
   * 学习时长格式化（秒）：兜底用（后端已返回 studyText）
   *  - < 60 秒：「N 秒」；< 60 分钟：「N 分钟」；否则「H 小时 M 分」
   */
  formatDuration(seconds) {
    const s = Math.max(0, Number(seconds) || 0);
    if (s <= 0) return '0 分钟';
    if (s < 60) return `${s} 秒`;
    const minutes = Math.round(s / 60);
    if (minutes < 60) return `${minutes} 分钟`;
    const h = Math.floor(minutes / 60);
    const rest = minutes % 60;
    return rest ? `${h} 小时 ${rest} 分` : `${h} 小时`;
  },

  /**
   * 功能菜单点击
   *  - tabBar 页面用 switchTab，普通页面用 navigateTo
   *  - url 为空的兜底提示（当前所有菜单均已配置）
   */
  goPage(e) {
    const url = e.currentTarget.dataset.url;
    if (!url) {
      wx.showToast({ title: '功能开发中', icon: 'none' });
      return;
    }
    // tabBar 页面需用 switchTab，普通页面用 navigateTo
    if (TAB_PAGES.indexOf(url) >= 0) {
      wx.switchTab({ url });
    } else {
      wx.navigateTo({ url });
    }
  },

  onLoad() {},
  onReady() {},
  onHide() {},
  onUnload() {},
  onPullDownRefresh() {},
  onReachBottom() {},

  /**
   * 用户点击右上角分享
   */
  onShareAppMessage() {
    return {
      title: '非遗小百科 · 发现匠心之美',
      path: '/pages/index/index'
    };
  }
});

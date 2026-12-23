// pages/question/question.js
const service = require('../../utils/service');
const auth = require('../../utils/auth');

Page({
  data: {
    // 全部题目（由后端加载）
    allQuestions: [],
    // 当前展示的题目（含筛选后的）
    questionList: [],
    // 分类标签（按题型筛选）
    typeTags: [
      { key: '', name: '全部', active: true },
      { key: '单选题', name: '单选题', active: false },
      { key: '判断题', name: '判断题', active: false },
      { key: '简答题', name: '简答题', active: false }
    ],
    // 统计
    totalNum: 0,
    doneNum: 0,
    wrongNum: 0,
    // 打卡（来自 /api/user/stats：streak / todayDone / recentDays）
    streak: 0,
    todayDone: false,
    recentDays: [],
    // 页面可用高度（px）：tabBar 页面 100vh 会偏大一个 tabBar 高度，
    // 这里用可视区高度精确换算，避免列表底部多出空白
    pageHeight: 0
  },

  onLoad() {
    this.calcPageHeight();
    this.loadQuestions();
    this.loadStats();
  },

  // ===== 计算页面可用高度 =====
  // 本页是 tabBar 页面，屏幕高度需扣除 tabBar 与底部安全区
  calcPageHeight() {
    const info = wx.getWindowInfo();
    const px2rpx = 750 / (info.screenWidth || 375);
    const TABBAR_RPX = 100;      // 系统 tabBar 标准高度，单位 rpx
    const safeRpx = (info.safeArea && info.screenHeight)
      ? (info.screenHeight - info.safeArea.bottom) * px2rpx
      : 0;
    const heightRpx = info.screenHeight * px2rpx - TABBAR_RPX - safeRpx;
    this.setData({ pageHeight: Math.max(0, Math.round(heightRpx)) });
  },

  onShow() {
    // 从答题页/错题本返回后，统计（已完成/错题数）会变化，每次刷新
    this.loadStats();
  },

  // ===== 加载答题统计（需登录） =====
  loadStats() {
    // 未登录（或已主动退出）时不发请求：题库页属浏览场景，不弹登录引导
    if (!auth.getToken()) return;
    auth
      .ensureLogin()
      .then(() => service.userStats())
      .then((s) => {
        s = s || {};
        this.setData({
          doneNum: s.done || 0,
          wrongNum: s.wrong || 0,
          streak: s.streak || 0,
          todayDone: !!s.todayDone,
          recentDays: s.recentDays || []
        });
      })
      .catch(() => {
        // 未登录/失败保持默认 0，不阻塞
      });
  },

  // ===== 加载题目 =====
  loadQuestions() {
    service
      .questionList({ pageSize: 200 })
      .then((data) => {
        const list = (data && data.list) || [];
        this.setData({
          allQuestions: list,
          questionList: list,
          totalNum: list.length
        });
      })
      .catch(() => {
        this.setData({ questionList: [], totalNum: 0 });
      });
  },

  // ===== 分类标签点击（按题型前端筛选） =====
  onTagTap(e) {
    const index = e.currentTarget.dataset.index;
    // 用 map 生成新数组（不能原地改属性，否则同一引用会被 setData diff 忽略、高亮不切换）
    const typeTags = this.data.typeTags.map((t, i) => ({
      ...t,
      active: i === index
    }));
    const key = typeTags[index].key;
    this.setData({ typeTags });
    if (!key) {
      this.setData({ questionList: this.data.allQuestions });
      return;
    }
    const filtered = this.data.allQuestions.filter((q) => q.type === key);
    this.setData({ questionList: filtered });
  },

  // ===== 点击题目：进入单题作答 =====
  tapQuestion(e) {
    const { id } = e.currentTarget.dataset;
    if (!id) return;
    // 缓存当前题库供"返回再刷"使用
    wx.setStorageSync('quiz_list', this.data.allQuestions);
    wx.navigateTo({
      url: `/pages/question/detail?id=${id}`
    });
  },

  // ===== 开始刷题（顺序刷题） =====
  startQuiz() {
    const list = this.data.allQuestions;
    if (!list.length) {
      wx.showToast({ title: '暂无题目', icon: 'none' });
      return;
    }
    // 把可答题库（含题干全文）缓存给刷题页
    wx.setStorageSync('quiz_list', list);
    wx.navigateTo({
      url: `/pages/question/detail?mode=quiz&start=${list[0].id}`
    });
  },

  // ===== 进入错题本 =====
  goWrong() {
    wx.navigateTo({ url: '/pages/question/wrong' });
  },

  // ===== 进入模拟小测 =====
  startMock() {
    wx.navigateTo({ url: '/pages/question/quiz' });
  },

  // ===== 进入答题闯关 =====
  goChallenge() {
    wx.navigateTo({ url: '/pages/question/challenge' });
  }
});

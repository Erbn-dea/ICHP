// pages/my/record.js
/**
 * 学习记录页
 *  - 展示答题统计概览（已答/答对/错题/积分/学习时长），数据来自 /api/user/stats
 *  - 展示错题清单（最近答错的题，来自 /api/user/wrong-questions）
 *  - 提供进入错题本、题库的快捷入口
 */
const service = require('../../utils/service');
const auth = require('../../utils/auth');

Page({
  data: {
    statusBarHeight: 20,
    loading: true,

    // 统计概览
    done: 0,          // 已作答（去重）题目数
    correct: 0,       // 答对题目数
    wrong: 0,         // 待复习错题数
    total: 0,         // 累计作答次数
    points: 0,        // 答题积分
    studyText: '0 分钟', // 学习时长文案
    accuracy: 0,      // 正确率（%）

    // 最近错题（最多展示 5 条）
    wrongList: []
  },

  onLoad() {
    const sys = wx.getWindowInfo();
    this.setData({ statusBarHeight: (sys && sys.statusBarHeight) || 20 });
  },

  onShow() {
    // 从答题页返回后统计会变化，每次显示都刷新
    this.loadAll();
  },

  // ===== 返回 =====
  onBack() {
    wx.navigateBack();
  },

  // ===== 加载统计 + 错题 =====
  async loadAll() {
    this.setData({ loading: true });
    try {
      await auth.ensureLogin();
      const [stats, wrongList] = await Promise.all([
        service.userStats(),
        service.wrongQuestions().catch(() => [])
      ]);
      this.applyStats(stats);
      this.applyWrong(wrongList);
      this.setData({ loading: false });
    } catch (e) {
      this.setData({ loading: false });
    }
  },

  // ===== 应用统计 =====
  applyStats(stats) {
    const s = stats || {};
    const done = Number(s.done) || 0;
    const correct = Number(s.correct) || 0;
    const wrong = Number(s.wrong) || 0;
    const total = Number(s.total) || 0;
    const points = Number(s.points) || 0;
    const duration = Number(s.duration) || 0;
    const accuracy = done > 0 ? Math.round((correct / done) * 100) : 0;

    this.setData({
      done,
      correct,
      wrong,
      total,
      points,
      studyText: s.studyText || this.formatDuration(duration),
      accuracy
    });
  },

  // ===== 应用错题（取前 5 条）=====
  applyWrong(list) {
    const rows = (list || []).slice(0, 5).map((q) => ({
      id: q.id,
      title: q.title,
      type: q.type,
      category: q.category || '',
      lastAt: this.formatTime(q.last_at)
    }));
    this.setData({ wrongList: rows });
  },

  // ===== 学习时长格式化（秒）=====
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

  // ===== 时间格式化 =====
  formatTime(v) {
    if (!v) return '';
    const t = new Date(String(v).replace(' ', 'T'));
    if (isNaN(t.getTime())) return '';
    const p = (x) => (x < 10 ? '0' + x : '' + x);
    return `${t.getFullYear()}-${p(t.getMonth() + 1)}-${p(t.getDate())} ${p(t.getHours())}:${p(t.getMinutes())}`;
  },

  // ===== 进入错题本 =====
  goWrong() {
    wx.navigateTo({ url: '/pages/question/wrong' });
  },

  // ===== 进入题库 =====
  goQuestion() {
    wx.switchTab({ url: '/pages/question/question' });
  },

  // ===== 重做某道错题 =====
  redo(e) {
    const { id } = e.currentTarget.dataset;
    if (!id) return;
    wx.navigateTo({ url: `/pages/question/detail?id=${id}` });
  }
});

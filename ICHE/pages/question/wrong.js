// pages/question/wrong.js
/**
 * 错题本页
 *  - 展示当前用户「最近一次答错」的题目（/api/user/wrong-questions）
 *  - 点击题目进入答题页重做；重做正确后下次进来会从错题本消失
 */
const service = require('../../utils/service');
const auth = require('../../utils/auth');

Page({
  data: {
    statusBarHeight: 20,
    list: [],
    loading: true,
    empty: false
  },

  onLoad() {
    this._first = true;
    const sys = wx.getWindowInfo();
    this.setData({ statusBarHeight: (sys && sys.statusBarHeight) || 20 });
    this.loadWrong();
  },

  onShow() {
    // 从答题页返回后错题状态可能变化，静默刷新
    if (!this._first) this.loadWrong(true);
    this._first = false;
  },

  // ===== 加载错题列表 =====
  async loadWrong(silent = false) {
    this.setData({ loading: !silent });
    try {
      await auth.ensureLogin();
      const list = await service.wrongQuestions();
      const rows = (list || []).map((q) => ({
        id: q.id,
        title: q.title,
        type: q.type,
        category: q.category || '',
        difficulty: q.difficulty,
        lastAt: this.formatTime(q.last_at)
      }));
      this.setData({ list: rows, loading: false, empty: rows.length === 0 });
    } catch (e) {
      this.setData({ loading: false, empty: true });
    }
  },

  // ===== 时间格式化 =====
  formatTime(v) {
    if (!v) return '';
    const t = new Date(String(v).replace(' ', 'T'));
    if (isNaN(t.getTime())) return '';
    const p = (x) => (x < 10 ? '0' + x : '' + x);
    return `${t.getFullYear()}-${p(t.getMonth() + 1)}-${p(t.getDate())} ${p(t.getHours())}:${p(t.getMinutes())}`;
  },

  // ===== 返回 =====
  onBack() {
    wx.navigateBack();
  },

  // ===== 重做该题 =====
  redo(e) {
    const { id } = e.currentTarget.dataset;
    if (!id) return;
    wx.navigateTo({ url: `/pages/question/detail?id=${id}` });
  },

  // ===== 错题强化：把错题做成一套小测（复用答题页 mode=wrong） =====
  practiceWeak() {
    if (!this.data.list.length) {
      wx.showToast({ title: '暂无错题', icon: 'none' });
      return;
    }
    wx.navigateTo({ url: '/pages/question/quiz?mode=wrong' });
  },

  // ===== 一键全部重做（顺序刷错题） =====
  redoAll() {
    const list = this.data.list;
    if (!list.length) return;
    // 错题含全量字段可由后端直接给到 detail 页？detail 靠 id 拉取，因此只需错题 id 顺序即可
    wx.setStorageSync('wrong_list', list);
    wx.navigateTo({ url: `/pages/question/detail?id=${list[0].id}&mode=wrong` });
  }
});

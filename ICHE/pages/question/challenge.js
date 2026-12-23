// pages/question/challenge.js
/**
 * 答题闯关页
 *  - 关卡由题库分类动态生成（走 /api/question/options，只取「可自动判分题量 >= 每关题数」的分类）
 *  - 顺序解锁：通过当前关（得分 >= 通关线）后解锁下一关
 *  - 通关记录存本地（challenge_passed = { 关卡key: 通关时间戳 }），与后端解耦、无需新表
 *  - 点击关卡复用答题页（pages/question/quiz）的「关卡模式」
 */
const service = require('../../utils/service');

const PASSED_KEY = 'challenge_passed';
const PASS_LINE = 60;   // 通关线（百分制）
const PER_LEVEL = 5;    // 每关题数

Page({
  data: {
    statusBarHeight: 20,
    loading: true,
    levels: [],
    passedCount: 0,
    totalCount: 0,
    progress: 0,
    passLine: PASS_LINE,
    perLevel: PER_LEVEL
  },

  onLoad() {
    const sys = wx.getWindowInfo();
    this.setData({ statusBarHeight: (sys && sys.statusBarHeight) || 20 });
    this.loadLevels();
  },

  onShow() {
    // 从答题页返回后刷新通关 / 解锁状态
    if (!this.data.loading) this.applyPassed();
  },

  // ===== 生成关卡（分类 + 真实题量） =====
  async loadLevels() {
    this.setData({ loading: true });
    try {
      const data = await service.questionOptions();
      const categories = ((data && data.categories) || [])
        .filter((c) => Number(c.auto) >= PER_LEVEL);
      const levels = categories.map((c, i) => ({
        index: i,
        key: `cat:${c.name}`,
        name: c.name,
        total: Number(c.total) || 0,
        auto: Number(c.auto) || 0,
        count: PER_LEVEL,
        passed: false,
        locked: false
      }));
      this.setData({ levels, loading: false }, () => this.applyPassed());
      if (!levels.length) {
        wx.showToast({ title: '题库数据不足，暂无法生成关卡', icon: 'none' });
      }
    } catch (e) {
      this.setData({ levels: [], loading: false });
    }
  },

  // ===== 应用通关与解锁状态（顺序解锁） =====
  applyPassed() {
    const map = wx.getStorageSync(PASSED_KEY) || {};
    let passedCount = 0;
    let lockedFromHere = false;

    const levels = this.data.levels.map((lv) => {
      const passed = !!map[lv.key];
      if (passed) passedCount += 1;
      const locked = lockedFromHere;      // 前面出现过未通关的关卡 → 本关锁定
      if (!passed) lockedFromHere = true;
      return { ...lv, passed, locked };
    });

    const totalCount = levels.length;
    const progress = totalCount ? Math.round((passedCount / totalCount) * 100) : 0;
    this.setData({ levels, passedCount, totalCount, progress });
  },

  // ===== 点击关卡：进入答题 =====
  onLevelTap(e) {
    const lv = this.data.levels[Number(e.currentTarget.dataset.index)];
    if (!lv) return;
    if (lv.locked) {
      wx.showToast({ title: '先通过上一关才能解锁', icon: 'none' });
      return;
    }
    const title = `${lv.name} · 第 ${lv.index + 1} 关`;
    wx.navigateTo({
      url: `/pages/question/quiz?category=${encodeURIComponent(lv.name)}`
        + `&count=${lv.count}`
        + `&title=${encodeURIComponent(title)}`
        + `&key=${encodeURIComponent(lv.key)}`
    });
  },

  // ===== 重置闯关进度（便于反复演示） =====
  onReset() {
    wx.showModal({
      title: '重置闯关进度',
      content: '将清空本地通关记录，所有关卡重新从第 1 关开始。',
      confirmColor: '#b8541f',
      success: (res) => {
        if (!res.confirm) return;
        wx.removeStorageSync(PASSED_KEY);
        this.applyPassed();
        wx.showToast({ title: '已重置', icon: 'none' });
      }
    });
  },

  // ===== 返回 =====
  onBack() {
    wx.navigateBack();
  },

  // ===== 分享 =====
  onShareAppMessage() {
    const { passedCount, totalCount } = this.data;
    return {
      title: totalCount
        ? `我已在非遗闯关通过 ${passedCount}/${totalCount} 关，来比比？`
        : '非遗答题闯关 · 看看你能过几关',
      path: '/pages/question/challenge'
    };
  },

  // 分享到朋友圈
  onShareTimeline() {
    const { passedCount, totalCount } = this.data;
    return {
      title: totalCount ? `非遗答题闯关 · 我已通过 ${passedCount}/${totalCount} 关` : '非遗答题闯关'
    };
  }
});

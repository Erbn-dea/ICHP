// pages/my/achievement.js
/**
 * 证书成就页
 *  - 依据答题统计（/api/user/stats）判定徽章达成情况
 *  - 徽章规则（纯前端判定，无需后端接口）：
 *      初识非遗   已答 ≥ 1 题
 *      小有所成   已答 ≥ 10 题
 *      博学多识   已答 ≥ 30 题
 *      答题达人   答对 ≥ 10 题
 *      妙笔生花   正确率 ≥ 80%（且已答 ≥ 5 题）
 *      勤学不辍   累计作答 ≥ 50 次
 *      积分新星   积分 ≥ 200
 *      融会贯通   已答 ≥ 50 题且正确率 ≥ 90%
 */
const service = require('../../utils/service');
const auth = require('../../utils/auth');

// 徽章定义：check(s) 返回是否达成，progress(s) 返回 [当前值, 目标值]
const BADGES = [
  {
    key: 'start',
    icon: '🌱',
    name: '初识非遗',
    desc: '完成第 1 道题目',
    check: (s) => s.done >= 1,
    progress: (s) => [Math.min(s.done, 1), 1]
  },
  {
    key: 'novice',
    icon: '📖',
    name: '小有所成',
    desc: '累计答对 10 道题',
    check: (s) => s.correct >= 10,
    progress: (s) => [Math.min(s.correct, 10), 10]
  },
  {
    key: 'scholar',
    icon: '🎓',
    name: '博学多识',
    desc: '累计答对 30 道题',
    check: (s) => s.correct >= 30,
    progress: (s) => [Math.min(s.correct, 30), 30]
  },
  {
    key: 'master',
    icon: '🏆',
    name: '答题达人',
    desc: '已答题目达到 50 道',
    check: (s) => s.done >= 50,
    progress: (s) => [Math.min(s.done, 50), 50]
  },
  {
    key: 'sharp',
    icon: '🎯',
    name: '妙笔生花',
    desc: '正确率达到 80%（至少答 5 题）',
    check: (s) => s.done >= 5 && s.accuracy >= 80,
    progress: (s) => [Math.min(s.accuracy, 80), 80]
  },
  {
    key: 'diligent',
    icon: '🔥',
    name: '勤学不辍',
    desc: '累计作答 50 次',
    check: (s) => s.total >= 50,
    progress: (s) => [Math.min(s.total, 50), 50]
  },
  {
    key: 'points',
    icon: '💎',
    name: '积分新星',
    desc: '答题积分达到 200',
    check: (s) => s.points >= 200,
    progress: (s) => [Math.min(s.points, 200), 200]
  },
  {
    key: 'allround',
    icon: '👑',
    name: '融会贯通',
    desc: '已答 50 题且正确率 90%',
    check: (s) => s.done >= 50 && s.accuracy >= 90,
    progress: (s) => [Math.min(s.done, 50), 50]
  }
];

Page({
  data: {
    statusBarHeight: 20,
    loading: true,
    unlockedNum: 0,
    totalNum: BADGES.length,
    badges: [],
    points: 0,
    done: 0,
    correct: 0,
    accuracy: 0,
    studyText: '0 分钟'
  },

  onLoad() {
    const sys = wx.getWindowInfo();
    this.setData({ statusBarHeight: (sys && sys.statusBarHeight) || 20 });
  },

  onShow() {
    this.loadStats();
  },

  // ===== 返回 =====
  onBack() {
    wx.navigateBack();
  },

  // ===== 加载统计并判定徽章 =====
  async loadStats() {
    this.setData({ loading: true });
    try {
      await auth.ensureLogin();
      const stats = (await service.userStats()) || {};
      const s = {
        done: Number(stats.done) || 0,
        correct: Number(stats.correct) || 0,
        total: Number(stats.total) || 0,
        points: Number(stats.points) || 0,
        accuracy: 0
      };
      s.accuracy = s.done > 0 ? Math.round((s.correct / s.done) * 100) : 0;

      const badges = BADGES.map((b) => {
        const unlocked = b.check(s);
        const [cur, target] = b.progress(s);
        return {
          key: b.key,
          icon: b.icon,
          name: b.name,
          desc: b.desc,
          unlocked,
          percent: target > 0 ? Math.min(100, Math.round((cur / target) * 100)) : 0
        };
      });

      this.setData({
        badges,
        unlockedNum: badges.filter((b) => b.unlocked).length,
        points: s.points,
        done: s.done,
        correct: s.correct,
        accuracy: s.accuracy,
        studyText: stats.studyText || '0 分钟',
        loading: false
      });
    } catch (e) {
      this.setData({ loading: false });
    }
  },

  // ===== 点击徽章查看详情 =====
  onBadgeTap(e) {
    const { name, desc, unlocked } = e.currentTarget.dataset;
    wx.showModal({
      title: name,
      content: `${desc}\n\n状态：${unlocked ? '已达成 ✅' : '未达成'}`,
      showCancel: false,
      confirmText: '知道了',
      confirmColor: '#b8541f'
    });
  }
});

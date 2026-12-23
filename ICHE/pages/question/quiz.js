// pages/question/quiz.js
/**
 * 答题页（模拟小测 / 闯关关卡 / 错题强化 三合一）
 *  - 默认：从 /api/question/quiz 随机抽 N 道题（单选/判断，可自动判分）
 *  - 闯关：URL 传 category + difficultyMin/Max + count + title + key，按关卡抽题，
 *          达到通关线（passLine）后把关卡 key 写入本地存储，供闯关页解锁下一关
 *  - 错题强化：URL 传 mode=wrong，直接取错题本中「可自动判分」的题重做
 *  - 逐题作答，交卷后本地判分，并把作答逐题 submit 写回记录（更新统计/错题本/打卡）
 */
const service = require('../../utils/service');
const auth = require('../../utils/auth');

const COUNT = 5;
const CHALLENGE_PASSED_KEY = 'challenge_passed';

Page({
  data: {
    statusBarHeight: 20,
    loading: true,       // 抽题中
    submitting: false,   // 交卷中
    questions: [],       // 抽到的题（含解析后的 options）
    cur: 0,              // 当前题索引
    answers: [],         // 用户答案（与 questions 等长，未答为 null）
    submitted: false,    // 已交卷
    score: 0,
    correctCount: 0,
    correctAnswers: [], // 每题是否正确（结果页用）
    durations: [],      // 每题作答耗时（秒，与 questions 等长）
    // 模式相关
    pageTitle: '模拟小测',
    mode: '',           // '' | 'level'（闯关关卡）| 'wrong'（错题强化）
    isChallenge: false, // 是否关卡模式（结果页展示通关状态）
    passLine: 60,       // 通关线（百分比）
    passed: false,      // 本次是否通关
    levelParams: null   // { key, title, category, difficultyMin, difficultyMax, count }
  },

  onLoad(options) {
    const sys = wx.getWindowInfo();
    const mode = options.mode || '';
    const dec = (v) => (v ? decodeURIComponent(v) : '');

    // 关卡参数（使用 count 是否存在判断是否关卡模式）
    let levelParams = null;
    if (options.count || options.category) {
      levelParams = {
        key: dec(options.key),
        title: dec(options.title),
        category: dec(options.category),
        difficultyMin: parseInt(options.difficultyMin, 10) || 0,
        difficultyMax: parseInt(options.difficultyMax, 10) || 0,
        count: Math.max(1, Math.min(parseInt(options.count, 10) || COUNT, 20))
      };
    }

    const pageTitle = (levelParams && levelParams.title)
      || (mode === 'wrong' ? '错题强化' : '模拟小测');

    this.setData({
      statusBarHeight: (sys && sys.statusBarHeight) || 20,
      mode: levelParams ? 'level' : mode,
      levelParams,
      pageTitle,
      isChallenge: !!levelParams
    });
    this.start();
  },

  // ===== 开始/重新抽题 =====
  async start() {
    this.setData({
      loading: true, submitted: false, cur: 0,
      score: 0, correctCount: 0, passed: false, correctAnswers: []
    });
    try {
      let raw = [];
      if (this.data.mode === 'wrong') {
        // 错题强化：取错题本中可自动判分的题（简答/多选无法自动判分，跳过）
        await auth.ensureLogin();
        const list = await service.wrongQuestions();
        raw = (list || [])
          .filter((q) => q.type === '单选题' || q.type === '判断题')
          .slice(0, 10);
        if (!raw.length) {
          wx.showToast({ title: '暂无可强化的错题', icon: 'none' });
        }
      } else {
        const p = this.data.levelParams;
        raw = await service.quizQuestions(
          p
            ? {
                count: p.count,
                category: p.category,
                difficultyMin: p.difficultyMin,
                difficultyMax: p.difficultyMax
              }
            : { count: COUNT }
        );
      }

      const questions = (raw || []).map((q) => {
        let arr = [];
        try {
          arr = JSON.parse(q.options || '[]');
        } catch (e) { arr = []; }
        const labels = ['A', 'B', 'C', 'D', 'E', 'F'];
        return {
          id: q.id,
          title: q.title,
          type: q.type,
          difficulty: q.difficulty,
          answer: q.answer,
          analysis: q.analysis || '',
          options: arr.map((text, i) => ({ index: i, label: labels[i] || '', text }))
        };
      });
      this.setData({
        questions,
        answers: questions.map(() => null),
        durations: questions.map(() => 0),
        loading: false
      });
      if (!questions.length) {
        wx.showToast({ title: '暂无可测题目', icon: 'none' });
      }
      // 开始计时（第一题）
      this.startTimer();
    } catch (e) {
      this.setData({ loading: false });
    }
  },

  // ===== 计时：记录当前题开始作答时间 =====
  startTimer() {
    this._startAt = Date.now();
  },

  // ===== 结算当前题耗时并计入 durations =====
  settleDuration() {
    if (!this._startAt) return;
    const secs = Math.max(0, Math.round((Date.now() - this._startAt) / 1000));
    const durations = this.data.durations.slice();
    durations[this.data.cur] = secs;
    this.setData({ durations });
  },

  // ===== 选择选项 =====
  onPick(e) {
    if (this.data.submitted) return;
    const idx = Number(e.currentTarget.dataset.index);
    const answers = this.data.answers.slice();
    answers[this.data.cur] = idx;
    this.setData({ answers });
  },

  // ===== 上一题 =====
  prev() {
    if (this.data.cur > 0) {
      this.settleDuration();
      this.setData({ cur: this.data.cur - 1 });
      this.startTimer();
    }
  },

  // ===== 下一题（最后一题点即交卷） =====
  next() {
    const { cur, questions } = this.data;
    if (cur + 1 < questions.length) {
      this.settleDuration();
      this.setData({ cur: cur + 1 });
      this.startTimer();
    } else {
      this.submit();
    }
  },

  // ===== 跳转到指定题 =====
  jump(e) {
    const { index } = e.currentTarget.dataset;
    const next = Number(index);
    if (next === this.data.cur) return;
    this.settleDuration();
    this.setData({ cur: next });
    this.startTimer();
  },

  // ===== 交卷 =====
  async submit() {
    const { questions, answers, submitting } = this.data;
    if (submitting) return;

    // 检查是否还有未答的题
    const unanswered = answers.findIndex((a) => a === null);
    if (unanswered >= 0) {
      wx.showModal({
        title: '还有未答',
        content: `第 ${unanswered + 1} 题还没作答，确定要交卷吗？`,
        confirmText: '交卷',
        cancelText: '再看看',
        success: (res) => {
          if (res.confirm) this.doSubmit();
        }
      });
      return;
    }
    this.doSubmit();
  },

  async doSubmit() {
    const { questions, answers } = this.data;
    if (!questions.length) return;
    // 交卷前结算当前题耗时
    this.settleDuration();
    const durations = this.data.durations;

    this.setData({ submitting: true });
    wx.showLoading({ title: '判卷中', mask: true });

    // 本地判分
    let correctCount = 0;
    const correctAnswers = questions.map((q, i) => {
      const chosen = answers[i];
      const userText = q.options[chosen] ? q.options[chosen].text : '';
      const ok = String(q.answer).trim() === String(userText).trim();
      if (ok) correctCount += 1;
      return ok;
    });
    const score = Math.round((correctCount / questions.length) * 100);
    const passed = score >= this.data.passLine;

    // 登录后逐题写入记录（含作答耗时），同步统计/错题本（失败不阻塞）
    try {
      await auth.ensureLogin();
      for (let i = 0; i < questions.length; i++) {
        const q = questions[i];
        const chosen = answers[i];
        const userText = q.options[chosen] ? q.options[chosen].text : '';
        await service
          .questionSubmit({ questionId: q.id, answer: userText, duration: durations[i] || 0 })
          .catch(() => {});
      }
    } catch (e) { /* ignore */ }

    // 关卡模式：通关则记录到本地，供闯关页解锁下一关
    const p = this.data.levelParams;
    if (this.data.mode === 'level' && passed && p && p.key) {
      this.markLevelPassed(p.key);
    }

    this.setData({ submitted: true, correctCount, correctAnswers, score, passed, submitting: false });
    wx.hideLoading();
  },

  // ===== 记录关卡通关（本地存储，结构 { 关卡key: 通关时间戳 }） =====
  markLevelPassed(key) {
    if (!key) return;
    const map = wx.getStorageSync(CHALLENGE_PASSED_KEY) || {};
    map[key] = Date.now();
    wx.setStorageSync(CHALLENGE_PASSED_KEY, map);
  },

  // ===== 再测一次 =====
  restart() {
    this.start();
  },

  // ===== 返回 =====
  onBack() {
    wx.navigateBack();
  },

  // ===== 分享成绩（裂变入口，open-type=share 按钮触发） =====
  onShareAppMessage() {
    const { submitted, score, correctCount, questions, isChallenge, passed, levelParams } = this.data;
    const levelTitle = (levelParams && levelParams.title) || '非遗闯关';

    let title = '非遗答题 · 来测测你了解几样老手艺';
    if (submitted && questions.length) {
      if (isChallenge) {
        title = passed
          ? `我在「${levelTitle}」通关了（${score} 分），敢来挑战吗？`
          : `「${levelTitle}」我拿了 ${score} 分，你试试能不能过？`;
      } else {
        title = `我在非遗小测拿了 ${score} 分（${correctCount}/${questions.length} 题），来比一比？`;
      }
    }

    return {
      title,
      // 关卡模式分享闯关入口，普通小测分享小测入口
      path: isChallenge ? '/pages/question/challenge' : '/pages/question/quiz'
    };
  },

  // 分享到朋友圈
  onShareTimeline() {
    const { submitted, score } = this.data;
    return {
      title: submitted ? `非遗小测我拿了 ${score} 分，你也来试试` : '非遗答题小测 · 测测你的非遗知识'
    };
  }
});

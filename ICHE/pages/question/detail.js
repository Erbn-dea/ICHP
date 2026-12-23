// pages/question/detail.js
/**
 * 答题详情页
 *  - 展示单题：题干 + 选项（单选/判断）或简答题输入
 *  - 提交答案到 /api/question/submit，展示对错与解析
 *  - 支持顺序刷题（由题库页"开始刷题"进入，自动取下一题）
 * 入口：
 *   ?id=xx  指定单题作答（题库列表点击）
 *   ?mode=quiz&start=1  刷题模式（自动从题库第一题开始）
 */
const service = require('../../utils/service');
const auth = require('../../utils/auth');

Page({
  data: {
    id: null,
    statusBarHeight: 20,
    mode: 'single',   // single=单题作答, quiz=顺序刷题
    detail: null,
    loading: true,
    options: [],      // 解析后的选项数组 [{index, text}]
    selected: null,   // 当前选择（下标）
    answerText: '',   // 简答题文本
    submitted: false,
    isCorrect: false,
    correctAnswer: '',
    analysis: '',
    progress: ''      // 刷题进度展示
  },

  onLoad(options) {
    const sys = wx.getWindowInfo();
    const id = parseInt(options.id, 10);
    // mode: single=单题 | quiz=顺序刷题 | wrong=错题重做
    let mode = 'single';
    if (options.mode === 'quiz' || options.mode === 'wrong') {
      mode = options.mode;
    }
    this.setData({ id, mode, statusBarHeight: (sys && sys.statusBarHeight) || 20 });
    this.init();
  },

  // ===== 初始化：加载题目 =====
  async init() {
    const { id, mode } = this.data;
    let targetId = id;
    if (mode === 'quiz') {
      // 顺序刷题：题库列表已由题库页写入 storage；为空则重拉一次兜底
      let list = wx.getStorageSync('quiz_list') || [];
      if (!list.length) {
        try {
          const data = await service.questionList({ pageSize: 200 });
          list = (data && data.list) || [];
          wx.setStorageSync('quiz_list', list);
        } catch (e) { /* ignore */ }
      }
      // 若仍无目标题目且没给 start，用列表第一条
      if (!targetId && list.length) targetId = list[0].id;
    } else if (mode === 'wrong') {
      // 错题重做：错题 id 列表由错题本页写入 storage
      const list = wx.getStorageSync('wrong_list') || [];
      if (!targetId && list.length) targetId = list[0].id;
    }
    this.loadCurrent(targetId);
  },

  // ===== 加载并展示题目 =====
  loadCurrent(qid) {
    this.setData({ loading: true, selected: null, answerText: '', submitted: false });
    if (!qid) {
      this.setData({ loading: false, detail: null });
      return;
    }
    service
      .questionDetail(qid)
      .then((d) => {
        if (!d) {
          this.setData({ loading: false, detail: null });
          return;
        }
        const options = this.parseOptions(d);
        const idx = this.currentIndex(d);
        this.setData({
          id: qid,
          detail: d,
          options,
          loading: false,
          progress: idx >= 0 ? `第 ${idx + 1} / ${this.seqLength()} 题` : ''
        });
        // 开始计时（本题作答耗时）
        this.startTimer();
      })
      .catch(() => this.setData({ loading: false, detail: null }));
  },

  // ===== 计时：记录本题开始作答时间 =====
  startTimer() {
    this._startAt = Date.now();
  },

  // ===== 计算本题耗时（秒） =====
  elapsedSeconds() {
    if (!this._startAt) return 0;
    return Math.max(0, Math.round((Date.now() - this._startAt) / 1000));
  },

  // ===== 解析选项 JSON =====
  parseOptions(d) {
    let arr = [];
    try {
      arr = JSON.parse(d.options || '[]');
    } catch (e) {
      arr = [];
    }
    const labels = ['A', 'B', 'C', 'D', 'E', 'F'];
    return arr.map((text, i) => ({ index: i, label: labels[i] || '', text }));
  },

  // ===== 顺序列表辅助（quiz 用题库列表，wrong 用错题列表） =====
  seqList() {
    const { mode } = this.data;
    const key = mode === 'wrong' ? 'wrong_list' : 'quiz_list';
    return wx.getStorageSync(key) || [];
  },
  seqLength() {
    return this.seqList().length;
  },
  currentIndex(d) {
    const list = this.seqList();
    return list.findIndex((q) => Number(q.id) === Number(d.id));
  },

  // ===== 选择选项 =====
  onPick(e) {
    if (this.data.submitted) return;
    const idx = Number(e.currentTarget.dataset.index);
    this.setData({ selected: idx });
  },

  // ===== 简答题输入 =====
  onInput(e) {
    this.setData({ answerText: e.detail.value });
  },

  // ===== 是否可选作答题（单选/判断走选项，简答走文本） =====
  isChoice() {
    const t = (this.data.detail && this.data.detail.type) || '';
    return t === '单选题' || t === '判断题';
  },

  // ===== 提交答案 =====
  async onSubmit() {
    const { detail, selected, answerText, submitted } = this.data;
    if (submitted) {
      // 已提交：跳到下一题（刷题模式）
      this.nextQuestion();
      return;
    }
    if (!detail) return;

    let answer;
    if (this.isChoice()) {
      if (selected === null || selected === undefined) {
        wx.showToast({ title: '请先选择一个答案', icon: 'none' });
        return;
      }
      answer = this.data.options[selected].text;
    } else {
      if (!answerText.trim()) {
        wx.showToast({ title: '请输入你的答案', icon: 'none' });
        return;
      }
      answer = answerText.trim();
    }

    wx.showLoading({ title: '提交中', mask: true });
    try {
      await auth.ensureLogin();
      const duration = this.elapsedSeconds();
      const res = await service.questionSubmit({ questionId: detail.id, answer, duration });
      wx.hideLoading();
      this.setData({
        submitted: true,
        isCorrect: !!res.isCorrect,
        correctAnswer: res.correctAnswer || '',
        analysis: detail.analysis || ''
      });
      if (res.isCorrect) {
        wx.vibrateShort && wx.vibrateShort({ type: 'light' });
      }
    } catch (e) {
      wx.hideLoading();
    }
  },

  // ===== 顺序模式下一题 =====
  nextQuestion() {
    const list = this.seqList();
    const cur = this.currentIndex(this.data.detail);
    if (cur < 0 || cur + 1 >= list.length) {
      wx.showToast({ title: '已是最后一题', icon: 'none' });
      return;
    }
    this.loadCurrent(list[cur + 1].id);
  },

  // ===== 上一题（顺序模式） =====
  prevQuestion() {
    const list = this.seqList();
    const cur = this.currentIndex(this.data.detail);
    if (cur <= 0) {
      wx.showToast({ title: '已是第一题', icon: 'none' });
      return;
    }
    this.loadCurrent(list[cur - 1].id);
  },

  // ===== 返回 =====
  onBack() {
    wx.navigateBack();
  }
});

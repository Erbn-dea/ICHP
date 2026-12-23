// pages/search/search.js
/**
 * 搜索页
 *  - 同时检索非遗项目（/api/heritage）与体验路线（/api/route）
 *  - 关键词走后端 keyword 参数（名称/简介/地区）
 *  - 支持搜索历史（本地存储）
 */
const service = require('../../utils/service');

const HISTORY_KEY = 'search_history';
const MAX_HISTORY = 10;

Page({
  data: {
    statusBarHeight: 20,
    keyword: '',        // 输入框内容
    queried: '',        // 实际搜索过的关键词（用于空态提示）
    heritage: [],
    routes: [],
    loading: false,
    searched: false,    // 是否已执行过搜索
    history: [],
    recommend: [],      // 无结果时的「为你推荐」兜底（避免走到死胡同）
    // 热门搜索词：优先取后端按**真实搜索日志**统计的结果（GET /api/search/hot），
    // 这里的预设值仅作兜底 —— 冷启动（日志为空）或接口异常时仍保证有词可点
    hotWords: ['苏绣', '昆曲', '京剧', '剪纸', '二十四节气', '龙泉青瓷', '太极拳', '木卡姆']
  },

  onLoad() {
    const sys = wx.getWindowInfo();
    this.setData({
      statusBarHeight: (sys && sys.statusBarHeight) || 20,
      history: wx.getStorageSync(HISTORY_KEY) || []
    });
    this.loadHotWords();
  },

  // ===== 返回 =====
  onBack() {
    wx.navigateBack();
  },

  // ===== 输入 =====
  onInput(e) {
    this.setData({ keyword: e.detail.value });
  },

  // ===== 清空输入 =====
  onClear() {
    this.setData({
      keyword: '',
      searched: false,
      queried: '',
      heritage: [],
      routes: [],
      recommend: []
    });
  },

  // ===== 键盘确认搜索 =====
  onConfirm() {
    this.doSearch();
  },

  // ===== 点击历史/热词 =====
  onWordTap(e) {
    const { word } = e.currentTarget.dataset;
    this.setData({ keyword: word });
    this.doSearch();
  },

  // ===== 执行搜索 =====
  async doSearch() {
    const keyword = (this.data.keyword || '').trim();
    if (!keyword) {
      wx.showToast({ title: '请输入搜索关键词', icon: 'none' });
      return;
    }
    this.setData({ loading: true, searched: true, queried: keyword, recommend: [] });
    try {
      const [hData, rData] = await Promise.all([
        service.heritageList({ keyword, pageSize: 100 }),
        service.routeList({ keyword, pageSize: 100 })
      ]);
      const heritage = ((hData && hData.list) || []).map((h) => ({
        id: h.id,
        name: h.name,
        letter: (h.name || '遗').charAt(0),
        category: h.category,
        level: h.level,
        region: h.region,
        summary: h.summary || ''
      }));
      const routes = ((rData && rData.list) || []).map((r) => ({
        id: r.id,
        name: r.name,
        category: r.category,
        duration: r.duration || '',
        distance: r.distance ? `${parseFloat(r.distance)}km` : '',
        desc: r.description || ''
      }));
      this.setData({ heritage, routes, loading: false });
      this.saveHistory(keyword);
      // 上报搜索行为（后端热词统计的数据来源）：失败不影响搜索本身，静默忽略
      this.reportSearch(keyword, heritage.length + routes.length);
      // 一条都没搜到：拉一批推荐兜底，不让用户走到死胡同
      if (!heritage.length && !routes.length) this.loadRecommend();
    } catch (e) {
      this.setData({ heritage: [], routes: [], loading: false });
      this.loadRecommend();
    }
  },

  // ===== 上报关键词（用于后端热词真实统计） =====
  reportSearch(keyword, resultCount) {
    service.searchLog({ keyword, resultCount }).catch(() => {});
  },

  // ===== 加载热词：优先用后端真实统计，取不到则保留本地预设词 =====
  async loadHotWords() {
    try {
      const data = await service.searchHot({ limit: 8 });
      const list = (data && data.list) || [];
      if (list.length) this.setData({ hotWords: list });
    } catch (e) {
      // 冷启动（日志为空）或接口异常：保持预设词，不影响使用
    }
  },

  // ===== 无结果兜底：拉一批推荐（最新入库的非遗） =====
  async loadRecommend() {
    try {
      const data = await service.heritageList({ pageSize: 6 });
      const recommend = ((data && data.list) || []).map((h) => ({
        id: h.id,
        name: h.name,
        letter: (h.name || '遗').charAt(0),
        category: h.category,
        level: h.level,
        region: h.region,
        summary: h.summary || ''
      }));
      this.setData({ recommend });
    } catch (e) {
      this.setData({ recommend: [] });
    }
  },

  // ===== 保存搜索历史 =====
  saveHistory(keyword) {
    const list = (wx.getStorageSync(HISTORY_KEY) || []).filter((w) => w !== keyword);
    list.unshift(keyword);
    const history = list.slice(0, MAX_HISTORY);
    wx.setStorageSync(HISTORY_KEY, history);
    this.setData({ history });
  },

  // ===== 清空历史 =====
  onClearHistory() {
    wx.showModal({
      title: '清空搜索历史',
      content: '确定清空全部搜索历史吗？',
      confirmColor: '#b8541f',
      success: (res) => {
        if (!res.confirm) return;
        wx.removeStorageSync(HISTORY_KEY);
        this.setData({ history: [] });
      }
    });
  },

  // ===== 跳非遗详情 =====
  goHeritage(e) {
    const { id } = e.currentTarget.dataset;
    wx.navigateTo({ url: `/pages/detail/detail?id=${id}` });
  },

  // ===== 跳路线详情 =====
  goRoute(e) {
    const { id } = e.currentTarget.dataset;
    wx.navigateTo({ url: `/pages/route/detail?id=${id}` });
  }
});

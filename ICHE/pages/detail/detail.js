// pages/detail/detail.js
/**
 * 非遗详情页
 *  - 展示单项非遗的完整介绍/起源/技艺
 *  - 支持收藏 / 取消收藏（需登录，调用 /api/user/favorites）
 *  - 由首页翻牌卡片、收藏夹、随手笔记等入口进入
 */
const service = require('../../utils/service');
const auth = require('../../utils/auth');
const config = require('../../utils/config');

Page({
  data: {
    id: null,
    statusBarHeight: 20,
    detail: null,     // 后端返回的完整详情对象
    loading: true,
    isFav: false,     // 当前是否已收藏
    coverError: false, // 封面图加载失败标记（回退渐变底）
    similar: [],      // 同类非遗推荐（同分类、排除自身）
    // 兜底展示结构（后端某些字段可能为空）
    view: {
      name: '',
      category: '',
      level: '',
      region: '',
      summary: '',
      intro: '',
      origin: '',
      skill: '',
      cover: '',
      gallery: []
    }
  },

  onLoad(options) {
    const sys = wx.getWindowInfo();
    const id = parseInt(options.id, 10);
    this.setData({
      id,
      statusBarHeight: (sys && sys.statusBarHeight) || 20
    });
    if (id) this.loadDetail(id);
  },

  // ===== 返回 =====
  onBack() {
    wx.navigateBack();
  },

  // ===== 封面图加载失败：隐藏图片，回退渐变底 =====
  onCoverError() {
    this.setData({ coverError: true });
  },

  // ===== 加载详情 =====
  loadDetail(id) {
    this.setData({ loading: true });
    service
      .heritageDetail(id)
      .then((d) => {
        if (!d) {
          this.setData({ loading: false });
          return;
        }
        // 图集为 JSON 数组字符串，解析失败回退为空数组
        let gallery = [];
        try {
          const parsed = JSON.parse(d.gallery || '[]');
          if (Array.isArray(parsed)) gallery = parsed;
        } catch (e) { gallery = []; }
        const view = {
          name: d.name || '',
          category: d.category || '',
          level: d.level || '',
          region: d.region || '',
          summary: d.summary || '',
          intro: d.intro || d.summary || '',
          origin: d.origin || '',
          skill: d.skill || '',
          cover: config.resolveImage(d.cover || ''),
          gallery: gallery.map((u) => config.resolveImage(u || '')).filter(Boolean)
        };
        this.setData({ detail: d, view, loading: false });
        this.checkFavorite();
        // 同类非遗推荐（同分类、排除自身）
        this.loadSimilar(d.category || '', id);
      })
      .catch(() => this.setData({ loading: false }));
  },

  // ===== 同类非遗推荐（复用列表接口按分类取，排除自身） =====
  async loadSimilar(category, id) {
    if (!category) return;
    try {
      const data = await service.heritageList({ category, pageSize: 8 });
      const similar = ((data && data.list) || [])
        .filter((h) => Number(h.id) !== Number(id))
        .slice(0, 6)
        .map((h) => ({
          id: h.id,
          name: h.name,
          level: h.level,
          region: h.region,
          summary: h.summary || ''
        }));
      this.setData({ similar });
    } catch (e) {
      this.setData({ similar: [] });
    }
  },

  // ===== 检查是否已收藏（用收藏列表匹配） =====
  async checkFavorite() {
    try {
      // 未登录（或已主动退出）时不查收藏状态：详情页属浏览场景，不弹登录引导
      if (!auth.getToken()) return;
      await auth.ensureLogin();
      const list = await service.favoriteList();
      const fav = (list || []).find((f) => Number(f.heritage_id) === Number(this.data.id));
      this.setData({ isFav: !!fav });
    } catch (e) {
      // 未登录/失败保持默认
    }
  },

  // ===== 收藏 / 取消收藏 =====
  async onToggleFav() {
    const { id, isFav } = this.data;
    if (!id) return;
    wx.showLoading({ title: isFav ? '取消中' : '收藏中', mask: true });
    try {
      await auth.ensureLogin();
      if (isFav) {
        await service.removeFavorite(id);
      } else {
        await service.addFavorite(id);
      }
      const next = !isFav;
      this.setData({ isFav: next });
      wx.hideLoading();
      wx.showToast({
        title: next ? '已加入收藏夹' : '已取消收藏',
        icon: 'none'
      });
    } catch (e) {
      wx.hideLoading();
    }
  },

  // ===== 记录笔记：跳转随手笔记页并自动打开编辑器、预关联当前非遗 =====
  onAddNote() {
    const { id, view } = this.data;
    if (!id) return;
    const name = encodeURIComponent(view.name || '');
    wx.navigateTo({
      url: `/pages/note/note?heritageId=${id}&name=${name}&autoOpen=1`
    });
  },

  // ===== 跳转同类非遗详情 =====
  goSimilar(e) {
    const { id } = e.currentTarget.dataset;
    if (!id || Number(id) === Number(this.data.id)) return;
    wx.navigateTo({ url: `/pages/detail/detail?id=${id}` });
  },

  // ===== 分享 =====
  onShareAppMessage() {
    const { view } = this.data;
    return {
      title: `非遗 · ${view.name || '发现匠心之美'}`,
      path: `/pages/detail/detail?id=${this.data.id}`
    };
  },

  // 分享到朋友圈
  onShareTimeline() {
    const { view, id } = this.data;
    return {
      title: `非遗小百科 · ${view.name || '发现匠心之美'}`,
      query: `id=${id}`
    };
  }
});

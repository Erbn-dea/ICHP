// pages/my/favorite.js
/**
 * 收藏夹页
 *  - 分两组展示：非遗项目（/api/user/favorites）+ 体验路线（/api/user/favorite-routes）
 *  - 支持取消收藏、点击进入对应详情
 * 说明：两类收藏在后端同一张 favorite 表里，靠 target_type 区分。
 */
const service = require('../../utils/service');
const auth = require('../../utils/auth');

Page({
  data: {
    statusBarHeight: 20,
    list: [],        // 非遗收藏
    routeList: [],   // 路线收藏
    total: 0,        // 两类合计（顶部计数）
    loading: true,
    empty: false
  },

  onLoad() {
    this._first = true;
    const sys = wx.getWindowInfo();
    this.setData({ statusBarHeight: (sys && sys.statusBarHeight) || 20 });
    this.loadFavorites();
  },

  onShow() {
    // 从详情/路线页返回可能改变了收藏状态，重新拉取（跳过首次 onShow 避免与 onLoad 重复）
    if (!this._first) {
      this.loadFavorites(true);
    }
    this._first = false;
  },

  // ===== 加载收藏列表（两类并发拉取） =====
  async loadFavorites(silent = false) {
    this.setData({ loading: !silent });
    try {
      await auth.ensureLogin();
      const [favData, routeFavData] = await Promise.all([
        service.favoriteList(),
        // 路线收藏拉取失败不影响非遗收藏的展示
        service.favoriteRouteList().catch(() => [])
      ]);

      const list = (favData || []).map((f) => ({
        id: f.heritage_id,
        name: f.name,
        letter: (f.name || '藏').charAt(0),
        category: f.category,
        cover: f.cover || '',
        summary: f.summary || '',
        level: f.level || '',
        region: f.region || '',
        createdAt: f.created_at || ''
      }));

      const routeList = (routeFavData || []).map((f) => ({
        id: f.route_id,
        name: f.name,
        letter: (f.name || '线').charAt(0),
        category: f.category,
        summary: f.summary || '',
        duration: f.duration || '',
        distance: f.distance ? `${parseFloat(f.distance)}km` : '',
        createdAt: f.created_at || ''
      }));

      this.setData({
        list,
        routeList,
        total: list.length + routeList.length,
        loading: false,
        empty: list.length === 0 && routeList.length === 0
      });
    } catch (e) {
      this.setData({ loading: false, empty: true });
    }
  },

  // ===== 返回 =====
  onBack() {
    wx.navigateBack();
  },

  // ===== 点击进入非遗详情 =====
  goDetail(e) {
    const { id } = e.currentTarget.dataset;
    wx.navigateTo({ url: `/pages/detail/detail?id=${id}` });
  },

  // ===== 点击进入路线详情 =====
  goRouteDetail(e) {
    const { id } = e.currentTarget.dataset;
    wx.navigateTo({ url: `/pages/route/detail?id=${id}` });
  },

  // ===== 取消收藏（非遗）=====
  async onRemove(e) {
    const { id } = e.currentTarget.dataset;
    const target = this.data.list.find((i) => Number(i.id) === Number(id));
    if (!target) return;
    const ok = await this.confirmRemove(target.name);
    if (!ok) return;
    wx.showLoading({ title: '处理中', mask: true });
    try {
      await auth.ensureLogin();
      await service.removeFavorite(id);
      wx.hideLoading();
      const list = this.data.list.filter((i) => Number(i.id) !== Number(id));
      this.setData({
        list,
        total: list.length + this.data.routeList.length,
        empty: list.length === 0 && this.data.routeList.length === 0
      });
      wx.showToast({ title: '已取消收藏', icon: 'none' });
    } catch (err) {
      wx.hideLoading();
    }
  },

  // ===== 取消收藏（体验路线）=====
  async onRemoveRoute(e) {
    const { id } = e.currentTarget.dataset;
    const target = this.data.routeList.find((i) => Number(i.id) === Number(id));
    if (!target) return;
    const ok = await this.confirmRemove(target.name);
    if (!ok) return;
    wx.showLoading({ title: '处理中', mask: true });
    try {
      await auth.ensureLogin();
      await service.removeRouteFavorite(id);
      wx.hideLoading();
      const routeList = this.data.routeList.filter((i) => Number(i.id) !== Number(id));
      this.setData({
        routeList,
        total: this.data.list.length + routeList.length,
        empty: this.data.list.length === 0 && routeList.length === 0
      });
      wx.showToast({ title: '已取消收藏', icon: 'none' });
    } catch (err) {
      wx.hideLoading();
    }
  },

  // ===== 取消收藏二次确认 =====
  confirmRemove(name) {
    return new Promise((resolve) => {
      wx.showModal({
        title: '取消收藏',
        content: `确定不再收藏「${name}」吗？`,
        confirmColor: '#b8541f',
        success: (r) => resolve(r.confirm),
        fail: () => resolve(false)
      });
    });
  }
});

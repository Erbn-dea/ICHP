// pages/route/route.js
const service = require('../../utils/service');
const config = require('../../utils/config');
const auth = require('../../utils/auth');

Page({
  data: {
    // 地图中心
    mapCenter: {
      latitude: 30.2741,
      longitude: 120.1551
    },
    mapScale: 13,
    mapExpanded: false,

    // 标记点（由后端点位接口加载，加载前为空）
    markers: [],

    // 筛选标签（对应后端 route.category）
    filterTags: [
      { id: 0, name: '全部', active: true },
      { id: 1, name: '传统技艺', active: false },
      { id: 2, name: '民俗', active: false },
      { id: 3, name: '传统戏剧', active: false },
      { id: 4, name: '传统美术', active: false },
      { id: 5, name: '传统音乐', active: false },
      { id: 6, name: '传统体育、游艺与杂技', active: false }
    ],

    // 当前分类
    currentCategory: '',

    // 搜索关键词
    keyword: '',

    // 排序方式：hot=热度 / distance=距离 / time=行程天数
    sort: 'hot',

    // 路线数据（由后端接口加载）
    routeList: [],

    // 加载态（首次加载/切换分类时展示骨架屏）
    loading: true
  },

  onLoad() {
    this.loadRouteOptions();
    this.loadRoutes();
    this.loadPoints();
  },

  onShow() {
    // 从收藏夹返回时收藏态可能已变化，重新同步一次（未登录时内部跳过）
    if (this.data.routeList.length) this.syncFavState();
  },

  // ===== 加载分类标签字典（由后端数据生成，避免写死后与数据不同步） =====
  loadRouteOptions() {
    service
      .routeOptions()
      .then((data) => {
        const categories = (data && data.categories) || [];
        if (!categories.length) return;
        const filterTags = [{ id: 0, name: '全部', active: true }].concat(
          categories.map((name, i) => ({ id: i + 1, name, active: false }))
        );
        this.setData({ filterTags });
      })
      .catch(() => {
        // 拉取失败时保留默认标签，不影响使用
      });
  },

  // ===== 加载路线列表（可按分类 + 关键词筛选） =====
  loadRoutes() {
    const { currentCategory, keyword } = this.data;
    this.setData({ loading: true });
    service
      .routeList({ category: currentCategory, keyword, pageSize: 50 })
      .then((data) => {
        const list = (data && data.list) || [];
        let routeList = list.map((r) => {
          // 从 duration（如"2日"）取天数
          const daysMatch = String(r.duration || '').match(/(\d+)/);
          const days = daysMatch ? Number(daysMatch[1]) : 1;
          return {
            id: r.id,
            name: r.name,
            category: r.category,
            duration: r.duration || `${days}日`,
            days,
            distance: r.distance ? `${parseFloat(r.distance)}km` : '',
            distanceNum: r.distance ? parseFloat(r.distance) : 0,
            hot: r.hot || 0,
            desc: r.description || '',
            cover: config.resolveImage(r.cover || ''),
            coverText: r.name,
            tags: r.category ? [r.category] : [],
            isFav: false
          };
        });
        routeList = this.sortList(routeList);
        this.setData({ routeList, loading: false });
        // 拉取已收藏的路线并回显收藏态（未登录时内部会跳过）
        this.syncFavState();
      })
      .catch(() => {
        this.setData({ routeList: [], loading: false });
      });
  },

  // ===== 同步收藏态：取「已收藏的路线」，回显到列表卡片 =====
  async syncFavState() {
    // 未登录/已主动退出时不查：列表页属浏览场景，不弹登录引导
    if (!auth.getToken()) return;
    try {
      const list = await service.favoriteRouteList();
      const favIds = new Set((list || []).map((f) => Number(f.route_id)));
      const routeList = this.data.routeList.map((item) => ({
        ...item,
        isFav: favIds.has(Number(item.id))
      }));
      this.setData({ routeList });
    } catch (e) {
      // 未登录或网络失败：保持默认未收藏态，不影响浏览
    }
  },

  // ===== 排序（热度/距离/时间） =====
  sortList(list) {
    const sort = this.data.sort;
    const arr = list.slice();
    if (sort === 'distance') {
      arr.sort((a, b) => a.distanceNum - b.distanceNum);
    } else if (sort === 'time') {
      arr.sort((a, b) => a.days - b.days);
    } else {
      arr.sort((a, b) => b.hot - a.hot);
    }
    return arr;
  },

  // ===== 加载点位作为地图标记 =====
  loadPoints() {
    service
      .pointList({ pageSize: 100 })
      .then((data) => {
        const list = (data && data.list) || [];
        const markers = list.map((p) => ({
          id: p.id,
          latitude: parseFloat(p.latitude),
          longitude: parseFloat(p.longitude),
          title: p.name,
          width: 32,
          height: 32
        }));
        const patch = { markers };
        if (markers.length) {
          patch.mapCenter = {
            latitude: markers[0].latitude,
            longitude: markers[0].longitude
          };
        }
        this.setData(patch);
      })
      .catch(() => {});
  },

  // ===== 返回 =====
  onBack() {
    wx.navigateBack();
  },

  // ===== 搜索：跳转搜索页 =====
  onSearchTap() {
    wx.navigateTo({ url: '/pages/search/search' });
  },

  // ===== 地图展开/收起 =====
  onMapExpand() {
    this.setData({
      mapExpanded: !this.data.mapExpanded
    });
  },

  // ===== 地图切换：进入完整地图页 =====
  onMapSwitch() {
    // 完整地图页需按路线展示，这里取当前列表第一条路线
    const first = this.data.routeList[0];
    if (!first) {
      wx.showToast({ title: '暂无可查看的路线', icon: 'none' });
      return;
    }
    wx.navigateTo({ url: `/pages/route/map?id=${first.id}` });
  },

  // ===== 附近非遗：进入定位 + 半径检索页 =====
  onNearby() {
    wx.navigateTo({ url: '/pages/route/nearby' });
  },

  // ===== 标记点点击 =====
  onMarkerTap(e) {
    const { markerId } = e.detail;
    const marker = this.data.markers.find((m) => Number(m.id) === Number(markerId));
    if (marker) {
      wx.openLocation({
        latitude: marker.latitude,
        longitude: marker.longitude,
        name: marker.title,
        scale: 16
      });
    }
  },

  // ===== 筛选标签点击（按分类重新加载） =====
  onTagTap(e) {
    const index = e.currentTarget.dataset.index;
    // 用 map 生成新数组（不能原地改属性，否则同一引用会被 setData diff 忽略、高亮不切换）
    const filterTags = this.data.filterTags.map((item, i) => ({
      ...item,
      active: i === index
    }));
    const currentCategory = index === 0 ? '' : filterTags[index].name;
    this.setData({ filterTags, currentCategory });
    this.loadRoutes();
  },

  // ===== 排序（本地按当前 sort 重新排序） =====
  onSortTap() {
    const options = ['按热度排序', '按距离排序', '按行程天数排序'];
    const keys = ['hot', 'distance', 'time'];
    wx.showActionSheet({
      itemList: options,
      success: (res) => {
        const sort = keys[res.tapIndex];
        this.setData({ sort });
        this.setData({ routeList: this.sortList(this.data.routeList) });
      }
    });
  },

  // ===== 收藏切换（真实写入后端收藏夹） =====
  async onToggleFav(e) {
    const id = Number(e.currentTarget.dataset.id);
    if (!id) return;
    const target = this.data.routeList.find((item) => Number(item.id) === id);
    if (!target) return;
    const next = !target.isFav;

    wx.showLoading({ title: next ? '收藏中' : '取消中', mask: true });
    try {
      // 未登录时会走登录引导（主动退出状态下弹「去登录」）
      await auth.ensureLogin();
      if (next) {
        await service.addRouteFavorite(id);
      } else {
        await service.removeRouteFavorite(id);
      }
      wx.hideLoading();
      // 用 map 生成新数组（不能原地改属性，否则同一引用会被 setData diff 忽略、收藏态不切换）
      const routeList = this.data.routeList.map((item) =>
        Number(item.id) === id ? { ...item, isFav: next } : item
      );
      this.setData({ routeList });
      wx.showToast({
        title: next ? '已加入收藏夹' : '已取消收藏',
        icon: 'none',
        duration: 1200
      });
    } catch (err) {
      wx.hideLoading();
    }
  },

  // ===== 封面图加载失败：隐藏图片，回退占位底色 =====
  onCoverError(e) {
    const index = e.currentTarget.dataset.index;
    // 用 map 生成新数组，保证 setData 能感知变化
    const routeList = this.data.routeList.map((item, i) =>
      i === index ? { ...item, coverError: true } : item
    );
    this.setData({ routeList });
  },

  // ===== 路线详情：跳转路线详情页 =====
  onRouteDetail(e) {
    const id = e.currentTarget.dataset.id;
    if (!id) return;
    wx.navigateTo({ url: `/pages/route/detail?id=${id}` });
  },

  // ===== 分享 =====
  onShareAppMessage() {
    return {
      title: '非遗研学路线 · 跟着手艺去旅行',
      path: '/pages/route/route'
    };
  }
});

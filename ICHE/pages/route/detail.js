// pages/route/detail.js
/**
 * 路线详情页
 *  - 展示路线介绍 + 沿途点位（按 sort 顺序）
 *  - 地图以 markers + polyline 连成完整游览线路
 *  - 点击地图进入完整地图页（/pages/route/map）查看与导航
 */
const service = require('../../utils/service');

const PIE_ICON = '/images/icon-route-change.png';

Page({
  data: {
    statusBarHeight: 20,
    id: null,
    loading: true,
    route: null,
    points: [],
    center: null,
    markers: [],
    polyline: [],
    mapScale: 11,
    // 展示字段（后端部分字段可能为空，做兜底）
    view: {
      name: '',
      category: '',
      duration: '',
      distance: '',
      desc: ''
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

  // ===== 加载路线详情 + 点位 =====
  async loadDetail(id) {
    this.setData({ loading: true });
    try {
      const [route, pointsData] = await Promise.all([
        service.routeDetail(id),
        service.routePoints(id)
      ]);

      const rawPoints = (pointsData && pointsData.list) || [];
      const center = (pointsData && pointsData.center) || null;

      // 点位视图数据
      const points = rawPoints.map((p, i) => ({
        id: p.id,
        order: i + 1,
        name: p.name,
        address: p.address || '',
        intro: p.intro || '',
        heritageName: p.heritage_name || '',
        heritageId: p.heritage_id,
        latitude: Number(p.latitude),
        longitude: Number(p.longitude)
      }));

      // 地图标记（callout 常显序号与名称）
      const markers = points
        .filter((p) => p.latitude && p.longitude)
        .map((p) => ({
          id: p.id,
          latitude: p.latitude,
          longitude: p.longitude,
          title: p.name,
          iconPath: PIE_ICON,
          width: 28,
          height: 28,
          callout: {
            content: `${p.order}. ${p.name}`,
            color: '#3b2a1a',
            fontSize: 12,
            borderRadius: 8,
            bgColor: '#ffffff',
            padding: 6,
            display: 'ALWAYS',
            textAlign: 'center'
          }
        }));

      // 连线：按点位顺序串成游览路线
      const polyline = points.length > 1
        ? [{
            points: points
              .filter((p) => p.latitude && p.longitude)
              .map((p) => ({ latitude: p.latitude, longitude: p.longitude })),
            color: '#c89b68',
            width: 4,
            arrowLine: true,
            borderColor: '#ffffff',
            borderWidth: 1
          }]
        : [];

      const view = {
        name: (route && route.name) || '',
        category: (route && route.category) || '',
        duration: (route && route.duration) || '',
        distance: route && route.distance ? `${parseFloat(route.distance)}km` : '',
        desc: (route && route.description) || ''
      };

      this.setData({
        route,
        view,
        points,
        center,
        markers,
        polyline,
        loading: false
      });
    } catch (e) {
      this.setData({ loading: false });
    }
  },

  // ===== 点击标记：滚动到对应点位 =====
  onMarkerTap(e) {
    const { markerId } = e.detail;
    const index = this.data.points.findIndex((p) => Number(p.id) === Number(markerId));
    if (index < 0) return;
    this.setData({ scrollIntoView: `point-${markerId}` });
  },

  // ===== 进入完整地图页 =====
  goMap() {
    const { id } = this.data;
    if (!id) return;
    wx.navigateTo({ url: `/pages/route/map?id=${id}` });
  },

  // ===== 导航到某点位 =====
  onNavigate(e) {
    const { lat, lng, name } = e.currentTarget.dataset;
    if (!lat || !lng) {
      wx.showToast({ title: '该点位暂无坐标', icon: 'none' });
      return;
    }
    wx.openLocation({
      latitude: Number(lat),
      longitude: Number(lng),
      name: name || '非遗点位',
      scale: 16
    });
  },

  // ===== 点位关联的非遗项目 =====
  goHeritage(e) {
    const { id } = e.currentTarget.dataset;
    if (id) {
      wx.navigateTo({ url: `/pages/detail/detail?id=${id}` });
    }
  },

  // ===== 分享 =====
  onShareAppMessage() {
    const { view, id } = this.data;
    return {
      title: `非遗研学路线 · ${view.name || '跟着手艺去旅行'}`,
      path: `/pages/route/detail?id=${id}`
    };
  }
});

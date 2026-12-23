// pages/route/map.js
/**
 * 完整地图页
 *  - 全屏地图展示路线全部点位（markers + polyline 连线）
 *  - 底部浮层列出点位，点击可定位/导航
 *  - 支持「查看全部」重新框选所有点位
 */
const service = require('../../utils/service');

const PIE_ICON = '/images/icon-route-change.png';

Page({
  data: {
    statusBarHeight: 20,
    id: null,
    loading: true,
    routeName: '',
    points: [],
    center: null,
    markers: [],
    polyline: [],
    mapScale: 11,
    activeId: null,       // 当前选中点位
    scrollIntoView: ''
  },

  onLoad(options) {
    const sys = wx.getWindowInfo();
    const id = parseInt(options.id, 10);
    this.setData({
      id,
      statusBarHeight: (sys && sys.statusBarHeight) || 20
    });
    if (id) this.loadMap(id);
  },

  // ===== 返回 =====
  onBack() {
    wx.navigateBack();
  },

  // ===== 加载路线与点位 =====
  async loadMap(id) {
    this.setData({ loading: true });
    try {
      const [route, pointsData] = await Promise.all([
        service.routeDetail(id),
        service.routePoints(id)
      ]);
      const rawPoints = (pointsData && pointsData.list) || [];
      const center = (pointsData && pointsData.center) || null;

      const points = rawPoints.map((p, i) => ({
        id: p.id,
        order: i + 1,
        name: p.name,
        address: p.address || '',
        intro: p.intro || '',
        latitude: Number(p.latitude),
        longitude: Number(p.longitude)
      }));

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
            display: 'BYCLICK',
            textAlign: 'center'
          }
        }));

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

      this.setData({
        routeName: (route && route.name) || '',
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

  // ===== 点击标记 =====
  onMarkerTap(e) {
    const { markerId } = e.detail;
    const target = this.data.points.find((p) => Number(p.id) === Number(markerId));
    if (!target) return;
    this.setData({
      activeId: target.id,
      center: { latitude: target.latitude, longitude: target.longitude },
      mapScale: 15,
      scrollIntoView: `mp-${target.id}`
    });
  },

  // ===== 点击底部点位卡片：地图定位 =====
  onPointTap(e) {
    const { id } = e.currentTarget.dataset;
    const target = this.data.points.find((p) => Number(p.id) === Number(id));
    if (!target || !target.latitude) return;
    this.setData({
      activeId: target.id,
      center: { latitude: target.latitude, longitude: target.longitude },
      mapScale: 15
    });
  },

  // ===== 重新框选全部点位 =====
  onFitAll() {
    const { center } = this.data;
    if (!center) return;
    // 必须构造新对象：直接回写同一引用会被 setData diff 忽略，地图不会重新定位
    this.setData({
      center: { latitude: Number(center.latitude), longitude: Number(center.longitude) },
      mapScale: 11,
      activeId: null,
      scrollIntoView: ''
    });
  },

  // ===== 导航 =====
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

  // ===== 分享 =====
  onShareAppMessage() {
    const { routeName, id } = this.data;
    return {
      title: `非遗研学路线地图 · ${routeName || '跟着手艺去旅行'}`,
      path: `/pages/route/map?id=${id}`
    };
  }
});

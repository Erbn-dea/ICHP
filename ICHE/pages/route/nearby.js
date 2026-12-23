// pages/route/nearby.js
/**
 * 附近非遗页
 *  - 微信定位（gcj02）后按所选半径算出经纬度包围盒，
 *    调 /api/point 的范围查询接口拉点位（后端已支持 minLat/maxLat/minLng/maxLng，
 *    走 idx_latlng 复合索引，无需新增接口）
 *  - 前端再用 Haversine 精算距离、过滤半径内点位，按距离升序展示
 *  - 支持切换半径（5/20/50/100 km）、重新定位、点击点位导航
 *
 * 注意：使用 wx.getLocation 需在小程序后台「开发-接口设置」里申请「位置接口」权限，
 *       并在 app.json 的 requiredPrivateInfos 中声明 getLocation（已配置）。
 */
const service = require('../../utils/service');

const RADII = [5, 20, 50, 100];   // 可选半径（km）
const DEFAULT_RADIUS = 50;
const MARKER_ICON = '/images/icon-route-change.png';

/** 两点球面距离（km，Haversine） */
function distanceKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLng = rad(lng2 - lng1);
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
    + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * R * Math.asin(Math.sqrt(a));
}

/** 距离展示文案 */
function formatDistance(km) {
  if (km < 1) return `${Math.round(km * 1000)} m`;
  return `${km.toFixed(1)} km`;
}

Page({
  data: {
    statusBarHeight: 20,
    locating: false,
    loading: false,
    denied: false,          // 定位授权被拒
    location: null,         // { latitude, longitude }
    radiusOptions: RADII,
    radius: DEFAULT_RADIUS,
    radiusText: '',
    points: [],             // 半径内点位（按距离升序）
    markers: [],
    mapScale: 8,
    activeId: null
  },

  onLoad() {
    const sys = wx.getWindowInfo();
    this.setData({ statusBarHeight: (sys && sys.statusBarHeight) || 20 });
    this.locate();
  },

  // ===== 定位并加载附近点位 =====
  locate() {
    this.setData({ locating: true, denied: false });
    wx.getLocation({
      type: 'gcj02',
      success: (res) => {
        this.setData({
          location: { latitude: res.latitude, longitude: res.longitude },
          locating: false
        });
        this.loadNearby();
      },
      fail: (err) => {
        // 区分「用户拒绝授权」与「定位服务不可用」，给不同的引导
        const msg = String((err && err.errMsg) || '');
        const denied = msg.indexOf('auth deny') >= 0 || msg.indexOf('auth denied') >= 0;
        this.setData({ locating: false, denied });
        if (!denied) {
          wx.showToast({ title: '定位失败，请检查手机定位是否开启', icon: 'none' });
        }
      }
    });
  },

  // ===== 由中心点 + 半径算出经纬度包围盒（纬度 1°≈111km，经度按纬度收缩） =====
  bbox(lat, lng, radiusKm) {
    const latDelta = radiusKm / 111;
    const cos = Math.max(0.01, Math.cos((lat * Math.PI) / 180));
    const lngDelta = radiusKm / (111 * cos);
    return {
      minLat: lat - latDelta,
      maxLat: lat + latDelta,
      minLng: lng - lngDelta,
      maxLng: lng + lngDelta
    };
  },

  // ===== 加载附近点位 =====
  loadNearby() {
    const { location, radius } = this.data;
    if (!location) return;

    this.setData({ loading: true });
    const box = this.bbox(location.latitude, location.longitude, radius);

    service
      .pointList({
        minLat: box.minLat,
        maxLat: box.maxLat,
        minLng: box.minLng,
        maxLng: box.maxLng,
        pageSize: 100
      })
      .then((data) => {
        const points = ((data && data.list) || [])
          .map((p) => {
            const lat = Number(p.latitude);
            const lng = Number(p.longitude);
            return {
              id: p.id,
              name: p.name,
              address: p.address || '',
              intro: p.intro || '',
              latitude: lat,
              longitude: lng,
              distance: distanceKm(location.latitude, location.longitude, lat, lng)
            };
          })
          // 包围盒是矩形，这里用真实球面距离做一次圆形过滤
          .filter((p) => p.latitude && p.longitude && p.distance <= radius)
          .sort((a, b) => a.distance - b.distance)
          .map((p) => ({ ...p, distanceText: formatDistance(p.distance) }));

        this.setData({
          points,
          markers: this.buildMarkers(points),
          radiusText: formatDistance(radius),
          loading: false
        });
      })
      .catch(() => this.setData({ loading: false }));
  },

  // ===== 生成地图标记（含距离标注） =====
  buildMarkers(points) {
    return points.map((p) => ({
      id: p.id,
      latitude: p.latitude,
      longitude: p.longitude,
      title: p.name,
      iconPath: MARKER_ICON,
      width: 28,
      height: 28,
      callout: {
        content: `${p.name}（${p.distanceText}）`,
        color: '#3b2a1a',
        fontSize: 12,
        borderRadius: 8,
        bgColor: '#ffffff',
        padding: 6,
        display: 'BYCLICK',
        textAlign: 'center'
      }
    }));
  },

  // ===== 切换半径 =====
  onRadiusTap(e) {
    const radius = Number(e.currentTarget.dataset.radius);
    if (!radius || radius === this.data.radius) return;
    this.setData({ radius });
    this.loadNearby();
  },

  // ===== 点击列表项：地图聚焦 =====
  onPointTap(e) {
    const id = Number(e.currentTarget.dataset.id);
    const target = this.data.points.find((p) => Number(p.id) === id);
    if (!target) return;
    this.setData({
      activeId: id,
      mapScale: 12
    });
    this._mapCtx = this._mapCtx || wx.createMapContext('nearbyMap', this);
    this._mapCtx.moveToLocation({
      latitude: target.latitude,
      longitude: target.longitude
    });
  },

  // ===== 回到我的位置 =====
  onBackToMe() {
    const { location } = this.data;
    if (!location) {
      this.locate();
      return;
    }
    this.setData({ activeId: null, mapScale: 8 });
    this._mapCtx = this._mapCtx || wx.createMapContext('nearbyMap', this);
    this._mapCtx.moveToLocation({ latitude: location.latitude, longitude: location.longitude });
  },

  // ===== 打开地图导航 =====
  onNavigate(e) {
    const id = Number(e.currentTarget.dataset.id);
    const target = this.data.points.find((p) => Number(p.id) === id);
    if (!target) return;
    wx.openLocation({
      latitude: target.latitude,
      longitude: target.longitude,
      name: target.name,
      address: target.address || '',
      scale: 16
    });
  },

  // ===== 授权被拒：引导去设置页重新授权 =====
  onOpenSetting() {
    wx.openSetting({
      success: (res) => {
        if (res.authSetting && res.authSetting['scope.userLocation']) {
          this.locate();
        }
      }
    });
  },

  // ===== 返回 =====
  onBack() {
    wx.navigateBack();
  },

  // ===== 分享 =====
  onShareAppMessage() {
    return {
      title: '附近非遗 · 看看身边有哪些老手艺',
      path: '/pages/route/nearby'
    };
  }
});

// config/image.js
/**
 * 图片资源统一管理
 * 所有图片路径集中在此，方便维护和替换
 */
const IMAGES = {
  // 通用图标
  search: '/images/search.png',
  
  // 两大功能图标
  funcFavorite: '/images/collects.jpg',
  funcNote: '/images/notes.jpg',
  
  // 卡片背面背景（已压缩：2048x2048 png 5.1MB -> jpg 103KB）
  aftercard: '/images/aftercard.jpg',
  
  // Banner 图（已压缩：3552x1184 png 约5MB -> jpg 33~50KB）
  banner1: '/images/banner-1.jpg',
  banner2: '/images/banner-2.jpg',
  banner3: '/images/banner-3.jpg',
  
  // TabBar 图标（未选中）
  tabHome: '/images/index.png',
  tabRoute: '/images/icon-route.png',
  tabQuiz: '/images/icon-quiz.png',
  tabMine: '/images/icon-favorite.png',
  
  // TabBar 图标（选中）
  tabHomeActive: '/images/index-change.png',
  tabRouteActive: '/images/icon-route-change.png',
  tabQuizActive: '/images/icon-quiz-change.png',
  tabMineActive: '/images/icon-favorite-change.png',
  
  // 分享封面（暂无专用图，复用 banner-1；如需替换请放入 images/ 并改此路径）
  shareCover: '/images/banner-1.jpg'
};

module.exports = IMAGES;
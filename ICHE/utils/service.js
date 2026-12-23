// utils/service.js
/**
 * 业务接口统一出口
 * 把 /api 下的接口集中封装为语义化方法，页面只需 require 本文件
 */
const api = require('./api');

module.exports = {
  /* ===== 非遗项目 heritage ===== */
  // 列表：{ keyword, category, page, pageSize }
  heritageList: (params) => api.get('/api/heritage', params),
  // 详情
  heritageDetail: (id) => api.get(`/api/heritage/${id}`),
  // 筛选选项字典 { levels, categories }：标签由后端数据生成，避免前端写死后与数据不同步
  heritageOptions: () => api.get('/api/heritage/options'),

  /* ===== 体验路线 route ===== */
  // 列表：{ keyword, category, page, pageSize }
  routeList: (params) => api.get('/api/route', params),
  // 详情
  routeDetail: (id) => api.get(`/api/route/${id}`),
  // 路线分类字典 { categories }：标签由后端数据生成
  routeOptions: () => api.get('/api/route/options'),
  // 路线关联点位：返回 { list, center }
  routePoints: (id) => api.get(`/api/route/${id}/points`),

  /* ===== 点位 point ===== */
  // 列表（可带经纬度范围）
  pointList: (params) => api.get('/api/point', params),
  pointDetail: (id) => api.get(`/api/point/${id}`),

  /* ===== 题库 question ===== */
  // 列表：{ type, page, pageSize }
  questionList: (params) => api.get('/api/question', params),
  // 详情（含选项与答案）
  questionDetail: (id) => api.get(`/api/question/${id}`),
  // 提交作答（需登录）
  questionSubmit: (data) => api.post('/api/question/submit', data),
  // 随机抽题（模拟小测 / 闯关）：{ count, type, category, difficultyMin, difficultyMax }
  quizQuestions: (params) => api.get('/api/question/quiz', params),
  // 题库字典 { types, categories:[{name,total,auto}] }：供闯关按分类切关卡
  questionOptions: () => api.get('/api/question/options'),

  /* ===== 搜索 search ===== */
  // 搜索热词：后端按真实搜索日志统计，数据不足时用预设词补齐 → { list, real, presetCount, days }
  searchHot: (params) => api.get('/api/search/hot', params),
  // 上报搜索关键词（热词统计的数据来源）；未登录也可调用
  searchLog: (data) => api.post('/api/search/log', data),

  /* ===== 用户 user（均需登录） ===== */
  userProfile: () => api.get('/api/user/profile'),
  updateProfile: (data) => api.put('/api/user/profile', data),
  favoriteList: () => api.get('/api/user/favorites'),
  addFavorite: (heritageId) => api.post('/api/user/favorites', { heritageId }),
  removeFavorite: (heritageId) => api.delete(`/api/user/favorites/${heritageId}`),
  // 收藏夹 · 体验路线（与非遗收藏并列，同一张表按类型区分）
  favoriteRouteList: () => api.get('/api/user/favorite-routes'),
  addRouteFavorite: (routeId) => api.post('/api/user/favorite-routes', { routeId }),
  removeRouteFavorite: (routeId) => api.delete(`/api/user/favorite-routes/${routeId}`),
  noteList: () => api.get('/api/user/notes'),
  addNote: (data) => api.post('/api/user/notes', data),
  removeNote: (noteId) => api.delete(`/api/user/notes/${noteId}`),
  // 答题统计 { done, correct, wrong, total, points, duration, studyText }
  userStats: () => api.get('/api/user/stats'),
  // 错题列表（含题目全量字段）
  wrongQuestions: () => api.get('/api/user/wrong-questions'),
  // 猜你喜欢（按收藏分类偏好推荐未收藏的非遗，需登录）：{ limit }
  userRecommend: (params) => api.get('/api/user/recommend', params),

  /* ===== 上传 upload（需登录） ===== */
  // 上传单张图片，filePath 为本地临时路径，返回 { url, filename }
  uploadImage: (filePath) => api.uploadFile('/api/upload/image', filePath, 'file'),

  /* ===== 认证 auth（账号密码方式；微信静默登录见 utils/auth.js） ===== */
  // 注册：{ username, password, nickname } —— 密码仅以 bcrypt 哈希落库，接口不回传
  register: (data) => api.post('/api/auth/register', data),
  // 账号密码登录：{ username, password }
  loginByPassword: (data) => api.post('/api/auth/login-password', data)
};

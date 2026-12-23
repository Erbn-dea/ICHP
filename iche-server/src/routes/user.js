/**
 * 路由层 - 用户模块路由
 * 职责：个人信息、收藏夹、随笔记等「需登录」接口路由
 * 说明：以下路由全部经过 auth 鉴权，从 req.user 取当前用户
 */
const express = require('express');
const asyncHandler = require('../middlewares/asyncHandler');
const auth = require('../middlewares/auth');
const userCtrl = require('../controllers/userController');

const router = express.Router();

// 以下均需登录
router.use(auth);

// GET    /api/user/profile            获取/更新个人资料
router.get('/profile', asyncHandler(userCtrl.getProfile));
router.put('/profile', asyncHandler(userCtrl.updateProfile));

// 答题统计 / 错题
// GET    /api/user/stats              答题统计 { done, correct, wrong, streak, recentDays ... }
router.get('/stats', asyncHandler(userCtrl.getStats));
// GET    /api/user/wrong-questions    错题列表（供错题本 / 错题强化）
router.get('/wrong-questions', asyncHandler(userCtrl.wrongQuestions));
// GET    /api/user/recommend          猜你喜欢（按收藏分类偏好推荐）
router.get('/recommend', asyncHandler(userCtrl.recommend));

// 收藏夹
// GET     /api/user/favorites         收藏列表
router.get('/favorites', asyncHandler(userCtrl.favoriteList));
// POST    /api/user/favorites         新增收藏  body: { heritageId }
router.post('/favorites', asyncHandler(userCtrl.addFavorite));
// DELETE  /api/user/favorites/:heritageId  取消收藏
router.delete('/favorites/:heritageId', asyncHandler(userCtrl.removeFavorite));

// 收藏夹 · 体验路线（独立路径，不动既有非遗收藏接口的语义）
// GET     /api/user/favorite-routes           路线收藏列表
router.get('/favorite-routes', asyncHandler(userCtrl.routeFavoriteList));
// POST    /api/user/favorite-routes           新增路线收藏 body: { routeId }
router.post('/favorite-routes', asyncHandler(userCtrl.addRouteFavorite));
// DELETE  /api/user/favorite-routes/:routeId  取消路线收藏
router.delete('/favorite-routes/:routeId', asyncHandler(userCtrl.removeRouteFavorite));

// 随笔记
// GET     /api/user/notes             笔记列表
router.get('/notes', asyncHandler(userCtrl.noteList));
// POST    /api/user/notes             新增笔记 body: { heritageId, title, content }
router.post('/notes', asyncHandler(userCtrl.addNote));
// DELETE  /api/user/notes/:id         删除自己的某条笔记
router.delete('/notes/:id', asyncHandler(userCtrl.removeNote));

module.exports = router;

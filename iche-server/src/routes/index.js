/**
 * 路由层 - 路由聚合
 * 职责：注册各业务模块路由，统一挂在 /api 前缀下
 * 结构：/api/auth、/api/heritage、/api/route、/api/point、/api/question、/api/user、
 *       /api/search、/api/upload、/api/health
 */
const express = require('express');
const router = express.Router();

// 各业务子路由
router.use('/auth', require('./auth'));
router.use('/heritage', require('./heritage'));
router.use('/route', require('./route'));
router.use('/point', require('./point'));
router.use('/question', require('./question'));
router.use('/user', require('./user'));
router.use('/search', require('./search'));
router.use('/upload', require('./upload'));

// 健康检查
router.get('/health', (req, res) => {
  res.json({ code: 0, message: 'ok', data: { status: 'up' } });
});

module.exports = router;

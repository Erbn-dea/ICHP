/**
 * 路由层 - 非遗路线模块路由
 * 职责：非遗体验路线浏览、详情、筛选排序等接口路由
 */
const express = require('express');
const asyncHandler = require('../middlewares/asyncHandler');
const routeCtrl = require('../controllers/routeController');

const router = express.Router();

// GET /api/route                 路线列表（关键词/分类/排序）
router.get('/', asyncHandler(routeCtrl.list));

// GET /api/route/options         路线分类字典
// 必须放在 /:id 之前，否则 'options' 会被当作 id 命中详情路由
router.get('/options', asyncHandler(routeCtrl.options));

// GET /api/route/:id             路线详情（含沿途点位）
router.get('/:id', asyncHandler(routeCtrl.detail));

// GET /api/route/:id/points      路线关联的点位列表
router.get('/:id/points', asyncHandler(routeCtrl.points));

module.exports = router;

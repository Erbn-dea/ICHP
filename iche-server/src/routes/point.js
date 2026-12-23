/**
 * 路由层 - 点位/地图标记模块路由
 * 职责：非遗点位浏览、周边检索、标记详情等接口路由
 */
const express = require('express');
const asyncHandler = require('../middlewares/asyncHandler');
const pointCtrl = require('../controllers/pointController');

const router = express.Router();

// GET /api/point                   点位列表（支持经纬度范围筛选）
router.get('/', asyncHandler(pointCtrl.list));

// GET /api/point/:id               点位详情
router.get('/:id', asyncHandler(pointCtrl.detail));

module.exports = router;

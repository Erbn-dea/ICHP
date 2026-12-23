/**
 * 路由层 - 非遗项目模块路由
 * 职责：非遗项目浏览、分类、详情等接口的路由定义
 */
const express = require('express');
const asyncHandler = require('../middlewares/asyncHandler');
const heritageCtrl = require('../controllers/heritageController');

const router = express.Router();

// GET  /api/heritage           非遗列表（支持分页、关键词、分类筛选）
router.get('/', asyncHandler(heritageCtrl.list));

// GET  /api/heritage/options    筛选选项字典（级别 / 分类）
// 必须放在 /:id 之前，否则 'options' 会被当作 id 命中详情路由
router.get('/options', asyncHandler(heritageCtrl.options));

// GET  /api/heritage/:id       非遗详情
router.get('/:id', asyncHandler(heritageCtrl.detail));

module.exports = router;

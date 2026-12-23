/**
 * 路由层 - 搜索模块路由
 * 职责：搜索行为上报（热词数据来源）、搜索热词查询
 */
const express = require('express');
const asyncHandler = require('../middlewares/asyncHandler');
const authOptional = require('../middlewares/authOptional');
const searchCtrl = require('../controllers/searchController');

const router = express.Router();

// POST /api/search/log   记录一次搜索（未登录可调用；登录后记录用户 id）
router.post('/log', authOptional, asyncHandler(searchCtrl.log));

// GET  /api/search/hot   搜索热词（近 N 天真实统计，不足时用预设词补齐）
router.get('/hot', asyncHandler(searchCtrl.hot));

module.exports = router;

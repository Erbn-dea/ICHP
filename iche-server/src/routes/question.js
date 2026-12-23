/**
 * 路由层 - 题库模块路由
 * 职责：非遗知识题目列表、题目详情、答题提交等接口路由
 */
const express = require('express');
const asyncHandler = require('../middlewares/asyncHandler');
const auth = require('../middlewares/auth');
const questionCtrl = require('../controllers/questionController');

const router = express.Router();

// GET  /api/question                题目列表（支持分类/题型筛选）
router.get('/', asyncHandler(questionCtrl.list));

// GET  /api/question/quiz           随机抽题（模拟小测 / 闯关；注意需在 /:id 之前声明）
router.get('/quiz', asyncHandler(questionCtrl.quiz));

// GET  /api/question/options        题库字典（题型 / 分类统计，供闯关切关卡）
router.get('/options', asyncHandler(questionCtrl.options));

// GET  /api/question/:id            题目详情（含选项与参考答案）
router.get('/:id', asyncHandler(questionCtrl.detail));

// POST /api/question/submit         提交作答（需要登录，用于记录成绩/徽章）
router.post('/submit', auth, asyncHandler(questionCtrl.submit));

module.exports = router;

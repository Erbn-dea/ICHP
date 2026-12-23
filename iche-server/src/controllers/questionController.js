/**
 * 控制器层 - 题目控制器
 * 职责：处理题库/答题相关 HTTP 请求
 */
const { success, AppError } = require('../utils/response');
const questionModel = require('../models/questionModel');
const questionRecordModel = require('../models/questionRecordModel');

/** GET /api/question 题目列表 */
async function list(req, res) {
  const { type } = req.query;
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const pageSize = Math.max(1, Math.min(parseInt(req.query.pageSize, 10) || 10, 200));
  const data = await questionModel.list({ type, page, pageSize });
  return success(res, data);
}

/** GET /api/question/:id 详情 */
async function detail(req, res) {
  const id = parseInt(req.params.id, 10);
  if (!id) throw new AppError(400, 400, '参数错误');
  const data = await questionModel.detail(id);
  if (!data) throw new AppError(404, 404, '未找到该题目');
  return success(res, data);
}

/**
 * GET /api/question/quiz 随机抽题（模拟小测 / 闯关）
 * query: { count, type, category, difficultyMin, difficultyMax }
 */
async function quiz(req, res) {
  const count = Math.max(1, Math.min(parseInt(req.query.count, 10) || 5, 20));
  const { type, category, difficultyMin, difficultyMax } = req.query;
  const data = await questionModel.randomQuiz({
    count, type, category, difficultyMin, difficultyMax
  });
  return success(res, data);
}

/** GET /api/question/options 题库字典（题型与分类统计，供闯关/题库筛选） */
async function options(req, res) {
  const data = await questionModel.options();
  return success(res, data);
}

/**
 * POST /api/question/submit 提交作答
 * body: { questionId, answer, duration }
 * duration 为本次作答耗时（秒），可选，缺省 0
 * 校验答案是否与标准答案一致，并写入记录
 */
async function submit(req, res) {
  const userId = req.user.id;
  const { questionId, answer, duration } = req.body;
  if (!questionId || answer === undefined) {
    throw new AppError(400, 400, '参数不完整');
  }

  const q = await questionModel.detail(questionId);
  if (!q) throw new AppError(404, 404, '未找到该题目');

  // 标准答案比对（多选题可考虑排序后比对，此处为简化示范）
  const isCorrect = String(q.answer).trim() === String(answer).trim();

  await questionRecordModel.create(userId, questionId, isCorrect, duration);
  return success(res, { questionId, isCorrect, correctAnswer: q.answer });
}

module.exports = { list, detail, submit, quiz, options };

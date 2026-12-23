/**
 * 控制器 - 搜索模块
 * 职责：记录搜索关键词（热词统计的数据来源）、返回搜索热词。
 */
const searchLogModel = require('../models/searchLogModel');
const { success } = require('../utils/response');

/**
 * POST /api/search/log 记录一次搜索
 * 说明：未登录也可调用（不加强制鉴权），登录后会把用户一并记下。
 */
async function log(req, res) {
  const raw = String((req.body && req.body.keyword) || '').trim();
  if (!raw) return success(res, { logged: false });

  const keyword = raw.slice(0, 64); // 超长截断，避免整段粘贴文本写进日志
  const resultCount = Math.max(0, parseInt(req.body.resultCount, 10) || 0);
  const userId = req.user && req.user.id ? req.user.id : null;

  await searchLogModel.create({ keyword, userId, resultCount });
  return success(res, { logged: true, keyword });
}

/**
 * GET /api/search/hot 搜索热词
 * 返回：{ list, real, presetCount, days } —— list 可直接渲染成标签
 */
async function hot(req, res) {
  const limit = Math.max(1, Math.min(parseInt(req.query.limit, 10) || 8, 20));
  const days = Math.max(1, Math.min(parseInt(req.query.days, 10) || 30, 365));
  const data = await searchLogModel.hot({ limit, days });
  return success(res, data);
}

module.exports = { log, hot };

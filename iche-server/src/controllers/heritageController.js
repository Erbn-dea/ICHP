/**
 * 控制器层 - 非遗项目控制器
 * 职责：接收并解析 HTTP 参数，调用模型层，统一返回成功响应
 */
const { success, AppError } = require('../utils/response');
const heritageModel = require('../models/heritageModel');

/**
 * GET /api/heritage 列表
 * query: { keyword, category, page, pageSize }
 * category 支持级别（世界级/国家级/省级）或分类（传统技艺/民俗）二选一匹配
 */
async function list(req, res) {
  const { keyword, category } = req.query;
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const pageSize = Math.max(1, Math.min(parseInt(req.query.pageSize, 10) || 10, 200));

  const data = await heritageModel.list({ keyword, category, page, pageSize });
  return success(res, data);
}

/**
 * GET /api/heritage/:id 详情
 */
async function detail(req, res) {
  const id = parseInt(req.params.id, 10);
  if (!id) throw new AppError(400, 400, '参数错误');

  const data = await heritageModel.detail(id);
  if (!data) throw new AppError(404, 404, '未找到该非遗项目');
  return success(res, data);
}

/**
 * GET /api/heritage/options 筛选选项字典
 * 返回 { levels, categories }，供前端生成分类标签（替代前端写死标签）
 * 注意：本路由必须注册在 /api/heritage/:id 之前
 */
async function options(req, res) {
  const data = await heritageModel.options();
  return success(res, data);
}

module.exports = { list, detail, options };

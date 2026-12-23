/**
 * 控制器层 - 点位控制器
 * 职责：处理地图点位相关 HTTP 请求
 */
const { success, AppError } = require('../utils/response');
const pointModel = require('../models/pointModel');

/**
 * GET /api/point 列表
 * 可选 query 范围参数（地图可视区）：minLat, maxLat, minLng, maxLng
 */
async function list(req, res) {
  const { keyword, minLat, maxLat, minLng, maxLng } = req.query;
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const pageSize = Math.max(1, Math.min(parseInt(req.query.pageSize, 10) || 20, 100));

  let range = null;
  if (minLat && maxLat && minLng && maxLng) {
    range = { minLat: +minLat, maxLat: +maxLat, minLng: +minLng, maxLng: +maxLng };
  }

  const data = await pointModel.list({ keyword, page, pageSize, range });
  return success(res, data);
}

/** GET /api/point/:id 详情 */
async function detail(req, res) {
  const id = parseInt(req.params.id, 10);
  if (!id) throw new AppError(400, 400, '参数错误');
  const data = await pointModel.detail(id);
  if (!data) throw new AppError(404, 404, '未找到该点位');
  return success(res, data);
}

module.exports = { list, detail };

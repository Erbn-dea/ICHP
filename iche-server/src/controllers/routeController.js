/**
 * 控制器层 - 路线控制器
 * 职责：处理路线相关 HTTP 请求，参数解析 + 调模型 + 返回
 */
const { success, AppError } = require('../utils/response');
const routeModel = require('../models/routeModel');

/** GET /api/route 列表 */
async function list(req, res) {
  const { keyword, category } = req.query;
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const pageSize = Math.max(1, Math.min(parseInt(req.query.pageSize, 10) || 10, 200));
  const data = await routeModel.list({ keyword, category, page, pageSize });
  return success(res, data);
}

/** GET /api/route/:id 详情 */
async function detail(req, res) {
  const id = parseInt(req.params.id, 10);
  if (!id) throw new AppError(400, 400, '参数错误');
  const data = await routeModel.detail(id);
  if (!data) throw new AppError(404, 404, '未找到该路线');
  return success(res, data);
}

/** GET /api/route/:id/points 路线点位（附带地图中心） */
async function points(req, res) {
  const id = parseInt(req.params.id, 10);
  if (!id) throw new AppError(400, 400, '参数错误');
  const list = await routeModel.points(id);

  // 计算地图中心：所有点位经纬度的平均值（无点位时返回 null）
  let center = null;
  const valid = list.filter(
    (p) => Number(p.latitude) && Number(p.longitude)
  );
  if (valid.length) {
    const sum = valid.reduce(
      (acc, p) => {
        acc.lat += Number(p.latitude);
        acc.lng += Number(p.longitude);
        return acc;
      },
      { lat: 0, lng: 0 }
    );
    center = {
      latitude: sum.lat / valid.length,
      longitude: sum.lng / valid.length
    };
  }

  return success(res, { list, center });
}

/**
 * GET /api/route/options 路线分类字典
 * 返回 { categories }，供前端生成筛选标签（替代前端写死标签）
 * 注意：本路由必须注册在 /api/route/:id 之前
 */
async function options(req, res) {
  const categories = await routeModel.categories();
  return success(res, { categories });
}

module.exports = { list, detail, points, options };

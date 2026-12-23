/**
 * 模型层 - 路线模型
 * 职责：封装 route 路线表及路线-点位关联查询
 */
const db = require('../config/db');

/**
 * 路线列表（分页 + 关键词 + 分类）
 */
async function list({ keyword = '', category = '', page = 1, pageSize = 10 }) {
  const conditions = [];
  const values = [];

  if (keyword) {
    conditions.push('(name LIKE ? OR description LIKE ?)');
    values.push(`%${keyword}%`, `%${keyword}%`);
  }
  if (category) {
    conditions.push('category = ?');
    values.push(category);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const offset = (page - 1) * pageSize;

  const listRows = await db.query(
    `SELECT id, name, category, cover, duration, distance, hot, created_at
     FROM route ${where}
     ORDER BY hot DESC, created_at DESC
     LIMIT ${pageSize} OFFSET ${offset}`,
    values
  );

  const [totalRow] = await db.query(
    `SELECT COUNT(*) AS total FROM route ${where}`,
    values
  );

  return { list: listRows, total: totalRow.total };
}

/**
 * 路线详情
 */
async function detail(id) {
  const rows = await db.query(
    `SELECT id, name, category, cover, duration, distance, hot,
            description, created_at
     FROM route WHERE id = ? LIMIT 1`,
    [id]
  );
  return rows.length ? rows[0] : null;
}

/**
 * 某条路线关联的所有点位（按顺序）
 */
async function points(routeId) {
  return db.query(
    `SELECT p.id, p.name, p.heritage_id, p.latitude, p.longitude, p.intro,
            p.address, p.cover, h.name AS heritage_name, rp.sort
     FROM route_point rp
     JOIN point p ON p.id = rp.point_id
     LEFT JOIN heritage h ON h.id = p.heritage_id
     WHERE rp.route_id = ?
     ORDER BY rp.sort ASC`,
    [routeId]
  );
}

/**
 * 路线分类字典（从 route 表实际数据聚合，前端标签不再写死）
 * @returns {Promise<string[]>} 按路线条数倒序的分类名
 */
async function categories() {
  const rows = await db.query(
    `SELECT category AS value, COUNT(*) AS cnt FROM route
     WHERE category <> '' GROUP BY category
     ORDER BY cnt DESC, category ASC`
  );
  return rows.map((r) => r.value);
}

module.exports = { list, detail, points, categories };

/**
 * 模型层 - 点位模型
 * 职责：封装 point 点位表的查询操作（地图标记、周边检索）
 */
const db = require('../config/db');

/**
 * 点位列表
 * @param {object} p { keyword, page, pageSize }
 * 可按范围筛选：需传入 minLat/maxLat/minLng/maxLng 时追加经纬度条件
 */
async function list({ keyword = '', page = 1, pageSize = 20, range = null }) {
  const conditions = [];
  const values = [];

  if (keyword) {
    conditions.push('(name LIKE ? OR address LIKE ?)');
    values.push(`%${keyword}%`, `%${keyword}%`);
  }
  if (range) {
    conditions.push('latitude BETWEEN ? AND ?');
    conditions.push('longitude BETWEEN ? AND ?');
    values.push(range.minLat, range.maxLat, range.minLng, range.maxLng);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const offset = (page - 1) * pageSize;

  const listRows = await db.query(
    `SELECT id, name, heritage_id, latitude, longitude, address, intro, cover
     FROM point ${where}
     ORDER BY id ASC
     LIMIT ${pageSize} OFFSET ${offset}`,
    values
  );

  const [totalRow] = await db.query(
    `SELECT COUNT(*) AS total FROM point ${where}`,
    values
  );

  return { list: listRows, total: totalRow.total };
}

/**
 * 点位详情（含关联的非遗项目名）
 */
async function detail(id) {
  const rows = await db.query(
    `SELECT p.id, p.name, p.heritage_id, p.latitude, p.longitude,
            p.address, p.intro, p.cover, h.name AS heritage_name
     FROM point p
     LEFT JOIN heritage h ON h.id = p.heritage_id
     WHERE p.id = ? LIMIT 1`,
    [id]
  );
  return rows.length ? rows[0] : null;
}

module.exports = { list, detail };

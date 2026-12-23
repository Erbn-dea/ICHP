/**
 * 模型层 - 收藏与笔记模型
 * 职责：封装用户收藏(favorite)、随笔记(note)两张表的操作
 *
 * 收藏表说明：非遗与体验路线共用 favorite 表，靠 target_type 区分：
 *   - target_type='heritage' → heritage_id 有值、route_id 为 NULL
 *   - target_type='route'    → route_id 有值、heritage_id 为 NULL
 * 两个唯一键（uk_user_heritage / uk_user_route）各自约束一种类型；
 * MySQL 唯一键中 NULL 不参与冲突判定，所以两类收藏互不干扰。
 */
const db = require('../config/db');

/* ===================== 收藏夹 · 非遗 ===================== */

/**
 * 用户收藏的非遗列表（带非遗名称）
 */
async function favoriteList(userId) {
  return db.query(
    `SELECT f.id AS favorite_id, f.heritage_id, f.created_at,
            h.name, h.category, h.cover, h.summary, h.level, h.region
     FROM favorite f
     JOIN heritage h ON h.id = f.heritage_id
     WHERE f.user_id = ? AND f.target_type = 'heritage'
     ORDER BY f.created_at DESC`,
    [userId]
  );
}

/**
 * 是否已收藏该非遗
 */
async function isFavorite(userId, heritageId) {
  const rows = await db.query(
    `SELECT id FROM favorite
     WHERE user_id = ? AND heritage_id = ? AND target_type = 'heritage' LIMIT 1`,
    [userId, heritageId]
  );
  return rows.length > 0;
}

/**
 * 新增非遗收藏（去重）
 */
async function addFavorite(userId, heritageId) {
  const exists = await isFavorite(userId, heritageId);
  if (exists) return false;
  await db.execute(
    `INSERT INTO favorite (user_id, heritage_id, target_type, created_at)
     VALUES (?, ?, 'heritage', NOW())`,
    [userId, heritageId]
  );
  return true;
}

/**
 * 取消非遗收藏
 */
async function removeFavorite(userId, heritageId) {
  return db.execute(
    `DELETE FROM favorite WHERE user_id = ? AND heritage_id = ? AND target_type = 'heritage'`,
    [userId, heritageId]
  );
}

/* ===================== 收藏夹 · 体验路线 ===================== */

/**
 * 用户收藏的路线列表（带路线字段）
 */
async function routeFavoriteList(userId) {
  return db.query(
    `SELECT f.id AS favorite_id, f.route_id, f.created_at,
            r.name, r.category, r.cover, r.duration, r.distance,
            r.description AS summary
     FROM favorite f
     JOIN route r ON r.id = f.route_id
     WHERE f.user_id = ? AND f.target_type = 'route'
     ORDER BY f.created_at DESC`,
    [userId]
  );
}

/**
 * 是否已收藏该路线
 */
async function isRouteFavorite(userId, routeId) {
  const rows = await db.query(
    `SELECT id FROM favorite
     WHERE user_id = ? AND route_id = ? AND target_type = 'route' LIMIT 1`,
    [userId, routeId]
  );
  return rows.length > 0;
}

/**
 * 收藏路线（去重）
 * @returns {Promise<boolean>} true=本次新增；false=早已收藏
 */
async function addRouteFavorite(userId, routeId) {
  if (await isRouteFavorite(userId, routeId)) return false;
  await db.execute(
    `INSERT INTO favorite (user_id, route_id, target_type, created_at)
     VALUES (?, ?, 'route', NOW())`,
    [userId, routeId]
  );
  return true;
}

/**
 * 取消收藏路线
 */
async function removeRouteFavorite(userId, routeId) {
  return db.execute(
    `DELETE FROM favorite WHERE user_id = ? AND route_id = ? AND target_type = 'route'`,
    [userId, routeId]
  );
}

/**
 * 批量取「已收藏的路线 id」——供列表页一次回显所有卡片的收藏态
 * @returns {Promise<Set<number>>}
 */
async function routeFavoriteIds(userId) {
  const rows = await db.query(
    `SELECT route_id FROM favorite
     WHERE user_id = ? AND target_type = 'route' AND route_id IS NOT NULL`,
    [userId]
  );
  return new Set(rows.map((r) => Number(r.route_id)));
}

/* ===================== 随笔记 ===================== */

/**
 * 用户笔记列表
 */
async function noteList(userId) {
  return db.query(
    `SELECT n.id, n.title, n.content, n.heritage_id, n.created_at,
            h.name AS heritage_name
     FROM note n
     LEFT JOIN heritage h ON h.id = n.heritage_id
     WHERE n.user_id = ?
     ORDER BY n.created_at DESC`,
    [userId]
  );
}

/**
 * 新增笔记
 */
async function addNote(userId, { heritageId = null, title, content }) {
  const result = await db.execute(
    'INSERT INTO note (user_id, heritage_id, title, content, created_at) VALUES (?, ?, ?, ?, NOW())',
    [userId, heritageId, title, content]
  );
  return result.insertId;
}

/**
 * 删除笔记（仅限该用户自己的笔记）
 * @returns {number} 受影响行数，0 表示不存在或无权限
 */
async function removeNote(userId, noteId) {
  const result = await db.execute(
    'DELETE FROM note WHERE user_id = ? AND id = ?',
    [userId, noteId]
  );
  return result.affectedRows || 0;
}

/**
 * 「猜你喜欢」推荐：按用户收藏的分类偏好，推荐同分类下尚未收藏的非遗项目。
 * 规则：
 *  1. 统计该用户收藏的 category 分布，偏好度高的分类优先；
 *  2. 在这些分类里挑未收藏的项目（按偏好度倒序、同偏好下按 id 随机）；
 *  3. 不足 limit 条时，用「最新入库且未收藏」的项目补齐；
 *  4. 未登录/无收藏时，退化为「最新入库」若干条（由上层决定是否调用）。
 *
 * ⚠ 子查询必须带 `heritage_id IS NOT NULL`：路线收藏的 heritage_id 为空，
 *   而 `NOT IN (…含 NULL…)` 的比较结果恒为 NULL，会让整个条件失效、推荐变空。
 * @param {number} userId
 * @param {number} limit 期望条数
 * @returns {Array<object>} 与非遗列表项同构（含 category/level/region/cover/summary）
 */
async function recommendByUser(userId, limit = 6) {
  const size = Math.max(1, Math.min(parseInt(limit, 10) || 6, 20));

  // 用户收藏的分类偏好（按收藏数量倒序）
  const prefRows = await db.query(
    `SELECT h.category, COUNT(*) AS cnt
     FROM favorite f
     JOIN heritage h ON h.id = f.heritage_id
     WHERE f.user_id = ? AND f.target_type = 'heritage'
     GROUP BY h.category
     ORDER BY cnt DESC`,
    [userId]
  );

  const picked = [];
  const seen = new Set();

  if (prefRows.length) {
    // 偏好分类：按偏好权重排序（用 FIELD 让偏好高的分类排在前面）
    const cats = prefRows.map((r) => r.category);
    const placeholders = cats.map(() => '?').join(', ');
    const sameCat = await db.query(
      `SELECT h.id, h.name, h.category, h.level, h.region, h.summary, h.cover
       FROM heritage h
       WHERE h.category IN (${placeholders})
         AND h.id NOT IN (
           SELECT heritage_id FROM favorite
           WHERE user_id = ? AND target_type = 'heritage' AND heritage_id IS NOT NULL
         )
       ORDER BY FIELD(h.category, ${placeholders}), RAND()
       LIMIT ${size}`,
      [...cats, userId, ...cats]
    );
    sameCat.forEach((row) => {
      if (!seen.has(row.id)) {
        seen.add(row.id);
        picked.push(row);
      }
    });
  }

  // 不足则用最新入库的未收藏项目补齐（保证任何用户都能看到内容）
  if (picked.length < size) {
    const fill = await db.query(
      `SELECT h.id, h.name, h.category, h.level, h.region, h.summary, h.cover
       FROM heritage h
       WHERE h.id NOT IN (
         SELECT heritage_id FROM favorite
         WHERE user_id = ? AND target_type = 'heritage' AND heritage_id IS NOT NULL
       )
       ORDER BY h.created_at DESC, h.id DESC
       LIMIT ${size - picked.length}`,
      [userId]
    );
    fill.forEach((row) => {
      if (!seen.has(row.id)) {
        seen.add(row.id);
        picked.push(row);
      }
    });
  }

  return picked;
}

module.exports = {
  favoriteList, isFavorite, addFavorite, removeFavorite,
  routeFavoriteList, isRouteFavorite, addRouteFavorite, removeRouteFavorite, routeFavoriteIds,
  noteList, addNote, removeNote,
  recommendByUser
};

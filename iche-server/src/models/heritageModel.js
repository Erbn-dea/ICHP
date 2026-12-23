/**
 * 模型层 - 非遗项目模型
 * 职责：封装 heritage 表的查询操作（列表/详情/分类）
 */
const db = require('../config/db');
const cache = require('../utils/cache');

/**
 * 数据版本指纹：行数 + 最近更新时间
 * 用途：让 TTL 缓存在数据变更后**自动失效**。
 * 背景：业务数据可能被直接在数据库里修改（换封面图、补内容），若仅按固定 TTL 缓存，
 *       改完要等最多 60 秒才生效，看起来像"改了没保存"。把指纹拼进缓存 key 后，
 *       数据一变 key 就变，旧缓存自然不再命中。
 * 成本：每次请求多一次轻量查询（COUNT + MAX 均走索引，数据量小可忽略）。
 * 边界：updated_at 为秒级精度 —— 若在**同一秒内**连续改两次且中间发生过请求，
 *       指纹可能相同而命中上一次缓存；该情形由 cache 的 TTL（10 秒）兜底刷新。
 * @returns {Promise<string>} 形如 "63-1791101693"
 */
async function dataVersion() {
  const [row] = await db.query(
    `SELECT COUNT(*) AS cnt, COALESCE(UNIX_TIMESTAMP(MAX(updated_at)), 0) AS ts FROM heritage`
  );
  return `${row.cnt}-${row.ts}`;
}

/**
 * 非遗列表（分页 + 关键词 + 分类）
 * @param {object} p { keyword, category, page, pageSize }
 * @returns {{ list: Array, total: number }}
 */
async function list({ keyword = '', category = '', page = 1, pageSize = 10 }) {
  // 读多写少的列表接口加 TTL 缓存（首页 onShow 会频繁重拉）
  // key 带数据版本指纹：改库后 key 变化，缓存立即失效，无需等待 TTL 过期
  const ver = await dataVersion();
  const cacheKey = `heritage:list:${ver}:${keyword}:${category}:${page}:${pageSize}`;
  const cached = cache.get(cacheKey);
  if (cached) return cached;

  const conditions = [];
  const values = [];

  if (keyword) {
    conditions.push('(name LIKE ? OR summary LIKE ? OR region LIKE ?)');
    values.push(`%${keyword}%`, `%${keyword}%`, `%${keyword}%`);
  }
  if (category) {
    // 首页筛选维度：级别（世界级/国家级/省级…）与分类（传统技艺/民俗…）二选一匹配
    conditions.push('(level = ? OR category = ?)');
    values.push(category, category);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const offset = (page - 1) * pageSize;

  const listRows = await db.query(
    `SELECT id, name, category, level, summary, cover, region
     FROM heritage ${where}
     ORDER BY created_at DESC
     LIMIT ${pageSize} OFFSET ${offset}`,
    values
  );

  const [totalRow] = await db.query(
    `SELECT COUNT(*) AS total FROM heritage ${where}`,
    values
  );

  const result = { list: listRows, total: totalRow.total };
  cache.set(cacheKey, result);
  return result;
}

/**
 * 非遗详情
 */
async function detail(id) {
  const rows = await db.query(
    `SELECT id, name, category, level, region, summary, intro, cover,
            gallery, origin, skill,
            inheritor, org, batch, video_url, audio_url,
            created_at
     FROM heritage WHERE id = ? LIMIT 1`,
    [id]
  );
  return rows.length ? rows[0] : null;
}

/**
 * 筛选选项字典（级别 / 分类）
 * 从 heritage 表实际数据聚合而来，前端标签不再写死 —— 数据变了标签自动跟着变，
 * 避免出现「标签点了筛不出东西」或「新增分类没有对应标签」。
 * @returns {Promise<{ levels: string[], categories: string[] }>}
 */
async function options() {
  // 同样带数据版本指纹：分类/级别变动后标签立即更新
  const ver = await dataVersion();
  const cacheKey = `heritage:options:${ver}`;
  const cached = cache.get(cacheKey);
  if (cached) return cached;

  const levelRows = await db.query(
    `SELECT level AS value, COUNT(*) AS cnt FROM heritage
     WHERE level <> '' GROUP BY level`
  );
  const categoryRows = await db.query(
    `SELECT category AS value, COUNT(*) AS cnt FROM heritage
     WHERE category <> '' GROUP BY category`
  );

  // 级别按行政层级固定排序（未登记的自定义值排最后），比按数量排更符合直觉
  const LEVEL_ORDER = ['世界级', '国家级', '省级', '市级'];
  const levelRank = (v) => {
    const i = LEVEL_ORDER.indexOf(v);
    return i < 0 ? 99 : i;
  };
  const levels = levelRows
    .map((r) => r.value)
    .sort((a, b) => levelRank(a) - levelRank(b) || String(a).localeCompare(String(b), 'zh'));

  // 分类按条目数倒序（内容最多的排前面），数量相同时按名称
  const categories = categoryRows
    .sort((a, b) => b.cnt - a.cnt || String(a.value).localeCompare(String(b.value), 'zh'))
    .map((r) => r.value);

  const result = { levels, categories };
  cache.set(cacheKey, result);
  return result;
}

module.exports = { list, detail, options };

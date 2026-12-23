/**
 * 模型层 - 搜索日志模型
 * 职责：记录用户搜索行为，并基于日志聚合「搜索热词」。
 *
 * 设计说明：
 *  - 热词来自**真实搜索日志**（近 N 天按关键词出现次数排序），而非前端写死的词表；
 *  - 但新库/刚上线时日志是空的，纯统计会让热词栏空白，故用预设词补齐（保证永远有词可点）；
 *  - 关键词做长度过滤（2~12 字）与黑名单过滤，避免把粘贴的一整句话或测试词当成热词。
 */
const db = require('../config/db');

/** 预设热词：真实数据不足时兜底（均为库中能命中的项目） */
const PRESET_HOT = ['苏绣', '昆曲', '京剧', '剪纸', '二十四节气', '龙泉青瓷', '太极拳', '木卡姆'];

/** 无效词黑名单（测试/占位词，不计入热词统计） */
const BLOCK_WORDS = ['test', 'ceshi', '测试', '111', '123', 'aaa'];

/**
 * 记录一次搜索
 * @param {object} p { keyword, userId, resultCount }
 */
async function create({ keyword, userId = null, resultCount = 0 }) {
  await db.query(
    `INSERT INTO search_log (keyword, user_id, result_count) VALUES (?, ?, ?)`,
    [keyword, userId, resultCount]
  );
}

/**
 * 热词统计
 * 规则：近 days 天内、长度 2~12 字、非黑名单的关键词，按出现次数倒序；
 *       不足 limit 个时用 PRESET_HOT 补齐，且不与已出现的词重复。
 * @param {object} p { limit, days }
 * @returns {Promise<{ list: string[], real: Array, presetCount: number, days: number }>}
 */
async function hot({ limit = 8, days = 30 }) {
  // 多取一些候选（limit*3），过滤黑名单后再截取，避免黑名单词占位
  const rows = await db.query(
    `SELECT keyword, COUNT(*) AS cnt, MAX(created_at) AS last_at
     FROM search_log
     WHERE created_at >= DATE_SUB(NOW(), INTERVAL ${days} DAY)
       AND CHAR_LENGTH(keyword) BETWEEN 2 AND 12
     GROUP BY keyword
     ORDER BY cnt DESC, last_at DESC
     LIMIT ${limit * 3}`
  );

  const block = new Set(BLOCK_WORDS.map((w) => w.toLowerCase()));
  const real = rows
    .filter((r) => !block.has(String(r.keyword).toLowerCase()))
    .slice(0, limit)
    .map((r) => ({ keyword: r.keyword, cnt: Number(r.cnt) }));

  const list = real.map((r) => r.keyword);
  const seen = new Set(list.map((k) => k.toLowerCase()));
  for (const w of PRESET_HOT) {
    if (list.length >= limit) break;
    if (!seen.has(w.toLowerCase())) {
      list.push(w);
      seen.add(w.toLowerCase());
    }
  }

  return {
    list,
    real,
    presetCount: list.length - real.length,
    days
  };
}

module.exports = { create, hot, PRESET_HOT };

/**
 * 模型层 - 题目模型
 * 职责：封装 question 题库表的查询（题目/选项/答案）
 * 说明：答题记录写入见 questionRecordModel.js（职责分离）
 */
const db = require('../config/db');

/**
 * 题目列表
 * @param {object} p { type, keyword, page, pageSize }
 * type: 单选题 / 多选题 / 判断题 / 简答题
 */
async function list({ type = '', page = 1, pageSize = 10 }) {
  const conditions = [];
  const values = [];

  if (type) {
    conditions.push('type = ?');
    values.push(type);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const offset = (page - 1) * pageSize;

  const listRows = await db.query(
    `SELECT id, title, type, category, difficulty, created_at
     FROM question ${where}
     ORDER BY id ASC
     LIMIT ${pageSize} OFFSET ${offset}`,
    values
  );

  const [totalRow] = await db.query(
    `SELECT COUNT(*) AS total FROM question ${where}`,
    values
  );

  return { list: listRows, total: totalRow.total };
}

/**
 * 题目详情（含选项，简答题无选项）
 */
async function detail(id) {
  const rows = await db.query(
    `SELECT id, title, type, category, difficulty, options, answer, analysis
     FROM question WHERE id = ? LIMIT 1`,
    [id]
  );
  return rows.length ? rows[0] : null;
}

/**
 * 随机抽题（模拟小测 / 闯关用）
 * 返回带全量字段（含 options/answer/analysis）的题目，便于客户端成套判分。
 * 默认只在「可自动判分」的单选题/判断题中抽取；也可指定 type。
 * @param {object} p { count, type, category, difficultyMin, difficultyMax }
 *  - category      ：按非遗分类抽题（闯关章节）
 *  - difficultyMin / difficultyMax：难度区间（0 或省略表示不限）
 */
async function randomQuiz({ count = 5, type = '', category = '', difficultyMin = 0, difficultyMax = 0 }) {
  const conditions = [];
  const values = [];
  if (type) {
    conditions.push('type = ?');
    values.push(type);
  } else {
    conditions.push("type IN ('单选题', '判断题')");
  }
  if (category) {
    conditions.push('category = ?');
    values.push(category);
  }
  const dMin = parseInt(difficultyMin, 10) || 0;
  const dMax = parseInt(difficultyMax, 10) || 0;
  if (dMin > 0) {
    conditions.push('difficulty >= ?');
    values.push(dMin);
  }
  if (dMax > 0) {
    conditions.push('difficulty <= ?');
    values.push(dMax);
  }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    // 避免 ORDER BY RAND() 对整行（含 options/answer/analysis 大字段）全表排序：
    // 仅在 id 子查询上做随机排序，再 JOIN 回表取全量字段，减小 filesort 工作集。
    return db.query(
      `SELECT q.id, q.title, q.type, q.category, q.difficulty, q.options, q.answer, q.analysis
       FROM question q
       JOIN (SELECT id FROM question ${where} ORDER BY RAND() LIMIT ${count}) r ON r.id = q.id`,
      values
    );
  }

/**
 * 题库字典（题型 / 分类统计）
 * 从数据聚合而来，供「闯关」按分类切关卡、题库页生成筛选标签，避免前端写死。
 * @returns {Promise<{ types: string[], categories: Array<{name: string, total: number, auto: number}> }>}
 *  - auto：该分类下「可自动判分」的题量（单选题 + 判断题），闯关只在这些题里抽
 */
async function options() {
  const typeRows = await db.query(
    'SELECT type AS value, COUNT(*) AS cnt FROM question GROUP BY type'
  );
  const categoryRows = await db.query(
    `SELECT category AS name,
            COUNT(*) AS total,
            SUM(type IN ('单选题', '判断题')) AS auto
     FROM question
     WHERE category <> ''
     GROUP BY category
     ORDER BY total DESC, category ASC`
  );
  return {
    types: typeRows.map((r) => r.value),
    categories: categoryRows.map((r) => ({
      name: r.name,
      total: Number(r.total) || 0,
      auto: Number(r.auto) || 0
    }))
  };
}

module.exports = { list, detail, randomQuiz, options };

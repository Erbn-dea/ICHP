/**
 * 模型层 - 答题记录模型
 * 职责：操作 question_record 答题记录表（答题统计、徽章判定数据源）
 */
const db = require('../config/db');

/**
 * 记录一次答题
 * @param {number} userId
 * @param {number} questionId
 * @param {boolean} isCorrect
 * @param {number} duration 作答耗时（秒），非负整数，缺省 0
 */
async function create(userId, questionId, isCorrect, duration = 0) {
  const secs = Math.max(0, parseInt(duration, 10) || 0);
  const result = await db.execute(
    'INSERT INTO question_record (user_id, question_id, is_correct, duration, created_at) VALUES (?, ?, ?, ?, NOW())',
    [userId, questionId, isCorrect ? 1 : 0, secs]
  );
  return result.insertId;
}

/**
 * 统计某用户答题总数
 */
async function countByUser(userId) {
  const [row] = await db.query(
    'SELECT COUNT(*) AS total FROM question_record WHERE user_id = ?',
    [userId]
  );
  return row.total;
}

/**
 * 统计某用户答对题数
 */
async function countCorrectByUser(userId) {
  const [row] = await db.query(
    'SELECT COUNT(*) AS total FROM question_record WHERE user_id = ? AND is_correct = 1',
    [userId]
  );
  return row.total;
}

/**
 * 统计某用户答错题数
 */
async function countWrongByUser(userId) {
  const [row] = await db.query(
    'SELECT COUNT(*) AS total FROM question_record WHERE user_id = ? AND is_correct = 0',
    [userId]
  );
  return row.total;
}

/**
 * 用户的答题统计（按「每题最近一次作答」口径）
 *  - done      ：已作答过的题目数（去重）
 *  - correct   ：最近一次答对的题目数
 *  - wrong     ：最近一次答错的题目数（= 错题本数量）
 *  - total     ：累计作答次数（含重复练习）
 *  - points    ：答题积分（答对题数 × 10）
 *  - duration  ：累计作答耗时（秒，来自 question_record.duration）
 *  - studyText ：学习时长展示文案（如「12 分钟」「1 小时 5 分」）
 * @returns {{ done, correct, wrong, total, points, duration, studyText }}
 */
async function statsByUser(userId) {
  // 以自增 id 最大者代表「最近一次作答」，避免同秒记录歧义
  const rows = await db.query(
    `SELECT r.is_correct
     FROM question_record r
     JOIN (
       SELECT question_id, MAX(id) AS latest_id
       FROM question_record
       WHERE user_id = ?
       GROUP BY question_id
     ) latest ON latest.latest_id = r.id
     WHERE r.user_id = ?`,
    [userId, userId]
  );
  let correct = 0;
  rows.forEach((row) => {
    if (row.is_correct) correct += 1;
  });
  const done = rows.length;

  // 累计作答次数 + 累计作答耗时（秒）
  const [aggRow] = await db.query(
    'SELECT COUNT(*) AS total, COALESCE(SUM(duration), 0) AS duration FROM question_record WHERE user_id = ?',
    [userId]
  );
  const total = aggRow.total;
  const duration = Number(aggRow.duration) || 0;

  // 打卡情况（连续天数 + 最近 7 天）
  const checkin = await checkinByUser(userId);

  return {
    done,
    correct,
    wrong: done - correct,
    total,
    // 答题积分：答对一题计 10 分
    points: correct * 10,
    // 真实学习时长（秒）
    duration,
    studyText: formatStudyDuration(duration),
    // 打卡：连续打卡天数 / 今天是否已打卡 / 最近 7 天打卡情况
    streak: checkin.streak,
    todayDone: checkin.todayDone,
    recentDays: checkin.days
  };
}

/**
 * 学习时长格式化（秒 -> 展示文案）
 *  - < 60 秒       ：「N 秒」
 *  - < 60 分钟     ：「N 分钟」
 *  - >= 60 分钟     ：「H 小时 M 分」/「H 小时」
 * @param {number} seconds
 */
function formatStudyDuration(seconds) {
  const s = Math.max(0, Number(seconds) || 0);
  if (s <= 0) return '0 分钟';
  if (s < 60) return `${s} 秒`;
  const minutes = Math.round(s / 60);
  if (minutes < 60) return `${minutes} 分钟`;
  const h = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${h} 小时 ${rest} 分` : `${h} 小时`;
}

/**
 * 错题列表：以「每题最近一次作答」为准，最近一次答错的题目（带全量字段供重做）。
 * 若某题最近已答对，则从错题本移除。
 * @returns {Array<object>} 题目对象（含 options/answer/analysis 与最近作答时间）
 */
async function wrongQuestionList(userId) {
  return db.query(
    `SELECT q.id, q.title, q.type, q.category, q.difficulty,
            q.options, q.answer, q.analysis,
            latest.last_at
     FROM question q
     JOIN (
       SELECT question_id, MAX(id) AS latest_id, MAX(created_at) AS last_at
       FROM question_record
       WHERE user_id = ?
       GROUP BY question_id
     ) latest ON latest.question_id = q.id
     JOIN question_record r ON r.id = latest.latest_id
     WHERE r.is_correct = 0
     ORDER BY latest.last_at DESC`,
    [userId]
  );
}

/**
 * 把 UTC 时间戳格式化为 YYYY-MM-DD（用 UTC 取值，与下面 key() 的编码保持一致）
 */
function fmtDay(utcMs) {
  const d = new Date(utcMs);
  const p = (x) => (x < 10 ? '0' + x : `${x}`);
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}`;
}

/**
 * 打卡情况：连续打卡天数 + 最近 7 天
 * 规则：以「有答题记录的自然日」为打卡日；
 *       今天没答但昨天答过，连续天数仍然保留；最近一次答题早于昨天则记为 0。
 * @returns {{ streak: number, todayDone: boolean,
 *             days: Array<{ date: string, label: string, done: boolean }> }}
 */
async function checkinByUser(userId) {
  // 直接用 DATE_FORMAT 让 MySQL 返回 'YYYY-MM-DD' 字符串，规避时区换算问题
  const rows = await db.query(
    `SELECT DISTINCT DATE_FORMAT(created_at, '%Y-%m-%d') AS d
     FROM question_record
     WHERE user_id = ?
     ORDER BY d DESC
     LIMIT 400`,
    [userId]
  );

  const DAY = 86400000;
  const key = (y, m, d) => Date.UTC(y, m, d);
  const now = new Date();
  const todayKey = key(now.getFullYear(), now.getMonth(), now.getDate());
  const doneSet = new Set(rows.map((r) => String(r.d)));

  const todayDone = doneSet.has(fmtDay(todayKey));

  // 连续天数：从今天（今天未打卡则从昨天）起向前逐日检查
  let streak = 0;
  let cursor = todayDone ? todayKey : todayKey - DAY;
  while (doneSet.has(fmtDay(cursor))) {
    streak += 1;
    cursor -= DAY;
  }

  // 最近 7 天（含今天，用于打卡日历）
  const days = [];
  for (let i = 6; i >= 0; i -= 1) {
    const iso = fmtDay(todayKey - i * DAY);
    days.push({ date: iso, label: iso.slice(5), done: doneSet.has(iso) });
  }

  return { streak, todayDone, days };
}

module.exports = {
  create,
  countByUser,
  countCorrectByUser,
  countWrongByUser,
  statsByUser,
  wrongQuestionList,
  checkinByUser
};

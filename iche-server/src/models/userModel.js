/**
 * 模型层 - 用户模型
 * 职责：封装用户表的全部 SQL 操作，只依赖 db，不感知 HTTP/req/res
 */
const db = require('../config/db');

/**
 * 根据微信 openid 查找用户（不存在返回 null）
 */
async function findByOpenid(openid) {
  const rows = await db.query(
    'SELECT id FROM user WHERE openid = ? LIMIT 1',
    [openid]
  );
  return rows.length ? rows[0] : null;
}

/**
 * 根据主键 id 查找用户（去除敏感字段，绝不含 password）
 */
async function findById(id) {
  const rows = await db.query(
    `SELECT id, openid, username, nickname, avatar, gender, phone, region, bio, created_at
     FROM user WHERE id = ? LIMIT 1`,
    [id]
  );
  return rows.length ? rows[0] : null;
}

/**
 * 根据登录账号查找用户（**仅供登录校验使用**，返回值含 password 哈希）
 * 调用方必须自行比对密码，且不得把 password 字段回传给客户端。
 */
async function findByUsernameForAuth(username) {
  const rows = await db.query(
    'SELECT id, username, password FROM user WHERE username = ? LIMIT 1',
    [username]
  );
  return rows.length ? rows[0] : null;
}

/**
 * 账号密码注册：创建用户
 * @param {object} p { username, passwordHash, nickname }
 * @returns 新用户自增 id
 */
async function createAccount({ username, passwordHash, nickname = '非遗爱好者' }) {
  const result = await db.execute(
    `INSERT INTO user (openid, username, password, nickname, created_at)
     VALUES (NULL, ?, ?, ?, NOW())`,
    [username, passwordHash, nickname]
  );
  return result.insertId;
}

/**
 * 创建用户（首次微信登录时注册）
 * @returns 新用户自增 id
 */
async function create({ openid, nickname = '非遗爱好者', avatar = '' }) {
  const result = await db.execute(
    `INSERT INTO user (openid, nickname, avatar, created_at)
     VALUES (?, ?, ?, NOW())`,
    [openid, nickname, avatar]
  );
  return result.insertId;
}

/**
 * 更新用户资料（仅更新传入的非空字段）
 */
async function updateProfile(id, fields) {
  const allowed = ['nickname', 'avatar', 'gender', 'phone', 'region', 'bio'];
  const sets = [];
  const values = [];
  allowed.forEach((key) => {
    if (fields[key] !== undefined) {
      sets.push(`${key} = ?`);
      values.push(fields[key]);
    }
  });
  if (!sets.length) return 0;
  values.push(id);
  return db.execute(`UPDATE user SET ${sets.join(', ')} WHERE id = ?`, values);
}

module.exports = {
  findByOpenid,
  findById,
  findByUsernameForAuth,
  create,
  createAccount,
  updateProfile
};

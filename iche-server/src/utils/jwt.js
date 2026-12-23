/**
 * 工具类 - JWT 工具
 * 职责：生成与校验 token
 * 用法：
 *   const jwt = require('../utils/jwt');
 *   const token = jwt.sign({ id: 1, openid: 'xxx' });
 *   const payload = jwt.verify(token); // 失败抛 401
 */
const jwt = require('jsonwebtoken');
const config = require('../config/index');
const { AppError } = require('./response');

/**
 * 签发 token
 * @param {object} payload 需写入 token 的用户信息（id、openid 等，勿放敏感字段）
 */
function sign(payload) {
  return jwt.sign(payload, config.jwt.secret, {
    expiresIn: config.jwt.expiresIn
  });
}

/**
 * 校验 token 并返回解析后的 payload
 * @throws AppError(401) 当 token 缺失/失效/过期
 */
function verify(token) {
  try {
    return jwt.verify(token, config.jwt.secret);
  } catch (err) {
    throw new AppError(401, 401, '登录状态已失效，请重新登录');
  }
}

/**
 * 从 Authorization: Bearer <token> 请求头中提取 token
 */
function getTokenFromHeader(req) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) {
    throw new AppError(401, 401, '未登录或缺少访问凭证');
  }
  return token;
}

module.exports = { sign, verify, getTokenFromHeader };

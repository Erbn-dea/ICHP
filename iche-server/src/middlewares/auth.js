/**
 * 中间件 - JWT 鉴权
 * 职责：校验 Authorization 头中的 token，通过后把用户信息挂到 req.user
 * 用法：router.get('/me', auth, userCtrl.me);
 */
const jwtUtil = require('../utils/jwt');
const { getTokenFromHeader, verify } = jwtUtil;

function auth(req, res, next) {
  try {
    // 从请求头取出并校验 token
    const token = getTokenFromHeader(req);
    const payload = verify(token);
    // 解析出的用户 id、openid 等挂到 req.user，供后续 controller / model 使用
    req.user = payload;
    next();
  } catch (err) {
    next(err);
  }
}

module.exports = auth;

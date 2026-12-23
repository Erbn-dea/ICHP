/**
 * 中间件 - 可选 JWT 鉴权
 * 职责：有合法 token 就把用户挂到 req.user；没有或无效也放行（不拦截请求）。
 * 场景：搜索上报这类"未登录也要能用、但登录了希望记下是谁"的接口。
 * 用法：router.post('/log', authOptional, searchCtrl.log);
 */
const jwtUtil = require('../utils/jwt');
const { getTokenFromHeader, verify } = jwtUtil;

function authOptional(req, res, next) {
  req.user = null;
  try {
    const token = getTokenFromHeader(req);
    if (token) req.user = verify(token);
  } catch (err) {
    // token 缺失 / 过期 / 伪造一律视为"未登录"，不阻断请求
    req.user = null;
  }
  next();
}

module.exports = authOptional;

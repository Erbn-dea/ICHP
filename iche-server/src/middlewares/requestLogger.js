/**
 * 中间件 - 简单请求日志
 * 职责：开发期打印每次请求方法、路径、耗时，方便排查
 */
function requestLogger(req, res, next) {
  const start = Date.now();
  res.on('finish', () => {
    const cost = Date.now() - start;
    // eslint-disable-next-line no-console
    console.log(`[${req.method}] ${req.originalUrl} -> ${res.statusCode} (${cost}ms)`);
  });
  next();
}

module.exports = requestLogger;

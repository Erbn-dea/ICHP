/**
 * 中间件 - 异步包装器
 * 职责：捕获 async controller 内的异常并转发给错误中间件，
 *      避免每个 controller 重复写 try/catch。
 * 用法：router.get('/', asyncHandler(list));
 */
function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

module.exports = asyncHandler;

/**
 * 中间件 - 统一错误处理
 * 职责：捕获 AppError 与未知错误，统一 JSON 输出，避免泄漏堆栈细节
 * 必须保留 4 个参数签名（err, req, res, next），Express 才识别为错误中间件。
 */
const { AppError } = require('../utils/response');
const config = require('../config/index');

// 兜底：把非 AppError 的异常统一转成 500
function errorHandler(err, req, res, next) {
  // multer 等上传相关错误
  if (err && err.name === 'MulterError') {
    return res.status(400).json({ code: 400, message: `上传失败：${err.message}`, data: null });
  }

  // 业务错误（含自定义 AppError）
  if (err instanceof AppError) {
    return res.status(err.httpStatus).json({ code: err.code, message: err.message, data: null });
  }

  // 未知错误：生产环境不暴露堆栈
  const message = config.env === 'production'
    ? '服务器内部错误'
    : (err.message || '服务器内部错误');

  // eslint-disable-next-line no-console
  console.error('[ErrorHandler]', err);
  return res.status(500).json({ code: 500, message, data: null });
}

// 处理 404（不属于 API 的静态/未匹配地址统一返回 JSON）
function notFound(req, res, next) {
  return res.status(404).json({ code: 404, message: '接口不存在', data: null });
}

module.exports = { errorHandler, notFound };

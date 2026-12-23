/**
 * 工具类 - 统一响应封装
 * 职责：统一 API 返回结构，规范错误处理
 * 约定响应格式：{ code: 0, message: 'ok', data: ... }
 *  - code 0       成功
 *  - code 非 0    业务失败（与 HTTP 状态码解耦）
 */
class AppError extends Error {
  /**
   * @param {number} httpStatus HTTP 状态码
   * @param {number} code       业务错误码（默认取 httpStatus）
   * @param {string} message    错误提示信息
   */
  constructor(httpStatus = 500, code = httpStatus, message = '服务器内部错误') {
    super(message);
    this.httpStatus = httpStatus;
    this.code = code;
  }
}

/** 成功响应 */
function success(res, data = null, message = 'ok') {
  return res.json({ code: 0, message, data });
}

/** 失败响应（用于直接在 controller 内返回错误，多数场景抛 AppError 更规范） */
function fail(res, code = 1, message = '请求失败', httpStatus = 200) {
  return res.status(httpStatus).json({ code, message, data: null });
}

/** 统一响应成功与否的分页结构 */
function page(list, total, page, pageSize) {
  return { list, total, page, pageSize };
}

module.exports = { success, fail, page, AppError };

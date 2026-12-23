/**
 * 控制器层 - 上传控制器
 * 职责：处理图片上传，返回可直接访问的相对 URL
 * 说明：文件由 multer 中间件解析并落盘，本控制器只负责组织返回结构
 */
const { success, AppError } = require('../utils/response');
const { publicUrlPrefix } = require('../utils/upload');

/**
 * POST /api/upload/image  上传单张图片
 * form-data: file=<图片文件>
 * 返回: { url: '/static/uploads/xxx.png' }
 */
async function uploadImage(req, res) {
  if (!req.file) throw new AppError(400, 400, '未接收到文件');
  // multer 已将文件写入 uploads 目录，这里拼出静态访问路径
  const url = `${publicUrlPrefix}/${req.file.filename}`;
  return success(res, { url, filename: req.file.filename }, '上传成功');
}

module.exports = { uploadImage };

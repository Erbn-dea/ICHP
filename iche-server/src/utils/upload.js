/**
 * 工具类 - 上传辅助
 * 职责：统一配置 multer 文件上传（图片），校验类型与大小
 * 依赖 UPLOAD_DIR（.env 配置），实际使用时常配合路由层。
 */
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const config = require('../config/index');

// 确保上传目录存在
const uploadDir = path.resolve(__dirname, '../../', config.upload.dir);
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// 存储配置：按时间戳 + 随机串命名，保留原扩展名
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || '.png');
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${unique}${ext}`);
  }
});

// 过滤非图片文件（使用 AppError，保证返回 400 而非 500）
const { AppError } = require('./response');
const fileFilter = (req, file, cb) => {
  const allow = /image\/(jpeg|png|gif|webp)/i.test(file.mimetype);
  cb(allow ? null : new AppError(400, 400, '仅支持上传图片文件'), allow);
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 } // 单张最大 5MB
});

/** 静态访问路径前缀，与 server.js 中 express.static 保持对应 */
const publicUrlPrefix = '/static/uploads';

module.exports = { upload, uploadDir, publicUrlPrefix };

/**
 * 配置层 - 环境变量加载
 * 职责：集中读取 .env 配置，对外提供统一配置对象
 */
const path = require('path');
const dotenv = require('dotenv');

// 加载项目根目录的 .env 文件
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const config = {
  env: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT, 10) || 3000,

  db: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: parseInt(process.env.DB_PORT, 10) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'iche',
    // 连接池参数
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    // utf8mb4 支持完整 Unicode（含 emoji）
    charset: 'utf8mb4',
    // 日期字段直接返回字符串，避免时区转换问题
    dateStrings: true
  },

  jwt: {
    secret: process.env.JWT_SECRET || 'iche_dev_secret',
    expiresIn: process.env.JWT_EXPIRES_IN || '7d'
  },

  upload: {
    dir: process.env.UPLOAD_DIR || 'uploads'
  },

  // 微信小程序配置（登录换 openid 用；未配置时后端进入本地联调模式）
  wx: {
    appid: process.env.WX_APPID || '',
    secret: process.env.WX_SECRET || ''
  }
};

module.exports = config;

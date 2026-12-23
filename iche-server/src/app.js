/**
 * 应用入口 - Express 应用实例
 * 职责：组装中间件、挂载路由、配置全局错误处理与 404 兜底
 * 说明：本文件只负责「组装」，进程启动逻辑在 server.js
 */
const express = require('express');
const cors = require('cors');
const path = require('path');

const routes = require('./routes');
const config = require('./config');
const { errorHandler, notFound } = require('./middlewares/errorHandler');
const requestLogger = require('./middlewares/requestLogger');

const app = express();

/* =================== 基础中间件 =================== */
app.use(cors());                 // 跨域（小程序端不校验，但便于 web 调试）
app.use(express.json());         // 解析 application/json
app.use(express.urlencoded({ extended: true })); // 解析表单
app.use(requestLogger);          // 请求日志（开发期）

// 静态资源：上传的图片（/static/uploads/xxx.png）
app.use('/static/uploads', express.static(path.resolve(__dirname, '../', config.upload.dir)));

/* =================== 路由挂载 =================== */
// 统一 API 前缀
app.use('/api', routes);

/* =================== 错误处理 =================== */
app.use(notFound);               // 兜底 404
app.use(errorHandler);           // 统一错误处理（必须最后）

module.exports = app;

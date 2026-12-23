/**
 * 服务启动文件 - 进程入口
 * 职责：读取配置、创建 HTTP 服务、连接数据库健康检查后监听端口
 */
const app = require('./app');
const config = require('./config');
const db = require('./config/db');

async function bootstrap() {
  // 启动前先探活数据库，连接失败则给出明确提示
  try {
    await db.ping();
    // eslint-disable-next-line no-console
    console.log('[DB] MySQL connected');
  } catch (err) {
    // 数据库连不上不阻塞启动（便于前端先行联调 mock），仅提示
    // eslint-disable-next-line no-console
    console.warn('[DB] 数据库连接失败，请检查 .env 配置:', err.message);
  }

  app.listen(config.port, () => {
    // eslint-disable-next-line no-console
    console.log(`[Server] running at http://localhost:${config.port}`);
    // eslint-disable-next-line no-console
    console.log(`[Server] health check: http://localhost:${config.port}/api/health`);
  });
}

bootstrap();

# 非遗小百科 - 后端服务 (iche-server)

微信小程序「非遗小百科」的 Node.js + Express + MySQL 后端骨架。

## 技术栈
- **Node.js** + **Express 4**
- **mysql2**（Promise 连接池）
- **jsonwebtoken**（JWT 鉴权）
- **bcryptjs / multer**（密码 / 图片上传，可选）
- **dotenv**（环境变量）

## 快速开始

```bash
# 1. 安装依赖
npm install

# 2. 配置环境变量（复制模板并填写数据库密码）
cp .env.example .env

# 3. 初始化数据库（按顺序执行，均在 MySQL 中 source）
#    source sql/schema.sql            # 建表
#    source sql/seed_v2.sql           # 种子数据：63 非遗 + 15 路线 + 80 点位
#    source sql/seed_v2_questions.sql # 种子题库：200 题
#
#    若是从旧版本升级（库已存在），额外执行增量脚本：
#    source sql/upgrade_v3.sql                      # heritage 补扩展字段
#    source sql/migration_20260910_image_jpg.sql    # 图片路径 .png → .jpg

# 4. 启动（开发模式自动重启）
npm run dev
# 或 npm start
```

启动成功后访问健康检查：`http://localhost:3000/api/health`

## 目录结构

```
iche-server/
├── .env.example            环境变量模板
├── package.json            依赖与脚本
├── docs/                   OpenAPI 接口文档（按功能模块拆分维护）
├── sql/                    数据库脚本（括号内为执行顺序）
│   ├── schema.sql          建表脚本（9 张表，含 heritage 扩展字段）    [1]
│   ├── seed_v2.sql         种子数据（63 条非遗 / 15 条路线 / 80 个点位）[2]
│   ├── seed_v2_questions.sql 种子题库（200 题：单选 120/判断 40/简答 40）[3]
│   ├── seed.sql            旧版示例数据（6 条非遗，已被 seed_v2.sql 取代）
│   ├── upgrade_v3.sql      增量升级：heritage 补 5 个扩展字段（幂等，仅老库需要）
│   └── migration_20260910_image_jpg.sql  图片路径 .png → .jpg（幂等，仅老库需要）
└── src/
    ├── server.js           进程入口（启动 + 数据库探活）
    ├── app.js              Express 应用组装（中间件/路由/错误处理）
    ├── config/
    │   ├── index.js        统一配置（读取 .env）
    │   └── db.js           mysql2 连接池封装
    ├── routes/             路由层：只声明 URL 与方法，不做业务
    │   ├── index.js        路由聚合（/api 前缀）
    │   ├── auth.js         认证
    │   ├── heritage.js     非遗项目
    │   ├── route.js        体验路线
    │   ├── point.js        地图点位
    │   ├── question.js     题库/答题
    │   ├── user.js         用户/收藏/笔记
    │   └── upload.js       文件上传
    ├── controllers/        控制器层：解析参数、调模型、返回结果
    ├── models/             模型层：纯 SQL 数据访问，一层一表
    ├── middlewares/        中间件
    │   ├── auth.js         JWT 鉴权
    │   ├── asyncHandler.js async 异常捕获
    │   ├── errorHandler.js 统一错误处理 + 404
    │   └── requestLogger.js 请求日志
    └── utils/              工具类
        ├── response.js     统一响应 + AppError
        ├── jwt.js          token 签发/校验
        └── upload.js       图片上传(multer)
```

## 分层职责与请求流转

```
小程序 request
   ↓
routes（校验 URL 前缀/方法）
   ↓
middlewares（auth 鉴权等，非必需）
   ↓
controllers（解析 req、参数校验、组装响应）
   ↓
models（执行 SQL，仅碰自己的表）
   ↓
MySQL
```

## 统一响应格式

```json
{ "code": 0, "message": "ok", "data": { } }
```

| code | 含义 |
| ---- | ---- |
| 0    | 成功 |
| 400  | 参数错误 |
| 401  | 未登录 / token 失效 |
| 404  | 资源不存在 |
| 500  | 服务器内部错误 |
| 502  | 微信接口请求失败 |

错误通过抛 `AppError(httpStatus, code, message)` 统一交给 `errorHandler` 处理。

## 鉴权方式
登录成功返回 `token`，之后请求在请求头携带：

```
Authorization: Bearer <token>
```

需要登录的接口（`/api/user/*`、`/api/question/submit`、`/api/upload/*`）会经 `auth` 中间件校验，并把用户信息注入 `req.user`；`/api/search/log` 走 `authOptional` **可选鉴权** —— 未登录也能上报，带有效 token 时一并记录用户。

## 环境变量
主要变量见 `.env.example`：数据库连接、JWT 密钥/有效期、微信小程序 `WX_APPID/WX_SECRET`（未配置时登录接口自动进入本地联调模式，可无需真实小程序账号跑通链路）。

## 接口文档

完整的接口清单与出入参定义见 **[`docs/`](./docs/README.md)**（OpenAPI 3.0.3，按功能模块拆分维护），
当前共 **31 个路径 / 35 个操作**：

| 模块 | 文档 | 操作数 |
| ---- | ---- | ---- |
| 认证 | [docs/paths/auth.json](./docs/paths/auth.json) | 3 |
| 非遗项目 | [docs/paths/heritage.json](./docs/paths/heritage.json) | 3 |
| 体验路线 | [docs/paths/route.json](./docs/paths/route.json) | 4 |
| 地图点位 | [docs/paths/point.json](./docs/paths/point.json) | 2 |
| 题库答题 | [docs/paths/question.json](./docs/paths/question.json) | 5 |
| 用户中心 | [docs/paths/user.json](./docs/paths/user.json) | 14 |
| 搜索 | [docs/paths/search.json](./docs/paths/search.json) | 2 |
| 文件上传 | [docs/paths/upload.json](./docs/paths/upload.json) | 1 |
| 系统 | [docs/paths/system.json](./docs/paths/system.json) | 1 |

- 双击 [`docs/api.html`](./docs/api.html) 可直接浏览可视化文档；
- `npm run docs:lint` 校验文档，`npm run docs:build` 重新生成可视化页面；
- **改了接口必须同步改 `docs/`**，细则见 [`docs/README.md`](./docs/README.md)。

> 说明：本仓库为**分层骨架**，业务查询均已按表写好基础实现，供后续按需扩展真实业务逻辑。

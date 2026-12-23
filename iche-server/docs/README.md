# 接口文档（docs）

本目录是**非遗小百科后端接口的唯一权威文档**，采用 OpenAPI 3.0.3 规范，
按功能模块拆分为多个文件维护，不把所有接口堆在单个文件里。

> 只要改动后端接口（新增 / 修改 / 删除路由或出入参），**必须同步更新本目录**。
> 规范细则见 [维护规范](#维护规范)，执行流程见 skill `openapi-doc-sync`。

---

## 目录结构

```
docs/
├── openapi.json               # 总入口：聚合所有模块（OpenAPI 3.0.3）
├── README.md                  # 本文件：索引与维护规范
├── api.html                   # [自动生成] 可直接打开的可视化接口文档
├── openapi.bundled.json       # [自动生成] 合并后的单文件 spec（供工具导入）
├── paths/                     # 按功能模块拆分的接口定义
│   ├── auth.json              # 认证
│   ├── heritage.json          # 非遗项目
│   ├── route.json             # 体验路线
│   ├── point.json             # 地图点位
│   ├── question.json          # 题库答题
│   ├── user.json              # 用户中心
│   ├── search.json            # 搜索（行为上报 / 热词）
│   ├── upload.json            # 文件上传
│   └── system.json            # 系统
└── components/                # 公共可复用组件
    ├── schemas.json           # 数据模型（用户/非遗/路线/点位/题目/统计…）
    ├── parameters.json        # 公共参数（分页/路径 id 等）
    ├── responses.json         # 公共错误响应（400/401/404/500）
    └── securitySchemes.json   # 鉴权方案（bearerAuth / JWT）
```

---

## 接口总览

统一前缀 `/api`，共 **31 个路径 / 35 个操作**。

### 认证模块 · [paths/auth.json](./paths/auth.json)

| 方法 | 路径 | 鉴权 | 说明 |
| ---- | ---- | :--: | ---- |
| POST | `/api/auth/login` | — | 微信小程序登录，code 换 openid 并签发 token |
| POST | `/api/auth/register` | — | 账号密码注册（密码 bcrypt 哈希入库） |
| POST | `/api/auth/login-password` | — | 账号密码登录 |

### 非遗项目 · [paths/heritage.json](./paths/heritage.json)

| 方法 | 路径 | 鉴权 | 说明 |
| ---- | ---- | :--: | ---- |
| GET | `/api/heritage` | — | 列表，支持 keyword / category / 分页 |
| GET | `/api/heritage/options` | — | 筛选选项字典（级别 / 分类，由数据聚合） |
| GET | `/api/heritage/{id}` | — | 详情 |

### 体验路线 · [paths/route.json](./paths/route.json)

| 方法 | 路径 | 鉴权 | 说明 |
| ---- | ---- | :--: | ---- |
| GET | `/api/route` | — | 列表，支持 keyword / category / 分页 |
| GET | `/api/route/options` | — | 路线分类字典（由数据聚合） |
| GET | `/api/route/{id}` | — | 详情 |
| GET | `/api/route/{id}/points` | — | 沿线点位（含地图中心 center） |

### 地图点位 · [paths/point.json](./paths/point.json)

| 方法 | 路径 | 鉴权 | 说明 |
| ---- | ---- | :--: | ---- |
| GET | `/api/point` | — | 列表，支持 keyword / 经纬度范围 / 分页 |
| GET | `/api/point/{id}` | — | 详情（含关联非遗名） |

### 题库答题 · [paths/question.json](./paths/question.json)

| 方法 | 路径 | 鉴权 | 说明 |
| ---- | ---- | :--: | ---- |
| GET | `/api/question` | — | 题目列表，支持 type / 分页 |
| GET | `/api/question/quiz` | — | 随机抽题（模拟小测 / 闯关，支持 category + 难度区间） |
| GET | `/api/question/options` | — | 题库字典（题型 / 分类统计，供闯关切关卡） |
| GET | `/api/question/{id}` | — | 题目详情（含选项与答案） |
| POST | `/api/question/submit` | ✅ | 提交作答，判定并记录 |

### 用户中心 · [paths/user.json](./paths/user.json)

| 方法 | 路径 | 鉴权 | 说明 |
| ---- | ---- | :--: | ---- |
| GET | `/api/user/profile` | ✅ | 个人资料 |
| PUT | `/api/user/profile` | ✅ | 更新资料（局部更新） |
| GET | `/api/user/stats` | ✅ | 答题统计（积分 / 学习时长 / 连续打卡） |
| GET | `/api/user/wrong-questions` | ✅ | 错题列表（供错题本 / 错题强化） |
| GET | `/api/user/recommend` | ✅ | 猜你喜欢（按收藏分类偏好推荐） |
| GET | `/api/user/favorites` | ✅ | 收藏列表（非遗） |
| POST | `/api/user/favorites` | ✅ | 新增收藏（幂等） |
| DELETE | `/api/user/favorites/{heritageId}` | ✅ | 取消收藏（幂等） |
| GET | `/api/user/favorite-routes` | ✅ | 路线收藏列表 |
| POST | `/api/user/favorite-routes` | ✅ | 新增路线收藏（幂等） |
| DELETE | `/api/user/favorite-routes/{routeId}` | ✅ | 取消路线收藏（幂等） |
| GET | `/api/user/notes` | ✅ | 笔记列表 |
| POST | `/api/user/notes` | ✅ | 新增笔记 |
| DELETE | `/api/user/notes/{id}` | ✅ | 删除本人笔记 |

### 搜索 · [paths/search.json](./paths/search.json)

| 方法 | 路径 | 鉴权 | 说明 |
| ---- | ---- | :--: | ---- |
| POST | `/api/search/log` | —（可选） | 上报搜索关键词，热词统计的数据来源（带 token 则记录用户） |
| GET | `/api/search/hot` | — | 搜索热词（近 N 天真实日志统计，不足时预设词补齐） |

### 文件上传 · [paths/upload.json](./paths/upload.json)

| 方法 | 路径 | 鉴权 | 说明 |
| ---- | ---- | :--: | ---- |
| POST | `/api/upload/image` | ✅ | 上传单张图片（上限 5MB） |

### 系统 · [paths/system.json](./paths/system.json)

| 方法 | 路径 | 鉴权 | 说明 |
| ---- | ---- | :--: | ---- |
| GET | `/api/health` | — | 健康检查 |

---

## 如何预览

| 方式 | 操作 |
| ---- | ---- |
| 最简单 | 直接双击打开 [`api.html`](./api.html)（自包含，无需起服务） |
| VS Code | 安装 `Swagger Viewer` 或 `OpenAPI (Swagger) Editor` 插件后打开 `openapi.json` |
| Redocly CLI | `npx @redocly/cli preview-docs docs/openapi.json` |
| Swagger Editor | 打开 <https://editor.swagger.io>，粘贴 `openapi.bundled.json` 内容 |
| 导入工具 | 把 `openapi.bundled.json` 导入 Postman / Apifox / Insomnia |

重新生成 `openapi.bundled.json` 与 `api.html`：

```bash
npm run docs:build
```

校验文档是否符合规范：

```bash
npm run docs:lint
```

---

## 维护规范

### 核心原则

> **改了接口就必须改文档，两者必须同一次提交。**

### 文档与源码映射

| 源码位置 | 对应文档 |
| -------- | -------- |
| `src/routes/auth.js` + `src/controllers/authController.js` | `docs/paths/auth.json` |
| `src/routes/heritage.js` + `src/controllers/heritageController.js` | `docs/paths/heritage.json` |
| `src/routes/route.js` + `src/controllers/routeController.js` | `docs/paths/route.json` |
| `src/routes/point.js` + `src/controllers/pointController.js` | `docs/paths/point.json` |
| `src/routes/question.js` + `src/controllers/questionController.js` | `docs/paths/question.json` |
| `src/routes/user.js` + `src/controllers/userController.js` | `docs/paths/user.json` |
| `src/routes/upload.js` + `src/controllers/uploadController.js` | `docs/paths/upload.json` |
| `src/routes/index.js`（health 等） | `docs/paths/system.json` |
| `src/models/*.js`（字段变化） | `docs/components/schemas.json` |
| `src/middlewares/errorHandler.js`、`src/utils/response.js` | `docs/components/responses.json` |

### 各场景怎么改

- **修改已有接口**：只改对应 `paths/xxx.json` 里那个 operation，同步核对 `components/schemas.json` 的字段。
- **新增接口**：在对应 `paths/xxx.json`（没有就新建）的 `paths:` 下加条目，**并**在 `docs/openapi.json` 的 `paths:` 中加一行 `$ref` 指向它。
  > 注意路径中的 `/` 在 `$ref` 里要转义成 `~1`，例如 `/question/quiz` → `./paths/question.json#/paths/~1question~1quiz`
- **新增模块**：新建 `paths/xxx.json` → 在 `openapi.json` 登记全部路径 → 在 `openapi.json` 的 `tags` 中补模块说明。
- **新增可复用的数据结构**：加到 `components/schemas.json`，再在模块文件中 `$ref: '../components/schemas.json#/Xxx'` 引用。
- **删除接口**：同时删掉模块文件里的 operation 与 `openapi.json` 里对应的路径条目。

### 改完自检

1. `npm run docs:lint` 无 error / warning；
2. `npm run docs:build` 能正常构建；
3. 打开 `api.html` 目视核对新增接口；
4. 回看 `src/routes/` 与 `src/controllers/`，确认没有漏掉的参数、必填项与响应字段。

> **易漏点**：公开接口（无需登录）必须显式声明 `security: []`，否则 `docs:lint` 会报
> `security-defined` 错误；需要登录的接口声明 `security: [bearerAuth: []]`。

---

## 接口约定

### 统一响应格式

所有接口（含错误）都返回同一信封：

```json
{ "code": 0, "message": "ok", "data": {} }
```

| code | 含义 |
| ---- | ---- |
| 0 | 成功 |
| 400 | 参数错误 |
| 401 | 未登录 / token 失效 |
| 404 | 资源不存在 |
| 500 | 服务器内部错误 |
| 502 | 微信接口请求失败 |

### 鉴权

登录接口返回 `token`，之后请求携带请求头：

```
Authorization: Bearer <token>
```

标记 ✅ 的接口走 `src/middlewares/auth.js` 校验，失败统一返回 401。

### 分页

列表接口统一返回 `{ list, total }`，请求参数为 `page`（从 1 开始）与 `pageSize`：

| 模块 | 默认 pageSize | 上限 |
| ---- | ---- | ---- |
| 非遗 / 路线 / 题目 | 10 | 200 |
| 点位 | 20 | 100 |

### 字段类型注意事项

- **DECIMAL 字段以字符串返回**：`latitude`、`longitude`、`distance`（如 `"31.298886"`），前端需自行 `Number()` 转换。
- **日期字段以字符串返回**：连接池开启了 `dateStrings`，`created_at` 形如 `"2026-01-01 10:00:00"`。
- **JSON 字段以字符串返回**：`heritage.gallery`、`question.options` 是 JSON 数组的字符串形式，需 `JSON.parse()`。

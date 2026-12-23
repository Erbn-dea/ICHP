# ICHP · 非遗中英双语学习小程序

> Intangible Cultural Heritage Platform —— 用英语也能读懂的中国非遗

一个微信小程序 + Node.js 后端：给想了解中国非物质文化遗产的英语使用者，**看非遗、走路线、做题库、记学习记录**。

**当前状态**：v0 中文版已完整可用（63 项非遗 · 15 条路线 · 80 个点位 · 200 道题）；中英双语改造进行中，见 [Roadmap](#roadmap)。

## 功能

| Tab | 能做什么 |
|---|---|
| 首页 | 搜索非遗、按类别与级别筛选、浏览 63 项非遗；收藏夹 / 随手笔记入口 |
| 路线 | 15 条非遗体验路线，路线详情、地图与附近点位 |
| 题库 | 单选 / 判断 / 简答三种题型，答题闯关、错题本、答题记录 |
| 我的 | 收藏数、学习时长、答题积分、已答 / 答对 / 错题数、成就徽章、个人资料 |

另有 16 个子页面：非遗详情、路线详情 / 地图 / 附近、答题 / 错题 / 闯关、收藏 / 笔记 / 成就 / 设置 / 登录 / 搜索等。

## 技术栈

| 层 | 选型 |
|---|---|
| 小程序端 | 原生微信小程序（WXML / WXSS / JavaScript，无第三方框架） |
| 后端 | Node.js 22 · Express 4 · mysql2 连接池 |
| 认证 | 微信登录 → JWT（Bearer Token，30 天有效） |
| 数据库 | MySQL 8（10 张表） |
| 接口文档 | OpenAPI 3.0.3 + Redocly（31 路径 / 35 操作） |

后端按 `routes → controllers → models` 三层组织，统一响应 `{ code, message, data }`；`models` 一层一表，`middlewares` 负责 JWT 鉴权、异常捕获与错误处理。

## 目录结构

```
ICHP/
├── ICHE/                    微信小程序端
│   ├── pages/               20 个页面（4 个 tab + 子页面）
│   ├── config/              主题色、图片映射
│   ├── utils/               请求封装、格式化
│   └── images/              小程序内置图标
└── iche-server/             Node.js + Express 后端
    ├── src/
    │   ├── routes/          路由层
    │   ├── controllers/     控制器：参数校验 + 组装响应
    │   ├── models/          数据访问：一层一表
    │   ├── middlewares/     鉴权 / 异常捕获 / 错误处理 / 请求日志
    │   └── utils/           统一响应、JWT、上传
    ├── sql/                 建表 + 种子数据（63 非遗 / 15 路线 / 80 点位 / 200 题）
    ├── docs/                OpenAPI 接口文档（api.html 可直接浏览）
    └── uploads/             非遗与路线封面图（122 张）
```

## 本地运行

### 1. 数据库（MySQL 8）

```bash
mysql -u root -p -e "CREATE DATABASE iche DEFAULT CHARACTER SET utf8mb4;"
mysql -u root -p iche < iche-server/sql/schema.sql
mysql -u root -p iche < iche-server/sql/seed_v2.sql
mysql -u root -p iche < iche-server/sql/seed_v2_questions.sql
```

### 2. 后端

```bash
cd iche-server
npm install
cp .env.example .env        # Windows PowerShell: Copy-Item .env.example .env
npm run dev                 # 默认 http://localhost:3000
```

健康检查：`GET http://localhost:3000/api/health`

### 3. 小程序

1. 微信开发者工具 → 导入 `ICHE/` 目录
2. 右上角「详情 → 本地设置」勾选 **不校验合法域名、web-view、TLS 版本以及 HTTPS 证书**
3. 接口地址在 `ICHE/utils/config.js` 的 `BASE_URL`，默认 `http://localhost:3000`；真机调试改为电脑的局域网 IP

## 接口文档

- 可视化：`iche-server/docs/api.html`（浏览器直接打开）
- 源文件：`iche-server/docs/openapi.json`（OpenAPI 3.0.3）
- 校验与重新生成：`cd iche-server && npm run docs:lint` / `npm run docs:build`

## Roadmap

- [x] v0 中文版核心功能（非遗 / 路线 / 题库 / 我的）
- [ ] v1 数据双语：`heritage` `route` `point` `question` 增加英文字段
- [ ] v2 接口双语：GET 接口支持 `?lang=en`，未翻译字段回退中文
- [ ] v3 界面双语：tab 与页面文案中英切换

## 数据与素材

- 非遗条目、路线、题库：整理自公开资料（中国非物质文化遗产网、UNESCO 非遗名录等）
- 封面图：来源公开渠道，仅用于学习与展示；如涉版权请联系删除

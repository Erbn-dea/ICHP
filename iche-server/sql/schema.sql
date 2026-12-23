-- ============================================================
-- 非遗小百科 数据库初始化脚本
-- 说明：先在 MySQL 中创建数据库再执行：
--   CREATE DATABASE iche DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
--   USE iche;
--   然后 source 本文件（或直接整体执行）
-- 表清单：user / heritage / route / route_point / point
--         question / question_record / favorite / note
-- ============================================================

-- ---------- 用户表 ----------
DROP TABLE IF EXISTS user;
CREATE TABLE user (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY COMMENT '主键',
  openid      VARCHAR(64)  NULL UNIQUE COMMENT '微信 openid（账号密码注册的用户为空）',
  username    VARCHAR(64)  NULL DEFAULT NULL COMMENT '登录账号（4-20 位字母/数字/下划线；微信登录用户为空）',
  password    VARCHAR(100) NOT NULL DEFAULT '' COMMENT '密码 bcrypt 哈希（微信登录用户为空）',
  nickname    VARCHAR(64)  NOT NULL DEFAULT '非遗爱好者' COMMENT '昵称',
  avatar      VARCHAR(255) NOT NULL DEFAULT '' COMMENT '头像 URL',
  gender      TINYINT      NOT NULL DEFAULT 0 COMMENT '性别 0未知 1男 2女',
  phone       VARCHAR(20)  NOT NULL DEFAULT '' COMMENT '手机号',
  region      VARCHAR(64)  NOT NULL DEFAULT '' COMMENT '所在地区',
  bio         VARCHAR(255) NOT NULL DEFAULT '' COMMENT '个人简介',
  created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  updated_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  KEY idx_openid (openid),
  UNIQUE KEY uk_username (username)
) ENGINE=InnoDB COMMENT='用户表';

-- ---------- 非遗项目表 ----------
DROP TABLE IF EXISTS heritage;
CREATE TABLE heritage (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY COMMENT '主键',
  name        VARCHAR(64)   NOT NULL COMMENT '非遗项目名称',
  category    VARCHAR(32)   NOT NULL DEFAULT '' COMMENT '分类：传统技艺/民俗/戏剧等',
  level       VARCHAR(16)   NOT NULL DEFAULT '' COMMENT '级别：世界级/国家级/省级',
  region      VARCHAR(64)   NOT NULL DEFAULT '' COMMENT '所在地区',
  summary     VARCHAR(255)  NOT NULL DEFAULT '' COMMENT '一句话简介',
  intro       TEXT          COMMENT '详细介绍（富文本/长文）',
  cover       VARCHAR(255)  NOT NULL DEFAULT '' COMMENT '封面图',
  gallery     TEXT          COMMENT '图集(JSON数组)',
  origin      TEXT          COMMENT '历史渊源',
  skill       TEXT          COMMENT '制作技艺/工艺',
  inheritor   VARCHAR(128)  NOT NULL DEFAULT '' COMMENT '代表性传承人（可空，待官方名录补录）',
  org         VARCHAR(128)  NOT NULL DEFAULT '' COMMENT '保护单位',
  batch       VARCHAR(128)  NOT NULL DEFAULT '' COMMENT '名录批次 / 名录名称',
  video_url   VARCHAR(255)  NOT NULL DEFAULT '' COMMENT '宣传视频 URL',
  audio_url   VARCHAR(255)  NOT NULL DEFAULT '' COMMENT '音频 URL（口述 / 传统乐曲）',
  created_at  DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  updated_at  DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_category (category),
  KEY idx_level (level)
) ENGINE=InnoDB COMMENT='非遗项目表';

-- ---------- 非遗路线表 ----------
DROP TABLE IF EXISTS route;
CREATE TABLE route (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY COMMENT '主键',
  name        VARCHAR(64)  NOT NULL COMMENT '路线名称',
  category    VARCHAR(32)  NOT NULL DEFAULT '' COMMENT '路线分类',
  cover       VARCHAR(255) NOT NULL DEFAULT '' COMMENT '封面图',
  duration    VARCHAR(32)  NOT NULL DEFAULT '' COMMENT '建议时长，如 3小时',
  distance    DECIMAL(6,2) NOT NULL DEFAULT 0 COMMENT '里程(km)',
  hot         INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '热度（用于排序）',
  description TEXT         COMMENT '路线介绍',
  created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_hot (hot)
) ENGINE=InnoDB COMMENT='非遗体验路线表';

-- ---------- 点位表（地图标记）----------
DROP TABLE IF EXISTS point;
CREATE TABLE point (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY COMMENT '主键',
  name        VARCHAR(64)  NOT NULL COMMENT '点位名称',
  heritage_id INT UNSIGNED DEFAULT NULL COMMENT '关联非遗项目 id',
  latitude    DECIMAL(10,6) NOT NULL COMMENT '纬度',
  longitude   DECIMAL(10,6) NOT NULL COMMENT '经度',
  address     VARCHAR(255) NOT NULL DEFAULT '' COMMENT '地址',
  intro       TEXT         COMMENT '点位介绍',
  cover       VARCHAR(255) NOT NULL DEFAULT '' COMMENT '封面图',
  created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_heritage (heritage_id),
  KEY idx_latlng (latitude, longitude)
) ENGINE=InnoDB COMMENT='非遗点位表';

-- ---------- 路线-点位关联表 ----------
DROP TABLE IF EXISTS route_point;
CREATE TABLE route_point (
  id        INT UNSIGNED AUTO_INCREMENT PRIMARY KEY COMMENT '主键',
  route_id  INT UNSIGNED NOT NULL COMMENT '路线 id',
  point_id  INT UNSIGNED NOT NULL COMMENT '点位 id',
  sort      SMALLINT UNSIGNED NOT NULL DEFAULT 0 COMMENT '在路线中的排序',
  UNIQUE KEY uk_route_point (route_id, point_id)
) ENGINE=InnoDB COMMENT='路线-点位关联表';

-- ---------- 题库表 ----------
DROP TABLE IF EXISTS question;
CREATE TABLE question (
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY COMMENT '主键',
  title      VARCHAR(255) NOT NULL COMMENT '题目内容',
  type       VARCHAR(16)  NOT NULL DEFAULT '单选题' COMMENT '题型：单选/多选/判断/简答',
  category   VARCHAR(32)  NOT NULL DEFAULT '' COMMENT '题目分类（对应非遗分类）',
  difficulty TINYINT      NOT NULL DEFAULT 1 COMMENT '难度 1-5',
  options    TEXT         COMMENT '选项（JSON数组，判断题/简答题为空）',
  answer     TEXT         NOT NULL COMMENT '参考答案（选项 id 或文本）',
  analysis   TEXT         COMMENT '答案解析',
  created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_type (type)
) ENGINE=InnoDB COMMENT='题库表';

-- ---------- 答题记录表 ----------
DROP TABLE IF EXISTS question_record;
CREATE TABLE question_record (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY COMMENT '主键',
  user_id     INT UNSIGNED NOT NULL COMMENT '用户 id',
  question_id INT UNSIGNED NOT NULL COMMENT '题目 id',
  is_correct  TINYINT(1)   NOT NULL DEFAULT 0 COMMENT '是否正确',
  duration    INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '作答耗时(秒)',
  created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_user (user_id),
  KEY idx_question (question_id)
) ENGINE=InnoDB COMMENT='答题记录表';

-- ---------- 收藏表（非遗与体验路线共用，靠 target_type 区分）----------
DROP TABLE IF EXISTS favorite;
CREATE TABLE favorite (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY COMMENT '主键',
  user_id     INT UNSIGNED NOT NULL COMMENT '用户 id',
  target_type VARCHAR(16)  NOT NULL DEFAULT 'heritage' COMMENT '收藏类型：heritage 非遗 / route 路线',
  heritage_id INT UNSIGNED DEFAULT NULL COMMENT '非遗项目 id（收藏路线时为 NULL）',
  route_id    INT UNSIGNED DEFAULT NULL COMMENT '体验路线 id（收藏非遗时为 NULL）',
  created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uk_user_heritage (user_id, heritage_id),
  UNIQUE KEY uk_user_route (user_id, route_id)
) ENGINE=InnoDB COMMENT='收藏表';

-- ---------- 随笔记表 ----------
DROP TABLE IF EXISTS note;
CREATE TABLE note (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY COMMENT '主键',
  user_id     INT UNSIGNED NOT NULL COMMENT '用户 id',
  heritage_id INT UNSIGNED DEFAULT NULL COMMENT '关联非遗项目（可空）',
  title       VARCHAR(128) NOT NULL DEFAULT '' COMMENT '标题',
  content     TEXT         NOT NULL COMMENT '正文',
  created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_user (user_id)
) ENGINE=InnoDB COMMENT='随笔记表';

-- ---------- 搜索日志表（搜索热词的真实统计来源）----------
DROP TABLE IF EXISTS search_log;
CREATE TABLE search_log (
  id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY COMMENT '主键',
  keyword      VARCHAR(64)  NOT NULL COMMENT '搜索关键词（去除首尾空白）',
  user_id      INT UNSIGNED DEFAULT NULL COMMENT '用户 id（未登录为 NULL）',
  result_count INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '本次搜索命中结果数',
  created_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '搜索时间',
  KEY idx_keyword (keyword),
  KEY idx_created_at (created_at),
  KEY idx_keyword_time (keyword, created_at)
) ENGINE=InnoDB COMMENT='搜索日志（热词真实统计用）';

-- ============================================================
-- 示例数据（可选）
-- ============================================================
INSERT INTO heritage (name, category, level, region, summary, cover) VALUES
('苏绣', '传统技艺', '国家级', '苏州', '一针一线，织就江南雅韵', ''),
('鱼灯', '民俗', '省级', '歙县', '竹骨流光，鱼跃人间烟火', '');

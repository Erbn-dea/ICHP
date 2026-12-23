-- ============================================================
-- iche 数据库升级脚本 v5
-- ------------------------------------------------------------
-- 变更内容：新增 search_log（搜索日志表），用于「搜索热词」的真实统计
--
-- 表结构说明：
--   keyword      用户提交的搜索词（已去除首尾空白）
--   user_id      发起搜索的用户 id（未登录为 NULL —— 未登录也能搜）
--   result_count 该次搜索命中的结果条数（可用于分析"搜了却没结果"的词）
--   created_at   搜索时间（热词按近 N 天聚合）
--
-- 为何要这张表：热词原先是前端写死的话题词，与真实使用无关；
--   有了日志表，热词可以由真实搜索行为统计得出（见 searchLogModel.hot）。
--
-- 特性：幂等 —— 使用 CREATE TABLE IF NOT EXISTS，可安全重复执行。
--
-- 执行：mysql --default-character-set=utf8mb4 -u root -p iche < sql/upgrade_v5.sql
--       （全新安装无需本文件，schema.sql 已包含本表）
-- ============================================================

CREATE TABLE IF NOT EXISTS search_log (
  id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY COMMENT '主键',
  keyword      VARCHAR(64)  NOT NULL COMMENT '搜索关键词（去除首尾空白）',
  user_id      INT UNSIGNED NULL     COMMENT '用户 id（未登录为 NULL）',
  result_count INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '本次搜索命中结果数',
  created_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '搜索时间',
  KEY idx_keyword (keyword),
  KEY idx_created_at (created_at),
  KEY idx_keyword_time (keyword, created_at)
) ENGINE=InnoDB COMMENT='搜索日志（热词真实统计用）';

-- ============================================================
-- 验证：执行后应看到 search_log 的结构与三个索引
-- ============================================================
SELECT COLUMN_NAME, COLUMN_TYPE, IS_NULLABLE, COLUMN_COMMENT
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'search_log'
ORDER BY ORDINAL_POSITION;

SELECT INDEX_NAME, NON_UNIQUE, COLUMN_NAME
FROM information_schema.STATISTICS
WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'search_log';

SELECT COUNT(*) AS search_log_rows FROM search_log;

-- ============================================================
-- iche 数据库升级脚本 v6
-- ------------------------------------------------------------
-- 变更内容：favorite（收藏表）支持「体验路线」收藏
--   1) target_type  收藏类型：heritage 非遗 / route 路线（默认 heritage，兼容旧数据）
--   2) route_id     体验路线 id（收藏路线时有值）
--   3) heritage_id  改为可空（收藏路线时为空）
--   4) uk_user_route 唯一键 (user_id, route_id) —— 防止重复收藏同一条路线
--
-- 为什么保留 uk_user_heritage 不动：MySQL 唯一键中 NULL 不参与冲突判定，
--   因此路线收藏（heritage_id = NULL）彼此之间、以及与非遗收藏之间都不会互相冲突。
--   两种收藏共存在同一张表里，靠 target_type 区分。
--
-- 特性：幂等 —— 内部按 information_schema 判断字段/索引/可空性，可安全重复执行。
--
-- 执行：mysql --default-character-set=utf8mb4 -u root -p iche < sql/upgrade_v6.sql
--       （全新安装无需本文件，schema.sql 已包含本次变更）
-- ============================================================

DROP PROCEDURE IF EXISTS iche_add_column;
DROP PROCEDURE IF EXISTS iche_add_index;

DELIMITER $$
CREATE PROCEDURE iche_add_column(
  IN p_table  VARCHAR(64),
  IN p_column VARCHAR(64),
  IN p_definition TEXT
)
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME   = p_table
      AND COLUMN_NAME  = p_column
  ) THEN
    SET @ddl = CONCAT('ALTER TABLE `', p_table, '` ADD COLUMN `', p_column, '` ', p_definition);
    PREPARE stmt FROM @ddl;
    EXECUTE stmt;
    DEALLOCATE PREPARE stmt;
  END IF;
END$$

CREATE PROCEDURE iche_add_index(
  IN p_table VARCHAR(64),
  IN p_index VARCHAR(64),
  IN p_cols  VARCHAR(255)
)
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME   = p_table
      AND INDEX_NAME   = p_index
  ) THEN
    SET @ddl = CONCAT('ALTER TABLE `', p_table, '` ADD UNIQUE KEY `', p_index, '` (', p_cols, ')');
    PREPARE stmt FROM @ddl;
    EXECUTE stmt;
    DEALLOCATE PREPARE stmt;
  END IF;
END$$

-- heritage_id 改为可空（已是可空则跳过）
CREATE PROCEDURE iche_heritage_nullable()
BEGIN
  IF (
    SELECT IS_NULLABLE FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'favorite' AND COLUMN_NAME = 'heritage_id'
  ) = 'NO' THEN
    ALTER TABLE `favorite` MODIFY COLUMN `heritage_id` INT UNSIGNED NULL
      COMMENT '非遗项目 id（收藏路线时为空）';
  END IF;
END$$
DELIMITER ;

CALL iche_add_column('favorite', 'target_type',
  "VARCHAR(16) NOT NULL DEFAULT 'heritage' COMMENT '收藏类型：heritage 非遗 / route 路线'");
CALL iche_add_column('favorite', 'route_id',
  "INT UNSIGNED NULL COMMENT '体验路线 id（收藏路线时有值）'");
CALL iche_heritage_nullable();
CALL iche_add_index('favorite', 'uk_user_route', '`user_id`, `route_id`');

DROP PROCEDURE IF EXISTS iche_add_column;
DROP PROCEDURE IF EXISTS iche_add_index;
DROP PROCEDURE IF EXISTS iche_heritage_nullable;

-- ============================================================
-- 验证：执行后应看到 5 个字段（含 target_type / route_id），
--       heritage_id 的 IS_NULLABLE = YES，且有 uk_user_route 唯一键
-- ============================================================
SELECT COLUMN_NAME, COLUMN_TYPE, IS_NULLABLE, COLUMN_DEFAULT, COLUMN_COMMENT
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'favorite'
ORDER BY ORDINAL_POSITION;

SELECT INDEX_NAME, NON_UNIQUE, COLUMN_NAME
FROM information_schema.STATISTICS
WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'favorite';

SELECT target_type, COUNT(*) AS cnt FROM favorite GROUP BY target_type;

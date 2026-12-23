-- ============================================================
-- iche 数据库升级脚本 v3
-- ------------------------------------------------------------
-- 变更内容：heritage（非遗项目表）新增 5 个扩展字段
--   inheritor  传承人          （可空 —— 涉及真实人名，留空，后续从官方名录补录）
--   org        保护单位        （可空 —— 同上）
--   batch      名录批次/名录名称（可空 —— 如「第一批国家级非物质文化遗产名录」）
--   video_url  宣传视频地址    （可空）
--   audio_url  音频地址        （可空 —— 如传承人口述、传统乐曲）
--
-- 特性：幂等。内部按 information_schema 判断字段是否已存在，
--       重复执行不会报「Duplicate column name」，可安全多次运行。
--
-- 执行：mysql --default-character-set=utf8mb4 -u root -p iche < sql/upgrade_v3.sql
--       （全新安装无需本文件，schema.sql 已包含这 5 个字段）
-- ============================================================

DROP PROCEDURE IF EXISTS iche_add_column;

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
DELIMITER ;

CALL iche_add_column('heritage', 'inheritor',
  "VARCHAR(128) NOT NULL DEFAULT '' COMMENT '代表性传承人（可空，待官方名录补录）'");
CALL iche_add_column('heritage', 'org',
  "VARCHAR(128) NOT NULL DEFAULT '' COMMENT '保护单位'");
CALL iche_add_column('heritage', 'batch',
  "VARCHAR(128) NOT NULL DEFAULT '' COMMENT '名录批次 / 名录名称'");
CALL iche_add_column('heritage', 'video_url',
  "VARCHAR(255) NOT NULL DEFAULT '' COMMENT '宣传视频 URL'");
CALL iche_add_column('heritage', 'audio_url',
  "VARCHAR(255) NOT NULL DEFAULT '' COMMENT '音频 URL（口述 / 传统乐曲）'");

DROP PROCEDURE IF EXISTS iche_add_column;

-- ============================================================
-- 验证：执行后应列出 5 个新字段
-- ============================================================
SELECT COLUMN_NAME, COLUMN_TYPE, COLUMN_COMMENT
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'heritage'
  AND COLUMN_NAME IN ('inheritor', 'org', 'batch', 'video_url', 'audio_url')
ORDER BY ORDINAL_POSITION;

-- ============================================================
-- 数据补录模板（按需取消注释、替换内容后执行）
-- 说明：字段内容涉及具体人名/单位/批次，请以官方名录为准，勿凭空填写。
-- ============================================================
-- UPDATE heritage SET batch = '第一批国家级非物质文化遗产名录' WHERE id = 1;
-- UPDATE heritage SET inheritor = '（传承人姓名）', org = '（保护单位全称）' WHERE id = 1;
-- UPDATE heritage SET video_url = '/static/uploads/heritage-1.mp4' WHERE id = 1;

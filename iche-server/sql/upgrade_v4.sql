-- ============================================================
-- iche 数据库升级脚本 v4
-- ------------------------------------------------------------
-- 变更内容：user（用户表）支持「账号 + 密码」登录方式
--   1) username  登录账号      （唯一；微信登录用户为 NULL，不占用账号名）
--   2) password  密码 bcrypt 哈希（bcrypt 定长 60 字符，留 100 余量；微信登录用户为 ''）
--   3) openid    改为可空      （账号密码注册的用户没有微信 openid）
--
-- 为什么密码用 bcrypt：单向加盐哈希，不可逆；同一密码每次哈希结果不同，
--   即使数据库泄露也无法直接还原明文，满足「用户密码采用加密方式存储」的要求。
--
-- 特性：幂等。内部按 information_schema 判断字段/索引/可空性是否已就绪，
--       重复执行不会报错，可安全多次运行。
--
-- 执行：mysql --default-character-set=utf8mb4 -u root -p iche < sql/upgrade_v4.sql
--       （全新安装无需本文件，schema.sql 已包含本次变更）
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

-- 新增唯一索引（已存在则跳过）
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

-- openid 改为可空（已是 NULL 可空则跳过）
CREATE PROCEDURE iche_openid_nullable()
BEGIN
  IF (
    SELECT IS_NULLABLE FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'user' AND COLUMN_NAME = 'openid'
  ) = 'NO' THEN
    ALTER TABLE `user` MODIFY COLUMN `openid` VARCHAR(64)
      CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NULL
      COMMENT '微信 openid（账号密码注册的用户为空）';
  END IF;
END$$
DELIMITER ;

CALL iche_add_column('user', 'username',
  "VARCHAR(64) NULL DEFAULT NULL COMMENT '登录账号（4-20 位字母/数字/下划线；微信登录用户为空）'");
CALL iche_add_column('user', 'password',
  "VARCHAR(100) NOT NULL DEFAULT '' COMMENT '密码 bcrypt 哈希（微信登录用户为空）'");

CALL iche_add_index('user', 'uk_username', '`username`');
CALL iche_openid_nullable();

DROP PROCEDURE IF EXISTS iche_add_column;
DROP PROCEDURE IF EXISTS iche_add_index;
DROP PROCEDURE IF EXISTS iche_openid_nullable;

-- ============================================================
-- 验证：执行后应看到 username / password 两行，且 openid 的 IS_NULLABLE = YES
-- ============================================================
SELECT COLUMN_NAME, COLUMN_TYPE, IS_NULLABLE, COLUMN_COMMENT
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'user'
  AND COLUMN_NAME IN ('openid', 'username', 'password')
ORDER BY ORDINAL_POSITION;

SELECT INDEX_NAME, NON_UNIQUE, COLUMN_NAME
FROM information_schema.STATISTICS
WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'user' AND INDEX_NAME IN ('openid', 'uk_username', 'idx_openid');

-- ============================================================
-- 说明：微信登录用户 openid 有值、username 为 NULL；账号密码用户 username 有值、openid 为 NULL。
--       两种登录方式签发的都是同一个 JWT，登录态机制不变。
-- ============================================================

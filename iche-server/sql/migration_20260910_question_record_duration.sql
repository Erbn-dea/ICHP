-- ============================================================
-- 迁移：question_record 增加 duration 字段（记录实际作答耗时，单位：秒）
-- 适用：已执行过旧版 schema.sql 的存量数据库（全新库直接跑 schema.sql 即可）
-- 执行：
--   mysql -u root -p iche < sql/migration_20260910_question_record_duration.sql
-- 说明：若字段已存在会报 Duplicate column 错误，可忽略。
-- ============================================================

ALTER TABLE question_record
  ADD COLUMN duration INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '作答耗时(秒)' AFTER is_correct;

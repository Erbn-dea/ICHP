-- ============================================================
-- 迁移：把数据库中硬编码的图片路径由 .png 改为压缩后的 .jpg
-- 背景：images 下的大图已用 scripts/compress-images.js 压缩为 .jpg，
--       因此 heritage/point/route 中引用的封面路径需同步更新。
-- 执行：
--   mysql -u root -p iche < sql/migration_20260910_image_jpg.sql
-- 说明：可重复执行（幂等）。
-- ============================================================

-- 非遗项目：cover 与 gallery(JSON 文本)
UPDATE heritage
SET cover = REPLACE(cover, '/images/banner-1.png', '/images/banner-1.jpg'),
    gallery = REPLACE(gallery, '/images/banner-1.png', '/images/banner-1.jpg')
WHERE cover LIKE '%banner-1.png%' OR gallery LIKE '%banner-1.png%';

UPDATE heritage
SET cover = REPLACE(cover, '/images/banner-2.png', '/images/banner-2.jpg'),
    gallery = REPLACE(gallery, '/images/banner-2.png', '/images/banner-2.jpg')
WHERE cover LIKE '%banner-2.png%' OR gallery LIKE '%banner-2.png%';

UPDATE heritage
SET cover = REPLACE(cover, '/images/banner-3.png', '/images/banner-3.jpg'),
    gallery = REPLACE(gallery, '/images/banner-3.png', '/images/banner-3.jpg')
WHERE cover LIKE '%banner-3.png%' OR gallery LIKE '%banner-3.png%';

UPDATE heritage
SET cover = REPLACE(cover, '/images/aftercard.png', '/images/aftercard.jpg'),
    gallery = REPLACE(gallery, '/images/aftercard.png', '/images/aftercard.jpg')
WHERE cover LIKE '%aftercard.png%' OR gallery LIKE '%aftercard.png%';

-- 点位：cover
UPDATE point SET cover = REPLACE(cover, '/images/banner-1.png', '/images/banner-1.jpg') WHERE cover LIKE '%banner-1.png%';
UPDATE point SET cover = REPLACE(cover, '/images/banner-2.png', '/images/banner-2.jpg') WHERE cover LIKE '%banner-2.png%';
UPDATE point SET cover = REPLACE(cover, '/images/banner-3.png', '/images/banner-3.jpg') WHERE cover LIKE '%banner-3.png%';
UPDATE point SET cover = REPLACE(cover, '/images/aftercard.png', '/images/aftercard.jpg') WHERE cover LIKE '%aftercard.png%';

-- 路线：cover
UPDATE route SET cover = REPLACE(cover, '/images/banner-1.png', '/images/banner-1.jpg') WHERE cover LIKE '%banner-1.png%';
UPDATE route SET cover = REPLACE(cover, '/images/banner-2.png', '/images/banner-2.jpg') WHERE cover LIKE '%banner-2.png%';
UPDATE route SET cover = REPLACE(cover, '/images/banner-3.png', '/images/banner-3.jpg') WHERE cover LIKE '%banner-3.png%';
UPDATE route SET cover = REPLACE(cover, '/images/aftercard.png', '/images/aftercard.jpg') WHERE cover LIKE '%aftercard.png%';

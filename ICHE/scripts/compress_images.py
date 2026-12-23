#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
小程序图片压缩脚本（Pillow 实现，无需 Node 依赖）

用途：
  把 images/ 下体积过大的 .png 大图，压缩为适合小程序打包的 .jpg：
    - 宽度上限 750px（小程序常见设计宽度），不放大
    - JPEG 质量 82
    - 带透明通道的图会先铺白底再转 RGB（避免透明区变黑）
  原 .png 会被移动到项目外的备份目录（不留在小程序包内，避免被打包上传）。

用法：
  <python> scripts/compress_images.py            # 正式执行
  <python> scripts/compress_images.py --dry-run  # 只看体积预估，不写文件

执行后需同步的引用（脚本不会自动改）：
  - ICHE/config/image.js         的大图路径后缀
  - iche-server/sql/seed_v2.sql  中 heritage.cover / gallery、point.cover、route.cover
  - 已灌库数据：执行 iche-server/sql/migration_20260910_image_jpg.sql
"""
import argparse
import os
import shutil
import sys

try:
    from PIL import Image
except ImportError:
    print('[错误] 未安装 Pillow，请先执行： pip install Pillow')
    sys.exit(1)

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)                      # ICHE/
IMAGES_DIR = os.path.join(ROOT, 'images')
BACKUP_DIR = os.path.join(os.path.dirname(ROOT), '.backup', 'images_original')

# 需要压缩的大图（不含扩展名）
TARGETS = ['banner-1', 'banner-2', 'banner-3', 'aftercard']

MAX_WIDTH = 750
QUALITY = 82


def compress(name, dry_run=False):
    src = os.path.join(IMAGES_DIR, name + '.png')
    out = os.path.join(IMAGES_DIR, name + '.jpg')

    if not os.path.exists(src):
        if os.path.exists(out):
            print('[跳过] %s.png 已不存在（%s.jpg 已就绪）' % (name, name))
        else:
            print('[缺失] 找不到 %s.png 且无 %s.jpg' % (name, name))
        return None

    before = os.path.getsize(src)

    with Image.open(src) as im:
        w, h = im.size
        if im.mode in ('RGBA', 'LA', 'P'):
            im = im.convert('RGBA')
            bg = Image.new('RGB', im.size, (255, 255, 255))
            bg.paste(im, mask=im.split()[-1])
            im = bg
        elif im.mode != 'RGB':
            im = im.convert('RGB')

        if w > MAX_WIDTH:
            new_h = int(round(h * MAX_WIDTH / float(w)))
            im = im.resize((MAX_WIDTH, new_h), Image.LANCZOS)

        if dry_run:
            print('[预估] %s  %dx%d  %.2fMB -> 约 %.0fKB'
                  % (name, w, h, before / 1048576.0, before / 1048576.0 * 1000 / 12))
            return None

        im.save(out, 'JPEG', quality=QUALITY, optimize=True, progressive=True)

    after = os.path.getsize(out)

    # 原图移出小程序目录（保留备份，不参与打包）
    os.makedirs(BACKUP_DIR, exist_ok=True)
    shutil.move(src, os.path.join(BACKUP_DIR, name + '.png'))

    print('[完成] %s  %dx%d  %.2fMB -> %.0fKB  (压缩至 %.1f%%)'
          % (name, w, h, before / 1048576.0, after / 1024.0, after * 100.0 / before))
    return before, after


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--dry-run', action='store_true', help='只预估，不写文件')
    args = ap.parse_args()

    total_before = total_after = 0
    for name in TARGETS:
        r = compress(name, dry_run=args.dry_run)
        if r:
            total_before += r[0]
            total_after += r[1]

    if not args.dry_run and total_before:
        print('\n合计：%.2fMB -> %.0fKB（节省 %.1f%%）'
              % (total_before / 1048576.0, total_after / 1024.0,
                 (total_before - total_after) * 100.0 / total_before))
        print('原图备份目录：%s' % BACKUP_DIR)


if __name__ == '__main__':
    main()

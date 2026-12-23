/**
 * 路由层 - 上传模块路由
 * 职责：图片上传接口（需登录），供头像、笔记配图等使用
 */
const express = require('express');
const asyncHandler = require('../middlewares/asyncHandler');
const auth = require('../middlewares/auth');
const { upload } = require('../utils/upload');
const uploadCtrl = require('../controllers/uploadController');

const router = express.Router();

// 以下均需登录
router.use(auth);

// POST /api/upload/image   上传单张图片（字段名 file）
router.post('/image', upload.single('file'), asyncHandler(uploadCtrl.uploadImage));

module.exports = router;

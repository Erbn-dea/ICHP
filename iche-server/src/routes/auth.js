/**
 * 路由层 - 认证模块路由
 * 职责：微信登录换取 openid、小程序静默登录等，仅做路由转发，无业务逻辑
 */
const express = require('express');
const asyncHandler = require('../middlewares/asyncHandler');
const authCtrl = require('../controllers/authController');

const router = express.Router();

// POST /api/auth/login  小程序登录（code 换 openid + 签发 token）
router.post('/login', asyncHandler(authCtrl.login));

// POST /api/auth/register        账号密码注册（密码 bcrypt 哈希入库）
router.post('/register', asyncHandler(authCtrl.register));

// POST /api/auth/login-password  账号密码登录
router.post('/login-password', asyncHandler(authCtrl.loginByPassword));

module.exports = router;

/**
 * 控制器层 - 认证控制器
 * 职责：处理微信小程序登录（code 换 openid）、注册/查找用户、签发 token
 * 说明：为保证骨架可零依赖运行，这里使用 Node 原生 https 发起微信请求；
 *      同时支持「本地联调模式」：未配置 WX_APPID 时自动使用 mock openid。
 */
const https = require('https');
const bcrypt = require('bcryptjs');
const { success, AppError } = require('../utils/response');
const jwtUtil = require('../utils/jwt');
const userModel = require('../models/userModel');
const config = require('../config/index');

/**
 * GET /api/auth/login
 * body: { code }
 */
async function login(req, res) {
  const { code } = req.body || {};

  // 本地联调模式：未配置小程序密钥时，跳过真实微信请求，统一用一个固定的本地用户
  //  - wx.login 的 code 每次都不同，若按 code 派生 openid，每登录一次就新建一个用户，
  //    演示数据会散落在不同账号上；这里固定成 dev_openid_local，数据始终落在同一个人身上。
  //  - 需要多用户测试（如按收藏偏好推荐）时，用 POST /api/auth/register 注册不同账号即可。
  if (!config.wx.appid || !config.wx.secret) {
    // eslint-disable-next-line no-console
    console.warn('[Auth] 未配置 WX_APPID/WX_SECRET，进入本地联调模式（固定用户 dev_openid_local）');
    return finishLogin(res, 'dev_openid_local');
  }

  if (!code) {
    throw new AppError(400, 400, '缺少登录凭证 code');
  }

  // 请求微信 jscode2session 换取 openid
  const openid = await requestOpenid(code);
  return finishLogin(res, openid);
}

/**
 * 调用微信接口获取 openid
 */
function requestOpenid(code) {
  const query =
    `?appid=${config.wx.appid}&secret=${config.wx.secret}` +
    `&js_code=${code}&grant_type=authorization_code`;

  return new Promise((resolve, reject) => {
    const req = https.get(`https://api.weixin.qq.com/sns/jscode2session${query}`, (res) => {
      let raw = '';
      res.on('data', (chunk) => (raw += chunk));
      res.on('end', () => {
        try {
          const data = JSON.parse(raw);
          if (data.errcode || !data.openid) {
            return reject(new AppError(401, 401, data.errmsg || '微信登录失败'));
          }
          resolve(data.openid);
        } catch (e) {
          reject(new AppError(500, 500, '微信接口响应解析失败'));
        }
      });
    });
    req.on('error', () => reject(new AppError(502, 502, '微信接口请求失败')));
  });
}

/**
 * 依据 openid 查找/创建用户并返回 token + user
 * 注意：findByOpenid 只取 id，因此新建或命中后都要用 findById 取完整资料再返回，
 *      否则「第二次登录」会只返回 { id }，前端拿不到昵称/头像。
 */
async function finishLogin(res, openid) {
  const found = await userModel.findByOpenid(openid);
  const id = found ? found.id : await userModel.create({ openid });
  const user = await userModel.findById(id);
  if (!user) throw new AppError(500, 500, '用户创建或查询失败');
  const token = jwtUtil.sign({ id: user.id, openid });
  return success(res, { token, user });
}

/**
 * 账号密码登录相关常量
 *  - 账号：4-20 位字母 / 数字 / 下划线
 *  - 密码：6-32 位
 *  - bcrypt 加盐轮数 10（兼顾安全与本地开发性能）
 */
const USERNAME_RE = /^[A-Za-z0-9_]{4,20}$/;
const SALT_ROUNDS = 10;

/**
 * POST /api/auth/register  账号密码注册
 * body: { username, password, nickname? }
 * 密码以 bcrypt 哈希入库（不可逆），响应中绝不回传密码或哈希。
 */
async function register(req, res) {
  const { username, password, nickname } = req.body || {};
  const name = String(username || '').trim();
  const pwd = String(password || '');

  if (!USERNAME_RE.test(name)) {
    throw new AppError(400, 400, '账号需为 4-20 位字母、数字或下划线');
  }
  if (pwd.length < 6 || pwd.length > 32) {
    throw new AppError(400, 400, '密码长度需为 6-32 位');
  }

  const exists = await userModel.findByUsernameForAuth(name);
  if (exists) {
    throw new AppError(400, 400, '该账号已被注册');
  }

  const passwordHash = await bcrypt.hash(pwd, SALT_ROUNDS);
  const id = await userModel.createAccount({
    username: name,
    passwordHash,
    nickname: String(nickname || '').trim() || '非遗爱好者'
  });

  const user = await userModel.findById(id);
  const token = jwtUtil.sign({ id: user.id, username: name });
  return success(res, { token, user }, '注册成功');
}

/**
 * POST /api/auth/login-password  账号密码登录
 * body: { username, password }
 * 账号不存在与密码错误返回同一提示，避免暴露账号是否已注册。
 */
async function loginByPassword(req, res) {
  const { username, password } = req.body || {};
  const name = String(username || '').trim();
  const pwd = String(password || '');

  if (!name || !pwd) {
    throw new AppError(400, 400, '请输入账号和密码');
  }

  const row = await userModel.findByUsernameForAuth(name);
  if (!row || !row.password) {
    throw new AppError(401, 401, '账号或密码错误');
  }

  const matched = await bcrypt.compare(pwd, row.password);
  if (!matched) {
    throw new AppError(401, 401, '账号或密码错误');
  }

  const user = await userModel.findById(row.id);
  const token = jwtUtil.sign({ id: row.id, username: name });
  return success(res, { token, user }, '登录成功');
}

module.exports = { login, register, loginByPassword };

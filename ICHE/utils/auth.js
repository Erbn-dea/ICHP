// utils/auth.js
/**
 * 登录态管理（两种登录方式共用同一套 token）
 *  - 微信快捷登录：wx.login -> 后端 /api/auth/login 换 openid -> 签发 token（默认，无感）
 *  - 账号密码登录：auth.loginByPassword / auth.register
 *  - 主动退出登录：置 logged_out 标记后，ensureLogin() 不再自动静默登录，
 *    改为弹一次「去登录」引导；重新登录（任一方式）后标记自动清除
 *  - 本地联调：后端未配置 WX_APPID 时，用 code 派生 dev 用户即可登录成功
 * 用法：
 *   const auth = require('../../utils/auth');
 *   await auth.ensureLogin();   // 确保已登录（无 token 且未主动退出时自动登录）
 *   auth.getToken();            // 取当前 token
 *   auth.isLoggedOut();         // 是否处于「已主动退出」状态
 */
const api = require('./api');
const service = require('./service');

const TOKEN_KEY = 'token';
const USER_KEY = 'user';
// 「主动退出登录」标记：置位后 ensureLogin() 不再自动静默登录，
// 而是引导用户去登录页重新选择登录方式（微信快捷登录 / 账号密码）。
const LOGOUT_KEY = 'logged_out';

// 登录引导弹窗的去重时间戳（避免页面同时发起多个请求时连弹多次）
let lastPromptAt = 0;

// 登录锁：避免并发重复登录
let loginPromise = null;

function getToken() {
  return wx.getStorageSync(TOKEN_KEY) || '';
}

function getUser() {
  return wx.getStorageSync(USER_KEY) || null;
}

/** 是否处于「已主动退出登录」状态 */
function isLoggedOut() {
  return !!wx.getStorageSync(LOGOUT_KEY);
}

/**
 * 弹一次「去登录」引导（1.5 秒内只弹一次）
 */
function promptLogin() {
  const now = Date.now();
  if (now - lastPromptAt < 1500) return;
  lastPromptAt = now;
  wx.showModal({
    title: '需要登录',
    content: '登录后才能使用这个功能，现在去登录？',
    confirmText: '去登录',
    cancelText: '暂不',
    confirmColor: '#b8541f',
    success: (res) => {
      if (res.confirm) wx.navigateTo({ url: '/pages/auth/login' });
    }
  });
}

/**
 * 写入登录态（任何一次成功登录都会走这里）
 * 同时清除「主动退出登录」标记，恢复正常自动登录行为
 */
function setLogin(data) {
  wx.setStorageSync(TOKEN_KEY, data.token);
  wx.setStorageSync(USER_KEY, data.user);
  wx.removeStorageSync(LOGOUT_KEY);
}

/**
 * 静默登录（拿 code 换 token），成功后缓存
 * @returns {Promise<object>} { token, user }
 */
function login() {
  if (loginPromise) return loginPromise;

  loginPromise = new Promise((resolve, reject) => {
    wx.login({
      success: (res) => {
        const code = res.code;
        api
          .post('/api/auth/login', { code }, true)
          .then((data) => {
            if (data && data.token) {
              setLogin(data);
              resolve(data);
            } else {
              reject(new Error('登录返回缺少 token'));
            }
          })
          .catch((err) => {
            loginPromise = null;
            reject(err);
          });
      },
      fail: (err) => {
        loginPromise = null;
        reject(err);
      }
    });
  });

  // 无论成功失败都清锁，允许下次重试
  loginPromise.finally(() => { loginPromise = null; });
  return loginPromise;
}

/**
 * 确保已登录：无 token 时自动执行静默登录
 *  - 用户「主动退出登录」后不再自动登录，而是弹一次引导并抛错；
 *    各页面的自动加载均有 try/catch，会被安静跳过，不会反复弹错误提示。
 *  - 纯浏览场景（题库统计、详情页收藏状态）建议先判断 getToken() 再调用。
 */
async function ensureLogin() {
  if (getToken()) return getUser();
  if (isLoggedOut()) {
    promptLogin();
    const err = new Error('已退出登录，请重新登录');
    err.code = 'LOGGED_OUT';
    throw err;
  }
  return login();
}

/**
 * 退出登录
 *  - 清除本地 token 与用户信息
 *  - 置「主动退出」标记：之后不再自动静默登录，直到用户重新登录
 */
function logout() {
  wx.removeStorageSync(TOKEN_KEY);
  wx.removeStorageSync(USER_KEY);
  wx.setStorageSync(LOGOUT_KEY, 1);
}

/**
 * 账号密码注册：成功后直接写入本地登录态（无需再走微信登录）
 * @param {object} data { username, password, nickname? }
 * @returns {Promise<object>} { token, user }
 */
async function register(data) {
  const res = await service.register(data);
  if (res && res.token) setLogin(res);
  return res;
}

/**
 * 账号密码登录：成功后写入本地登录态，会覆盖微信静默登录的 token
 * @param {object} data { username, password }
 * @returns {Promise<object>} { token, user }
 */
async function loginByPassword(data) {
  const res = await service.loginByPassword(data);
  if (res && res.token) setLogin(res);
  return res;
}

module.exports = {
  getToken,
  getUser,
  isLoggedOut,
  setLogin,
  login,
  ensureLogin,
  logout,
  register,
  loginByPassword
};

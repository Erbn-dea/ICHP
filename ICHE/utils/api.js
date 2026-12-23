// utils/api.js
/**
 * 统一网络请求封装
 *  - 基于 wx.request
 *  - 自动拼接 BASE_URL
 *  - 自动携带登录 token（Authorization: Bearer xxx）
 *  - 统一解析后端 { code, message, data } 响应：
 *      code === 0 视为成功，resolve(data)
 *      否则 reject，并 toast 提示 message
 * 用法：
 *   const api = require('../../utils/api');
 *   const list = await api.get('/api/heritage', { category: '传统技艺' });
 *   await api.post('/api/auth/login', { code });
 */
const config = require('./config');

/**
 * 发起请求
 * @param {string} method  GET/POST/PUT/DELETE
 * @param {string} path    如 '/api/heritage'
 * @param {object} data    请求体或 query
 * @param {boolean} silent 为 true 时不弹错误 toast
 */
function request(method, path, data = {}, silent = false) {
  return new Promise((resolve, reject) => {
    // 拼接 query：GET/DELETE 参数放入 url
    let url = config.BASE_URL + path;
    const query = [];
    if ((method === 'GET' || method === 'DELETE') && data) {
      Object.keys(data).forEach((k) => {
        if (data[k] !== undefined && data[k] !== null && data[k] !== '') {
          query.push(`${encodeURIComponent(k)}=${encodeURIComponent(data[k])}`);
        }
      });
    }
    if (query.length) url += (url.includes('?') ? '&' : '?') + query.join('&');

    const token = wx.getStorageSync('token');
    const header = { 'Content-Type': 'application/json' };
    if (token) header.Authorization = `Bearer ${token}`;

    wx.request({
      url,
      method,
      data: method === 'GET' || method === 'DELETE' ? undefined : data,
      header,
      success: (res) => {
        // HTTP 层错误
        if (res.statusCode >= 500) {
          if (!silent) wx.showToast({ title: '服务器开小差了', icon: 'none' });
          return reject(res);
        }
        const body = res.data || {};
        if (body.code === 0) {
          return resolve(body.data);
        }
        // 登录态失效（token 过期/被拒）：清掉旧凭证，静默重登一次后重试原请求。
        // 登录接口自身跳过，避免死循环。
        if (body.code === 401 && path !== '/api/auth/login') {
          return recoverAndRetry(() => request(method, path, data, silent), silent, resolve, reject);
        }
        // 业务层错误
        if (!silent) wx.showToast({ title: body.message || '请求失败', icon: 'none' });
        return reject(body);
      },
      fail: (err) => {
        if (!silent) {
          wx.showToast({ title: '网络异常，请检查后端是否启动', icon: 'none' });
        }
        reject(err);
      }
    });
  });
}

/**
 * 401 自愈：登录态失效时，清掉本地旧 token，静默 wx.login 换新 token，成功后重试原操作。
 *  - retryFn：原操作的重试函数（request 或 uploadFile 各自包一层闭包传入）
 *  - 并发重登锁：多个请求同时 401 时只登录一次，其余共享同一个登录结果
 *  - 登录失败则按 401 兜底返回，交由页面静默跳过（不会反复弹错误）
 */
let reloginPromise = null;

function recoverAndRetry(retryFn, silent, resolve, reject) {
  // 先清旧凭证，避免旧 token 反复触发重试
  wx.removeStorageSync('token');
  wx.removeStorageSync('user');

  if (!reloginPromise) {
    reloginPromise = new Promise((done) => {
      wx.login({
        success: (r) => {
          request('POST', '/api/auth/login', { code: r.code }, true)
            .then((loginData) => {
              if (loginData && loginData.token) {
                wx.setStorageSync('token', loginData.token);
                wx.setStorageSync('user', loginData.user);
                done(true);
              } else {
                done(false);
              }
            })
            .catch(() => done(false));
        },
        fail: () => done(false)
      });
    }).finally(() => { reloginPromise = null; });
  }

  reloginPromise.then((ok) => {
    if (!ok) {
      if (!silent) wx.showToast({ title: '登录已失效，请重新登录', icon: 'none' });
      return reject({ code: 401, message: '登录已失效，请重新登录' });
    }
    // 重登成功：用新 token 重试原操作一次
    retryFn().then(resolve).catch(reject);
  });
}

/**
 * 上传文件（基于 wx.uploadFile）
 * @param {string} path      如 '/api/upload/image'
 * @param {string} filePath  本地临时文件路径（如 chooseImage 返回的 tempFilePath）
 * @param {string} name      后端接收的文件字段名，默认 'file'
 * @param {object} formData  附加表单字段
 * @returns {Promise<any>} 解析后的 data
 */
function uploadFile(path, filePath, name = 'file', formData = {}) {
  return new Promise((resolve, reject) => {
    const token = wx.getStorageSync('token');
    const header = {};
    if (token) header.Authorization = `Bearer ${token}`;

    wx.uploadFile({
      url: config.BASE_URL + path,
      filePath,
      name,
      formData,
      header,
      success: (res) => {
        // uploadFile 返回的 data 是字符串，需手动解析
        let body = {};
        try {
          body = JSON.parse(res.data || '{}');
        } catch (e) {
          body = {};
        }
        if (body.code === 0) return resolve(body.data);
        // 登录态失效：静默重登一次后重试上传
        if (body.code === 401) {
          return recoverAndRetry(() => uploadFile(path, filePath, name, formData), false, resolve, reject);
        }
        wx.showToast({ title: body.message || '上传失败', icon: 'none' });
        return reject(body);
      },
      fail: (err) => {
        wx.showToast({ title: '上传失败，请检查网络', icon: 'none' });
        reject(err);
      }
    });
  });
}

module.exports = {
  get: (path, data, silent) => request('GET', path, data, silent),
  post: (path, data, silent) => request('POST', path, data, silent),
  put: (path, data, silent) => request('PUT', path, data, silent),
  delete: (path, data, silent) => request('DELETE', path, data, silent),
  uploadFile
};

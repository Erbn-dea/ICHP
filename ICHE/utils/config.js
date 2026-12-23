// utils/config.js
/**
 * 全局配置
 * 说明：
 *  - 本地开发连本机后端需在开发者工具「详情→本地设置」勾选
 *    「不校验合法域名、web-view、TLS 版本以及 HTTPS 证书」
 *  - 上线前将 BASE_URL 替换为已备案且配置了合法域名的 https 地址
 */
const BASE_URL = 'http://localhost:3000';

module.exports = {
  // 后端接口地址（本地开发）
  BASE_URL,

  // 图片 CDN 前缀：后端返回的 cover 为相对本地路径时置空
  IMG_BASE: '',

  /**
   * 把后端返回的图片地址补全为可直接用于 <image src> 的地址
   *  - 已是 http(s):// 开头：原样返回
   *  - /static/uploads/ 开头（后端上传目录）：拼上 BASE_URL
   *  - /images/ 等小程序本地资源：原样返回
   *  - 空值：原样返回（交给页面兜底）
   * @param {string} url
   */
  resolveImage: (url) => {
    if (!url) return '';
    if (/^https?:\/\//i.test(url)) return url;
    // 仅后端托管的 /static/uploads/ 相对路径需拼接服务地址；
    // 小程序的 /images/ 等本地资源保持原样，避免误拼成远端地址导致 404
    if (url.indexOf('/static/uploads/') === 0) return BASE_URL + url;
    return url;
  }
};

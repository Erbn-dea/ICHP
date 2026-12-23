// pages/auth/login.js
/**
 * 登录页（只保留「微信快捷登录」一个方式）
 *  - 走 wx.login() 拿 code → 后端 /api/auth/login 换 openid → 签发 token
 *  - 全程无需输入任何信息，一键完成；后端未配置 WX_APPID 时会自动降级为本地联调 openid
 *  - 登录成功后清掉「主动退出」标记（见 utils/auth.js 的 setLogin），返回上一页
 *
 * 说明：后端仍保留账号密码接口（POST /api/auth/register、/api/auth/login-password，
 * 密码 bcrypt 哈希入库），但前端不再提供入口，以满足「用户只用一种最便捷的方式登录」。
 */
const auth = require('../../utils/auth');

Page({
  data: {
    statusBarHeight: 20,
    logging: false
  },

  onLoad() {
    const sys = wx.getWindowInfo();
    this.setData({ statusBarHeight: (sys && sys.statusBarHeight) || 20 });
  },

  // ===== 返回 =====
  onBack() {
    wx.navigateBack();
  },

  // ===== 微信快捷登录 =====
  async onWxLogin() {
    if (this.data.logging) return;
    this.setData({ logging: true });
    wx.showLoading({ title: '登录中', mask: true });
    try {
      await auth.login();
      wx.hideLoading();
      wx.showToast({ title: '登录成功', icon: 'success' });
      // 等提示展示完再返回；上一页 onShow 会重新拉取资料
      setTimeout(() => wx.navigateBack(), 800);
    } catch (e) {
      wx.hideLoading();
      wx.showToast({ title: '登录失败，请稍后重试', icon: 'none' });
    } finally {
      this.setData({ logging: false });
    }
  },

  onShareAppMessage() {
    return { title: '非遗小百科 · 发现匠心之美', path: '/pages/index/index' };
  }
});

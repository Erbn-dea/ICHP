// pages/my/profile.js
/**
 * 编辑资料页
 *  - 修改昵称 / 性别 / 地区 / 简介
 *  - 更换头像：wx.chooseMedia 选图 → 压缩 → 上传 /api/upload/image → 保存 avatar
 *  - 保存调用 PUT /api/user/profile
 */
const service = require('../../utils/service');
const auth = require('../../utils/auth');
const config = require('../../utils/config');

Page({
  data: {
    statusBarHeight: 20,
    loading: true,
    saving: false,

    nickname: '',
    avatar: '',        // 已补全的可访问地址（用于展示）
    avatarRaw: '',     // 后端原始值（相对/绝对），提交时用
    avatarText: '非',
    gender: 0,         // 0未知 1男 2女
    genderText: '未设置',
    region: '',
    bio: ''
  },

  onLoad() {
    const sys = wx.getWindowInfo();
    this.setData({ statusBarHeight: (sys && sys.statusBarHeight) || 20 });
    this.loadProfile();
  },

  // ===== 返回 =====
  onBack() {
    if (this.data.saving) return;
    wx.navigateBack();
  },

  // ===== 加载资料 =====
  async loadProfile() {
    this.setData({ loading: true });
    try {
      await auth.ensureLogin();
      const p = (await service.userProfile()) || {};
      const nickname = p.nickname || '非遗爱好者';
      const gender = Number(p.gender) || 0;
      this.setData({
        nickname,
        avatarRaw: p.avatar || '',
        avatar: config.resolveImage(p.avatar || ''),
        avatarText: (nickname || '非').charAt(0),
        gender,
        genderText: this.genderLabel(gender),
        region: p.region || '',
        bio: p.bio || '',
        loading: false
      });
    } catch (e) {
      this.setData({ loading: false });
    }
  },

  // ===== 性别文案 =====
  genderLabel(g) {
    return g === 1 ? '男' : g === 2 ? '女' : '未设置';
  },

  // ===== 输入昵称 =====
  onNickname(e) {
    const nickname = e.detail.value;
    this.setData({
      nickname,
      avatarText: (nickname || '非').charAt(0)
    });
  },

  // ===== 输入地区 =====
  onRegion(e) {
    this.setData({ region: e.detail.value });
  },

  // ===== 输入简介 =====
  onBio(e) {
    this.setData({ bio: e.detail.value });
  },

  // ===== 选择性别 =====
  onGenderTap() {
    wx.showActionSheet({
      itemList: ['男', '女', '不设置'],
      success: (res) => {
        const gender = res.tapIndex === 0 ? 1 : res.tapIndex === 1 ? 2 : 0;
        this.setData({ gender, genderText: this.genderLabel(gender) });
      }
    });
  },

  // ===== 更换头像：选图 → 上传 =====
  async onChooseAvatar() {
    try {
      const res = await wx.chooseMedia({
        count: 1,
        mediaType: ['image'],
        sizeType: ['compressed'],
        sourceType: ['album', 'camera']
      });
      const file = res.tempFiles && res.tempFiles[0];
      if (!file) return;

      wx.showLoading({ title: '上传中', mask: true });
      await auth.ensureLogin();
      const data = await service.uploadImage(file.tempFilePath);
      wx.hideLoading();
      if (data && data.url) {
        this.setData({
          avatarRaw: data.url,
          avatar: config.resolveImage(data.url)
        });
        wx.showToast({ title: '头像已更新', icon: 'none' });
      }
    } catch (e) {
      wx.hideLoading();
      // 用户取消选图不提示
    }
  },

  // ===== 保存资料 =====
  async onSave() {
    const { nickname, avatarRaw, gender, region, bio, saving } = this.data;
    if (saving) return;
    if (!nickname.trim()) {
      wx.showToast({ title: '请输入昵称', icon: 'none' });
      return;
    }

    this.setData({ saving: true });
    wx.showLoading({ title: '保存中', mask: true });
    try {
      await auth.ensureLogin();
      await service.updateProfile({
        nickname: nickname.trim(),
        avatar: avatarRaw,
        gender,
        region: region.trim(),
        bio: bio.trim()
      });
      // 同步本地缓存的用户信息，避免「我的」页显示旧昵称
      const user = auth.getUser() || {};
      auth.setLogin({
        token: auth.getToken(),
        user: { ...user, nickname: nickname.trim(), avatar: avatarRaw }
      });
      wx.hideLoading();
      this.setData({ saving: false });
      wx.showToast({ title: '保存成功', icon: 'success' });
      setTimeout(() => wx.navigateBack(), 700);
    } catch (e) {
      wx.hideLoading();
      this.setData({ saving: false });
    }
  }
});

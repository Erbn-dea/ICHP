// pages/index/index.js
const { IMAGES, COLORS } = require('../../config/indexres');
const service = require('../../utils/service');
const auth = require('../../utils/auth');

Page({
  data: {
    // ===== 图片资源 =====
    images: IMAGES,
    
    // ===== 颜色资源 =====
    colors: COLORS,
    
    // ===== Banner 数据 =====
    bannerList: [
      { 
        id: 1, 
        title: '探寻非遗匠心', 
        desc: '走近千年技艺，感受文化之美',
        image: IMAGES.banner1 
      },
      { 
        id: 2, 
        title: '每日答题挑战', 
        desc: '答对8题赢非遗徽章',
        image: IMAGES.banner2 
      },
      { 
        id: 3, 
        title: '收藏你的足迹', 
        desc: '记录每一段非遗之旅',
        image: IMAGES.banner3 
      }
    ],

    // ===== 两大功能图标数据 =====
    funcList: [
      { 
        id: 1, 
        type: 'favorite', 
        label: '收藏夹', 
        icon: IMAGES.funcFavorite,
        bgColor: COLORS.funcFavorite,
        page: '/pages/my/favorite'
      },
      { 
        id: 4, 
        type: 'note', 
        label: '随手笔记', 
        icon: IMAGES.funcNote,
        bgColor: COLORS.funcNote,
        page: '/pages/note/note'
      }
    ],

    // ===== 分类标签（后端按 level 或 category 匹配） =====
    // 默认兜底列表：接口 /api/heritage/options 拉取成功后会按真实数据重建
    categoryList: [
      { id: 0, name: '全部', active: true },
      { id: 1, name: '世界级', active: false },
      { id: 2, name: '国家级', active: false },
      { id: 3, name: '省级', active: false },
      { id: 4, name: '市级', active: false }
    ],

    // 当前分类
    currentCategory: '',

    // ===== 分类筛选下拉面板 =====
    filterOpen: false,        // 下拉面板是否展开
    levelList: [],            // 级别分组（含 index 指向 categoryList 下标）
    categoryOnlyList: [],     // 分类分组
    filterScrollTo: '',       // 选中标签后自动滚到可见位置

    // 卡片数据（由后端 heritage 接口加载）
    cardList: [],
    loadingHeritage: true,   // 首次加载/切换分类时展示骨架屏

    // 新手引导（首次进入展示，关闭后写本地标记）
    guideVisible: false,

    // 猜你喜欢 / 热门推荐（已登录按收藏偏好，未登录为热门内容）
    recommend: [],
    recTitle: '猜你喜欢'
  },

    // =========================== 翻牌方法 ===========================
    onCardFlip(e) {
      const index = e.currentTarget.dataset.index;
      // 如果已经翻转，直接返回（不再执行任何操作）
      if (this.data.cardList[index].flipped) return;
    
      const newList = this.data.cardList.map((item, i) => {
        if (i === index) {
          return { ...item, flipped: true };
        }
        return item;
      });
      this.setData({ cardList: newList });
    },

  // =========================== 生命周期 ===========================
  onLoad() {
    // 接口失败时也保证下拉面板有内容：用默认级别名兜底
    this.data._levelNames = ['世界级', '国家级', '省级', '市级'];
    const init = this.buildGroups(this.data.categoryList);
    this.setData({ levelList: init.levelList, categoryOnlyList: init.categoryOnlyList });
    this.loadOptions();
    this.loadHeritage();
    this.loadRecommend();
    // 首次进入展示新手引导（关闭后写本地标记，不再打扰）
    if (!wx.getStorageSync('guide_seen')) {
      this.setData({ guideVisible: true });
    }
  },

  // =========================== 新手引导 ===========================
  onGuideClose() {
    wx.setStorageSync('guide_seen', 1);
    this.setData({ guideVisible: false });
  },

  // 引导遮罩：拦截穿透滚动
  noop() {},

  onShow() {
    // 页面显示时刷新数据（保留当前筛选条件）
    this.loadHeritage();
  },

  // =========================== 搜索 ===========================
  onSearchTap() {
    wx.navigateTo({ url: '/pages/search/search' });
  },

  // =========================== Banner 图片加载失败：隐藏图片，露出渐变兜底 ===========================
  onBannerError(e) {
    const index = e.currentTarget.dataset.index;
    const list = this.data.bannerList.slice();
    if (!list[index]) return;
    list[index].imageError = true;
    this.setData({ bannerList: list });
  },

  // =========================== 功能图标点击 ===========================
  onFuncTap(e) {
    const { type } = e.currentTarget.dataset;
    const item = this.data.funcList.find((f) => f.type === type);
    if (item && item.page) {
      wx.navigateTo({ url: item.page });
    } else {
      wx.showToast({ title: '功能开发中', icon: 'none' });
    }
  },

  // =========================== 分类标签点击（真实筛选） ===========================
  onTagTap(e) {
    const index = Number(e.currentTarget.dataset.index);
    if (Number.isNaN(index)) return;
    // 用 map 生成新数组（不能原地改属性，否则同一引用会被 setData diff 忽略、高亮不切换）
    const categoryList = this.data.categoryList.map((item, i) => ({
      ...item,
      active: i === index
    }));
    // 下拉面板里的分组高亮需跟随同一份选中态重建
    const { levelList, categoryOnlyList } = this.buildGroups(categoryList);
    // 后端 category 参数同时匹配 level 与 category 两个字段，直接传标签名即可
    const currentCategory = index === 0 ? '' : categoryList[index].name;
    // 切换分类时先亮骨架屏，避免旧卡片与新结果错位
    this.setData({
      categoryList,
      levelList,
      categoryOnlyList,
      currentCategory,
      loadingHeritage: true,
      filterOpen: false,
      filterScrollTo: `ftag-${index}`
    });
    this.loadHeritage();
  },

  // =========================== 下拉筛选面板开关 ===========================
  onFilterToggle() {
    this.setData({ filterOpen: !this.data.filterOpen });
  },

  // =========================== 按级别 / 分类拆分标签，供下拉面板分组展示 ===========================
  // categoryList 是「全部 + 级别 + 分类」的扁平结构，这里按后端 options 的分组边界切开
  buildGroups(categoryList) {
    const levelNames = this.data._levelNames || [];
    const levelList = [];
    const categoryOnlyList = [];
    categoryList.forEach((item, i) => {
      const withIndex = { id: item.id, name: item.name, active: item.active, index: i };
      if (levelNames.indexOf(item.name) > -1) {
        levelList.push(withIndex);
      } else if (item.name !== '全部') {
        categoryOnlyList.push(withIndex);
      }
    });
    return { levelList, categoryOnlyList };
  },

  // =========================== 卡片翻面后点"查看详情"跳非遗详情页 ===========================
  goDetail(e) {
    const { id } = e.currentTarget.dataset;
    wx.navigateTo({
      url: `/pages/detail/detail?id=${id}`
    });
  },

  // =========================== 加载分类标签字典（由后端数据生成） ===========================
  // 标签不再写死：数据里新增级别/分类时标签会自动跟着出现，避免「点了标签筛不出东西」
  loadOptions() {
    service
      .heritageOptions()
      .then((data) => {
        const levels = (data && data.levels) || [];
        const categories = (data && data.categories) || [];
        if (!levels.length && !categories.length) return;

        // 记住级别名，供下拉面板按「级别 / 分类」拆分
        this.data._levelNames = levels;

        const list = [{ id: 0, name: '全部', active: true }];
        levels.concat(categories).forEach((name, i) => {
          list.push({ id: i + 1, name, active: false });
        });

        // 保留当前选中项，避免重建后高亮丢失
        const cur = this.data.currentCategory;
        const categoryList = list.map((item) => ({
          ...item,
          active: cur ? item.name === cur : item.name === '全部'
        }));
        const { levelList, categoryOnlyList } = this.buildGroups(categoryList);
        this.setData({ categoryList, levelList, categoryOnlyList });
      })
      .catch(() => {
        // 拉取失败时保留默认标签，不影响使用
      });
  },

  // =========================== 加载非遗列表（真实接口 + 分类筛选） ===========================
  loadHeritage() {
    if (this.data._loadingHeritage) return;

    this.setData({ _loadingHeritage: true });
    service
      .heritageList({ category: this.data.currentCategory, pageSize: 100 })
      .then((data) => {
        const list = (data && data.list) || [];
        const cardList = list.map((h) => ({
          id: h.id,
          name: h.name,
          shortDesc: h.summary || h.intro || '',
          coverText: h.name,
          category: h.category,
          level: h.level,
          region: h.region,
          flipped: false
        }));
        this.setData({ cardList });
      })
      .catch(() => {})
      .then(() => this.setData({ _loadingHeritage: false, loadingHeritage: false }));
  },

  // =========================== 猜你喜欢 / 热门推荐 ===========================
  // 已登录：走后端个性化推荐（按收藏分类偏好，排除已收藏）
  // 未登录：退回「最新入库」的热门内容（不隐式创建账号）
  async loadRecommend() {
    try {
      let list = [];
      let personalized = false;
      if (auth.getToken()) {
        const data = await service.userRecommend({ limit: 6 });
        list = (data && data.list) || [];
        personalized = list.length > 0;
      }
      if (!list.length) {
        const data = await service.heritageList({ pageSize: 6 });
        list = (data && data.list) || [];
      }
      const recommend = list.map((h) => ({
        id: h.id,
        name: h.name,
        level: h.level || '',
        category: h.category || '',
        region: h.region || '',
        summary: h.summary || ''
      }));
      this.setData({ recommend, recTitle: personalized ? '猜你喜欢' : '热门推荐' });
    } catch (e) {
      // 推荐失败不影响首页其他内容
    }
  },

  // =========================== 分享 ===========================
  onShareAppMessage() {
    return {
      title: '非遗小百科 · 63 项非遗、200 道题，来测测你了解几样',
      path: '/pages/index/index',
      imageUrl: IMAGES.shareCover
    };
  },

  // 分享到朋友圈
  onShareTimeline() {
    return {
      title: '非遗小百科 · 发现身边的匠心之美',
      query: '',
      imageUrl: IMAGES.shareCover
    };
  }
});
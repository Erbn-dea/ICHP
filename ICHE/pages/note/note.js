// pages/note/note.js
/**
 * 随手笔记页
 *  - 展示当前用户的笔记列表（真实数据 /api/user/notes）
 *  - 支持写新笔记：标题 + 内容 +（可选）关联非遗项目
 *  - 支持删除笔记（DELETE /api/user/notes/:id）
 * 入口：
 *   直接进入          正常浏览/新增笔记
 *   ?heritageId=xx&name=xx&autoOpen=1  由非遗详情页「记笔记」进入，自动打开编辑器并预关联该非遗
 */
const service = require('../../utils/service');
const auth = require('../../utils/auth');

Page({
  data: {
    statusBarHeight: 20,
    list: [],
    loading: true,
    empty: false,

    // 写笔记弹层
    showEditor: false,
    title: '',
    content: '',
    // 关联非遗选择（picker）
    heritageOptions: [],   // [{id, name}]，供 picker
    heritageIndex: -1,     // -1 表示不关联
    submitting: false,

    // 由详情页带入、待预关联的非遗（选项加载完成后再定位下标）
    presetHeritageId: null
  },

  onLoad(options) {
    const sys = wx.getWindowInfo();
    const heritageId = options && options.heritageId ? parseInt(options.heritageId, 10) : null;
    const autoOpen = !!(options && options.autoOpen);
    this.setData({
      statusBarHeight: (sys && sys.statusBarHeight) || 20,
      presetHeritageId: heritageId || null
    });
    this.loadHeritageOptions().then(() => {
      if (autoOpen) this.openEditor();
    });
  },

  onShow() {
    this.loadNotes();
  },

  // ===== 返回 =====
  onBack() {
    wx.navigateBack();
  },

  // ===== 加载非遗列表（供关联选择） =====
  async loadHeritageOptions() {
    try {
      const data = await service.heritageList({ pageSize: 100 });
      const rows = ((data && data.list) || []).map((h) => ({
        id: h.id,
        name: h.name
      }));
      this.setData({ heritageOptions: rows });
    } catch (e) {
      this.setData({ heritageOptions: [] });
    }
  },

  // ===== 根据预置 heritageId 定位 picker 下标（-1 表示未找到/不关联） =====
  matchHeritageIndex() {
    const { presetHeritageId, heritageOptions } = this.data;
    if (!presetHeritageId) return -1;
    return heritageOptions.findIndex((h) => Number(h.id) === Number(presetHeritageId));
  },

  // ===== 加载笔记列表 =====
  async loadNotes() {
    this.setData({ loading: true });
    try {
      await auth.ensureLogin();
      const list = await service.noteList();
      const rows = (list || []).map((n) => ({
        id: n.id,
        title: n.title || '无标题',
        content: n.content || '',
        heritageId: n.heritage_id,
        heritageName: n.heritage_name || '',
        date: this.formatTime(n.created_at)
      }));
      this.setData({ list: rows, loading: false, empty: rows.length === 0 });
    } catch (e) {
      this.setData({ loading: false, empty: true });
    }
  },

  // ===== 时间格式化（去掉秒、处理时区） =====
  formatTime(v) {
    if (!v) return '';
    const t = v instanceof Date ? v : new Date(String(v).replace(' ', 'T'));
    if (isNaN(t.getTime())) return String(v).slice(0, 16);
    const p = (x) => (x < 10 ? '0' + x : '' + x);
    return `${t.getFullYear()}-${p(t.getMonth() + 1)}-${p(t.getDate())} ${p(t.getHours())}:${p(t.getMinutes())}`;
  },

  // ===== 打开写笔记 =====
  // 若由非遗详情页带入 presetHeritageId，则自动预选该非遗
  openEditor() {
    const heritageIndex = this.matchHeritageIndex();
    this.setData({ showEditor: true, title: '', content: '', heritageIndex });
  },

  // ===== 关闭写笔记 =====
  closeEditor() {
    if (this.data.submitting) return;
    this.setData({ showEditor: false });
  },

  // ===== 阻止冒泡 =====
  noop() {},

  // ===== 输入标题 =====
  onTitle(e) {
    this.setData({ title: e.detail.value });
  },

  // ===== 输入内容 =====
  onContent(e) {
    this.setData({ content: e.detail.value });
  },

  // ===== 选择关联非遗 =====
  onHeritageChange(e) {
    this.setData({ heritageIndex: Number(e.detail.value) });
  },

  // ===== 清空关联 =====
  clearHeritage() {
    this.setData({ heritageIndex: -1 });
  },

  // ===== 提交新笔记 =====
  async onSubmit() {
    const { title, content, heritageOptions, heritageIndex, submitting } = this.data;
    if (submitting) return;
    if (!title.trim()) {
      wx.showToast({ title: '请输入标题', icon: 'none' });
      return;
    }
    if (!content.trim()) {
      wx.showToast({ title: '请输入内容', icon: 'none' });
      return;
    }
    this.setData({ submitting: true });
    wx.showLoading({ title: '保存中', mask: true });
    try {
      await auth.ensureLogin();
      const heritageId =
        heritageIndex >= 0 && heritageOptions[heritageIndex]
          ? heritageOptions[heritageIndex].id
          : undefined;
      await service.addNote({
        heritageId,
        title: title.trim(),
        content: content.trim()
      });
      wx.hideLoading();
      this.setData({ showEditor: false, submitting: false });
      wx.showToast({ title: '笔记已保存', icon: 'success' });
      this.loadNotes();
    } catch (err) {
      wx.hideLoading();
      this.setData({ submitting: false });
    }
  },

  // ===== 点击笔记条目：关联了非遗可跳详情 =====
  goHeritage(e) {
    const { id } = e.currentTarget.dataset;
    if (id) {
      wx.navigateTo({ url: `/pages/detail/detail?id=${id}` });
    }
  },

  // ===== 删除笔记 =====
  onRemove(e) {
    const { id, title } = e.currentTarget.dataset;
    if (!id) return;
    wx.showModal({
      title: '删除笔记',
      content: `确定删除「${title || '这篇笔记'}」吗？删除后不可恢复。`,
      confirmText: '删除',
      confirmColor: '#c22d10',
      cancelText: '取消',
      success: async (res) => {
        if (!res.confirm) return;
        wx.showLoading({ title: '删除中', mask: true });
        try {
          await auth.ensureLogin();
          await service.removeNote(id);
          wx.hideLoading();
          const list = this.data.list.filter((n) => Number(n.id) !== Number(id));
          this.setData({ list, empty: list.length === 0 });
          wx.showToast({ title: '已删除', icon: 'none' });
        } catch (err) {
          wx.hideLoading();
        }
      }
    });
  }
});

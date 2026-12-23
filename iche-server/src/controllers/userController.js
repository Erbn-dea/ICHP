/**
 * 控制器层 - 用户控制器
 * 职责：处理个人资料、收藏夹、随笔记等「已登录」用户接口
 * 说明：当前用户从 req.user 取得（由 auth 中间件注入）
 */
const { success, AppError } = require('../utils/response');
const userModel = require('../models/userModel');
const socialModel = require('../models/socialModel');
const questionRecordModel = require('../models/questionRecordModel');

/* ============ 个人资料 ============ */
async function getProfile(req, res) {
  const user = await userModel.findById(req.user.id);
  if (!user) throw new AppError(404, 404, '用户不存在');
  return success(res, user);
}

async function updateProfile(req, res) {
  const { nickname, avatar, gender, phone, region, bio } = req.body;
  await userModel.updateProfile(req.user.id, {
    nickname, avatar, gender, phone, region, bio
  });
  const user = await userModel.findById(req.user.id);
  return success(res, user, '更新成功');
}

/* ============ 收藏夹 ============ */
async function favoriteList(req, res) {
  const data = await socialModel.favoriteList(req.user.id);
  return success(res, data);
}

async function addFavorite(req, res) {
  const heritageId = parseInt(req.body.heritageId, 10);
  if (!heritageId) throw new AppError(400, 400, '参数错误');
  const ok = await socialModel.addFavorite(req.user.id, heritageId);
  return success(res, null, ok ? '收藏成功' : '已收藏过');
}

async function removeFavorite(req, res) {
  const heritageId = parseInt(req.params.heritageId, 10);
  if (!heritageId) throw new AppError(400, 400, '参数错误');
  await socialModel.removeFavorite(req.user.id, heritageId);
  return success(res, null, '已取消收藏');
}

/* ============ 收藏夹 · 体验路线 ============ */
async function routeFavoriteList(req, res) {
  const data = await socialModel.routeFavoriteList(req.user.id);
  return success(res, data);
}

async function addRouteFavorite(req, res) {
  const routeId = parseInt(req.body.routeId, 10);
  if (!routeId) throw new AppError(400, 400, '参数错误');
  const ok = await socialModel.addRouteFavorite(req.user.id, routeId);
  return success(res, null, ok ? '收藏成功' : '已收藏过');
}

async function removeRouteFavorite(req, res) {
  const routeId = parseInt(req.params.routeId, 10);
  if (!routeId) throw new AppError(400, 400, '参数错误');
  await socialModel.removeRouteFavorite(req.user.id, routeId);
  return success(res, null, '已取消收藏');
}

/* ============ 随笔记 ============ */
async function noteList(req, res) {
  const data = await socialModel.noteList(req.user.id);
  return success(res, data);
}

async function addNote(req, res) {
  const { heritageId, title, content } = req.body;
  if (!title || !content) throw new AppError(400, 400, '标题与内容不能为空');
  const id = await socialModel.addNote(req.user.id, {
    heritageId: heritageId ? parseInt(heritageId, 10) : null,
    title, content
  });
  return success(res, { id }, '笔记已保存');
}

async function removeNote(req, res) {
  const noteId = parseInt(req.params.id, 10);
  if (!noteId) throw new AppError(400, 400, '参数错误');
  const affected = await socialModel.removeNote(req.user.id, noteId);
  if (!affected) throw new AppError(404, 404, '笔记不存在');
  return success(res, null, '笔记已删除');
}

/* ============ 答题统计 / 错题 ============ */
/**
 * 答题统计
 * 返回 done/correct/wrong/total/points/duration/studyText，
 * 以及打卡信息 streak（连续天数）/ todayDone / recentDays（最近 7 天）
 */
async function getStats(req, res) {
  const stats = await questionRecordModel.statsByUser(req.user.id);
  return success(res, stats);
}

async function wrongQuestions(req, res) {
  const list = await questionRecordModel.wrongQuestionList(req.user.id);
  return success(res, list);
}

/**
 * GET /api/user/recommend 猜你喜欢
 * 按收藏分类偏好推荐「尚未收藏」的非遗项目；无收藏记录时退化为最新入库。
 * query: { limit } 默认 6，上限 20
 */
async function recommend(req, res) {
  const limit = Math.max(1, Math.min(parseInt(req.query.limit, 10) || 6, 20));
  const list = await socialModel.recommendByUser(req.user.id, limit);
  return success(res, { list, total: list.length });
}

module.exports = {
  getProfile, updateProfile,
  favoriteList, addFavorite, removeFavorite,
  routeFavoriteList, addRouteFavorite, removeRouteFavorite,
  noteList, addNote, removeNote,
  getStats, wrongQuestions, recommend
};

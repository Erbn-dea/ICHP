/**
 * 模型层目录占位说明
 * =====================
 * 该目录存放「数据访问」代码，职责单一：负责与 MySQL 交互。
 *
 * 规则约定：
 *  1. 每个 model 只操作与之对应的表（如 heritageModel 只碰 heritage 表）
 *  2. model 只返回数据/布尔值，抛出原生错误即可，由 controller/中间件统一包装
 *  3. 不 import 任何 controller / route / req / res，保持纯净可复用
 *
 * 现有文件：
 *  - userModel.js     用户表
 *  - heritageModel.js 非遗项目表
 *  - routeModel.js    路线表（含 route_point 关联查询）
 *  - pointModel.js    地图点位表
 *  - questionModel.js      题库表
 *  - questionRecordModel.js 答题记录表
 *  - socialModel.js         收藏夹(favorite) + 随笔记(note)
 */
module.exports = {};

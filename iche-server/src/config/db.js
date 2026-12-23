/**
 * 数据库模块 - mysql2 连接池
 * 职责：创建统一数据库连接池并导出执行 SQL 的方法
 * 用法：const db = require('../config/db'); const rows = await db.query(sql, params);
 */
const mysql = require('mysql2/promise');
const config = require('./index');

// 创建连接池（整个进程复用）
const pool = mysql.createPool(config.db);

/**
 * 执行查询并返回结果集（SELECT）
 * @param {string} sql      SQL 语句
 * @param {Array}  params   参数占位符对应值
 * @returns {Promise<Array>} 查询结果行
 */
async function query(sql, params = []) {
  const [rows] = await pool.execute(sql, params);
  return rows;
}

/**
 * 执行写操作（INSERT/UPDATE/DELETE）
 * @param {string} sql      SQL 语句
 * @param {Array}  params   参数占位符对应值
 * @returns {Promise<object>} mysql2 的 ResultSetHeader，含 insertId / affectedRows 等
 */
async function execute(sql, params = []) {
  const [result] = await pool.execute(sql, params);
  return result;
}

/**
 * 测试数据库连通性（用于启动时健康检查）
 */
async function ping() {
  const conn = await pool.getConnection();
  try {
    await conn.ping();
  } finally {
    conn.release();
  }
}

module.exports = { pool, query, execute, ping };

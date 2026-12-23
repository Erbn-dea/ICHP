/**
 * 工具类 - 简易内存缓存（进程内，重启即失效）
 * 职责：为读多写少的热点数据提供 TTL 缓存，降低数据库压力。
 * 注意：仅适用于可容忍短时陈旧的数据（如非遗/路线/题目列表）；
 *       数据变更后重启进程即可刷新（内存缓存不落盘）。
 */
const store = new Map();
// 默认存活 10 秒。
// 说明：调用方（见 heritageModel.dataVersion）会把「数据版本指纹」拼进缓存 key，
// 数据一变 key 就变、缓存立即失效，因此 TTL 只决定「数据未变时缓存能复用多久」；
// 它同时充当指纹精度不足时的兜底刷新窗口 —— updated_at 为秒级精度，
// 同一秒内的多次改动指纹相同，此时最多陈旧 TTL 这么长时间。
const DEFAULT_TTL = 10 * 1000;

/**
 * 读取缓存（过期自动删除）
 * @param {string} key
 * @returns {any|null}
 */
function get(key) {
  const item = store.get(key);
  if (!item) return null;
  if (Date.now() > item.expireAt) {
    store.delete(key);
    return null;
  }
  return item.value;
}

/**
 * 清理已过期条目
 * 说明：get() 只在被查询时才删除过期项。当缓存 key 带有数据版本指纹时
 *       （见 heritageModel.dataVersion），旧版本的 key 不会再被查询命中，
 *       若不做清扫就会一直堆积在 Map 里 —— 故在写入时按阈值触发一次清扫。
 */
function sweep() {
  const now = Date.now();
  for (const [k, v] of store) {
    if (now > v.expireAt) store.delete(k);
  }
}

const SWEEP_THRESHOLD = 200; // 条目数超过该值即清扫一次

/**
 * 写入缓存
 * @param {string} key
 * @param {any} value
 * @param {number} ttl 存活毫秒数
 */
function set(key, value, ttl = DEFAULT_TTL) {
  store.set(key, { value, expireAt: Date.now() + ttl });
  if (store.size > SWEEP_THRESHOLD) sweep();
}

/**
 * 清空全部缓存（数据变更时可主动调用）
 */
function clear() {
  store.clear();
}

module.exports = { get, set, clear };

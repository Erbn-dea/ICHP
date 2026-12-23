/**
 * 接口联调自测脚本（Node >= 18，使用内置 fetch）
 *
 * 用法（后端已启动时）：
 *   node scripts/api-test.js
 *
 * 覆盖 openapi.json 全部接口：
 *   健康检查 / 登录 / 非遗 / 路线 / 点位 / 题库(抽题·作答) /
 *   用户(资料·统计·错题) / 收藏(增删查) / 笔记(增删查) / 401 鉴权
 *
 * 说明：
 *   - BASE_URL 默认 http://localhost:3000/api，可通过环境变量 API_BASE 覆盖
 *   - 依赖后端「本地联调模式」：.env 未配置 WX_APPID/WX_SECRET 时，
 *     登录接口用任意 code 即可签发 token（见 authController）
 *   - Windows 控制台可能把中文显示为乱码，属终端编码问题，不影响判读结果
 */
const BASE = process.env.API_BASE || 'http://localhost:3000/api';

let token = '';
const results = [];

async function req(method, path, body, auth = false) {
  const headers = { 'Content-Type': 'application/json' };
  if (auth && token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(BASE + path, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  });
  let json = null;
  try { json = await res.json(); } catch (e) { /* ignore */ }
  return { status: res.status, body: json };
}

function check(name, ok, detail = '') {
  results.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`);
}

async function main() {
  // 健康检查
  let r = await req('GET', '/health');
  check('GET /health', r.status === 200 && r.body.code === 0 && r.body.data.status === 'up');

  // 登录
  r = await req('POST', '/auth/login', { code: 'apitest_' + Date.now() });
  token = (r.body && r.body.data && r.body.data.token) || '';
  check('POST /auth/login', r.status === 200 && !!token, token ? `user.id=${r.body.data.user.id}` : 'no token');

  // 非遗
  r = await req('GET', '/heritage');
  check('GET /heritage', r.status === 200 && r.body.code === 0 && Array.isArray(r.body.data.list), `total=${r.body.data.total}`);
  r = await req('GET', '/heritage?category=国家级');
  check('GET /heritage?category=国家级', r.status === 200 && Array.isArray(r.body.data.list), `命中=${r.body.data.list.length}`);
  r = await req('GET', '/heritage/1');
  check('GET /heritage/1', r.status === 200 && r.body.data && r.body.data.intro !== undefined, `name=${r.body.data.name}`);

  // 路线
  r = await req('GET', '/route');
  check('GET /route', r.status === 200 && Array.isArray(r.body.data.list), `total=${r.body.data.total}`);
  r = await req('GET', '/route/1');
  check('GET /route/1', r.status === 200 && r.body.data && r.body.data.description !== undefined);
  r = await req('GET', '/route/1/points');
  check('GET /route/1/points', r.status === 200 && Array.isArray(r.body.data.list), `points=${r.body.data.list.length}, center=${JSON.stringify(r.body.data.center)}`);

  // 点位
  r = await req('GET', '/point');
  check('GET /point', r.status === 200 && Array.isArray(r.body.data.list), `total=${r.body.data.total}`);
  r = await req('GET', '/point/1');
  check('GET /point/1', r.status === 200 && r.body.data && r.body.data.heritage_name !== undefined, `heritage_name=${r.body.data.heritage_name}`);

  // 题库
  r = await req('GET', '/question');
  check('GET /question', r.status === 200 && Array.isArray(r.body.data.list), `total=${r.body.data.total}`);
  r = await req('GET', '/question/1');
  check('GET /question/1', r.status === 200 && r.body.data && r.body.data.options !== undefined, `answer=${r.body.data.answer}`);
  r = await req('GET', '/question/quiz?count=5');
  check('GET /question/quiz?count=5', r.status === 200 && Array.isArray(r.body.data), `题数=${r.body.data.length}`);

  // 作答（正确 / 错误）
  r = await req('POST', '/question/submit', { questionId: 1, answer: '传统技艺', duration: 5 }, true);
  check('POST /question/submit 正确', r.status === 200 && r.body.data.isCorrect === true, `correctAnswer=${r.body.data.correctAnswer}`);
  r = await req('POST', '/question/submit', { questionId: 1, answer: '民俗', duration: 3 }, true);
  check('POST /question/submit 错误', r.status === 200 && r.body.data.isCorrect === false);

  // 用户
  r = await req('GET', '/user/profile', null, true);
  check('GET /user/profile', r.status === 200 && r.body.data && r.body.data.nickname !== undefined, `nickname=${r.body.data.nickname}`);
  r = await req('PUT', '/user/profile', { nickname: '联调测试用户', region: '苏州' }, true);
  check('PUT /user/profile', r.status === 200 && r.body.data.nickname === '联调测试用户');
  r = await req('GET', '/user/stats', null, true);
  check('GET /user/stats', r.status === 200 && r.body.data && r.body.data.done !== undefined, `done=${r.body.data.done}, wrong=${r.body.data.wrong}, points=${r.body.data.points}`);
  r = await req('GET', '/user/wrong-questions', null, true);
  check('GET /user/wrong-questions', r.status === 200 && Array.isArray(r.body.data), `错题数=${r.body.data.length}`);

  // 收藏（增删查）
  r = await req('POST', '/user/favorites', { heritageId: 2 }, true);
  check('POST /user/favorites', r.status === 200 && r.body.code === 0);
  r = await req('GET', '/user/favorites', null, true);
  const favHas = r.status === 200 && Array.isArray(r.body.data) && r.body.data.some((f) => Number(f.heritage_id) === 2);
  check('GET /user/favorites', favHas, `收藏数=${r.body.data.length}`);
  r = await req('DELETE', '/user/favorites/2', null, true);
  check('DELETE /user/favorites/2', r.status === 200 && r.body.code === 0);

  // 笔记（增删查）
  r = await req('POST', '/user/notes', { title: '联调笔记', content: '这是联调测试笔记', heritageId: 1 }, true);
  const noteId = r.body && r.body.data && r.body.data.id;
  check('POST /user/notes', r.status === 200 && !!noteId, `noteId=${noteId}`);
  r = await req('GET', '/user/notes', null, true);
  check('GET /user/notes', r.status === 200 && Array.isArray(r.body.data), `笔记数=${r.body.data.length}`);
  if (noteId) {
    r = await req('DELETE', `/user/notes/${noteId}`, null, true);
    check('DELETE /user/notes/:id', r.status === 200 && r.body.code === 0);
  }

  // 鉴权保护
  r = await req('GET', '/user/profile', null, false);
  check('GET /user/profile 无token=401', r.status === 401, `status=${r.status}`);

  // 汇总
  const pass = results.filter((x) => x.ok).length;
  console.log(`\n========== 联调结果：${pass}/${results.length} 通过 ==========`);
  const failed = results.filter((x) => !x.ok).map((x) => x.name);
  if (failed.length) {
    console.log('失败项：\n  - ' + failed.join('\n  - '));
    process.exitCode = 1;
  }
}

main().catch((e) => {
  console.error('测试脚本异常：', e);
  process.exit(1);
});

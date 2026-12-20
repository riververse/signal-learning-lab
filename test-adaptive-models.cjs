// 在仓库目录运行 node test-adaptive-models.cjs。同步前可加 --src ../首页，扩展扫参加 --stress。
// 仅运行合成教学模型，不打开浏览器、不访问个人记录，不执行课文中的代码片段。
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');

const present = value => typeof value === 'string' && value.trim().length > 0;
const different = (a, b) => JSON.stringify(a) !== JSON.stringify(b);
const near = (number, ref, tolerance = 1e-8) =>
  assert(Math.abs(number - ref) <= tolerance, '实算 ' + number + '，参考 ' + ref);
const initial = lesson => Object.fromEntries(lesson.controls.map(c => [c.key, c.value]));

function choices(values, name) {
  assert(Array.isArray(values) && values.length >= 2 && values.every(present), name + ' 选项不全');
  assert.equal(new Set(values).size, values.length, name + ' 选项重复');
}

// 从正常条件起每次只改一个量，另验反例组合与所有控件同时取两端值的情况。
function samples(lesson) {
  const baseline = initial(lesson), low = {}, high = {};
  const tests = [baseline, {...baseline, ...lesson.fault}];
  assert.equal(Object.keys(baseline).length, lesson.controls.length, '控件 key 重复');
  assert(Object.keys(lesson.fault).every(key => Object.hasOwn(baseline, key)), '故障输入含未知参数');
  assert(different(...tests), '反例未改变输入');
  for (const c of lesson.controls) {
    assert(present(c.key) && present(c.label), '控件缺少变量名或标签');
    let values;
    if (c.options) {
      choices(c.options, c.key);
      values = c.options.map((_, i) => i);
    } else {
      assert(c.min < c.max && c.step > 0 && present(c.unit), c.key + ' 范围、步长或单位无效');
      values = [c.min, c.max];
    }
    low[c.key] = values[0];
    high[c.key] = values.at(-1);
    for (const v of [c.value, tests[1][c.key]]) {
      assert(Number.isFinite(v) && v >= low[c.key] && v <= high[c.key], c.key + ' 默认值或故障值越界');
      const steps = (v - low[c.key]) / (c.options ? 1 : c.step);
      near(steps, Math.round(steps));
    }
    for (const value of values) tests.push({...baseline, [c.key]: value});
  }
  return [...new Set([...tests, low, high].map(v => JSON.stringify(v)))].map(v => JSON.parse(v));
}

function checkResult(x) {
  assert([x.verdict, x.explain, x.unit].every(present), '缺判定、解释或纵轴单位');
  assert(x.columns.length >= 2 && x.columns.every(present) && x.rows.length > 0, '空表或表头不完整');
  assert(Number.isInteger(x.mark) && x.mark >= -1 && x.mark < x.rows.length, '关键行越界');
  if (x.threshold != null) assert(Number.isFinite(x.threshold), '阈值无效');
  for (const row of x.rows) {
    assert.equal(row.length, x.columns.length, '表格列数与表头不符');
    // 双槽损坏等故障不能给出有效输出。保留显式的 null，避免把缺失样本误报成零。
    assert(row.every(v => v === null || Number.isFinite(v) || typeof v === 'string'), '表格中有非法值');
  }
  assert(x.lines.length > 0, '没有曲线');
  for (const line of x.lines) {
    assert(present(line.label), '曲线缺图例');
    assert.equal(line.values.length, x.rows.length, line.label + ' 点数与表格行数不符');
    assert(line.values.every(v => v === null || Number.isFinite(v)), '曲线含非法数值');
  }
  assert.doesNotMatch(JSON.stringify(x), /undefined|\bNaN\b|\bInfinity\b/, '模型输出含无效读数');
}

// 同一实例可复跑，改题号必须换条件。仅改变选项顺序不算换题。
function checkTrack(lesson, track, count = 8) {
  const prompts = new Set();
  for (let n = 0; n < count; n++) {
    const q = lesson.variant(track, n);
    assert.deepEqual(q, lesson.variant(track, n), track + ' 实例不可复跑');
    assert([q.prompt, q.hint, q.remedial].every(present), '缺题意、最小提示或前置练习');
    assert(q.steps.length >= 2 && q.steps.every(present), '缺分步演算');
    assert(q.fields.length >= 2, '独立题必须核对多个关键项');
    if (n < 8) prompts.add(q.prompt);
    for (const f of q.fields) {
      assert(present(f.label) && present(f.why), '缺字段名或对应错因');
      if (typeof f.answer === 'number') {
        assert(Number.isFinite(f.answer) && present(f.unit) && Number.isFinite(f.tol) && f.tol >= 0,
          f.label + ' 数值、单位或绝对容差无效');
      } else {
        choices(f.options, f.label);
        assert(f.options.includes(f.answer), f.label + ' 缺正确选项');
      }
    }
  }
  assert.equal(prompts.size, 8, track + ' 前八个实例的题面有重复');
}

// 按固定种子取控件网格上的混合输入，避免浮点累加跳过边界。用相同命令可复现出错组合。
function stress(lesson) {
  let seed = 1234001;
  function index(size) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor(seed / 2**32 * size);
  }
  for (let i = 0; i < 100; i++) {
    const p = {};
    for (const c of lesson.controls) {
      const size = c.options?.length ?? (Math.floor((c.max - c.min) / c.step + 1e-7) + 1);
      p[c.key] = c.options ? index(size) : Number((c.min + index(size) * c.step).toFixed(10));
    }
    try { checkResult(lesson.run(p)); }
    catch (err) { throw new Error(JSON.stringify(p) + ' → ' + err.message); }
  }
  for (const track of ['theory','practice']) checkTrack(lesson, track, 256);
}

// 用一次性的内存记录验证真实判题接口。此项仅检查题库与引擎能否衔接，数学正确性另由手算例约束。
function checkGrading(id, lesson, track, engine) {
  const answer = q => q.fields.map(f => ({value:String(f.answer), unit:f.unit || ''}));
  engine.clear();
  for (let n = 0; n < 8; n++) {
    const inputs = answer(lesson.variant(track, n));
    assert.equal(engine.trial(id, track).n, n, track + ' 变式编号不同步');
    const result = engine.grade(id, track, inputs, n);
    assert(result.passed && result.independent, track + ' 参考提交未通过，序号 ' + n);
    assert(!engine.grade(id, track, inputs, n).independent, track + ' 重复提交累计了证据');
    assert.equal(engine.read().evidence.length, n+1, track + ' 证据数量异常');
    if (n < 7) engine.fresh(id, track);
  }
  // 保持其他项正确，逐项注入单位、超容差或依据错误，确认定位到真正的首个偏差。
  engine.clear();
  const q = lesson.variant(track, 0);
  q.fields.forEach((f, index) => {
    const fail = bad => {
      const inputs = answer(q);
      inputs[index] = bad;
      const result = engine.grade(id, track, inputs, 0);
      assert(!result.passed && result.wrong === index && present(result.message), track + ' 未识别 ' + f.label);
    };
    if (typeof f.answer === 'number') {
      fail({value:String(f.answer), unit:'错误单位'});
      fail({value:String(f.answer + 2*f.tol + 1), unit:f.unit});
    } else fail({value:f.options.find(v => v !== f.answer)});
  });
  assert(!engine.grade(id, track, answer(q), 0).independent, track + ' 看过错因后重答不应记独立证据');
}

function checkLesson(lesson) {
  for (const key of ['skill','name','question','scene','goal','recall','prediction','principle','code','trap','next','practice']) {
    assert(present(lesson[key]), '缺少 ' + key);
  }
  assert(lesson.terms.length > 0 && lesson.terms.every(t => t.length === 4 && t.every(present)), '术语缺释义、例子或反例');
  choices(lesson.options, '预测');
  const inputs = samples(lesson);
  const results = inputs.map(p => {
    try {
      const out = lesson.run(Object.freeze(p));
      checkResult(out);
      return out;
    } catch (err) {
      throw new Error(JSON.stringify(p) + ' → ' + err.message);
    }
  });
  const [normal, fault] = results;
  assert.deepEqual(lesson.run(initial(lesson)), normal, '复位后不能重现原结果');
  assert(different(normal.rows, fault.rows) || normal.verdict !== fault.verdict, '故障输入未引起变化');
  const graph = x => [x.rows.map(r => r[0]), x.lines.map(line => line.values), x.threshold, x.mark];
  assert(results.some(x => different(graph(x), graph(normal)) && different(x.rows, normal.rows) &&
    x.verdict !== normal.verdict && x.explain !== normal.explain), '未找到图表、解释与判定同步变化的样本');
  for (const track of ['theory','practice']) checkTrack(lesson, track);
  return inputs.length;
}

// 独立冻结的手算例，不从同一模型回填预期。包含整数临界、时间原点、等时比较和交付规格。
function reference(id, lesson) {
  const run = patch => lesson.run({...initial(lesson), ...patch});
  if (id === '1-1') {
    const x = run({rpm:1200, comm:120, queue:18, budget:1});
    assert.equal(x.rows[2][0], 138);
    near(x.rows[2][2], 0.9936);
    near(x.rows[3][2], 1.0008);
    assert.equal(x.mark, 3);
    assert.equal(run({queue:19}).mark, 2);
    assert.equal(run({rpm:1000, budget:0.6, comm:80, queue:20}).mark, 3, '恰好等于上限也应接收');
    assert.deepEqual(lesson.variant('practice', 0).fields.slice(0, 3).map(f => f.answer), ['及时', '超限', 69]);
  }
  if (id === '4-2') {
    const x = run({taps:5, period:1, budget:3, cost:0});
    assert.deepEqual(x.rows.slice(0, 5).map(row => row[2]), [120,140,160,180,200]);
    assert.equal(x.threshold, 190);
    assert.equal(x.t90, 4);
    assert.equal(x.rows[x.mark][0], 4);
    const y = run({taps:9});
    assert.equal(y.t90, 8);
    // 与原课相同的 200 个合成样本，剔除前十点后用总体标准差。噪声变化不能干扰无噪声阶跃的计时。
    near(x.sigma, 0.3976791736);
    near(y.sigma, 0.2605016212);
    const quiet = run({noise:0});
    assert.equal(quiet.t90, 4);
    assert.equal(quiet.sigma, 0);
    assert.match(run({taps:5, budget:4}).verdict, /在时限内/);
    assert.match(run({taps:9, budget:5}).verdict, /超过时限/);
    assert.equal(run({taps:9, budget:10, cost:3}).deadline, 7);
  }
  if (id === '9-2') {
    const x = run({tau:10, period:1, time:5}), y = run({period:0.5});
    near(x.rows.at(-1)[3], 0.40951, 1e-5);
    near(y.rows.at(-1)[3], 0.40126, 1e-5);
    for (const z of [x, y]) near(z.rows.at(-1)[5], 0.39347, 1e-5);
    near(run({period:2, time:4}).rows.at(-1)[3], 0.36);
  }
  if (id === '12-4') {
    const seq = run({mode:0, trim:2});
    assert.deepEqual(seq.rows.map(row => row[0]), [33,34,35,36]);
    assert.match(seq.verdict, /未通过.*31\/32.*错交 1/);
    assert.match(run({mode:1, allow:0}).verdict, /未通过.*31\/32.*拒交 1/);
    assert.match(run({mode:1, allow:1}).verdict, /模拟通过.*31\/32.*拒交 1/);
    assert.match(run({mode:2, allow:0}).verdict, /模拟通过.*32\/32/);
    assert.match(run({mode:0, early:1}).verdict, /模拟通过.*32\/32/);
  }
}

if (require.main === module) {
  const index = process.argv.indexOf('--src');
  const dir = index < 0 ? path.join(__dirname, 'start') : path.resolve(process.argv[index+1]);
  global.window = {RiverFlowModel:require(path.join(dir, 'flow-model.js'))};
  require(path.join(dir, 'course-days.js'));
  require(path.join(dir, 'course-links.js'));
  const errors = [], questions = new Set();
  let checked = 0;
  assert.equal(window.RiverCourse.length, 12);
  for (let w = 1; w <= 12; w++) {
    require(path.join(dir, 'adaptive-w' + String(w).padStart(2, '0') + '.js'));
  }
  require(path.join(dir, 'adaptive-engine.js'));
  for (let w = 1; w <= 12; w++) {
    assert.equal(window.RiverCourse[w-1].days.length, 6);
    assert.equal(window.RiverCourseLinks[w-1].days.length, 6);
    for (let d = 1; d <= 6; d++) {
      const id = w + '-' + d, lesson = window.RiverLessons[id];
      try {
        assert(lesson, '缺少模型');
        checked += checkLesson(lesson);
        reference(id, lesson);
        for (const track of ['theory','practice']) checkGrading(id, lesson, track, window.RiverAdaptive);
        if (process.argv.includes('--stress')) stress(lesson);
        questions.add(lesson.question);
      } catch (err) { errors.push(id + ' ' + err.message); }
    }
  }
  if (errors.length) throw new Error(errors.join('\n'));
  assert.equal(Object.keys(window.RiverLessons).length, 72);
  assert.equal(questions.size, 72, '不同课开场题重复');
  console.log('72 课、' + checked + ' 组模型输入、1152 个双轨变式判题、各轨首错定位与 4 个冻结参考例核对通过。');
  if (process.argv.includes('--stress')) console.log('扩展检查通过，7200 组混合参数、36864 次变式生成。');
}
module.exports = {checkLesson, reference};

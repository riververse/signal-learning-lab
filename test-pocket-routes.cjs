'use strict';

/**
 * 用现有 Playwright 打开随身版，复验旧书签、检索、目录与分层返回。
 * 运行 node test-pocket-routes.cjs。每个场景使用新的断网环境和合成记录。
 * 只在 Chromium 里运行安卓实际注入的网页脚本，不代替真机的键盘和物理按键验收。
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {launch, session, goto, evidence, source, entry, origin, base} = require('./test-pocket-tools.cjs');
const out = path.join(evidence, 'routes', source ? 'preview' : 'start');
const android = path.join(__dirname, 'android/src/io/github/riververse/reader');
const app = fs.readFileSync(path.join(android, 'MainActivity.java'), 'utf8');
const sites = fs.readFileSync(path.join(android, 'RiverSites.java'), 'utf8');
const menu = ['今日', '探索', '实验室', '我的'];
const pages = ['today', 'library', 'labs', 'more'];
const ua = 'Mozilla/5.0 (Linux; Android 14; QA Mobile; wv) AppleWebKit/537.36 ' +
  '(KHTML, like Gecko) Version/4.0 Chrome/132.0.0.0 Mobile Safari/537.36 RiverReader/1.1.0';
const doKey = key => '[data-do="' + key + '"]';
const find = '#find', browse = '#browse';
const ready = '#scroll[aria-busy="false"]';
const at = (page, key) => page.locator(doKey(key) + ':visible').first();
const scrollY = page => page.locator('#scroll').evaluate(node => node.scrollTop);
const shot = (page, file) => page.screenshot({path:path.join(out, file + '.png'), animations:'disabled'});

/** 解析 MainActivity 中 Java 字面常量，拒绝跳过、猜测或改写原脚本。 */
function backScript() {
  const statement = app.match(/private static final String CLOSE_DIALOG\s*=\s*((?:"(?:[^"\\]|\\.)*"\s*\+?\s*)+);/);
  assert.ok(statement && app.includes('evaluateJavascript(CLOSE_DIALOG,'), '未找到 Android 返回入口');
  return statement[1].match(/"(?:[^"\\]|\\.)*"/g).map(value => JSON.parse(value)).join('');
}

/** 等待切页与两帧布局。具体内容仍由每个用例单独断言，避免把加载占位视作页面。 */
async function mounted(page, name) {
  const current = page.locator(ready + ' > [data-page="' + name + '"]');
  await current.waitFor();
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  if (pages.includes(name)) {
    assert.deepEqual((await page.locator('#nav button:visible').allInnerTexts()).map(x => x.trim()), menu);
    assert.equal((await page.locator('#nav [aria-current=page]').innerText()).trim(), menu[pages.indexOf(name)]);
  }
}

/** 在真实入口按返回。若 WebView 脚本未处理该层，须显式报错，不能静默改点关闭按钮。 */
async function back(page) {
  assert.equal(await page.evaluate(backScript()), true, '安卓注入脚本未消费当前层');
}

async function tab(page, index) {
  await page.locator('#nav button').nth(index).click();
  await mounted(page, pages[index]);
}

/** 头尾、章节和查询都从稳定标识读取，避免依赖题目文本或同步数据。 */
async function bookmark(page, hash, section) {
  await goto(page, hash);
  await mounted(page, 'read');
  await page.locator('.reader article[data-section="' + section + '"]').waitFor();
  assert.equal(new URL(page.url()).hash, hash);
  assert.equal(await page.locator('.chapterbar [aria-current="step"]').count(), 1);
}

/** 把焦点放在将要点按的结果，回到列表后同时检查焦点、关键词、结果顺序和滚动。 */
async function rememberResult(page, key) {
  // 阅读状态可以从未读变成在读。只比较分组和目标顺序，避免误伤正常的状态更新。
  const targets = () => page.locator('#browse [data-do],#browse a').evaluateAll(
    entries => entries.map(item => item.dataset.do || item.pathname));
  await page.locator('#browse [role=status]').waitFor({state:'hidden'});
  const item = at(page, key);
  await item.evaluate(el => el.scrollIntoView({block:'center', behavior:'instant'}));
  await item.focus();
  const before = {y:await scrollY(page), q:await page.inputValue(find), targets:await targets()};
  await item.click();
  return async () => {
    await mounted(page, 'library');
    assert.equal(await page.inputValue(find), before.q, '返回时搜索词丢失');
    await page.locator('#browse [role=status]').waitFor({state:'hidden'});
    assert.deepEqual(await targets(), before.targets, '返回时结果分组或次序发生变化');
    await page.waitForFunction(key => document.activeElement?.dataset.do === key, key);
    const y = await scrollY(page);
    assert.ok(Math.abs(y - before.y) <= 2, '搜索结果滚动位置丢失，原 ' + before.y + '，现 ' + y);
    return {query:before.q, focused:key, y};
  };
}

const cases = [];
function check(id, title, run, size) { cases.push({id, title, run, size}); }

for (const [i, name] of pages.entries()) {
  check(name, '#' + name + ' → ' + menu[i], async page => {
    await goto(page, '#' + name);
    await mounted(page, name);
    await page.locator(['#pk-open', find, '.quickGraph', '.myHeader'][i]).waitFor();
    if (name === 'today') assert.equal(await page.locator('#scroll > [data-article]').getAttribute('data-article'), 'course-1-1');
    if (name === 'more') {
      const full = page.locator('a:visible').filter({hasText:'完整网站'});
      assert.equal(new URL(await full.getAttribute('href'), entry).href, origin + base + '?full=1#today');
      await full.click({trial:true});
    }
  });
}

check('functions', '#functions → 函数试算', async page => {
  await goto(page, '#functions');
  await mounted(page, 'lab');
  await page.locator('#labMount').getByText(/np\.diff/).first().waitFor();
  await page.locator('#dock').getByText('带到电脑').waitFor();
});

check('progress', '#progress-panel → 同步管理，返回我的', async page => {
  await goto(page, '#progress-panel');
  await mounted(page,'sync');
  await page.locator('#progress-panel:visible').getByText(/待发/).first().waitFor();
  await back(page);
  await page.locator('#progress-panel').waitFor({state:'hidden'});
  await mounted(page,'more');
});

for (const section of ['principle', 'travel']) {
  const hash = '#read-course-1-1--' + section;
  check(section, hash + ' → 保留双连字符与实际小节', async page => {
    await bookmark(page, hash, section);
    assert.match(await page.innerText('.reader article'), section === 'travel' ? /直线运动|更新周期/ : /7200|0\.0072/);
    await page.reload();
    await mounted(page, 'read');
    await page.locator('.reader article[data-section="' + section + '"]').waitFor();
    assert.equal(new URL(page.url()).hash, hash);
  });
}

for (const [label, url] of [
  ['day', entry + '#day-course-4-2'],
  ['full', entry + '?full=1#course-4-2'],
  ['full-root', origin + base + '?full=1#course-4-2']
]) {
  check(label, url.slice((origin + base).length) + ' → 第四周第二课完整日课', async page => {
    await page.goto(url);
    const root = page.locator('.at-root[data-lesson="4-2"]:visible');
    await root.locator('.at-stage:visible').first().waitFor();
    const lesson = await root.innerText();
    assert.match(lesson, /五点平均|滑动平均|平滑度与响应预算/);
    const stages = await root.locator('.at-steps > *').allInnerTexts();
    const names = label === 'full-root' ? ['回忆','猜想','观察','理解','实现','迁移'] : ['回忆','预测','观察','推导','实现','迁移'];
    assert.equal(stages.length, names.length);
    names.forEach((step,i) => assert.ok(stages[i].includes(step), '第 ' + (i+1) + ' 步缺少 ' + step));
    return {entry:new URL(page.url()).pathname.split('/').pop(), target:new URL(page.url()).hash};
  });
}

check('stations', '七个分站与 Android 站内目录一致，均可点并标记联网', async page => {
  await goto(page, '#library');
  await at(page,'facet|2').click();
  await page.locator('#browse a:visible').first().waitFor();
  const links = page.locator('#browse a:visible');
  assert.match(await page.innerText(browse), /联网/);
  const list = sites.match(/REPOS\s*=\s*new HashSet<>\(Arrays\.asList\(([\s\S]*?)\)\);/);
  assert.ok(list, '未找到 Android 允许的分站列表');
  const expected = [...list[1].matchAll(/"([a-z-]+)"/g)].map(match => match[1]).sort();
  const actual = [];
  assert.equal(expected.length, 7);
  assert.equal(await links.count(), 7);
  for (const link of await links.all()) {
    const url = new URL(await link.getAttribute('href'), 'https://riververse.github.io' + base + 'pocket.html');
    assert.equal(url.origin, 'https://riververse.github.io');
    assert.match(url.pathname, /^\/[a-z-]+\/$/);
    assert.equal(url.search + url.username + url.password + url.hash, '');
    assert.ok((await link.innerText()).trim());
    // 让浏览器做滚入视口、命中和可用性检查，不向分站发起导航。
    await link.click({trial:true});
    actual.push(url.pathname.split('/')[1]);
  }
  assert.deepEqual(actual.sort(), expected);
  await shot(page, 'stations');
  return {sites:actual};
});

check('contents', '逐一展开十二周与软件专题，核对每个读本入口', async page => {
  await goto(page, '#library');
  await mounted(page, 'library');
  const counts = [];
  for (const i of [0, 1]) {
    await at(page, 'facet|' + i).click();
    const rows = page.locator('#browse [data-do^="' + (i ? 'group|' : 'fold|') + '"]');
    const entries = [], count = await rows.count();
    if (!i) assert.equal(count, 12);
    assert.ok(count, '没有可展开的目录');
    for (let n=0; n<count; n++) {
      const row = rows.nth(n);
      if (await row.getAttribute('aria-expanded') !== 'true') await row.click();
      assert.equal(await row.getAttribute('aria-expanded'), 'true');
      const buttons = row.locator('..').locator('[data-do^="read|"]:visible');
      const ids = await buttons.evaluateAll(list => list.map(button => button.dataset.do.slice(5)));
      assert.ok(ids.length > 0, '目录展开后无文章');
      if (!i) assert.deepEqual(ids, Array.from({length:6}, (_, index) => 'course-' + (n+1) + '-' + (index+1)));
      entries.push(...ids);
    }
    const expected = await page.evaluate(i => RiverPocket.filter(row => Boolean(row.skill) === !i).map(row => row.id), i);
    assert.deepEqual(entries.sort(), expected.sort(), '分组列表与正式目录不一致');
    assert.ok(entries.length >= [72,123][i]);
    counts.push(entries.length);
  }
  return {courses:counts[0], software:counts[1]};
});

check('search', '函数、课号、别名、技能、中文和空结果清除', async page => {
  await goto(page, '#library');
  await at(page,'facet|1').click();
  const groups = {};
  for (const [q, key, group] of [
    ['FFT','py|rfft','函数'], ['np.diff','py|diff','函数'], ['数据年龄','read|course-1-1','读本'],
    ['滑动平均','lab|filter','实验'], ['4-2','read|course-4-2','读本'], ['filter-step-budget','read|course-4-2','读本']
  ]) {
    await page.fill(find, q);
    await at(page,key).waitFor();
    const text = await page.innerText(browse);
    assert.match(text, new RegExp(group + '\\s*·\\s*\\d+'), q + ' 缺少分组数量');
    groups[q] = await page.locator('#browse [data-do]:visible').count();
  }
  await page.fill(find, 'river-not-a-term-9195');
  await at(page, 'clear').waitFor();
  assert.match(await page.innerText(browse), /例如|试试|比如/);
  await shot(page, 'empty');
  await at(page,'clear').click();
  assert.equal(await page.inputValue(find), '');
  assert.match(await page.innerText(browse), /软件方法与实践/);
  return groups;
});

check('composition', '中文输入法合成期间不替换目录，提交后再检索', async page => {
  await goto(page, '#library');
  await mounted(page, 'library');
  await page.focus(find);
  const cdp = await page.context().newCDPSession(page);
  const before = await page.innerText(browse);
  await cdp.send('Input.imeSetComposition', {text:'shuju',selectionStart:5,selectionEnd:5});
  assert.equal(await page.inputValue(find), 'shuju');
  assert.equal(await page.innerText(browse), before);
  await cdp.send('Input.insertText', {text:'数据年龄'});
  await cdp.detach();
  await at(page,'read|course-1-1').waitFor();
  assert.equal(await page.inputValue(find), '数据年龄');
  assert.match(await page.innerText(browse), /读本\s*·\s*\d+/);
});

check('function-back', 'FFT 试算返回，恢复搜索，再转第四周第二课', async page => {
  await goto(page, '#library');
  await mounted(page, 'library');
  const today = await page.evaluate(() => RiverReading.recommend().article.id);
  await page.fill(find, 'FFT');
  const restore = await rememberResult(page,'py|rfft');
  await mounted(page, 'lab');
  await page.locator('#labMount').getByText(/np\.fft\.rfft/).first().waitFor();
  await back(page);
  const result = await restore();
  await page.fill(find, '');
  await page.locator(find).blur();
  const fourth = at(page,'fold|3');
  await fourth.evaluate(el => el.scrollIntoView({block:'center', behavior:'instant'}));
  await fourth.click();
  assert.equal(await fourth.getAttribute('aria-expanded'), 'true');
  await at(page,'read|course-4-2').click();
  await mounted(page,'read');
  assert.match(await page.innerText('#scroll'), /滑动平均|平滑度与响应预算/);
  assert.equal(await page.evaluate(() => RiverResume.get('chosen')), null);
  const inspected = await page.evaluate(() => ({
    focus:RiverResume.current()?.key || null,
    reading:RiverReading.current(),
    recommendation:RiverReading.recommend().article.id
  }));
  await back(page);
  await mounted(page, 'library');
  await tab(page, 0);
  await shot(page,'today-after-browsing');
  const after = await page.locator('#scroll > [data-article]').getAttribute('data-article');
  assert.equal(after, today, '查阅其他文章改动了今日选课 ' + JSON.stringify(inspected));
  return {...result, today, after, inspected};
});

check('reader-back', '长检索列表打开正文，先关目录，再返回原行', async page => {
  await goto(page, '#library');
  await page.fill(find, '滤波');
  const matches = page.locator('#browse [data-do^="read|"]:visible');
  await matches.first().waitFor();
  await page.locator('#browse [role=status]').waitFor({state:'hidden'});
  const key = await matches.last().getAttribute('data-do');
  const restore = await rememberResult(page, key);
  await mounted(page, 'read');
  const toc = page.locator('#head [aria-label="目录与设置"]');
  await toc.click();
  await page.locator('#overlay:visible').waitFor();
  await back(page);
  await page.locator('#overlay').waitFor({state:'hidden'});
  await mounted(page, 'read');
  await back(page);
  const state = await restore();
  assert.ok(state.y > 0, '长结果用例没有产生滚动');
  await shot(page, 'restored');
  return state;
}, {width:360,height:640});

check('menu-back', '系统返回先关函数选择器，留在实验室', async page => {
  await goto(page, '#labs');
  await at(page,'pylist').click();
  const chooser = page.locator('#overlay .rpy-menu');
  await chooser.waitFor();
  await back(page);
  await chooser.waitFor({state:'hidden'});
  await mounted(page, 'labs');
});

check('browser-back', '浏览器历史返回到来源页，保留展开的周次', async page => {
  await goto(page, '#library');
  await at(page,'fold|3').click();
  await at(page,'read|course-4-2').click();
  await mounted(page,'read');
  await page.goBack();
  await mounted(page,'library');
  assert.equal(await at(page,'fold|3').getAttribute('aria-expanded'),'true');
  await at(page,'read|course-4-2').waitFor();
// 普通手机浏览器需要历史保护项。原生应用由系统注入脚本处理，主动抑制额外浏览历史。
}, {userAgent:ua.replace('; wv','').split(' RiverReader/')[0]});

check('retry', '正文首次加载失败，离线重试后能回原搜索列表', async page => {
  // 只让本机随包脚本第一次请求失败。第二次仍须经过断网沙盒和静态文件白名单。
  let injected = false;
  await page.context().route(origin + base + 'pocket-reader.js*', route => {
    injected = true;
    return route.abort('failed');
  }, {times:1});
  await goto(page, '#library');
  await page.fill(find, '滑动平均');
  const restore = await rememberResult(page, 'read|course-4-2');
  await page.locator('#overlay:visible').getByText(/离线/).waitFor();
  assert.ok(injected);
  await page.locator('#overlay').getByText('返回读本').click({trial:true});
  await page.locator('#overlay').getByText('打开完整网站').click({trial:true});
  await shot(page, 'offline-retry');
  await page.locator('#overlay [data-do="retry"]').click();
  await mounted(page,'read');
  assert.match(await page.innerText('#scroll'), /滑动平均|平滑度与响应预算/);
  await back(page);
  return restore();
});

check('details-back', '返回忽略正文的普通推导，不误当菜单', async page => {
  await goto(page, '#labs');
  await at(page,'lab|filter').click();
  await mounted(page,'lab');
  await page.locator('#labMount details summary').filter({hasText:'这五个数怎么算'}).click();
  await page.locator('#labMount details[open]').first().waitFor();
  await back(page);
  await mounted(page,'labs');
});

check('native-order', '合成控件验证 Android 返回顺序，先对话框、后旧式菜单、保留正文', async page => {
  // 旧版函数台和阅读菜单使用 details。独立构造同名控件，验证脚本兼容性。
  // 这一项仅检查外壳脚本的选项，不计作真实页面打开或 Android 实机测试。
  for (const key of ['class="fd-pick"', 'class="rr-menu"', 'class="function-menu"', 'data-menu']) {
    await page.setContent('<details open id="body"><summary>推导</summary>内容</details>' +
      '<details open id="menu" ' + key + '><summary>目录</summary>正文入口</details>' +
      '<dialog open>提问</dialog>');
    await back(page);
    assert.equal(await page.locator('dialog[open]').count(), 0);
    assert.equal(await page.locator('#menu[open]').count(), 1);
    await back(page);
    assert.equal(await page.locator('#menu[open]').count(), 0);
    assert.equal(await page.locator('#menu summary:focus').count(), 1);
    assert.equal(await page.evaluate(backScript()), false);
    assert.equal(await page.locator('#body[open]').count(), 1);
  }
});

check('panel-back', '关闭今日面板后恢复触发按钮焦点', async page => {
  await goto(page, '#today');
  await mounted(page, 'today');
  const key = 'duration';
  await at(page,key).focus();
  await at(page,key).click();
  await page.locator('#overlay:visible').waitFor();
  await back(page);
  await page.locator('#overlay').waitFor({state:'hidden'});
  await mounted(page,'today');
  await page.waitForFunction(key => document.activeElement?.dataset.do === key, key);
});

check('scroll', '四栏分别保留滚动与搜索，切换后恢复', async page => {
  await goto(page,'#today');
  await mounted(page,'today');
  const offsets = [];
  for (let i=0; i<4; ++i) {
    if (i) await tab(page,i);
    if (i === 1) {
      await page.fill(find, '滤波');
      // 搜索输入期间收起底栏。先结束编辑，模拟用户收起输入法后点按导航。
      await page.locator(find).blur();
      await page.locator('#nav:visible').waitFor();
      await page.locator('#browse [role=status]').waitFor({state:'hidden'});
      await at(page,'read|course-4-2').waitFor();
    }
    offsets.push(await page.locator('#scroll').evaluate((el,y) => {
      el.scrollTop = y;
      return el.scrollTop;
    }, 61 + 31 * i));
  }
  assert.ok(offsets.every(y => y > 0), '需在每栏实际产生滚动');
  for (let i=0; i<4; ++i) {
    await tab(page,i);
    if (i === 1) assert.equal(await page.inputValue(find), '滤波');
    const y = await scrollY(page);
    assert.ok(Math.abs(y - offsets[i]) <= 2, menu[i] + ' 原滚动 ' + offsets[i] + '，现 ' + y);
  }
  await tab(page,1);
  await page.reload();
  await mounted(page,'library');
  assert.equal(await page.inputValue(find), '滤波');
  await page.locator('#browse [role=status]').waitFor({state:'hidden'});
  assert.ok(Math.abs(await scrollY(page) - offsets[1]) <= 2, '刷新后检索位置丢失');
  return {offsets};
}, {width:360,height:400});

/** 完整运行后同步写入中文索引。按实际结果链接证据，避免把此前留下的截图算作本轮通过。 */
function summary(report) {
  const shots = {
    stations:['七个分站','stations'],
    search:['无匹配时的建议','empty'],
    'function-back':['浏览其他课后回到今日','today-after-browsing'],
    'reader-back':['检索结果返回位置','restored'],
    retry:['离线错误面板','offline-retry']
  };
  const lines = [
    '# 随身版导航和返回测试', '',
    '本轮通过 ' + report.passed + ' / ' + report.total + ' 项。使用 ' + report.source + '，Chromium ' + report.version + '。', '',
    '在 signal-learning-lab 目录运行 `node test-pocket-routes.cjs`。完整观察值和异常清单见 [results.json](results.json)。',
    '', '各用例在独立的浏览器上下文中运行。所有外网访问均被阻断，桌面完整站的本机预览索引使用合成空表。七个分站只检查地址与可点击性。',
    '', '通过提取 MainActivity.java 的返回脚本验证网页响应。旧式菜单使用合成控件，输入法组合使用浏览器模拟事件。系统手势和实际输入法仍需真机验证。',
    '', '| 检查项 | 结果 | 证据 |', '|---|---|---|'
  ];
  for (const {id,title,pass} of report.results) {
    const shot = shots[id];
    const link = !pass ? '[失败画面](' + id + '-failed.png)' :
      shot ? '[' + shot[0] + '](' + shot[1] + '.png)' : '`' + id + '`';
    lines.push('| ' + title + ' | ' + (pass ? '通过' : '待核对') + ' | ' + link + ' |');
  }
  lines.push('', '真机复检时先打开探索，搜索 FFT 后关闭输入法，再进入函数、打开选择面板。每按一次系统返回，只退出一层。回到检索结果后检查原关键词和所选行，再展开第 4 周第 2 课，查看目录并连续返回，确认今日选课未改变。', '');
  return lines.join('\n');
}

/** 每项独立保留浏览器诊断与失败画面，禁止用某个成功场景覆盖同轮失败记录。 */
async function main() {
  fs.mkdirSync(out, {recursive:true});
  const selected = process.argv.slice(2);
  const tests = selected.length ? cases.filter(t => selected.includes(t.id)) : cases;
  assert.ok(!selected.length || selected.every(id => cases.some(test => test.id === id)), '未识别的测试用例');
  const browser = await launch();
  const results = [];
  try {
    for (const {id,title,run,size} of tests) {
      const {page, context, errors, blocked, missing} = await session(browser, {userAgent:ua, ...size});
      const record = {id,title, viewport:page.viewportSize(), errors, blocked, missing};
      try {
        record.observed = await run(page);
        assert.deepEqual(errors, [], '页面有脚本错误');
        assert.deepEqual(missing, [], '页面有缺失资源');
        assert.deepEqual(blocked, [], '页面尝试访问隔离环境外的资源');
        record.pass = true;
      } catch (error) {
        record.pass = false;
        record.message = error.message.slice(0,600);
        record.trace = error.stack.split('\n').find(line => line.includes('test-pocket-routes.cjs:'))?.split('test-pocket-routes.cjs:').pop();
        await shot(page, id + '-failed').catch(() => {});
      } finally {
        await context.close();
      }
      results.push(record);
      console.log(record.pass ? '通过' : '失败', id, title, record.message || '');
    }
  } finally {
    await browser.close();
  }
  const report = {
    source:source ? '开发中的首页目录' : '正式 start/pocket.html',
    environment:'Chromium 移动视口，合成数据，所有外网请求拦截。使用 Android 注入脚本模拟返回。未执行原生手势、真实键盘和联网访问。',
    version:browser.version(), passed:results.filter(r => r.pass).length, total:results.length, results
  };
  const file = selected.length ? 'subset.json' : 'results.json';
  fs.writeFileSync(path.join(out,file), JSON.stringify(report,null,2) + '\n');
  if (!selected.length) fs.writeFileSync(path.join(out,'report.md'),summary(report));
  console.log('随身版导航与返回', report.passed + '/' + report.total);
  if (report.passed !== report.total) process.exitCode=1;
}

main().catch(error => { console.error(error.message); process.exitCode=1; });

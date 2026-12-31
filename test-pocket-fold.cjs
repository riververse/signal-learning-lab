'use strict';

// 运行 node test-pocket-fold.cjs。只用隔离浏览器与本地静态文件。
// 四组仅切换今日选读，另开一组逐篇模拟触屏，避免已产生的阅读断点污染首屏统计。
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {launch, session, goto, evidence, source} = require('./test-pocket-tools.cjs');
const quick = process.argv.includes('--quick');
const output = path.join(evidence, 'fold', source ? 'source' : 'start', quick ? 'quick' : 'all');
const sizes = [[360, 740], [360, 800], [390, 844], [412, 915]];
const samples = ['course-1-1', 'course-4-2', 'course-12-6', 'async', 'method-610'];
const write = (name, value) => fs.writeFileSync(path.join(output, name + '.json'), JSON.stringify(value, null, 2) + '\n');
const clip = e => (e.message || String(e)).split('\n')[0].slice(0, 300);

/** 保留 1.1.0 目录的全部稳定编号，同时自动检查后续新增篇目，防止只按篇数验收。 */
function verifyCatalog(rows) {
  const course = Array.from({length:72}, (_, n) => 'course-' + (Math.floor(n / 6) + 1) + '-' + (n % 6 + 1));
  const methods = Array.from({length:120}, (_, n) => (Math.floor(n / 10) + 1) * 100 + n % 10 + 1);
  const software = ['async','contract','bridge','inject','capacity','priority',
    ...methods.filter(k => ![103,105,507].includes(k)).map(k => 'method-' + k)];
  const ids = rows.map(row => row.id);
  assert.equal(new Set(ids).size, rows.length, '随身目录内有重复编号');
  assert.ok(ids.every(id => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)), '文章编号不能构成旧书签');
  assert.deepEqual(ids.filter(id => course.includes(id)), course, '十二周顺序变化或有缺漏');
  assert.deepEqual(software.filter(id => !ids.includes(id)), [], '旧软件专题有缺漏');
  return quick ? samples : ids;
}

/** 只通过客户端公开入口选为今日，不直接改本机存储，也不以滚动或强制点击辅助通过。 */
async function choose(page, id) {
  return page.evaluate(async target => {
    await RiverMobile.choose(target);
    const deadline = performance.now() + 15000;
    const frame = () => new Promise(requestAnimationFrame);
    const $ = s => document.querySelector(s);
    const scroll = $('#scroll');
    do {
      await frame();
      if (scroll.getAttribute('aria-busy') === 'false' && $('#scroll>[data-article]')?.dataset.article === target &&
          $('#scroll .todayPage #pk-open') && $('#scroll .todayPage details[data-today-lab] #hero')) break;
      if (performance.now() > deadline) throw Error('未切到 ' + target + '，实际 ' + $('#scroll>[data-article]')?.dataset.article);
    } while (true);
    await document.fonts.ready;
    const el = $('#scroll .todayPage #pk-open'), nav = $('#nav');
    // 仅等操作带和内容容器自己的有限过渡，不加快或结束动画，避免误判浮入中的临时横向溢出。
    const animations = [];
    const hosts = [scroll, $('#scroll>[data-article]')];
    for (let node = el; node; node = node.parentElement) hosts.push(node);
    for (const node of hosts) {
      for (const a of node.getAnimations()) {
        if (a.playState === 'running' && a.effect.getComputedTiming().endTime < 1500) animations.push(a.finished.catch(() => {}));
      }
    }
    await Promise.all(animations);
    const r = el.getBoundingClientRect(), navRect = nav.getBoundingClientRect();
    const usableBottom = Math.min(innerHeight, navRect.top);
    let left = Math.max(0, r.left), right = Math.min(innerWidth, r.right);
    let top = Math.max(0, r.top), bottom = Math.min(usableBottom, r.bottom);
    for (let node = el.parentElement; node; node = node.parentElement) {
      const css = getComputedStyle(node), box = node.getBoundingClientRect();
      if (css.overflowX !== 'visible') { left = Math.max(left, box.left); right = Math.min(right, box.right); }
      if (css.overflowY !== 'visible') { top = Math.max(top, box.top); bottom = Math.min(bottom, box.bottom); }
    }
    const visibleHeight = Math.max(0, bottom - top), visibleWidth = Math.max(0, right - left);
    const status = !visibleWidth || !visibleHeight ? 'hidden' :
      visibleHeight < r.height - 0.1 || visibleWidth < r.width - 0.1 ? 'partial' : 'full';
    // 采样中心、四角内侧和四条边的中点内侧，透明的遮挡层也会截断命中。
    const points = [0.12, 0.5, 0.88];
    const hits = points.flatMap(y => points.map(x => el.contains(document.elementFromPoint(r.left + x*r.width, r.top + y*r.height))));
    const problems = [];
    if ($('details[data-today-lab]').open || $('#hero').childElementCount) problems.push('首次展示已经展开或提前挂载实验');
    if (status !== 'full') problems.push(status);
    if (!hits.every(Boolean)) problems.push('遮挡或越界');
    if ($('#hero [data-do="retryGraph"]')) problems.push('首屏图解加载失败');
    if (!el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}) || el.matches(':disabled,[aria-disabled=true]') || !el.innerText.trim()) problems.push('隐藏、不可用或无文案');
    if (document.querySelectorAll('#pk-open').length !== 1) problems.push('主操作不唯一');
    // 逐课核对真实渲染文字。只检查课程编号会漏掉复用上一节导读或漏掉标注的错误。
    const expected = RiverPocket.find(a => a.id === target)?.guide;
    const guide = $('[data-today-guide]');
    const labels = [...guide.querySelectorAll('h2, .river-path b, .river-path span')];
    if (labels.length!==7 || labels.some((item,i)=>item.textContent!==expected?.[i] ||
      !item.offsetHeight || item.scrollWidth > item.clientWidth + 1)) problems.push('图解文字与课程不符或被截断');
    if (!guide.querySelector('p')?.innerText.trim() || !guide.querySelector('[data-do="homeDir"]'))
      problems.push('导读缺少解释或目录入口');
    if (scroll.scrollTop || scrollY) problems.push('初始滚动不为零');
    if (!navRect.height) problems.push('缺少导航');
    if (document.documentElement.scrollWidth > innerWidth || scroll.scrollWidth > scroll.clientWidth + 1) problems.push('页面横向溢出');
    const round = n => Number(n.toFixed(2));
    return {id:target, label:el.innerText.trim(), status, left:round(r.left), top:round(r.top),
      width:round(r.width), height:round(r.height), visibleHeight:round(visibleHeight), usableBottom:round(usableBottom),
      guide:labels.map(el=>el.textContent), hits, problems, viewport:[innerWidth, innerHeight]};
  }, id);
}

/** 首屏位置、命中与溢出已单独测量。现在才展开本课实验，识别三类真实交互控件，
 * 不接受空图、等待占位或重试按钮。触屏组用手势打开；其余尺寸也经原生 summary 触发。
 * 展开时应用会主动把实验滚进视野。关闭后仅恢复原来的零滚动，再核对原坐标，不能
 * 重新定位或者用按钮滚入视野掩盖收起后的漂移。返回实验类型用于逐项核对覆盖情况。 */
async function checkLab(page, row, touch) {
  const selector = '#scroll .todayPage details[data-today-lab]';
  const summary = page.locator(selector + ' > summary');
  if (touch) await summary.tap();
  else await summary.evaluate(button => button.click());
  return page.evaluate(async ({selector, x, y}) => {
    const lab = document.querySelector(selector), hero = lab.querySelector('#hero');
    const scroll = document.querySelector('#scroll'), frame = () => new Promise(requestAnimationFrame);
    if (!lab.open) throw Error('点击后实验未展开');
    const deadline = performance.now() + 8000;
    let kind;
    try {
      do {
        await frame();
        if (hero.querySelector('[data-do="retryGraph"], .river-lab > button')) throw Error('首屏图解加载失败');
        const control = [...hero.querySelectorAll('.rl-content button, .rw-switch button, .rp-options button')]
          .find(b => !b.disabled && b.offsetWidth && b.offsetHeight && b.checkVisibility({checkVisibilityCSS:true}));
        if (control && hero.offsetHeight) {
          kind = control.closest('.river-lab')?.dataset.lab || (control.closest('.rw-switch') ? 'workshop' : 'plate');
        }
        if (performance.now() > deadline) throw Error('实验未挂载可操作控件');
      } while (!kind);
      if (document.documentElement.scrollWidth > innerWidth || scroll.scrollWidth > scroll.clientWidth + 1)
        throw Error('展开实验后页面横向溢出');
    } finally {
      if (lab.open) lab.querySelector(':scope > summary').click();
      scroll.scrollTo({top:0,behavior:'instant'});
      await frame();
      await frame();
    }
    if (lab.open || hero.checkVisibility({checkVisibilityCSS:true})) throw Error('收起后图解仍在展示');
    if (scroll.scrollTop || scrollY || !document.querySelector('#scroll .todayPage #pk-open').contains(document.elementFromPoint(x,y)))
      throw Error('收起实验后原主操作坐标失效');
    return kind;
  }, {selector, x:row.left + row.width/2, y:row.top + row.height/2});
}

/** 在连续正文中检查各节的结构、标题和工具栏。旧书签既有沿用原 ID 的小节，
 * 也有迁至新节的可展开旧文，后者须实际展开并滚到该段，不能只验证 URL。 */
async function reader(page, id, section) {
  await page.waitForSelector('#scroll[aria-busy="false"]>[data-page="read"]', {timeout:20000});
  return page.evaluate(async ({id, section}) => {
    const scroll = document.querySelector('#scroll');
    const body = scroll.querySelector('[data-page="read"] .reader[data-article]');
    const expected = '#read-' + id;
    if (location.hash.split('--')[0] !== expected) throw Error('阅读路由指向 ' + location.hash);
    const displayed = body?.dataset.article;
    if (displayed !== id) throw Error('实际挂载的正文编号为 ' + displayed);
    const blocks = [...body.querySelectorAll(':scope > article > section[data-section]')];
    const sections = blocks.map(b => b.dataset.section);
    if (blocks.length < 2 || sections.some(s => !s) || new Set(sections).size !== blocks.length) throw Error('缺少连续正文或小节编号重复');
    const listed = window.RiverReaderCore?.lesson(id)?.sections?.map(s => s.id);
    if (listed && listed.join('|') !== sections.join('|')) throw Error('目录节次与正文不一致 ' + sections.join('、'));
    let length = 0;
    for (const block of blocks) {
      const part = block.querySelector(':scope > .rc-body');
      if (!block.querySelector(':scope > h2')?.textContent.trim() || !part?.childElementCount) {
        throw Error('缺少小节标题或正文 ' + block.dataset.section);
      }
      // 屏外实验可延迟挂载，不主动滚动或操作实验，也不依赖屏外控件的即时样式。
      length += part.textContent.trim().length;
    }
    if (length < 40) throw Error('正文未加载');
    const caption = document.querySelector('#head .crumb > b')?.innerText.trim();
    if (!caption) throw Error('阅读顶栏未显示当前位置');
    const controls = ['prev','toc','next'].map(action => {
      const el = document.querySelector('#dock [data-reader="' + action + '"]');
      if (!el || !el.offsetHeight || el.getBoundingClientRect().bottom > innerHeight + 1) throw Error('阅读底栏缺少可见的 ' + action);
      return action;
    });
    if (document.querySelector('#nav')?.offsetHeight) throw Error('阅读中未收起主导航');
    const info = {displayed, length, sections, caption, controls};
    if (section) {
      const direct = blocks.find(b => b.dataset.section === section);
      const legacy = [...body.querySelectorAll('details[data-legacy-section]')].find(b => b.dataset.legacySection === section);
      const mapped = direct || legacy?.closest('section[data-section]');
      const el = direct ? direct.querySelector(':scope > h2') : legacy;
      if (!el || !mapped) throw Error('找不到原小节或对应的旧正文 ' + section);
      info.destination = mapped.dataset.section;
      info.legacy = !direct;
      const until = performance.now() + 2200;
      do {
        await new Promise(requestAnimationFrame);
        const frame = scroll.getBoundingClientRect(), box = el.getBoundingClientRect();
        info.offset = Math.round(box.top - frame.top);
        info.hash = location.hash;
        const validHash = [section, info.destination].some(s => info.hash === expected + '--' + s);
        if ((direct || legacy.open) && box.top >= frame.top - 5 && box.top < frame.bottom - 16 && validHash) return info;
      } while (performance.now() < until);
      throw Error('旧书签没有展开并定位，路由 ' + location.hash + '，偏移 ' + info.offset);
    }
    return info;
  }, {id, section});
}

/** 直接展开正式探索页的周和软件专题，按按钮上的稳定编号、名称核对每一项。
 * 此项不触碰学习进度。文章内容和实际打开动作另在 tap、bookmark 两组核实。 */
async function catalog(browser) {
  const {page, context, errors, missing, blocked} = await session(browser, {width:390, height:844});
  page.setDefaultTimeout(30000);
  const name = 'catalog', rows = [], failed = [];
  try {
    await goto(page, '#library');
    await page.waitForSelector('#scroll[aria-busy="false"] #browse .browsetabs');
    const articles = await page.evaluate(() => RiverPocket.map(({id, title, topic, skill}) => ({id,title,topic,skill})));
    verifyCatalog(articles);
    const groups = [...new Set(articles.filter(a => !a.skill).map(a => a.topic))];
    for (const [kind, total] of [['fold',12],['group',groups.length]]) {
      if (kind === 'group') await page.locator('#browse [data-do="facet|1"]').tap();
      const toggles = page.locator('#browse .weekline[data-do^="' + kind + '|"]');
      if (await toggles.count() !== total) failed.push(kind + '-count');
      for (let i=0; i<total; i++) {
        const key = kind + '|' + i;
        const row = {key, problems:[]};
        const expected = articles.filter(a => kind === 'fold' ? a.id.startsWith('course-' + (i+1) + '-') :
          !a.skill && a.topic === groups[i]);
        try {
          const toggle = page.locator('#browse .weekline[data-do="' + key + '"]');
          if (await toggle.getAttribute('aria-expanded') !== 'true') await toggle.tap();
          const list = await toggle.evaluate(button => {
            if (button.getAttribute('aria-expanded') !== 'true') throw Error('分组没有展开');
            return [...button.closest('.week').querySelectorAll('button.readline')].map(el => ({
              id:el.dataset.do.split('|')[1], name:el.getAttribute('aria-label'),
              available:el.offsetHeight > 0 && !el.disabled && getComputedStyle(el).visibility === 'visible'
            }));
          });
          row.ids = list.map(item => item.id);
          assert.deepEqual(row.ids, expected.map(a => a.id));
          for (const [j,a] of expected.entries()) {
            if (!list[j].available || !list[j].name?.includes(a.title)) row.problems.push(a.id);
          }
        } catch (e) { row.problems.push(clip(e)); }
        if (row.problems.length) {
          failed.push(key);
          row.shot = name + '-' + kind + '-' + i + '-failed.png';
          await page.screenshot({path:path.join(output, row.shot)});
        }
        rows.push(row);
      }
    }
    const displayed = new Set(rows.flatMap(row => row.ids || []));
    const summary = {name, total:articles.length, displayed:displayed.size, groups:rows.length,
      course:articles.filter(a => a.skill && displayed.has(a.id)).length,
      software:articles.filter(a => !a.skill && displayed.has(a.id)).length,
      failed, errors, missing, blocked};
    if (summary.total !== summary.displayed) failed.push('缺少目录项');
    write(name, {summary, rows});
    console.log(name, summary.displayed + '/' + summary.total, '主线', summary.course, '软件', summary.software, '异常组', failed.length);
    return summary;
  } finally { await context.close(); }
}

/** 每种尺寸、触屏与深链互不共享浏览器数据。记录逐篇错误，同时继续检查后续编号。 */
async function run(browser, width, height, mode) {
  const {page, context, errors, missing, blocked} = await session(browser, {width,height});
  page.setDefaultTimeout(30000);
  const name = mode + '-' + width + 'x' + height, rows = [];
  try {
    await goto(page);
    await page.waitForFunction(() => window.RiverMobile?.choose && window.RiverPocket?.length &&
      document.querySelector('#scroll[aria-busy="false"]>[data-page="today"] .todayPage #pk-open'));
    const ids = verifyCatalog(await page.evaluate(() => RiverPocket.map(({id}) => ({id}))));
    const cases = mode === 'bookmark' ? [
      ['course-1-1','travel'], ['course-4-2','example'], ['course-12-6','principle'],
      ['async','time'], ['method-610','example']
    ] : ids.map(id => [id]);
    for (const [id, section] of cases) {
      const row = {id, section, problems:[]};
      try {
        if (mode === 'bookmark') {
          // 先离开当前文档，再用完整旧书签重新导航，避免浏览器仅触发 hashchange。
          await page.goto('about:blank');
          await goto(page, '#read-' + id + '--' + section);
          row.reader = await reader(page, id, section);
        } else {
          Object.assign(row, await choose(page, id));
          assert.deepEqual(row.viewport, [width, height], '网页可用尺寸与要求不同');
          if (!row.problems.length) row.lab = await checkLab(page, row, mode === 'tap');
          if (!row.problems.length && mode === 'tap') {
            // 点几何中心。定位器点击会自动滚动目标，可能掩盖首屏没有显示的问题。
            await page.touchscreen.tap(row.left + row.width/2, row.top + row.height/2);
            row.reader = await reader(page, id);
          }
        }
      } catch (e) { row.problems.push(clip(e)); }
      const save = mode === 'bookmark' || row.problems.length || samples.includes(id) && (mode === 'screen' || id === 'method-610');
      if (save) {
        row.shot = name + '-' + id + (row.problems.length ? '-failed' : '') + '.png';
        await page.screenshot({path:path.join(output,row.shot)});
      }
      rows.push(row);
      if (row.problems.length) console.error(name, id, row.problems);
    }
    const count = status => rows.filter(row => row.status === status).length;
    const failed = rows.filter(row => row.problems.length).map(row => row.id);
    const summary = {name, total:rows.length, passed:rows.length - failed.length, failed, errors, missing, blocked};
    if (mode !== 'bookmark') Object.assign(summary, {full:count('full'), partial:count('partial'), hidden:count('hidden'),
      nineHits:rows.filter(row => row.hits?.every(Boolean)).length,
      labs:rows.filter(row => row.lab).length});
    if (mode !== 'screen') {
      summary.opened = rows.filter(row => row.reader).length;
      summary.sections = rows.reduce((n,row) => n + (row.reader?.sections.length || 0), 0);
    }
    write(name, {summary, rows});
    console.log(name, summary.passed + '/' + summary.total, '失败', failed.length, '脚本错误', errors.length, '缺失', missing.length, '拦截', blocked.length);
    return summary;
  } finally { await context.close(); }
}

(async () => {
  fs.mkdirSync(output, {recursive:true});
  const browser = await launch();
  try {
    const report = {browser:browser.version(), entry:source ? '首页/pocket.html' : 'start/pocket.html', reader:'continuous',
      quick, started:new Date().toISOString(), complete:false, runs:[]};
    write('summary', report);
    const jobs = [[360,740,'tap'], ...sizes.map(size => [...size, 'screen']), [390,844,'bookmark']];
    // 单一浏览器，每批最多两个独立上下文。并行验收繁忙时可用 --serial 串行执行。
    const batch = process.argv.includes('--serial') ? 1 : 2;
    for (let index = 0; index < jobs.length; index += batch) {
      const pair = jobs.slice(index, index + batch).map(args => run(browser,...args));
      report.runs.push(...await Promise.all(pair));
      write('summary', report);
    }
    report.runs.push(await catalog(browser));
    report.complete = true;
    report.finished = new Date().toISOString();
    write('summary', report);
    if (report.runs.some(r => r.failed.length || r.errors.length || r.missing.length || r.blocked.length)) process.exitCode = 1;
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });

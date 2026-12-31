'use strict';

// 入口：node test-pocket-edge.cjs。独立、离线的移动 Chromium 上下文，仅读取打包页面。
// 不传参数跑完整矩阵；传 small、zoom150 等只复跑指定场景，单项不会覆盖完整报告。
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {launch, session, goto, source, evidence, root} = require('./test-pocket-tools.cjs');
const dir = path.join(evidence, 'edge', source ? 'preview' : 'bundle');
const cases = [
  {id:'small', width:320, height:640},
  {id:'landscape', width:740, height:360},
  {id:'split', width:360, height:410},
  {id:'zoom130', width:360, height:740, scale:130},
  {id:'zoom150', width:320, height:640, scale:150},
  {id:'dark', width:390, height:844, colorScheme:'dark'},
  {id:'reduce', width:360, height:740, reducedMotion:'reduce'},
  {id:'interaction', width:360, height:740},
  {id:'R06', width:390, height:844},
];
const sections='.reader[data-article] > article > section[data-section]';
const readerButton = (p,where,action) => p.locator(where+' [data-reader="'+action+'"]').first();
const tabs = ['今日','探索','实验室','我的'];
const tab = (p, i) => p.locator('#nav').getByText(tabs[i], {exact:true});
const settle = p => p.evaluate(async () => {
  await document.fonts.ready;
  // 等待布局、有限过渡（不等无限循环动画）。即使动画异常，后续检查仍能进入。
  await Promise.race([
    Promise.allSettled(document.getAnimations().filter(a=>Number.isFinite(a.effect?.getComputedTiming().endTime)).map(a=>a.finished)),
    new Promise(done=>setTimeout(done, 650))
  ]);
  await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
});

/** 在页面中执行。分别检查滚动边界和可点击元素，允许带滚动条的局部代码与表格横滑。
 * 小于 48 CSS 像素的命中区列作观察项。48 dp 是目标值，像素换算须另用真机验证。 */
function inspect({active, bottom}) {
  const issues = [], targets = [], clips = [];
  const root = document.querySelector('#surface'), sc = document.querySelector('#scroll');
  const nav = document.querySelector('#nav'), dock = document.querySelector('#dock');
  const box = e => e.getBoundingClientRect();
  const check = (ok, msg) => { if (!ok) issues.push(msg); };
  const name = e => (e.getAttribute('aria-label') || e.textContent || e.className || e.tagName).trim().replace(/\s+/g,' ').slice(0,19);
  // Chromium 对关闭的 details 会保留上一帧内部布局。只测可展开的标题，不把折叠内容算成遮挡。
  const folded = e => !!e.closest('details:not([open]) > :not(summary)');
  const visible = e => !folded(e) && e.offsetWidth > 1 && e.offsetHeight > 1 && getComputedStyle(e).visibility !== 'hidden';
  const limit = box(sc);
  check(sc.clientHeight > 64,'可滚动正文区域过小');
  check(limit.top >= -1 && limit.bottom <= innerHeight + 1,'正文越出视口');
  check(box(document.querySelector('#head')).bottom <= limit.top + 1,'顶部栏遮住正文');
  const widths = {};
  for (const e of [document.documentElement, document.body, root, sc, dock, nav, document.querySelector('#head')]) {
    if (!visible(e)) continue;
    widths[e.id || e.tagName] = [e.clientWidth, e.scrollWidth];
    check(e.scrollWidth <= e.clientWidth + 1, (e.id || e.tagName)+' 横向溢出 '+(e.scrollWidth-e.clientWidth)+'px');
  }
  if (bottom) {
    check(sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 1, '正文未能滚到底');
  }
  for (const bar of [dock,nav]) if (visible(bar)) {
    check(box(bar).top >= limit.bottom - 1 && box(bar).bottom <= innerHeight + 1,bar.id + ' 遮住正文或超出视口');
  }
  const controls = [...root.querySelectorAll('button,a[href],input,textarea,select,summary,[role="button"]')]
    .filter(e=>visible(e) && !e.disabled && getComputedStyle(e).pointerEvents !== 'none');
  const buttons = controls.filter(e=>nav.contains(e));
  check(!sc.querySelector('.rv-study'), '随身页混入桌面自评栏');
  if (active >= 0) {
    check(buttons.map(name).join('') === '今日探索实验室我的', '底栏标签缺失或乱序');
    const selected = buttons.filter(e=>e.matches('[aria-current="page"],[aria-selected="true"]'));
    check(selected.length===1 && buttons[active]===selected[0], '底栏选中状态不符');
    const bar = nav.querySelector('#tabbar');
    if (bar && buttons[active]) {
      const marker=box(bar), target=box(buttons[active]);
      check(Math.abs(marker.left + marker.width/2 - target.left - target.width/2) <= 2,'底栏选中底和当前页面错位');
    } else issues.push('底栏未显示选中位置');
    check(buttons.every(e=>Math.abs(box(e).width - box(buttons[0]).width) < 2 && Math.abs(box(e).top-box(buttons[0]).top) < 2), '底栏非等宽单行');
  }
  // 跨行的词条和链接存在多个实际命中矩形。逐行取命中点，避免把两行之间的正文算成热区。
  const areas=controls.flatMap(e=>[...e.getClientRects()].filter(r=>r.width>1 && r.height>1).map(b=>({e,b})));
  for (const area of areas) {
    const {e,b}=area;
    const bounds = sc.contains(e) ? limit : {top:0,bottom:innerHeight};
    if (b.bottom < bounds.top || b.top > bounds.bottom) continue;
    const x = b.left+b.width/2, y = b.top+b.height/2;
    if (y < bounds.top+1 || y > bounds.bottom-1) continue;
    const hit = document.elementFromPoint(x,y);
    if (x > 0 && x < innerWidth && !(e===hit || e.contains(hit))) {
      issues.push(name(e)+' 中心命中 '+(hit ? name(hit) : '空白'));
    }
    if (b.width < 47.5 || b.height < 47.5) targets.push([name(e),Math.round(b.width),Math.round(b.height)]);
    for (const region of areas) {
      if (area===region) break;
      const {e:other,b:z}=region;
      if (e.contains(other) || other.contains(e)) continue;
      // 头尾与滚动区的整体相交由上下边界检查。滚动裁掉的课次行不会盖住底栏。
      if (sc.contains(e)!==sc.contains(other)) continue;
      if (Math.min(b.right,z.right)-Math.max(b.left,z.left)>2 && Math.min(b.bottom,z.bottom)-Math.max(b.top,z.top)>2) {
        issues.push(name(e)+' 与 '+name(other)+' 相交');
      }
    }
  }
  // 查文字本身而非只查父层 scrollWidth，捕捉 overflow:hidden 藏掉的控件文字。
  let last = null;
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) {
    const node = walk.currentNode, e = node.parentElement;
    if (!node.data.trim() || !e || folded(e) || e.matches('details:not([open])') || e.closest('script,style,svg,[hidden],.sr-only,[aria-hidden="true"]')) continue;
    if (getComputedStyle(e).visibility==='hidden') continue;
    let local = false;
    for (let a=e; a && a!==sc && a!==root; a=a.parentElement) {
      const css=getComputedStyle(a);
      if ((a.offsetWidth <= 2 && css.position==='absolute') || css.overflowX==='scroll' ||
        (css.textOverflow==='ellipsis' && css.overflowX==='hidden' && a.closest('#head,#dock')) ||
        (css.overflowX==='auto' && a.scrollWidth > a.clientWidth)) {local=true;break;}
    }
    if (local) continue;
    const r = document.createRange();
    r.selectNodeContents(node);
    for (const line of r.getClientRects()) {
      if (line.width < 1 || line.height < 1) continue;
      if (line.left < -1.5 || line.right > innerWidth + 1.5) clips.push([node.data.trim().slice(0,15),Math.round(line.left),Math.round(line.right)]);
      if (sc.contains(e) && (!last || line.bottom > last.bottom)) last = {text:node.data.trim().slice(0,15),top:line.top,bottom:line.bottom};
    }
  }
  check(!clips.length,'横向截字 '+JSON.stringify(clips.slice(0,3)));
  if (bottom) check(last && last.bottom <= limit.bottom+1 && last.top >= limit.top-1, '末行未完整露出 '+JSON.stringify(last));
  return {issues, widths, targets, last:bottom ? last : null, top:sc.scrollTop, available:sc.clientHeight, total:sc.scrollHeight};
}

/** 取首尾两处样本，保留初始位置。成功记录与截图同号，失败不阻断其他布局。 */
async function frame(p, row, label, active=-1) {
  await settle(p);
  const state = {label, shot:row.id+'-'+label+'.png'};
  row.states.push(state);
  const scroll = y => p.locator('#scroll').evaluate((e,n)=>e.scrollTo({top:n===null ? e.scrollHeight : n,behavior:'instant'}),y);
  state.initial = await p.evaluate(inspect,{active,bottom:false});
  await p.screenshot({path:path.join(dir,state.shot)});
  await scroll(null);
  await settle(p);
  state.end = await p.evaluate(inspect,{active,bottom:true});
  if (state.end.issues.length || label==='reader' || label==='today') {
    state.endShot=row.id+'-'+label+'-end.png';
    await p.screenshot({path:path.join(dir,state.endShot)});
  }
  row.failures.push(...[...new Set([...state.initial.issues,...state.end.issues])].map(m=>label+' '+m));
  await scroll(state.initial.top);
}

/** 改变 Chromium 移动文字调整系数，保留 CSS 视口。确认底栏的实测字号，避免只改根字号而正文未放大。 */
async function scaleText(p,row) {
  const size=()=>tab(p,0).evaluate(e=>parseFloat(getComputedStyle(e).fontSize));
  const before=await size();
  await p.addStyleTag({content:'html,body,body *{-webkit-text-size-adjust:'+row.scale+'%!important;text-size-adjust:'+row.scale+'%!important}'});
  const after=await size();
  row.font={before,after};
  assert.ok(Math.abs(after/before-row.scale/100)<0.02,'文字缩放未生效');
}

async function enter(p,i) {
  await tab(p,i).tap();
  const route=['today','library','labs','more'][i];
  await p.locator('#scroll[aria-busy="false"] > [data-page="'+route+'"]').waitFor();
  const marker=['.ra-lag','#find','[data-do="lab|travel"]','[data-do="mine|sync"]'][i];
  await p.locator(marker).first().waitFor();
  if(i===2) await p.getByText('直线运动的帧龄预算',{exact:true}).first().waitFor();
  if(i===3) await p.getByText('进度与同步',{exact:true}).first().waitFor();
  await settle(p);
}

async function layout(p,row) {
  if(row.scale) await scaleText(p,row);
  if(row.colorScheme==='dark') {
    row.background=await p.evaluate(()=>['#surface','body','html'].map(sel=>getComputedStyle(document.querySelector(sel)).backgroundColor));
    assert.ok(row.background.some(s=>/^rgb\(\d{1,2}, \d{1,2}, \d{1,2}\)$/.test(s)),'系统深色未切换');
  }
  if(row.reducedMotion==='reduce') await p.evaluate(()=>{
    window.moving=[];
    const track=e=>{
      for(const a of e.target.getAnimations()) {
        if (a.effect.getComputedTiming().duration > 50 && a.effect.getKeyframes().some(f=>f.transform || f.translate || f.rotate)) {
          window.moving.push(e.animationName || e.propertyName || e.target.tagName);
        }
      }
    };
    document.addEventListener('animationstart',track,true);
    document.addEventListener('transitionrun',track,true);
  });
  await frame(p,row,'today',0);
  await p.locator('.ra-presets [data-val="19"]').first().tap();
  await p.getByText('看这组推导',{exact:false}).first().waitFor();
  assert.match(await p.locator('.ra-lag').first().innerText(),/1\.0008°/);
  assert.match(await p.locator('.ra-verdict').first().innerText(),/超限/);
  for (const [i,label] of [[1,'browse'],[2,'labs'],[3,'mine']]) {
    await enter(p,i);
    await frame(p,row,label,i);
  }
  await enter(p,0);
  await p.getByText('看这组推导',{exact:false}).first().tap();
  // 新版连续读本只保留一排翻页键。短测从文章末尾进入，不能再借用旧版底栏定位。
  await p.locator(sections+' > .rc-body').first().waitFor();
  const quiz=readerButton(p,'.reader','quiz');
  await quiz.waitFor();
  await readerButton(p,'#dock','next').waitFor();
  await readerButton(p,'#dock','toc').waitFor();
  await readerButton(p,'#dock','prev').waitFor();
  await p.locator('#head .crumb > b').first().waitFor();
  const count=await p.locator(sections).count();
  assert.ok(count>1 && count===await p.locator(sections+' > h2').count(),'读本未连续挂载各节标题');
  assert.equal(await p.locator('#nav:visible').count(),0,'正文仍有四栏导航');
  row.sections=count;
  await frame(p,row,'reader');
  await settle(p);
  await quiz.tap();
  const answer=p.locator('#scroll .rq-input input').first();
  await answer.waitFor();
  await frame(p,row,'quiz');
  if (row.id==='dark' || row.id==='small') {
    row.keyboard=[];
    await keyboard(p,row,answer,'18');
  }
  if (row.reducedMotion==='reduce') {
    row.motion=await p.evaluate(()=>window.moving);
    if (row.motion.length) row.failures.push('减少动效仍有位移 '+row.motion.join(','));
  }
}

/** 按 MainActivity 的拼接方式复用 WebView 下拉准入逻辑，坐标为相对于宽度的比例。 */
function pullScript(x,y,width) {
  const java=fs.readFileSync(path.join(__dirname,'android/src/io/github/riververse/reader/MainActivity.java'),'utf8');
  const base=java.match(/private static final String CAN_REFRESH\s*=\s*((?:"(?:[^"\\]|\\.)*"\s*\+?\s*)+);/);
  const hit=java.match(/String hit\s*=\s*([\s\S]+?);\s*evaluateJavascript\(CAN_REFRESH/);
  assert.ok(base && hit,'未找到安卓下拉检查入口');
  const literals=s=>s.match(/"(?:[^"\\]|\\.)*"/g).map(v=>JSON.parse(v)).join('');
  const expr=hit[1].replace('(downX / getWidth())',JSON.stringify(String(x/width)))
    .replace('(downY / getWidth())',JSON.stringify(String(y/width)));
  assert.ok(!expr.includes('getWidth') && expr.includes('elementFromPoint'),'下拉脚本坐标表达式发生变化');
  return literals(base[1])+'&&'+literals(expr);
}

/** 横向拖动时间轴，向浏览器发送真实的触摸序列；只检查网页可观测的导航与读数。 */
async function drag(p,row) {
  const slider=p.locator('.ra-drag').first();
  await slider.scrollIntoViewIfNeeded();
  const b=await slider.boundingBox(), cdp=await p.context().newCDPSession(p);
  const start=p.url(), before=await slider.inputValue();
  const canRefresh=await p.evaluate(pullScript(b.x+b.width*0.78,b.y+b.height/2,row.width));
  const send=(type,x)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:x===null ? [] : [{x:b.x+b.width*x, y:b.y+b.height/2}]});
  try {
    await send('touchStart',0.78);
    for(const x of [0.7,0.6,0.5,0.36,0.28]) await send('touchMove',x);
    await send('touchEnd',null);
  } finally {await cdp.detach();}
  await settle(p);
  row.slide={before,after:await slider.inputValue(),sameUrl:p.url()===start,canRefresh};
  if (!row.slide.sameUrl || row.slide.before===row.slide.after || canRefresh!==false) row.failures.push('横向拖动未改值、跳页或误准入刷新');
}

/** 模拟 Android 缩短 WebView 可用高度时的键盘挤压。真机输入法与系统手势另测。 */
async function keyboard(p,row,input,value) {
  await input.tap();
  await p.setViewportSize({width:row.width,height:380});
  await input.fill(value);
  await settle(p);
  const hit=await input.evaluate(e=>{
    const b=e.getBoundingClientRect(),x=b.left+b.width/2, y=b.top+b.height/2;
    const area=e.closest('#sheetBody,#scroll').getBoundingClientRect();
    return {focus:document.activeElement===e,hit:document.elementFromPoint(x,y)===e,top:b.top,bottom:b.bottom,
      available:[area.top,area.bottom],navHidden:!document.querySelector('#nav').offsetHeight};
  });
  row.keyboard.push(hit);
  await p.screenshot({path:path.join(dir,row.id+'-keyboard-'+row.keyboard.length+'.png')});
  if(!hit.focus || !hit.hit || hit.top<hit.available[0]-1 || hit.bottom>hit.available[1]+1 || !hit.navHidden)
    row.failures.push('键盘挤压后输入框被遮挡或无关底栏未收起 '+JSON.stringify(hit));
  if (await p.locator('#dock .rq-action,#dock .btn.primary').count() && await input.evaluate(e=>!!e.closest('.rq-input'))) {
    const submit=p.locator('#dock .btn.primary').first();
    hit.submit=await submit.evaluate(e=>{
      const r=e.getBoundingClientRect();
      return r.top>=0 && r.bottom<=innerHeight && e.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
    });
    if(!hit.submit) row.failures.push('键盘挤压后提交按钮无法命中');
  }
  await input.blur();
  await p.setViewportSize({width:row.width,height:row.height});
  await settle(p);
  assert.equal(await input.inputValue(),value,'收键盘后输入丢失');
}

async function interaction(p,row) {
  row.keyboard=[];
  await drag(p,row);
  const taps=await Promise.all(tabs.map((_,i)=>tab(p,i).boundingBox()));
  for (const i of [1,2,3,3,3,1]) {
    const r=taps[i];
    await p.touchscreen.tap(r.x+r.width/2,r.y+r.height/2);
  }
  const search=p.locator('#scroll input').first();
  await search.waitFor();
  await frame(p,row,'rapid',1);
  await keyboard(p,row,search,'FFT');
  await enter(p,2);
  await p.getByText('直线运动的帧龄预算',{exact:true}).first().tap();
  const period=p.locator('input[data-param="period"]');
  await period.waitFor();
  await keyboard(p,row,period,'80');
  await p.locator('button[data-mode="direct"]').tap();
  await p.setViewportSize({width:740,height:360});
  await frame(p,row,'rotate');
  // 无头浏览器可同时把多个标签页报告为可见。显式模拟可见性事件，不把它算作真机进程回收。
  await p.evaluate(()=>{
    Object.defineProperty(document,'hidden',{configurable:true,value:true});
    Object.defineProperty(document,'visibilityState',{configurable:true,value:'hidden'});
    document.dispatchEvent(new Event('visibilitychange'));
    window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}));
  });
  await p.setViewportSize({width:row.width,height:row.height});
  await p.evaluate(()=>{
    delete document.hidden;
    delete document.visibilityState;
    window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));
    document.dispatchEvent(new Event('visibilitychange'));
  });
  for (const action of ['foreground','reload']) {
    if(action==='reload') await p.reload();
    await period.waitFor();
    assert.equal(await period.inputValue(),'80',action+' 更新周期丢失');
    assert.equal(await p.locator('button[data-mode="direct"]').getAttribute('aria-pressed'),'true',action+' 模式丢失');
    await frame(p,row,action);
  }
}

/** R06 使用独立空间和正式深链。始终核对 4-2 同一术语所在的语义块。
 * 只检验网页能观测的焦点、可见性和遮挡，不把浏览器焦点报告为系统读屏通过。 */
async function readerAccess(p,row) {
  row.keyboard=[];
  await goto(p,'#read-course-4-2--first-sample');
  const section=p.locator(sections+'[data-section="first-sample"]');
  const term=section.locator('.rc-body .rc-term[data-term="采样周期"]').first();
  const heading=section.locator(':scope > h2');
  const close=p.locator('#sheetHead [data-do="close"]');
  const prefs=readerButton(p,'#head','prefs');
  const ask=readerButton(p,'#head','ask');
  await term.waitFor();
  await p.locator('#scroll[aria-busy="false"]').waitFor();
  await settle(p);
  const title=await heading.innerText();
  assert.match(title,/从首个新样本开始计时/);
  assert.match(await p.locator('#head .crumb b').innerText(),/从首个新样本开始计时/);
  assert.ok(await heading.evaluate(e=>{
    const h=e.getBoundingClientRect(),v=e.closest('#scroll').getBoundingClientRect();
    return h.top>=v.top-1 && h.bottom<=v.bottom+1;
  }),'深链标题不在可阅读区域内');
  const shot=async(label,data)=>{
    const file=row.id+'-'+label+'.png';
    await p.screenshot({path:path.join(dir,file)});
    row.states.push({label,shot:file,...data});
  };
  // 每次正式点击前等待控件就绪。打开后在被遮挡的主导航和正文坐标各试一次命中测试。
  async function sheet(label) {
    await close.waitFor();
    await settle(p);
    const panel=await p.evaluate(()=>{
      const surface=document.querySelector('#surface'), dlg=document.querySelector('#panel');
      const sheet=document.querySelector('#sheetBody'),button=document.querySelector('#sheetHead [data-do="close"]');
      const r=button.getBoundingClientRect(), outer=dlg.getBoundingClientRect();
      const blocked=[[innerWidth/2,innerHeight/2],[innerWidth/2,innerHeight-28]]
        .every(([x,y])=>!surface.contains(document.elementFromPoint(x,y)));
      return {modal:dlg.getAttribute('aria-modal')==='true',inert:surface.inert,blocked,
        inside:outer.top>=-1 && outer.bottom<=innerHeight+1 && outer.right<=innerWidth+1 && outer.left>=-1,
        focus:dlg.contains(document.activeElement),overflow:sheet.scrollWidth-sheet.clientWidth,
        canClose:button.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))};
    });
    await shot(label,{panel});
    if(!panel.modal || !panel.inert || !panel.blocked || !panel.inside || !panel.focus || !panel.canClose || panel.overflow>1)
      row.failures.push(label+' 弹层有遮挡、焦点或越界问题 '+JSON.stringify(panel));
  }
  async function dismiss(trigger,label) {
    await close.tap();
    await p.locator('#overlay').waitFor({state:'hidden'});
    await settle(p);
    if (!await trigger.evaluate(e=>document.activeElement===e)) row.failures.push(label+' 关闭后未恢复触发控件焦点');
  }
  let original;
  async function position(label) {
    await settle(p);
    const marker=await term.evaluate(e=>{
      const sc=e.closest('#scroll').getBoundingClientRect(),r=e.getBoundingClientRect();
      const block=e.closest('[data-block-id]'),css=getComputedStyle(e.closest('p')||block);
      return {section:e.closest('[data-section]').dataset.section,block:block?.dataset.blockId,
        active:e.closest('[data-section]').getAttribute('aria-current'),dark:document.documentElement.classList.contains('dark'),
        px:parseFloat(css.fontSize),spacing:parseFloat(css.lineHeight)/parseFloat(css.fontSize),
        top:r.top-sc.top,bottom:r.bottom-sc.top,height:sc.height,width:innerWidth,
        hit:e.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)),
        overflow:document.querySelector('#scroll').scrollWidth-document.querySelector('#scroll').clientWidth};
    });
    original ||= marker;
    await shot(label,{marker});
    if (!marker.block || marker.block!==original.block || marker.active!=='step' || marker.top< -1 ||
        marker.bottom>marker.height+1 || !marker.hit || marker.overflow>1)
      row.failures.push(label+' 原词条变化、被遮挡或越界 '+JSON.stringify(marker));
    return marker;
  }
  // 将用户主动阅读的段落移到滚动区顶部。后续验证不再主动滚动正文或写断点。
  await term.evaluate(e=>e.closest('[data-block-id]').scrollIntoView({behavior:'instant',block:'start'}));
  await position('word');
  await term.tap();
  await sheet('glossary');
  await dismiss(term,'术语');
  const afterClose=await position('returnWord');
  if(Math.abs(afterClose.top-original.top)>3) row.failures.push('关闭词条时正文位置跳变');
  await prefs.tap();
  await sheet('settings');
  for(const key of ['theme|2','size|3','line|2']) {
    const item=p.locator('#sheetBody [data-do="mine|'+key+'"]');
    await item.tap();
    assert.equal(await item.getAttribute('aria-pressed'),'true','阅读设置未选中 '+key);
  }
  await dismiss(prefs,'阅读设置');
  const changed=await position('scaled');
  if (!changed.dark || Math.abs(changed.px-23)>0.1 || Math.abs(changed.spacing-2.1)>0.03)
    row.failures.push('正文未使用夜间、23px 和宽松行距');
  for (const [label,width,height] of [['wide',740,360],['narrow',360,410],['portrait',390,844]]) {
    await p.setViewportSize({width,height});
    await position(label);
  }
  await ask.tap();
  const input=p.locator('#sheetBody #question');
  await input.waitFor();
  await sheet('question');
  await keyboard(p,row,input,'第 4 次更新为何只经过 3 个间隔？');
  await dismiss(ask,'随文提问');
  await position('afterKeyboard');
  const toc=readerButton(p,'#dock','toc');
  await toc.tap();
  await sheet('contents');
  await dismiss(toc,'目录');
  await position('afterContents');
}

async function run(browser,opts) {
  const {id,scale,...options}=opts;
  const {context,page:p,missing,errors,blocked}=await session(browser,options);
  const row={...opts,states:[],failures:[],missing,errors,blocked};
  try {
    if (id==='R06') await readerAccess(p,row);
    else {
      await goto(p);
      await p.locator('#nav').waitFor();
      await p.locator('.ra-lag').first().waitFor();
      await settle(p);
      if (id==='interaction') await interaction(p,row);
      else await layout(p,row);
    }
  } catch(e) {
    row.failures.push(e.message.split('\n').slice(0,5).join(' '));
    await p.screenshot({path:path.join(dir,id+'-failed.png'),timeout:3000}).catch(()=>{});
  } finally {await context.close();}
  if(errors.length || missing.length) row.failures.push(...errors,...missing);
  return row;
}

// 保存本次诊断用到的版本。若同步脚本在测试中改写了页面，需要重新运行，避免两版结果混合。
function versions() {
  const files=fs.readdirSync(root).filter(name=>/^(?:pocket(?:-.*)?|river-.*|reader-.*|resume.*|study)\.(?:css|js|html)$/.test(name));
  return Object.fromEntries(files.map(name=>[name,fs.readFileSync(path.join(root,name))]));
}

/** 与本轮结果同时生成中文索引。原始坐标、触控尺寸和失败截图保留在 JSON 及同名文件。 */
function writeSummary(report) {
  const titles={small:'小屏',landscape:'横屏',split:'分屏',zoom130:'文字 130%',zoom150:'文字 150%',
    dark:'深色',reduce:'减少动态效果',interaction:'连续触摸和恢复',R06:'R06 连续阅读'};
  const pages={today:'今日',browse:'探索',labs:'实验室',mine:'我的',reader:'读本',quiz:'短测',
    rapid:'连续点按',rotate:'横屏实验',foreground:'回到前台',reload:'重载页面',
    word:'原句',glossary:'词条解释',returnWord:'回到原句',settings:'阅读设置',scaled:'夜读大字',wide:'转横屏',
    narrow:'分屏',portrait:'转竖屏',question:'随文提问',afterKeyboard:'收键盘',contents:'目录',afterContents:'返回正文'};
  const lines=['# 随身版极端布局回归','',
    '在项目根目录运行 ' + '\x60node test-pocket-edge.cjs\x60' + '，使用 '+report.source+' 的随身入口，浏览器为 Chromium '+report.chromium+'。',
    '',report.note,'',
    '本轮采集 '+report.summary.states+' 个页面状态、'+report.summary.keyboards+' 次输入。自动检查发现 '+report.summary.failures+' 项异常。检查滚动区首尾、末行、横向边界、导航位置和可见控件中心命中。小于 48 CSS 像素的控件尺寸另存为观察项，详见[原始结果](./results.json)。','',
    '| 场景 | 网页视口 | 截图 | 自动检查 |','|---|---|---|---|'];
  for (const r of report.cases) {
    const links=r.states.flatMap(s=>['['+pages[s.label]+'](./'+s.shot+')',
      ...(s.endShot?['[末行](./'+s.endShot+')']:[])]);
    for (const [i] of (r.keyboard||[]).entries()) links.push('[键盘](./'+r.id+'-keyboard-'+(i+1)+'.png)');
    lines.push('| '+titles[r.id]+' | '+r.width+' × '+r.height+' | '+links.join(' · ')+' | '+(r.failures.length?r.failures.length+' 项异常':'通过')+' |');
  }
  if(report.changed.length) lines.push('','运行中改变的资源包括 '+report.changed.join('、')+'，需要用同一版本复测。');
  for(const r of report.cases) if(r.failures.length) lines.push('','## '+titles[r.id]+'异常','',...r.failures.map(x=>'- '+x));
  fs.writeFileSync(path.join(dir,'验收.md'),lines.join('\n')+'\n');
}

(async()=>{
  const args=process.argv.slice(2);
  const selected=cases.filter(x=>!args.length || args.includes(x.id));
  assert.ok(selected.length && args.every(a=>selected.some(s=>s.id===a)),'未知场景');
  const file=path.join(dir,args.length ? 'partial.json' : 'results.json');
  const report={source:source?'首页':'start', note:'离线 Chromium 移动视口。文字模拟 text-size-adjust，软键盘缩短视口至 380，前后台模拟 visibilitychange、pagehide 与 pageshow。未实测原生键盘、导航栏、TalkBack、进程回收和系统刷新手势。', cases:[]};
  fs.mkdirSync(dir,{recursive:true});
  const before=versions();
  const browser=await launch();
  report.chromium=browser.version();
  try {
    for (const opts of selected) {
      const result=await run(browser,opts);
      report.cases.push(result);
      fs.writeFileSync(file,JSON.stringify(report,null,2)+'\n');
      console.log(opts.id,result.states.length,result.failures.length ? result.failures : '通过');
      if (result.failures.length) process.exitCode=1;
    }
  } finally {await browser.close();}
  const after=versions();
  report.changed=Object.keys({...before,...after}).filter(k=>!before[k] || !after[k] || !before[k].equals(after[k]));
  report.summary={
    states:report.cases.reduce((count,row)=>count+row.states.length,0),
    failures:report.cases.reduce((count,row)=>count+row.failures.length,0),
    keyboards:report.cases.reduce((count,row)=>count+(row.keyboard?.length||0),0),
    tabs:report.cases.flatMap(row=>row.states.filter(s=>['today','browse','mine','labs'].includes(s.label))).length
  };
  if (report.changed.length) console.warn('运行中资源有变化，请核对后复测',report.changed);
  fs.writeFileSync(file,JSON.stringify(report,null,2)+'\n');
  if (!args.length) writeSummary(report);
})().catch(e=>{console.error(e);process.exitCode=1;});

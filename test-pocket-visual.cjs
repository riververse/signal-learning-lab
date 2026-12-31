/* 隔离验收手机正式入口。用同一套数据重放四页和关键交互，保留 PNG、布局与操作证据。
 * node test-pocket-visual.cjs [--record] [--mode=home|reading|labs|night]
 * 报告可由外部对照目录读取，测试本身不引用样稿代码、数据或截图。 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {launch,session,goto,evidence,source} = require('./test-pocket-tools.cjs');
const record = process.argv.includes('--record');
const movie = record ? require('./test-pocket-replay.cjs').replay() : null;
const mode = process.argv.find(arg=>arg.startsWith('--mode='))?.slice(7);
const out = path.join(evidence,source?'source':'bundle');
const result = {source:source?'首页开发预览':'start/pocket.html 正式网页资源', results:[], errors:[], extra:[]};
const sizes = [[360,740],[360,800],[390,844],[412,915]];
const tabs = ['today','explore','labs','mine'];
const cssAction = key => '[data-do="'+key+'"]';
const plain = value => value.replace(/\s+/g,'');
const dayOne = Date.parse('2026-12-21T20:30:00+08:00');
const dayTwo = dayOne+86400000;

/** 在浏览器内采样。先判可见性，再查中心与两侧的实际命中，避免只测边界漏掉透明遮挡。 */
function measure() {
  const visible = e=>e && e.getClientRects().length && getComputedStyle(e).visibility!=='hidden';
  const dims = {}, main = document.querySelector('#scroll');
  const box = e=>{
    const {x,y,width,height} = e.getBoundingClientRect();
    return [x,y,width,height].map(Math.round);
  };
  for(const id of ['head','scroll','dock','nav','panel']) {
    const el=document.getElementById(id);
    if(visible(el)&&el.offsetHeight)dims[id]=box(el);
  }
  const details={};
  for(const [key,selector] of Object.entries({title:'h1.big',gauge:'.ra-instrument',primary:'#pk-open',search:'#find',
    quick:'#quickGraph',progress:'.myHeader',action:'#dock .primary',heading:'#panelTitle',field:'.river-quiz input'})) {
    const el=document.querySelector(selector);
    if(visible(el))details[key]=box(el);
  }
  const hit=el=>{
    const {x,y,width:w,height:h}=el.getBoundingClientRect();
    if(x<-.5||y<-.5||x+w>innerWidth+.5||y+h>innerHeight+.5||w<1||h<1)return false;
    return [.2,.5,.8].every(rx=>el.contains(document.elementFromPoint(x+w*rx,y+h/2)));
  };
  const selector=dims.panel?'#sheetHead button':'#head button,#dock button,#nav button';
  const controls=[...document.querySelectorAll(selector)].filter(visible);
  const blocked=controls.filter(el=>!hit(el)).map(el=>el.getAttribute('aria-label')||el.innerText||el.dataset.do);
  const title=document.querySelector('h1.big');
  let lines;
  if(title) {
    const r=document.createRange(); r.selectNodeContents(title);
    lines=new Set([...r.getClientRects()].filter(b=>b.width).map(b=>Math.round(b.y))).size;
  }
  const widths=[document.documentElement,main,document.querySelector('#sheetBody')].filter(visible);
  return {dims,details,lines,controls:controls.length,blocked,
    overflow:Math.max(...widths.map(e=>e.scrollWidth-e.clientWidth)),
    background:getComputedStyle(document.body).backgroundColor,color:getComputedStyle(main).color,
    selected:document.querySelector('#nav [aria-current=page]')?.innerText.trim()};
}

/** 每组新开上下文。只有本组中的用户操作能够影响后续页面。 */
async function run(browser,group,width=390,height=844){
  const {page:p,context,errors,blocked,missing}=await session(browser,{width,height});
  p.setDefaultTimeout(18000);
  const filming=movie&&group!=='home';
  const delay=ms=>p.waitForTimeout(ms);
  const pause=ms=>delay(filming?ms:Math.min(ms,320));
  const cue=(title,detail)=>{if(filming)movie.cue(title,detail)};
  const el=s=>p.locator(s).first();
  const tap=async s=>{await el(s).tap();await delay(120)};
  const hit=k=>tap(cssAction(k));
  const tab=async i=>{await p.locator('#nav button').nth(i).tap();await delay(250)};
  const back=()=>tap('#head [data-do="back"],#head [data-reader="back"],#head button[aria-label*="返回"]');
  const systemBack=async()=>{await p.evaluate(()=>window.RiverMobile.back());await delay(300)};
  const next=async()=>{await tap('[data-rf-next]');await pause(510)};
  const quizField='.river-quiz [data-field="0"]';
  const values=async(selector='body')=>plain(await el(selector).innerText());
  async function see(...texts){
    await p.waitForFunction(expected=>{
      const content=document.body.innerText.replace(/\s+/g,'');
      return expected.every(t=>content.includes(t));
    },texts.map(plain),{timeout:18000}).catch(async()=>{
      throw Error('没有看到 '+texts.join('、')+'。当前可见内容 '+(await values()).slice(0,350));
    });
  }
  async function shot(label,...texts){
    await see(...texts);
    await p.evaluate(()=>document.fonts.ready);
    await delay(500);
    const state=await p.evaluate(measure);
    const file=width+'x'+height+'-'+label;
    const list=/^(?:0[1-9]|1[0-9]|2[0-5])-/.test(label)?result.results:result.extra;
    list.push({file,...state});
    await p.screenshot({path:path.join(out,file+'.png')});
    if(state.blocked.length||state.overflow>1||!state.controls)
      result.errors.push({file,issue:'固定操作命中或页面宽度异常',blocked:state.blocked,overflow:state.overflow});
    if(state.details.gauge&&state.lines!==2)result.errors.push({file,issue:'首课标题应为两行',lines:state.lines});
    if(filming)await delay(620);
    return state;
  }
  try{
    await p.clock.setFixedTime(dayOne);
    await goto(p);
    await see('0.9936°','开始阅读');
    assert.doesNotMatch(await values('#scroll'),/我看懂了再练一次|记疑问记实践每日规划/,'桌面自评栏误入手机首屏');
    if(filming){await movie.attach(p);await pause(550)}
    if(group==='home'){
      for(let i=0;i<4;i++){
        if(i)await tab(i);
        const state=await shot('0'+(i+1)+'-'+tabs[i],['0.9936°','从采样到工程验收','np.diff','学习记录'][i]);
        assert.equal(state.selected,['今日','探索','实验室','我的'][i]);
      }
    }else if(group==='reading'){
      cue('先看今日的判断依据','排队 18 μs，通信 120 μs。帧龄 138 μs，角度滞后 0.9936°。');
      await pause(1400);
      await hit('whyToday');await shot('05-reason','今天为什么学这个');await hit('close');
      await delay(220);await hit('duration');await shot('06-time','45分钟');await hit('close');
      await pause(550);
      cue('再多等 1 微秒','点 19 μs。滞后达到 1.0008°，越过固定上限 0.0008°。');
      await tap('[data-val="19"]');
      await shot('07-limit','1.0008°','0.0008°','139μs','看这组推导');
      cue('用同一组参数读推导','进入正文，检查排队 19 μs、帧龄 139 μs 和刚才的角度。');
      await tap('#pk-open');await shot('08-reader','19μs','139μs','1.0008°');
      cue('增加标定残差再作答','残差上界变为 0.01°。仍填 18，先看输入框旁边的提示。');
      await p.locator('#dock button').filter({hasText:/随堂测|短测|随堂练/}).first().tap();
      await see('0.01°');await pause(850);
      await el(quizField).fill('18');await pause(500);await tap('[data-rq="submit"]');
      await el('.river-quiz [role=alert]').waitFor({state:'visible'});
      await shot('09-hint','标定');
      assert.equal(await el(quizField).inputValue(),'18');
      cue('修改答案并检查记录','改填 17 μs。看过提示后完成的题，仍需换条件独立作答。');
      await el(quizField).fill('17');await pause(540);await tap('[data-rq="submit"]');
      await shot('10-guided','引导','现在再练');
      cue('换一道条件不同的题','现在再练。残差上界增加到 0.04°，新一题不沿用上一题的答案。');
      await tap('[data-rq="next"]');await shot('11-retest','0.04°');
      assert.equal(await el(quizField).inputValue(),'');
      cue('保留未交卷的数字','输入 13，暂时退出短测。通过网页返回处理器模拟系统返回。');
      await el(quizField).fill('13');await pause(900);
      await systemBack();await pause(630);
      if(!await el('#pk-open').isVisible())await systemBack();
      await see('继续答题');await pause(850);
      cue('从今日继续答题','重新打开，核对条件仍为 0.04°，草稿仍为 13。');
      await tap('#pk-open');await see('0.04°');
      assert.equal(await el(quizField).inputValue(),'13');
      await shot('26-continue','0.04°');
      cue('安排复练并检查掌握记录','保留待练状态，查看数学与工程判断各自的证据。');
      await tap('[data-rq="later"]');await pause(600);
      if(!await el('#nav').isVisible())await systemBack();
      await tab(3);await hit('mine|records');await shot('12-records','掌握详情');
      cue('模拟次日重开','只推进浏览器日期。重新进入今日，检查复练是否仍优先。');
      await p.clock.setFixedTime(dayTwo);await goto(p,'#today');await p.reload();
      await shot('27-review','开始复练');
      assert.equal(await el('#scroll [data-article]').getAttribute('data-article'),'course-1-1');
    }else if(group==='labs'){
      cue('切换导航与展开课程周','全新合成场景。进入探索，展开第 4 周并检查第 2 课入口。');
      await tab(1);await hit('fold|3');
      await el('[data-do="read|course-4-2"]').waitFor({state:'visible'});await pause(1150);
      await el('#scroll').evaluate(e=>{e.scrollTop=0});await pause(500);
      await hit('facet|1');await shot('13-software','软件方法');
      cue('按函数别名查找','输入 FFT，查看分组和函数入口。');
      await p.fill('#find','FFT');await see('np.fft.rfft');
      // 正式入口编辑时收起导航。结束输入后与无键盘的参考视口比较，并继续切页。
      await el('#find').blur();await shot('14-search','np.fft.rfft');
      cue('一个时间戳改变两段间隔','实验室中把第三点推迟 50 μs。前段从 250 增至 300，后段降到 200。');
      await tab(2);await see('np.diff');await pause(900);
      await tap('[data-rd-sample="1"]');await shot('15-diff','300','200','550');
      cue('选中 200 微秒的间隔','从图上反查相邻的两个输入时刻，确认端点和输出同步变化。');
      await hit('py|diff');await pause(660);await tap('[data-rd-index="2"]');
      await shot('16-interval','200μs');
      assert.equal(await p.evaluate(()=>RiverResume.get('lab/diff').index),2);
      await back();await pause(600);
      cue('逐拍推进五点滑动平均','首个新样本记作 0 ms。走到第 5 拍时，经过 4 ms，输出为 200 mm。');
      await hit('lab|filter');await see('120mm');await pause(700);
      for(let i=1;i<=4;i++){await next();assert.equal(await values('[data-rf-mean]'),(120+i*20)+'mm')}
      await shot('17-filter','第5拍','4ms','200mm','超时');
      cue('退回一拍再前进','回到第 4 拍，输出应回到 180 mm。再前进一拍检查重算结果。');
      await tap('[data-rf-prev]');await see('180mm');await pause(810);await next();await see('200mm');
      await back();await pause(530);
      cue('调整更新周期','周期改为 80 μs。异步读取保守计入等待，帧龄上界 130 μs，位置误差 1.3 mm。');
      await hit('lab|travel');await pause(750);
      await tap('[data-period="80"]');await shot('18-travel','130','1.3');
      cue('改为收到就用','相同输入下，去掉保持等待，只剩 50 μs，位置误差 0.5 mm。');
      await tap('[data-mode="direct"]');await shot('19-direct','0.5','50');
      await back();await pause(460);
      cue('进入固件回放','沿实验室的综合工程入口查看合成帧与交付判断。');
      await hit('lab|perf');await shot('20-regression','200');
    }else if(group==='night'){
      cue('切换夜间阅读','全新合成场景。在我的页面进入阅读设置，打开夜间主题。');
      await tab(3);await hit('mine|prefs');await pause(900);
      await hit('mine|theme|2');await shot('21-settings','夜间');await hit('mine|done');await pause(600);
      cue('核对四个夜间页面','依次看今日仪表、探索目录、实验室的输入输出和我的学习记录。');
      for(let i=0;i<4;i++){
        await tab(i);
        const state=await shot((22+i)+'-dark-'+tabs[i],['0.9936°','从采样到工程验收','np.diff','学习记录'][i]);
        assert.equal(state.selected,['今日','探索','实验室','我的'][i]);
        assert.ok(Number(state.color.match(/\d+/)[0])>160,'夜间正文颜色未切换');
      }
      cue('检查夜间输入框','回到帧龄预算，在输入框中设为 80 μs。核对单位、读数和超限提示。');
      await tab(2);await hit('lab|travel');
      const period=el('[data-param="period"]');
      await period.fill('80');await period.blur();
      await see('1.3','130');await period.focus();await shot('28-dark-input','1.3','130');
    }
  }catch(error){
    const tag=width+'x'+height+'-error-'+group;
    await p.screenshot({path:path.join(out,tag+'.png')}).catch(()=>{});
    result.errors.push({file:tag,issue:error.message.slice(0,960)});
    console.error(tag,error.message.slice(0,550));
  }finally{
    if(filming)await movie.detach();
    await context.close();
    if(errors.length||blocked.length||missing.length)result.errors.push({group,width,height,errors,blocked,missing});
    console.log(group,width+' × '+height,result.results.length+' 个状态，'+result.errors.length+' 个异常');
  }
}
async function main(){
  if(mode&&!['home','reading','labs','night'].includes(mode))throw Error('无效的场景组');
  fs.mkdirSync(out,{recursive:true});
  const browser=await launch();
  result.browser=browser.version();
  try{
    if(!mode||mode==='home')for(const [w,h] of sizes)await run(browser,'home',w,h);
    for(const group of ['reading','labs','night'])if(!mode||mode===group)await run(browser,group);
    if(!mode&&result.results.length!==37)result.errors.push({issue:'应覆盖 37 组参考状态'});
    if(movie&&!result.errors.length)result.movie=movie.write(path.join(out,(mode||'pocket')+'-replay.html'));
    fs.writeFileSync(path.join(out,(mode||'visual')+'.json'),JSON.stringify(result,null,2));
    if(result.errors.length){console.error(result.errors);process.exitCode=1}
  }finally{await browser.close()}
}
main().catch(error=>{console.error(error);process.exitCode=1});

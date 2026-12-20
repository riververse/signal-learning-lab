// 在仓库目录运行 node test-adaptive-engine.cjs，也可传入课程源目录。
// 真实的 72 课题库 + 进程内虚拟浏览器、日期及合成学习轨迹，不读写本机学习记录。
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict');
const base=path.resolve(process.argv[2]||path.join(__dirname,'start'));
const script=name=>new vm.Script(fs.readFileSync(path.join(base,name+'.js'),'utf8'),{filename:name+'.js'});
const catalog={window:{}};
script('course-days').runInNewContext(catalog);
for(let w=1;w<=12;w++)script('adaptive-w'+String(w).padStart(2,'0')).runInNewContext(catalog);
const {RiverCourse,RiverLessons}=catalog.window;
const ids=RiverCourse.flatMap((week,i)=>week.days.map((d,j)=>(i+1)+'-'+(j+1)));
assert.equal(ids.length,72);
assert.equal(Object.keys(RiverLessons).length,72);
const engine=script('adaptive-engine'),key='river.course.adaptive.v1',manual='river.course.days.v2';
const theory='theory',practice='practice';
const clone=data=>JSON.parse(JSON.stringify(data));
let checks=0;
function check(name,fn){fn();console.log('通过',name);checks++}
/** 两个 tab 共用内存中的键值表。固定本地正午，避免跨时区或夏令时改变测试日期。 */
function browser({denyRead=false,denyWrite=false}={}){
  const data=new Map();
  let day='2026-01-01';
  class Clock extends Date{
    constructor(...args){super(...(args.length?args:[day+'T12:00:00']))}
  }
  function tab(){
    const win=new EventTarget(),doc=new EventTarget();
    win.RiverCourse=RiverCourse;win.RiverLessons=RiverLessons;
    win.RiverStudy={load:()=>JSON.parse(data.get('river.study.v1')||'[]')};
    win.localStorage={
      getItem:k=>{if(denyRead)throw Error('不可读');return data.get(k)??null},
      setItem(k,v){if(denyWrite)throw Error('空间已满');data.set(k,v)},
      removeItem:k=>data.delete(k)
    };
    engine.runInNewContext({window:win,document:doc,Date:Clock,Event});
    return Object.assign(win.RiverAdaptive,{doc,storage:()=>win.dispatchEvent(Object.assign(new Event('storage'),{key}))});
  }
  return {tab,data,go:d=>{day=d}};
}
const num=(value,unit)=>({value:String(value),unit}),pick=value=>({value});
// 以下是固定教学样本的手算预期。不能通过调用 variant 获取标准答案来检验判分。
const angle=[num(5400,'°/s'),num(156,'μs')];
const age=[pick('及时'),pick('超限'),num(69,'μs'),pick('允许角度除以每秒转角')];
const volume=[num(56,'mm'),num(3,'ms')];
const filter=[num(4.5,'ms'),pick('只选五点')];
const both=A=>{
  assert(A.grade('1-1',theory,angle).independent);
  assert(A.grade('1-1',practice,age).independent);
};
check('打开与预览不写成绩，旧勾选和板测自报不会自动生成新证据',()=>{
  const b=browser(),A=b.tab();
  const old={[manual]:ids.slice(0,6),'river.mcu-plan.completed.v1':[3],'river.method.week.v1.1':'旧方法',
    'river.flow.projects.v1':{demo:1},'river.study.v1':[{url:'/signal-learning-lab/start/#course-2-1',state:'done',
      proof:{stage:'field',conditions:'教学条件',result:'自报结果'}}]};
  for(const [k,v] of Object.entries(old))b.data.set(k,JSON.stringify(v));
  assert.equal(A.recommend().lessonId,'2-1');
  assert.equal(A.recommend().action,'diagnose');
  assert.equal(A.status('1-2',practice),'待验证');
  assert.equal(A.status('2-1',theory),'待验证');
  assert.equal(b.data.has(key),false);
  A.save('2-1',{prediction:'估计',step:1});
  assert.equal(A.read().evidence.length,0);
  A.clear();
  for(const [k,v] of Object.entries(old))assert.equal(b.data.get(k),JSON.stringify(v));
});
check('能独立定位覆盖的读者直接挑战，但首次遇到一阶模型仍从曲线开始',()=>{
  const A=browser().tab(),B=browser().tab();
  assert(A.grade('2-3',theory,[pick('第 13 帧'),pick('后一次回写已经完成')]).independent);
  assert(A.grade('2-3',practice,[pick('拒收'),pick('交付原帧'),num(1,'ms')]).independent);
  assert.equal(A.suggest('2-3').action,'challenge');
  assert.equal(B.suggest('2-3').action,'diagnose');
  assert.equal(A.suggest('9-1').depth,'slow');
  assert.match(A.suggest('9-1').reason,/曲线/);
  assert.equal(A.suggest('9-1').action,'diagnose');
});
check('同一课两名读者有不同建议，滤波响应预算判错只补应用，换题后允许推进',()=>{
  const b=browser(),A=b.tab(),B=browser().tab();
  assert(A.grade('4-2',theory,volume).independent);
  const wrong=A.grade('4-2',practice,[num(4.5,'ms'),pick('两者均满足')]);
  assert.equal(wrong.wrong,1);assert.match(wrong.message,/可用窗口/);
  const rec=b.tab().recommend();
  assert.equal(rec.track,practice);assert.equal(rec.action,'repair');
  assert.equal(A.status('4-2',theory),'独立通过');
  assert.equal(A.status('4-2',practice),'待验证');
  assert.equal(B.suggest('4-2').action,'diagnose');
  A.assist('4-2',practice);
  assert(!A.grade('4-2',practice,filter).independent);
  assert(!b.tab().grade('4-2',practice,filter).independent);
  assert.equal(A.status('4-2',practice),'引导下完成');
  b.go('2026-01-02');
  assert.equal(A.fresh('4-2',practice).n,1);
  assert(A.grade('4-2',practice,[num(9,'ms'),pick('只选九点')]).independent);
  assert.equal(A.status('4-2',practice),'独立通过');
  assert.notEqual(A.recommend().lessonId,'4-2');
  assert.equal(A.suggest('4-2').action,'challenge');
});
check('不因同题刷新、换序或撤回产生第二份证据，当前版本不复用旧题成绩',()=>{
  const b=browser(),A=b.tab();
  both(A);
  assert.equal(A.recommend().lessonId,'1-2');assert.equal(b.data.has(manual),false);
  assert(!b.tab().grade('1-1',practice,age).independent);assert.equal(A.read().evidence.length,2);
  const snap=A.read(),frozen=clone(snap);
  const next=()=>clone(A.decide(snap,'新版',null,'2026-01-01'));
  assert.equal(next().lessonId,'1-1');assert.deepEqual(next(),next());assert.deepEqual(clone(snap),frozen);
  assert.equal(snap.evidence[0].version,A.version);
  for(const e of snap.evidence)assert.equal(A.evidenceSource(e),'浏览器模拟');
  A.revoke(snap.evidence[0].id);assert.equal(A.status('1-1',theory),'待验证');
  assert.equal(A.status('1-1',practice),'独立通过');
  assert.equal(A.recommend().lessonId,'1-1');assert(!A.grade('1-1',theory,angle).independent);
});
check('时隔五天保留原参数和草稿。预览、疑问插入和主动方向均可返回',()=>{
  const b=browser(),A=b.tab(),session={step:3,params:{T:0.5},prediction:'较小步长',draft:[num(0.8,'无量纲')]};
  A.save('9-2',session);A.assist('9-2',theory);b.go('2026-01-06');
  const other=b.tab();
  other.suggest('11-1');other.preview('11-1',{depth:'slow'});
  assert.equal(other.recommend().lessonId,'9-2');assert.equal(other.recommend().resumeAt,3);
  assert.equal(other.trial('9-2',theory).assisted,true);
  assert.deepEqual(clone(other.read().sessions['9-2'].draft),session.draft);
  assert.equal(other.read().sessions['9-2'].prediction,session.prediction);
  assert.equal(other.read().sessions['9-2'].params.T,0.5);
  assert.equal(A.read().days.length,1);
  b.data.set('river.study.v1',JSON.stringify([{state:'ask',url:'/signal-learning-lab/start/#course-3-2'}]));
  assert.equal(A.recommend().lessonId,'3-2');assert.equal(A.recommend().blocking,true);
  A.focus('11-1');A.save('11-1',{step:2});assert.equal(A.recommend().lessonId,'11-1');
  A.defer('11-1');assert.equal(A.recommend().lessonId,'3-2');
  A.defer('3-2');assert.equal(other.recommend().lessonId,'9-2');
});
check('按实际学习日第 2 和第 7 天复验。跨越数周无补课，复验失败保留勾选与最佳证据',()=>{
  const b=browser(),A=b.tab(),id='4-2';
  A.grade(id,theory,volume);A.grade(id,practice,filter);
  b.data.set(manual,JSON.stringify([id]));
  const dates=['2026-01-09','2026-01-12','2026-01-26','2026-02-04','2026-02-09','2026-02-13','2026-03-01'];
  for(const [n,d] of dates.entries()){
    b.go(d);A.save('5-2',{step:2});A.save('5-2',{step:3});
    if(n===1||n===6){
      assert.equal(A.recommend().review.lessonId,id);
      A.defer('5-2');const rec=A.recommend();
      assert.equal(rec.action,'review');assert.equal(rec.track,theory);
      A.fresh(id,theory);
      assert.equal(A.recommend().lessonId,id);assert.equal(A.recommend().action,'resume');
      if(n===1){
        A.grade(id,theory,[num(70,'mm'),num(12,'ms')]);
        assert.equal(b.tab().recommend().action,'repair');
        assert.equal(A.status(id,theory),'独立通过');
        assert.equal(JSON.parse(b.data.get(manual))[0],id);
        A.fresh(id,theory);
        assert(A.grade(id,theory,[num(84,'mm'),num(12,'ms')]).independent);
      }else assert(A.grade(id,theory,[num(98,'mm'),num(.75,'ms')]).independent);
      assert.notEqual(A.recommend().action,'review');
      assert.equal(A.status(id,theory),'换条件复验通过');
    }else{
      A.defer('5-2');assert.notEqual(A.recommend().action,'review');
    }
  }
  assert.equal(A.read().days.length,8);
});
check('快进与手动完成分离，未勾选也能继续。所有课完成后转入工程实践',()=>{
  const b=browser(),A=b.tab();both(A);A.skip('1-1');b.go('2026-01-11');
  assert.equal(A.recommend().lessonId,'1-2');assert.equal(A.read().skips['1-1'].date,'2026-01-01');
  assert(!b.data.has(manual));
  A.unskip('1-1');assert(!A.read().skips['1-1']);
  b.data.set(manual,JSON.stringify(ids));assert.equal(A.recommend().action,'transfer');
});
check('已勾选的先修发生实际错误时，只阻塞使用这项条件的课',()=>{
  const b=browser(),A=b.tab();
  const wrong=clone(age);wrong[1]=pick('达标');
  assert.equal(A.grade('1-1',practice,wrong).wrong,1);
  b.data.set(manual,JSON.stringify(['1-1']));
  assert.equal(A.recommend().lessonId,'1-2');
  b.data.set(manual,JSON.stringify(['1-1','1-2','1-3']));
  const rec=A.recommend();
  assert.equal(rec.action,'repair');assert.equal(rec.lessonId,'1-1');
  assert.equal(rec.track,practice);assert.equal(rec.returnTo,'1-4');
  A.defer('1-1');assert.equal(A.recommend().lessonId,'1-4');
});
check('题号变化不误判，标签页同步只更新目标记录。拒绝空值、非法数、错误精度与单位',()=>{
  const b=browser(),A=b.tab(),B=b.tab();
  let changes=0;B.doc.addEventListener('river-adaptive-change',()=>changes++);
  A.save('4-1',{step:2});B.save('9-2',{step:3});B.storage();assert.ok(changes>0);
  assert.equal(A.read().sessions['9-2'].step,3);assert.equal(B.read().sessions['4-1'].step,2);
  for(const [x,u] of [['','无量纲'],['NaN','无量纲'],[.8,'ms'],[.8001,'无量纲']]){
    const r=A.grade('9-2',theory,[num(x,u),num(.2,'无量纲'),num(.36,'无量纲')]);assert.equal(r.wrong,0);
  }
  assert(A.grade('9-2',theory,[num(.8,'无量纲'),num(.2,'无量纲'),num(.36005,'无量纲')]).passed);
  assert.equal(A.status('9-2',theory),'引导下完成');
  A.fresh('9-2',theory);assert(B.grade('9-2',theory,[],0).stale);assert(!A.trial('9-2',theory).submitted);
  const r=B.grade('12-4',practice,[num(19,'帧'),pick('显式拒交一帧'),pick('不通过')]);
  assert(r.independent);
});
check('损坏或禁止保存时安全回退，不重写旧记录',()=>{
  const b=browser(),A=b.tab();
  b.data.set(key,'{');b.data.set(manual,'["1-1"]');
  assert.equal(A.recommend().lessonId,'1-2');assert.equal(b.data.get(key),'{');
  for(const option of [{denyRead:true},{denyWrite:true}]){
    const blocked=browser(option).tab();blocked.save('9-2',{step:1});
    assert.equal(blocked.memory(),true);assert.equal(blocked.recommend().lessonId,'9-2');
  }
});
console.log('课程引擎场景通过',checks);

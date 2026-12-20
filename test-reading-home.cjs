// 单独验证发布目录。只读公开课程，书签和时钟均为内存中的合成值。
'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),vm=require('node:vm');
const root=path.join(__dirname,'start');
const body=fs.readFileSync(path.join(root,'index.html'),'utf8');
const data=new Map();
let day=11,goal='1-1',responses=[],deferred={};
const scope=vm.createContext({
  RiverFlowModel:require('./start/flow-model.js'),
  document:{dispatchEvent(){}},addEventListener(){},Event:class{},
  Date:class extends Date{constructor(...args){super(...(args.length?args:[2026,10,day,12]))}},
  localStorage:{getItem:k=>data.get(k)??null,setItem(k,v){assert.equal(k,'river.reading.v1');data.set(k,v)}},
  RiverAdaptive:{recommend:()=>({lessonId:goal}),read:()=>({deferred})},
  RiverStudy:{load:()=>responses}
});
scope.window=scope;
for(const id of ['today','daily-method','rh-open','reading-panel','td-history','day-path','td-profile','confluence','learning-path'])
  assert.equal(body.split('id="'+id+'"').length,2,id+' 应当只有一个入口');
for(const m of body.matchAll(/<script defer src="([\w.-]+)\.js\?/g)){
  if(!/^(?:course-days|course-links|adaptive-w\d+|methods-data|method-path|method-answers|read-[a-f]{2}|reading-(?:index|lessons|state))$/.test(m[1]))continue;
  vm.runInContext(fs.readFileSync(path.join(root,m[1]+'.js'),'utf8'),scope,{filename:m[1]});
}
const {RiverLessonReading:lessons,RiverReadingIndex:software,RiverReading:state}=scope;
assert.equal(software.items.length,123);
assert.equal(lessons.items.length,72);
for(const [index,a] of lessons.items.entries()){
  const id='course-'+(1+Math.floor(index/6))+'-'+(index%6+1);
  assert.equal(a.id,id);
  assert.equal(a.next,lessons.items[index+1]?.id||'');
  assert.equal(a.lab,'#'+id);
  assert.equal(a.labMins,index%6===5?150:45);
  assert.ok(a.title&&a.summary&&a.mins>0&&a.mins<a.labMins);
  assert.ok(a.sections.length>=3&&a.sections.every(x=>x.id&&x.html&&!x.html.includes('[object Object]')),id);
  assert.equal(new Set(a.sections.map(s=>s.id)).size,a.sections.length);
  assert.ok(a.sections.some(x=>x.html.includes('<code>')),id);
  if(a.quiz)assert.ok(a.sections.some(x=>x.id===a.quiz.back)&&a.quiz.feedback[a.quiz.correct]);
}
const first=lessons.items[0],quiz=first.quiz;
assert.equal(quiz.choices[quiz.correct],(600*6*150e-6).toFixed(2)+'°');
for(;day<14;day++)assert.equal(state.recommend().article.id,first.id);
assert.deepEqual(Object.keys(state.record(first.id)),[]);
state.open(first);state.save(first,'principle');
responses=[{url:'/mcu-software-lab/#way-105',state:'ask'}];
assert.equal(state.recommend().article.id,'contract');
responses=[];
assert.equal(state.recommend().article.id,first.id);
assert.equal(state.record(first.id).section,'principle');
state.finish(first);assert.ok(state.recommend().closed);
day++;
assert.equal(state.recommend().article.id,'course-1-2');
deferred={'1-2':'2026-11-15'};goal='1-3';
assert.equal(state.recommend().article.id,'course-1-3');
state.choose('bridge');state.open(software.get('async'));
assert.equal(state.recommend().article.id,'bridge');
assert.equal(data.size,1);
console.log('72 节课内选读、123 个软件入口、跨日、疑问插入、续读和实作隔离检查通过。');
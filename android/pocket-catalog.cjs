// 从站点实际脚本生成手机目录。只保留推荐、查找与开篇所需字段，绝不读取用户记录。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const args=process.argv.slice(2),root=args.includes('--source')?path.resolve(args[args.indexOf('--source')+1]):path.resolve(__dirname,'../start');
const read=name=>fs.readFileSync(path.join(root,name),'utf8');
const scope=vm.createContext({RiverFlowModel:require(path.join(root,'flow-model.js')),document:{dispatchEvent(){}},addEventListener(){},Event:class{}});
scope.window=scope;
const parts={};
for(const [,file] of read('index.html').matchAll(/<script defer src="([\w.-]+)\.js\?/g)){
  if(!/^(?:course-days|course-links|adaptive-w\d+|methods-data|method-path|method-answers|read-[a-f]{2}|reading-(?:index|lessons)|workshop-[sw]\d+|workshops|travel)$/.test(file))continue;
  vm.runInContext(read(file+'.js'),scope,{filename:file});
  if(file.startsWith('workshop-'))for(const id of Object.keys(scope.RiverWorkshops))parts[id]??=file.slice(9);
}
vm.runInContext(read('reading-view.js'),scope,{filename:'reading-view.js'});
// 周目标与交付直接取正式课表。先验证课号、日课顺序，防止某篇选读缺失时整周错位。
const lessons=scope.RiverLessonReading.items;
// 三点图解只保存每课一个短标题及三对标注，按稳定的课号关联。不得按数组位置拼接，
// 这样软件目录改顺序时仍不会把另一节课的图解放在当前题目下。
const guides=new Map();
for(const source of ['main','methods','practice']){
  const group=JSON.parse(fs.readFileSync(path.join(__dirname,'guide-'+source+'.json'),'utf8'));
  for(const [id,guide] of Object.entries(group)){
    if(guides.has(id)||!Array.isArray(guide)||guide.length!==7||
       guide.some((s,i)=>typeof s!=='string'||!s.trim()||s.length>(i?14:18))){
      throw Error('导读编号重复或三点图解不完整 '+id);
    }
    guides.set(id,guide);
  }
}
const weeks=scope.RiverCourse.map(({title,goal,output,days},w)=>{
  if(!title||!goal||!output||days.length!==6)throw Error('第 '+(w+1)+' 周的课表或交付不完整');
  days.forEach((_,d)=>{
    const id='course-'+(w+1)+'-'+(d+1);
    if(lessons[w*6+d]?.id!==id)throw Error('主线选读顺序与课表不一致 '+id);
  });
  return {title,goal,output};
});
const rows=[...lessons,...scope.RiverReadingIndex.items].map(a=>{
  const {id,title,topic,mins,method,next,version,summary}=a,m=id.startsWith('course-')?scope.RiverLessons[id.slice(7)]:null;
  const unit=scope.RiverMethodPath.units[method];
  const intro=scope.RiverReader.intro(id);
  const guide=guides.get(id);
  if(!guide)throw Error('缺少今日导读 '+id);
  guides.delete(id);
  // 名称、专业缩写、旧问句与工程场景用于本地检索。避免枚举带有 getter 的文章对象，
  // 否则构建时会计算整篇实验，甚至把正文或短测答案打入冷启动目录。
  const name=m?.name||unit?.name;
  const aliases=[...new Set(a.aliases||[])].filter(s=>s&&![title,name,topic].includes(s));
  return {id,title,topic,mins,method,next,version,skill:m?.skill,name,goal:m?.goal,concept:intro,example:scope.RiverReader.example(id),
    part:parts[id],summary,aliases,guide};
});
if(guides.size)throw Error('导读与教材不匹配 '+[...guides.keys()].join('、'));
if(weeks.length!==12||rows.length<195||new Set(rows.map(a=>a.id)).size!==rows.length||
   rows.filter(a=>a.skill).length!==72||rows.some(a=>!a.title||!a.concept||!a.example||!a.summary||(a.skill&&!a.goal))){
  throw Error('手机目录缺课、编号重复或缺讲解');
}
// 摘要和别名只供探索检索。冷启动只下载主目录，打开探索或周历时再按文章 ID 关联。
const search=Object.create(null);
const catalog=rows.map(({summary,aliases,...item})=>{
  search[item.id]={summary,aliases};
  return item;
});
const banner='// 由 android/pocket-catalog.cjs 从公开教材生成。\n';
const outputs={
  'pocket-catalog.js':banner+'window.RiverPocket=[\n'+catalog.map(r=>JSON.stringify(r)).join(',\n')+
    '\n];\nwindow.RiverPocketWeeks='+JSON.stringify(weeks)+';\n',
  'pocket-search.js':banner+'window.RiverPocketSearch='+JSON.stringify(search)+';\n'
};
const changed=Object.keys(outputs).filter(file=>!fs.existsSync(path.join(root,file))||
  read(file).replace(/\r\n/g,'\n')!==outputs[file]);
if(args.includes('--check')&&changed.length)throw Error('手机目录需要重新生成 '+changed.join('、'));
for(const file of changed)fs.writeFileSync(path.join(root,file),outputs[file]);
console.log('核对手机目录',rows.length,'篇');

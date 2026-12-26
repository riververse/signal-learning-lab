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
const rows=[...scope.RiverLessonReading.items,...scope.RiverReadingIndex.items].map(a=>{
  const {id,title,topic,mins,method,next,version}=a,m=scope.RiverLessons[id.slice(7)];
  const unit=scope.RiverMethodPath.units[method];
  const intro=scope.RiverReader.intro(id);
  return {id,title,topic,mins,method,next,version,skill:m?.skill,name:m?.name||unit?.name,concept:intro,part:parts[id]};
});
if(rows.length<195||rows.filter(a=>a.skill).length!==72||rows.some(a=>!a.title||!a.concept))throw Error('目录缺课或缺讲解');
const out=path.join(root,'pocket-catalog.js'),js='// 由 android/pocket-catalog.cjs 从公开教材生成。\nwindow.RiverPocket=[\n'+rows.map(r=>JSON.stringify(r)).join(',\n')+'\n];\n';
if(!fs.existsSync(out)||read('pocket-catalog.js').replace(/\r\n/g,'\n')!==js){
  if(args.includes('--check'))throw Error('手机目录需要重新生成');
  fs.writeFileSync(out,js);
}
console.log('核对手机目录',rows.length,'篇');

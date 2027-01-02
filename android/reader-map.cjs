/* 生成连续阅读的本地目录、迁移表和链路报告。仅运行课程源码，不读取浏览器、同步密钥
 * 或个人笔记。日常构建运行 node android/reader-map.cjs；--check 只校验不写入。
 * --source 指定原始首页目录，--report 指定仅本机留存的测试报告目录。 */
'use strict';
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const args = process.argv.slice(2);
const option = (name,def) => args.includes(name) ? path.resolve(args[args.indexOf(name)+1]) : def;
const root = option('--source',path.resolve(__dirname,'../start')), dest = option('--report');
const read = name => fs.readFileSync(path.join(root,name),'utf8');
const has = name => fs.existsSync(path.join(root,name));
const scope = vm.createContext({
  RiverFlowModel:require(path.join(root,'flow-model.js')),document:{dispatchEvent(){}},addEventListener(){},Event:class{}
});
scope.window = scope;
const load = file => vm.runInContext(read(file),scope,{filename:file});
for (const [,source] of read('index.html').matchAll(/<script defer src="([\w.-]+)\.js\?/g)) {
  if (/^(?:course-days|course-links|adaptive-w\d+|methods-data|method-path|method-answers|read-[a-f]{2}|reading-(?:index|lessons)|workshop-[sw]\d+|workshops|travel|biss-model)$/.test(source)) load(source+'.js');
}
load('reading-notes.js');
load('reader-core.js');
const provisional = args.includes('--partial');
for (let i=1;i<=12;i++) {
  const file = 'reader-w'+String(i).padStart(2,'0')+'.js';
  if (!provisional) load(file); else if(has(file)) {try{load(file)}catch(e){console.warn(file,e.message)}}
}
if (!provisional || has('reader-terms.js') && /window\.RiverTerms\s*=/.test(read('reader-terms.js'))) load('reader-terms.js');
const data = [...scope.RiverLessonReading.items,...scope.RiverReadingIndex.items];
const core = scope.RiverReaderCore, terms = scope.RiverTerms || {};
const errors = [], aliases = [], rows = [];
const uniq = values => Array.from(new Set(values.filter(Boolean)));
const plain = html => html.replace(/<[^>]*>/g,' ').replace(/&(?:nbsp|amp|lt|gt|quot|#39);/g,' ').replace(/\s+/g,' ').trim();
const excerpt = text => text.length>40 ? text.slice(0,40)+'…' : text;
const words = s=>String(s || '').normalize('NFKC').toLowerCase();
// 词条只编译一次，避免每个小节都重复创建几百条相同的表达式。
const dictionary = Object.entries(terms).map(([term,entry])=>{
  const options=[term,...entry.aliases];
  const tests=options.filter(x=>x.length>1).map(words).map(x=>{
    if (/[^\x00-\x7f]/.test(x)) return norm=>norm.includes(x);
    const re=new RegExp('(?:^|[^a-z0-9_])'+x.replace(/[.*+?^$(){}|[\]\\]/g,'\\$&')+'(?=$|[^a-z0-9_])');
    return norm=>re.test(norm);
  });
  return {options,match:norm=>tests.some(f=>f(norm))};
});
function addTest(ok,text) {if (!ok) errors.push(text);}
const edges = [], outgoing = [];
const base = scope.RiverLessonReading.items;
addTest(base.length===72 && scope.RiverReadingIndex.items.length>=123,'课表计数不符');
addTest(new Set(data.map(x=>x.id)).size===data.length,'文章编号冲突');
for (let w=1;w<=12;w++) for (let d=1;d<=6;d++) {
  const id='course-'+w+'-'+d;
  addTest(base[(w-1)*6+d-1]?.id===id,'周课顺序不符 '+id);
  if (!provisional) addTest(scope.RiverChapters?.[id]?.length>=3,'独立小节不足 '+id);
}
for (const a of data) {
  const before = a.sections;
  const sections = core.sections(a.id,before), key = a.id;
  const method = scope.RiverMethodPath?.units?.[a.method];
  const lessonAliases = uniq([...(a.aliases||[]),method?.name]).filter(t=>typeof t==='string' && t!==a.title && t!==a.topic);
  addTest(!!a.title && !!sections.length,'空章节 '+a.id);
  addTest(uniq(sections.map(s=>s.id)).length===sections.length,'节号冲突 '+a.id);
  addTest(uniq(sections.map(s=>s.title)).length===sections.length,'节标题重复 '+a.id);
  const parts = sections.map(s => {
    const main = s.html.split('<details class="rc-source"')[0];
    const live = s.id==='workshop' ? scope.RiverWorkshops?.[a.id] : null;
    const text = plain(live?.intro || main);
    addTest(/^[a-z0-9_-]{1,48}$/.test(s.id),'无效小节标识 '+a.id+'/'+s.id);
    addTest(!!s.title && !!text && !/\bundefined\b|\[object Object\]/.test(text),'空正文或占位 '+a.id+'/'+s.id);
    for(const m of s.html.matchAll(/href=["']#read-([a-z0-9-]+)["']/g)) outgoing.push([a.id,s.id,...m[1].split('--')]);
    const declared = s.terms || [];
    const keywords = new Set(declared);
    // 把函数、缩写和中英别名限定到真正出现它的那一节，不为同一课捏造多条相同的命中。
    const prior = scope.RiverChapters?.[a.id]?.find(t=>t.id===s.id) || before.find(t=>t.id===s.id);
    if (prior?.title && prior.title!==s.title) keywords.add(prior.title);
    const norm = words(text+' '+s.title+' '+declared.join(' '));
    for (const {options,match} of dictionary) {
      if (match(norm)) {
        for(const word of options) keywords.add(word);
      }
    }
    for(const hit of text.matchAll(/(?:[a-zA-Z_][\w]*\.)+[a-zA-Z_]\w*|\b[A-Z]{2,}[A-Z0-9-]*\b|\b[a-zA-Z_]\w{2,}(?=\()/g)) keywords.add(hit[0]);
    const clip = excerpt(text);
    const termsHere = Array.from(keywords).filter(x=>typeof x==='string' && x.length>1 && x.length<=60);
    const tuple = [s.id,s.title,clip,termsHere];
    if (s.legacy?.length) {
      tuple.push(s.legacy);
      // 改版后，旧实验和讲义折在新小节里。仅保存可见的原题、摘要和旧锚点，
      // 让检索结果能直接展开对应段落。新字段追加到末尾，保留旧版目录的字段位置。
      const originals = before.filter(old=>s.legacy.includes(old.id) && old.title && old.title!==s.title)
        .map(old=>{
          const intro = old.id==='workshop' && scope.RiverWorkshops?.[a.id]?.intro;
          const source = intro || old.html.replace(/<pre\b[^>]*>[\s\S]*?<\/pre>/gi,' ');
          const caption = /[?？]|为什么|怎么|如何|什么|哪|为何|多久|几拍|是否|能否|怎样|多少|谁|何时|几次|何处|多长|几份|还是|会不会|有没有|要不要/.test(old.title)
            ? ({scene:'原始工况',principle:'推导和术语',example:'算例与代码',workshop:'对照实验'}[old.id] || s.title) : old.title;
          return [old.id,caption,excerpt(plain(source))];
        });
      if (originals.length) tuple.push(originals);
    }
    return tuple;
  });
  rows.push([key,a.title,a.topic,lessonAliases,parts]);
  for (const old of before) {
    const target = sections.find(s=>s.legacy?.includes(old.id)) || sections.find(s=>s.id===old.id);
    addTest(!!target && target.html.includes(old.html),'旧资料缺失 '+a.id+'/'+old.id);
    aliases.push({lessonId:a.id,oldSectionId:old.id,sectionId:target?.id,blockId:target?.legacy?.includes(old.id)?'legacy-'+old.id:'title'});
  }
  if (a.next) edges.push([a.id,a.next]);
}
scope.RiverReaderMap={version:1,rows};
const sections = core.lessons().flatMap(l=>l.sections);
for(const {lessonId,oldSectionId,sectionId,blockId} of aliases){
  const actual=core.resolve(lessonId,oldSectionId,null);
  addTest(actual.sectionId===sectionId && actual.blockId===blockId && !actual.notice,'旧锚点不通 '+lessonId+'/'+oldSectionId);
}
for(const [from,id] of edges) addTest(!!core.lesson(id) || ['#proof-rta','#proof-cancel'].includes(id),'下篇失效 '+from+' → '+id);
if (!provisional) for(const [key,blockId] of Object.entries(core.blockAliases)) {
  const [id,sectionId,oldBlockId]=key.split('/');
  const live=scope.RiverChapters[id].find(s=>s.id===sectionId);
  const hit=core.resolve(id,sectionId,oldBlockId);
  addTest(!!live?.lab && blockId===hit.blockId && sectionId===hit.sectionId && !hit.notice,'块迁移失效 '+key);
}
for(const [from,sec,id,part] of outgoing) addTest(!core.resolve(id,part).notice,'课内锚点失效 '+from+'/'+sec+' → '+id+'/'+part);
for(const [name,t] of Object.entries(terms)){
  const word=core.term(name);
  addTest(!!core.lesson(t.lessonId) && !core.resolve(t.lessonId,word?.sectionId).notice,'词条指向失效 '+name+' → '+t.lessonId);
  addTest(!!word.definition && !!word.example && !!word.warning,'词条不完整 '+name);
  for(const related of t.related) addTest(!!core.term(related),'关联词失效 '+name+' → '+related);
}
const stats={courses:base.length,weekends:base.filter(a=>a.id.endsWith('-6')).length,
  software:data.length-base.length,sections:sections.length,
  courseSections:core.lessons().filter(x=>x.week).reduce((n,x)=>n+x.sections.length,0),
  anchors:aliases.length,terms:Object.keys(terms).length,next:edges.length,internal:outgoing.length,softwareReferences:edges.filter(([,id])=>id.startsWith('#')),
  missing:errors.length,errors};
const js = '// 课程索引，由 android/reader-map.cjs 从正式教材生成。仅含标题、别名和短摘要。\nwindow.RiverReaderMap={"version":1,"rows":[\n'+
  rows.map(r=>JSON.stringify(r)).join(',\n')+'\n]};\n';
if(dest && !args.includes('--check')){
  fs.mkdirSync(dest,{recursive:true});
  const write=(name,body)=>fs.writeFileSync(path.join(dest,name),JSON.stringify(body,null,2)+'\n');
  write('report.json',stats);write('aliases.json',aliases);write('reader-map.json',core.lessons());
  write('block-aliases.json',core.blockAliases);
}
if(errors.length) throw Error(errors.length+' 个目录或链接问题\n'+errors.slice(0,20).join('\n'));
if(!provisional && !stats.terms) throw Error('词条库没有安装');
const file='reader-map.js';
if(!has(file) || read(file).replace(/\r\n/g,'\n')!==js){
  if(args.includes('--check')) throw Error('请重新生成 '+file);
  fs.writeFileSync(path.join(root,file),js);
}
console.log(JSON.stringify({...stats,bytes:Buffer.byteLength(js),provisional}));

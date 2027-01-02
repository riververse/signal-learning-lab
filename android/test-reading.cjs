// 在仓库根目录运行 node android/test-reading.cjs，检查读者可见的目录、导读和算例。
// 真实测验、答题提示和为兼容搜索保留的旧问句不在标题检查范围内。
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'../start');
const read=name=>fs.readFileSync(path.join(root,name),'utf8');
const w=vm.createContext({});w.window=w;
for(const file of ['pocket-catalog','reader-map','reading-notes','hardware-reader','cognition-lessons'])
  vm.runInContext(read(file+'.js'),w,{filename:file+'.js'});
const check=(s)=>assert.ok(typeof s==='string'&&s.trim()&&!/[?？]|为什么|为何|怎样|怎么办|怎么|多久|如何|谁来|几拍[才到]|哪里/.test(s),s);
const lessons=new Map(w.RiverReaderMap.rows.map(a=>[a[0],a]));
assert.equal(lessons.size,w.RiverPocket.length);
const paragraphs=new Set();
let count=0;
for(const c of w.RiverPocket){
  const row=lessons.get(c.id),note=w.RiverNotes[c.id];
  assert.ok(row&&note,c.id);
  assert.equal(row[1],c.title);
  [c.title,...c.guide].forEach(check);
  assert.ok(c.concept.length&&c.example.length>=24&&c.concept!==c.example,c.id);
  assert.ok(note.bridge.length>=70&&!paragraphs.has(note.bridge),c.id);
  paragraphs.add(note.bridge);
  for(const [id,title] of Object.entries(note.headings))
    assert.equal(row[4].find(a=>a[0]===id)?.[1],title,c.id+'/'+id);
  for(const s of row[4]){
    check(s[1]);count++;
    for(const alt of s[5]||[])check(alt[1]);
  }
}
for(const c of w.RiverCognition){
  check(c.title);
  for(const a of Object.values(c).filter(Array.isArray).flat())if(a?.head)check(a.head);
}
const files=new Set(JSON.parse(read('reader-assets.json')).files.map(f=>f[0]));
for(const name of ['hardware-reader.css','hardware-reader.js','reading-notes.js'])assert.ok(files.has(name),name);
const expected={clock:/快 480 ms.*快 1\.2 ms/,bandwidth:/70\.7%.*45\.0°.*349\.7/,impedance:/10\.00%.*99 kΩ/,pwm:/18\.75 mV.*10\.13 ms/};
const articles=w.RiverHardware.items;
assert.deepEqual(Array.from(articles,a=>a.id),Object.keys(expected));
for(const a of articles){
  check(a.title);
  const entry='pocket.html#hardware-'+a.id;
  assert.ok(read('index.html').includes(entry),entry);
  assert.ok(a.sections.length>=5&&a.sections.flat().join('').length>=850,a.id);
  for(const [head] of a.sections)check(head);
  const defaults=a.controls.map(c=>c[5]);
  const initial=a.calc(defaults);assert.match(initial.caption,expected[a.id]);
  for(let combo=0;combo<2**defaults.length;combo++){
    const result=a.calc(a.controls.map((c,i)=>c[2+((combo>>i)&1)]));
    assert.match(result.svg,/^<svg [\s\S]*<\/svg>$/);
    assert.doesNotMatch(result.svg+result.caption,/NaN|Infinity|undefined/);
  }
  a.controls.forEach((c,i)=>{
    const v=defaults.slice();v[i]=c[2];
    assert.notEqual(a.calc(v).svg,initial.svg,a.id+' '+c[0]);
  });
}
console.log(lessons.size+' 篇讲解与导读，'+count+' 个小节，'+w.RiverCognition.length+' 篇认知课，'+articles.length+' 篇硬件精讲及滑块边界通过');

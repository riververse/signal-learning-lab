// 用法：node android/bundle-index.cjs 更新 start/reader-assets.json；加 --check 只核对。
// 构建由 build.ps1 传入 --assets 新目录。只有公开页面和明确引用的静态依赖可进入 APK。
'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const base=path.resolve(__dirname,'..','start'),filename='reader-assets.json';
// 只打包已核对的两期、最新页与存档页。新增期号时同步维护 RiverSites 的显式映射。
const documents=['pocket.html','index.html','signal-book.html','check-update.html','cognition.html',
  'radar-index.html','radar-archive.html','radar-2026-12-28.html','radar-2026-12-29.html'];
const names=new Set([...documents,'radar-reader.css',
  // 旧链接由原生固定转换到平铺入口。离线课件只打包题库和执行代码，不扫描作答或回传目录。
  'cognition-reader.css','cognition-reader.js','cognition-lessons.js','cognition-figures.js',
  'cognition-sync.js','pocket-cognition.js','pocket-cognition.css',
  'pocket-search.js','hardware-reader.js','hardware-reader.css','reading-notes.js',
  'pocket-today.css','pocket-explore.css','pocket-labs.css','pocket-mine.css',
  'reader-core.js','reader-map.js','reader-terms.js',
  'desktop-chapters.js','desktop-outline.js','desktop-prefs.js','desktop-book.js',
  'desktop-chapters.css','desktop-outline.css','desktop-prefs.css','desktop-book.css',
  ...Array.from({length:12},(_,i)=>'reader-w'+String(i+1).padStart(2,'0')+'.js'),
  'resume-schema.js','resume.js','dual-sync.js','resume-facts.js',
  'dual-panel.js','dual-panel.css','pocket-today.js','pocket-explore.js',
  'pocket-labs.js','pocket-mine.js','pocket-reader.js','pocket-reader.css',
  'pocket-day.js','pocket-day.css','desktop-reader.js','desktop-reader.css',
  'desktop-records.js','desktop-records.css','desktop-resume.js','desktop-resume.css',
  'river-labs.js','river-labs.css','river-angle.js','river-angle.css',
  'river-diff.js','river-diff.css','river-travel.js','river-travel.css',
  'river-python.js','river-python.css','river-perf.js','river-perf.css',
  'river-quiz.js','river-quiz.css','sail-small.webp','sail.webp',
  'river-dawn.webp',
  'pocket.css','pocket.js','pocket-catalog.js',
  'function-desk.js','function-desk.css','knowledge-river.svg','plan-coast.webp',
  'pine-bank.webp','rock-bank.webp','reel-teton.webp','reel-lake.webp','reel-range.webp','reel-bee.webp']);
const allowed=/^[a-z0-9][a-z0-9_-]{0,70}\.(?:css|js|svg|jpg|webp|html)$/;
function readPublic(name){
  if(!allowed.test(name)||(/\.html$/.test(name)&&!documents.includes(name)))throw Error('不允许的静态资源 '+name);
  const file=path.join(base,name);
  if(!fs.lstatSync(file).isFile()||fs.realpathSync(file)!==file)throw Error('静态资源必须是站内常规文件 '+name);
  const bytes=fs.readFileSync(file);
  if(bytes.length<1||bytes.length>2*1024*1024)throw Error('检查资源大小 '+name);
  if(/\.(?:css|js|svg|html)$/.test(name)){
    const source=bytes.toString('utf8');
    // 脱敏规则本身含凭据前缀。仅在它后面确有令牌字符时拒绝打包。
    if(/(?:[a-z]:\\(?:Users|work)\\|file:\/\/\/|feishu\.cn\/|-----BEGIN .*PRIVATE KEY|github_pat_[a-z0-9_]|ghp_[A-Za-z0-9]{24}|sk-proj-)/i.test(source))
      throw Error('请核对资源中的本机路径或敏感内容 '+name);
    // Git 客户端可能切换行尾，摘要统一对 LF 文本计算。Java 端按同一规则核对。
    return Buffer.from(source.replace(/\r\n/g,'\n'));
  }
  return bytes;
}
// 不递归遍历网站，不收集普通跳转链接、表单数据、下载包、用户资料或动态配置文件。
for(const html of documents){
  const source=readPublic(html).toString();
  // 新读本以入口实际加载的样式为兼容边界。遗漏引用时直接中止，不把孤立 CSS 写进清单冒充新版。
  if(html==='pocket.html'&&!/<link\s+rel=["']stylesheet["']\s+href=["'](?:\.\/)?pocket-edition\.css(?:\?[^"'<>]*)?["'][^>]*>/i
      .test(source.replace(/<!--[\s\S]*?-->/g,'')))
    throw Error('正式读本入口必须加载 pocket-edition.css');
  for(const tag of source.match(/<(?:script|link|img)\b[^>]*>/gi)||[]){
    const match=tag.match(/\b(?:href|src)\s*=\s*["'](?:\.\/)?([a-zA-Z0-9_-]+\.(?:css|js|webp|jpg|svg))(?:[?#][^"']*)?["']/i);
    if(match)names.add(match[1]);
  }
}
const assets=[...names].sort().map(name=>{
  const bytes=readPublic(name);
  // 逐项核对入口、实验和导读，防止只同步脚本或样式，或退回无图解的旧课表。
  // 与 BundledPages.verifyReaderEntry 保持一致，注释、查询选择器不能代替标签本身。
  if(name==='pocket-today.js'){
    const js=bytes.toString().replace(/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->|\/\/[^\r\n]*/g,'');
    if(!/<nav\s+data-today-shortcuts(?=[\s=>])[^<>]*>/.test(js))
      throw Error('今日页缺少 data-today-shortcuts 导航');
    if(!/<details\s+data-today-lab(?=[\s=>])[^<>]*>/.test(js))
      throw Error('今日页缺少 data-today-lab 可展开实验');
    if(!/<section\s+data-today-guide(?=[\s=>])[^<>]*>/.test(js))
      throw Error('今日页缺少本课导读');
  }
  if(name==='pocket-catalog.js'&&!bytes.toString().includes('"guide":['))
    throw Error('课表缺少今日图解');
  if(name==='pocket-edition.css'){
    const css=bytes.toString().replace(/\/\*[\s\S]*?\*\//g,'');
    if(!/\[data-today-shortcuts\][^{};]*\{/.test(css))
      throw Error('正式读本缺少今日快捷入口样式');
    if(!/\[data-today-lab\][^{};]*\{\s*[-\w]+\s*:/.test(css))
      throw Error('正式读本缺少可展开实验样式');
    if(!/\[data-today-guide\][^{};]*\{\s*[-\w]+\s*:/.test(css))
      throw Error('正式读本缺少本课导读样式');
  }
  return {name,bytes,hash:crypto.createHash('sha256').update(bytes).digest('hex')};
});
const total=assets.reduce((n,a)=>n+a.bytes.length,0);
if(assets.length>300||total>16*1024*1024)throw Error('清单超出移动端可接受的大小');
const lines=assets.map(a=>JSON.stringify([a.name,a.bytes.length,a.hash]));
const raw='{"format":1,"files":[\n'+lines.join(',\n')+'\n]}\n';
const file=path.join(base,filename);
const fresh=fs.existsSync(file)&&fs.readFileSync(file,'utf8').replace(/\r\n/g,'\n')===raw;
const args=process.argv.slice(2);
if(!args.length){
  if(!fresh)fs.writeFileSync(file,raw,{encoding:'utf8'});
}else{
  if(!fresh)throw Error('应用启动清单未同步，请先运行 node android/bundle-index.cjs');
  if(args[0]==='--assets'&&args.length===2){
    const target=path.resolve(args[1]);
    if(fs.existsSync(target))throw Error('只允许复制到新的构建目录');
    fs.mkdirSync(target,{recursive:true});
    for(const a of assets)fs.writeFileSync(path.join(target,a.name),a.bytes,{flag:'wx'});
    fs.writeFileSync(path.join(target,filename),raw,{flag:'wx'});
  }else if(args[0]!=='--check'||args.length!==1)throw Error('应传入 --check 或 --assets 新目录');
}
console.log('安卓启动清单 '+assets.length+' 份，合计 '+total+' 字节。');

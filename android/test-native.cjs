// 在独立 JVM 中运行相同的中转白名单、登记文件校验、启动资源读取和更新代码。
// 不启动 Android 进程，不使用生产密钥和服务。可传入已从目标 APK 提取的 assets 目录。
'use strict';
const fs=require('node:fs'), path=require('node:path'), os=require('node:os');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const vm=require('node:vm');
const {generateKeyPairSync}=require('node:crypto');
const {authorize,publicConfig,relayPage}=require('./reader-config.cjs');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'river-native-'));
const tests=path.join(__dirname,'test'), src=path.join(__dirname,'src/io/github/riververse/reader');
const exe=name=>process.env.JAVA_HOME ? path.join(process.env.JAVA_HOME,'bin',name) : name;
const run=(command,args)=>execFileSync(command,args,{stdio:'inherit',windowsHide:true});

// 只取 MainActivity 自身的固定脚本，模拟受限 DOM 和公开状态，不启用通用网页桥或访问浏览器配置。
function verifyWebScripts(){
  const main=fs.readFileSync(path.join(src,'MainActivity.java'),'utf8');
  const script=name=>{
    const start=main.indexOf('private static final String '+name+' = ');
    assert.ok(start>=0,name);
    const body=main.slice(start,main.indexOf('";',start)+1);
    return new vm.Script(body.match(/"(?:\\.|[^"\\])*"/g).map(text=>JSON.parse(text)).join(''));
  };
  const emit=script('PUBLIC_DEVICE'), refresh=script('CAN_REFRESH'), back=script('CLOSE_DIALOG');
  const device={deviceId:'a'.repeat(32),target:'0123456789abcdef',privateValue:'must-stay-local',
    publicKey:generateKeyPairSync('ec',{namedCurve:'prime256v1'}).publicKey.export({type:'spki',format:'der'}).toString('base64')};
  const state={available:true,registration:device};
  const window={RiverSync:{status:()=>state},scrollY:0,getSelection:()=>({isCollapsed:true})};
  assert.equal(emit.runInNewContext({window}),[device.deviceId,device.publicKey.replaceAll('/','_'),device.target].join('.'));
  state.available=false;
  assert.equal(emit.runInNewContext({window}),null);
  const scroll={scrollTop:0}, menu={open:true,getClientRects:()=>[{}],querySelector:()=>null};
  const document={getElementById:id=>id==='scroll'?scroll:null,querySelectorAll:()=>[]};
  const allowed=()=>refresh.runInNewContext({window,document});
  assert.equal(allowed(),true);
  scroll.scrollTop=1; assert.equal(allowed(),false); scroll.scrollTop=0;
  document.activeElement={tagName:'INPUT'}; assert.equal(allowed(),false); document.activeElement=null;
  window.getSelection=()=>({isCollapsed:false}); assert.equal(allowed(),false);
  window.getSelection=()=>null;
  document.querySelectorAll=selector=>selector.includes('details.fd-pick[open]')&&menu.open?[menu]:[];
  assert.equal(allowed(),false);
  let routeBack=0;
  window.RiverMobile={back:()=>{routeBack++;return true;}};
  assert.equal(back.runInNewContext({window,document}),true);
  assert.equal(routeBack,0); assert.equal(menu.open,false);
  assert.equal(back.runInNewContext({window,document}),true);
  assert.equal(routeBack,1);
  // 仅出现常驻四栏或空壳不代表正文可读。显示故障恢复操作时允许撤下原生遮罩。
  const content=script('HAS_CONTENT'), body={getClientRects:()=>[{}],offsetHeight:700,innerText:'今日 探索 实验室 我的'};
  let busy=true, failed=false;
  const host={offsetWidth:350,offsetHeight:500,firstElementChild:{},querySelector:()=>({})};
  const box={getAttribute:()=>String(busy),querySelector:selector=>selector.includes('pk-fallback')?(failed?body:null):host};
  const ctx={document:{body,documentElement:{scrollHeight:700},querySelector:()=>box},getComputedStyle:()=>({})};
  const ready=()=>content.runInNewContext(ctx);
  assert.equal(ready(),false);
  busy=false;assert.equal(ready(),true);
  host.offsetHeight=0;assert.equal(ready(),false);
  failed=true;assert.equal(ready(),true);
  ctx.getComputedStyle=()=>({opacity:'0'});assert.equal(ready(),false);
  console.log('Node simulated DOM: blank, loading, hidden, recovery and usable reader states OK');
  console.log('Node simulated DOM: native export, selection, input, nested scroll, menu and route back OK');
}
try {
  verifyWebScripts();
  const target='1111111111111111';
  const example={origin:'https://river-sync.sample.workers.dev',target,label:'River 个人同步'};
  const js=object=>'window.RiverSyncConfig = Object.freeze('+JSON.stringify(object)+');';
  assert.deepEqual(publicConfig(js(example)),example);
  assert.throws(()=>publicConfig(js({...example,ticket:'invalid'})));
  assert.throws(()=>publicConfig(js(example)+'\nconsole.log(0)'));
  assert.equal(authorize('isolated','','',''),'');
  assert.equal(authorize('isolated','https://127.0.0.1:38443',target,'ca.pem'),'127.0.0.1');
  for(const value of ['http://127.0.0.1','https://127.0.0.1:443','https://relay.test/',
    'https://u@relay.test','https://relay.test#x','https://relay.test?x','https://riververse.github.io',
    'https://relay.example.com']) assert.throws(()=>authorize('isolated',value,target,''));
  assert.throws(()=>authorize('release','https://relay.test',target,''));
  assert.throws(()=>authorize('release','https://relay.example.com',target,'ca.pem'));
  assert.throws(()=>authorize('isolated','https://relay.test','bad',''));
  assert.equal(authorize('release','https://relay.example.com',target,''),'relay.example.com');
  // 认知课源页面默认离线。隔离副本可切换到唯一测试源，拒绝附加来源和重复的 CSP。
  const page='<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; connect-src \'none\';">';
  const relay='https://relay.test:38443';
  const linked=relayPage(page,'',relay);
  assert.equal(linked,page.replace("connect-src 'none'",'connect-src '+relay));
  assert.equal(relayPage(linked,relay,''),page);
  assert.throws(()=>relayPage(page.replace("connect-src 'none'","connect-src *"),'',relay));
  assert.throws(()=>relayPage(page+page,'',relay));
  assert.throws(()=>relayPage(linked,'',relay));
  console.log('Build origin and test/release isolation OK');
  const assets=process.argv[2]?path.resolve(process.argv[2]):path.join(temp,'assets');
  if(!process.argv[2])run(process.execPath,[path.join(__dirname,'bundle-index.cjs'),'--assets',assets]);
  const conf=publicConfig(fs.readFileSync(path.join(assets,'progress-config.js'),'utf8'));
  const course=fs.readFileSync(path.join(assets,'cognition.html'),'utf8');
  assert.equal(relayPage(course,conf.origin,conf.origin),course,'课件与客户端同步来源必须一致');
  const files=['ReaderPolicy','RiverSites','BundledPages','UpdatePolicy','ReminderKind','IssueCheck']
    .map(name=>path.join(src,name+'.java'));
  files.push(...fs.readdirSync(tests).filter(file=>file.endsWith('.java')).map(file=>path.join(tests,file)));
  run(exe('javac'),['-J-Dstderr.encoding=UTF-8','-encoding','UTF-8','-d',temp,...files]);
  for(const name of ['ReaderPolicyTest','UpdatePolicyTest','BundledPagesTest'])
    run(exe('java'),['-cp',temp,'io.github.riververse.reader.'+name,assets,temp]);
  // 只在仓库已有日报文件时与它比对，缺少存档时单独报告合成样例验证。
  run(exe('java'),['-cp',temp,'io.github.riververse.reader.ReminderTest',path.resolve(__dirname,'..')]);
} finally {
  // temp 为本次独占的临时目录，外部传入的 assets 位于其外，始终只读。
  if(path.dirname(temp)===path.resolve(os.tmpdir())&&path.basename(temp).startsWith('river-native-'))
    fs.rmSync(temp,{recursive:true,force:true});
}

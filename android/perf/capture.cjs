#!/usr/bin/env node
// 专用离线性能测试设备。无 --capture 时不运行 adb，绝不安装、清除、卸载或更改设备设置。
'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {spawnSync}=require('node:child_process');
const {parseArgs}=require('node:util');
const {setTimeout:wait}=require('node:timers/promises');
const display=require('./display.cjs');
const {numericRows,diagnose}=require('./frames.cjs');
const pkg='io.github.riververse.reader.isolated', activity=pkg+'/io.github.riververse.reader.MainActivity';
const events=/^(start|cover|web_ready|committed|content|visible|paused|resumed|tap|probe_start|probe_changed|probe_frame|probe_miss|renderer_gone|failure) (\d{1,20})$/;
const check=(ok,message)=>{if(!ok)throw Error(message)};

/** 只取当前尝试的标签和设备单调时间。无响应、崩溃、旧进程或错序都保留失败行。 */
function sample(raw,resume,since){
  const points={};
  for(const line of raw.split(/\r?\n/)){
    const m=events.exec(line.trim());
    if(m&&BigInt(m[2])>=since)points[m[1]]??=BigInt(m[2]);
  }
  const order=resume?['resumed']:['start','cover','web_ready','content','visible'];
  order.push('probe_start','probe_changed','probe_frame');
  // 探针未完成时按最后可确认的环节定位。严禁把“没有得到正文标记”直接当作白屏。
  const missing=order.find(key=>points[key]==null);
  const fault=['renderer_gone','failure','probe_miss','paused'].find(key=>points[key]!=null);
  const cause=fault||(resume&&points.start!=null?'recreated':null)||(missing?'missing_'+missing:null)||
    (order.some((key,i)=>i&&points[key]<points[order[i-1]])?'out_of_order':null);
  const ok=cause===null;
  const t=points[order[0]], metrics={};
  if(t!=null)for(const [name,value] of Object.entries(points)){
    if(value>=t)metrics[name+'_ms']=Number(value-t)/1e6;
  }
  return {success:ok,elapsed_ms:ok?metrics.probe_frame_ms:null,metrics,...(ok?{}:{cause})};
}

function command(bin,args,allowFailure=false){
  const result=spawnSync(bin,args,{encoding:'utf8',timeout:20000,maxBuffer:8*1024*1024,windowsHide:true});
  if(result.status!==0){if(allowFailure)return '';throw Error('设备或工具命令失败，请检查连接、授权、构建模式和 SDK');}
  return result.stdout.trim();
}

/** 入口参数不带 node 和脚本路径。未指定采集开关时只显示帮助，便于离线自检。 */
async function main(args=process.argv.slice(2)){
  const strings=['serial','apk','out','tier','device','hz','attempts','network','cache','probe','seconds'];
  const {values:o}=parseArgs({args,options:{...Object.fromEntries(strings.map(k=>[k,{type:'string'}])),
    capture:{type:'boolean'},trace:{type:'boolean'},help:{type:'boolean'}}});
  if(o.help||!o.capture){
    console.log('仅预览，不连接设备。详见 android/perf/README.md。');
    console.log('node android/perf/capture.cjs --capture --serial 测试设备 --apk 本机性能包 --out 新目录 --device low-a --tier low --hz 60 --probe cold --attempts 20');
    return;
  }
  const count=Number(o.attempts||1),hz=Number(o.hz),seconds=Number(o.seconds||15);
  check(o.apk&&o.out&&o.serial&&/^[a-zA-Z0-9_.:-]+$/.test(o.serial)&&
    /^(low|mid|emulator)$/.test(o.tier)&&/^[a-zA-Z0-9_-]{1,24}$/.test(o.device||'')&&o.serial!==o.device&&
    Number.isFinite(hz)&&hz>0&&hz<=500&&Number.isInteger(count)&&count>0&&count<=100&&
    Number.isInteger(seconds)&&seconds>=5&&seconds<=180,'请指定测试设备、脱敏代号、刷新率、APK 与新输出目录。');
  check(['cold','resume','observe','screen'].includes(o.probe),'明确指定 --probe cold、resume、observe 或 screen');
  check(!o.trace||o.probe==='observe','跟踪请另跑 --probe observe --trace');
  check(o.probe!=='screen'||(!o.attempts&&!o.seconds),'白屏检查固定取三帧，请去掉次数和时长');
  check(['offline','online','slow'].includes(o.network||'offline')&&['warm','cold','first'].includes(o.cache||'warm'),'请核对缓存和网络标签');
  const sdk=process.env.ANDROID_HOME||'',win=process.platform==='win32';
  const aapt=path.join(sdk,'build-tools','36.0.0',win?'aapt.exe':'aapt');
  const adb=(args,optional)=>command('adb',['-s',o.serial,...args],optional);
  const shell=(...args)=>adb(['shell',...args]);
  const xml=command(aapt,['dump','xmltree',o.apk,'AndroidManifest.xml']);
  check(/E: profileable/.test(xml)&&/android:shell.*0xffffffff/.test(xml)&&
    !/android:debuggable.*0xffffffff|android:networkSecurityConfig/.test(xml),'仅接受离线性能采集包。');
  const apkHash=crypto.createHash('sha256').update(fs.readFileSync(o.apk)).digest('hex');
  const remote=shell('pm','path',pkg).match(/^package:(\/[a-zA-Z0-9._=~+/-]+\/base\.apk)$/);
  check(remote&&shell('sha256sum',remote[1]).split(/\s/)[0]===apkHash,'设备上的独立测试包与所给文件不一致，停止采集。');
  const pid=()=>{const p=adb(['shell','pidof',pkg],true);return /^\d+$/.test(p)?p:'';};
  const build=command(aapt,['dump','badging',o.apk]);
  check(build.includes("package: name='"+pkg+"'"),'测试包名不符');
  const version=build.match(/versionName='([^']+)'/)?.[1];
  const webview=shell('dumpsys','webviewupdate').match(/Current WebView package[^\n]*?,\s*([\d.]+)/i)?.[1]||'unknown';
  const os=shell('getprop','ro.build.version.sdk'), resolution=shell('wm','size').match(/\d+x\d+/g)?.at(-1)||'unknown';
  const metadata={tier:o.tier,device:o.device,hz,version,webview,os,resolution,mode:'profileable',
    assets:apkHash,network:o.network||'offline',cache:o.cache||'warm'};
  const battery=shell('dumpsys','battery');
  fs.mkdirSync(o.out);
  const save=(file,content)=>fs.writeFileSync(path.join(o.out,file),content,{flag:'wx'});
  save('metadata.json',JSON.stringify({...metadata,battery_percent:Number(battery.match(/level:\s*(\d+)/)?.[1])||null,
    battery_temp_tenths_c:Number(battery.match(/temperature:\s*(\d+)/)?.[1])||null},null,2));
  if(o.probe==='screen'){
    // 屏幕检查独立运行，不能在正式计时、系统跟踪或个人设备上取图。
    const app=pid();
    const guard=()=>Boolean(app&&app===pid()&&
      display.focused(shell('dumpsys','window'),shell('dumpsys','activity','activities'),pkg));
    const read=()=>{
      const result=spawnSync('adb',['-s',o.serial,'exec-out','screencap'],
        {timeout:12000,maxBuffer:65*1024*1024,windowsHide:true,stdio:['ignore','pipe','ignore']});
      if(result.status!==0){
        if(Buffer.isBuffer(result.stdout))result.stdout.fill(0);
        throw Error('未获得屏幕帧');
      }
      return result.stdout;
    };
    let report;
    try{report=await display.inspect({guard,read,pause:()=>wait(700)})}
    catch{report={status:'unavailable',frames:[]}}
    save('screen.json',JSON.stringify(report,null,2));
    console.log('屏幕诊断 '+report.status+'。单独诊断，不计入 P01 或 P02 计时。');
    if(report.status!=='varied')process.exitCode=2;
    return;
  }
  if(o.probe==='observe'){
    // 只保留测试进程的数值和帧时间。原始系统跟踪可能含系统元数据，仅留在操作者本机。
    const app=pid();check(app,'请先打开独立测试包');
    const pss=()=>shell('dumpsys','meminfo',app).match(/TOTAL PSS:\s*(\d+)/)?.[1]||'unknown';
    const first=pss();
    const frames=()=>numericRows(shell('dumpsys','gfxinfo',pkg,'framestats'));
    const before=frames();
    console.log('开始观测，秒数 '+seconds);
    if(o.trace){
      const cfg='buffers { size_kb: 32768 fill_policy: RING_BUFFER }\n'+
        'data_sources { config { name: "android.surfaceflinger.frametimeline" } }\n'+
        'data_sources { config { name: "linux.ftrace" ftrace_config { atrace_apps: "'+pkg+'" atrace_categories: "gfx" atrace_categories: "view" } } }\n'+
        'duration_ms: '+(seconds*1000)+'\n';
      const run=spawnSync('adb',['-s',o.serial,'shell','-T','perfetto','--txt','-c','-','-o','-'],
        {input:cfg,timeout:seconds*1000+20000,maxBuffer:48*1024*1024,windowsHide:true});
      check(run.status===0&&run.stdout?.length>128&&run.stdout[0]===10,'未获得有效 Perfetto 数据，检查系统版本和跟踪权限。');
      save('private-trace.pftrace',run.stdout);
    }else await wait(seconds*1000);
    check(pid()===app,'观测期间进程已重建，请单列恢复场景。');
    const after=frames();
    save('frames-before.csv',before.join('\n')+'\n');
    save('frames.csv',after.join('\n')+'\n');
    save('frame-diagnosis.json',JSON.stringify(diagnose(before,after,seconds),null,2));
    save('memory.json',JSON.stringify({app_pss_before_kb:first,app_pss_after_kb:pss()}));
    return;
  }
  const resume=o.probe==='resume';
  for(let i=1;i<=count;i++){
    let result={success:false,elapsed_ms:null,metrics:{}},stage='launch_failed';
    try{
      const previous=pid();
      if(resume){
        check(previous&&shell('dumpsys','activity','activities').split(/\r?\n/).some(line=>
          /ResumedActivity/.test(line)&&line.includes(pkg+'/')),'暖恢复必须从专用测试应用前台开始。');
        shell('input','keyevent','KEYCODE_HOME');await wait(1000);
      } else shell('am','force-stop',pkg);
      const floor=BigInt(Math.floor(Number(shell('cat','/proc/uptime').split(/\s/)[0])*1000))*1000000n;
      shell('am','start','-W','--activity-single-top','-a',pkg+'.PROBE','-n',activity);
      const current=pid();
      stage=!current?'process_missing':'recreated';
      check(current&&(!resume||current===previous),'暖恢复时发生进程重建或进程不可用。');
      stage='log_unavailable';
      for(let tries=0;tries<40;tries++){
        const raw=adb(['logcat','-d','-v','raw','--pid='+current,'RiverPerf:I','*:S']);
        result=sample(raw,resume,floor);
        if(result.success||!result.cause.startsWith('missing_'))break;
        await wait(250);
      }
    }catch{result={...result,success:false,elapsed_ms:null,cause:stage}}
    const row={...metadata,case:resume?'P02/probe':'P01/probe',attempt:i,
      trace:'native-'+i,...result};
    fs.appendFileSync(path.join(o.out,'observations.jsonl'),JSON.stringify(row)+'\n');
    console.log('尝试 '+i+' '+(result.success?'已核对数值和合成回调':'失败，保留样本'));
  }
}
if(require.main===module)main().catch(error=>{console.error(error.code?'采集参数、工具或目录异常，请核对后重试。':error.message);process.exitCode=1;});
module.exports={sample,main};

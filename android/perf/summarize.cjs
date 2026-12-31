#!/usr/bin/env node
'use strict';

// 只读脱敏记录。空输入保留待测设备行，调试或模拟器样本不填入真机验收。
const fs=require('node:fs');
const {basename}=require('node:path');
const HELP=[
  '用法  node android/perf/summarize.cjs [--json] [文件.jsonl ...]',
  '不指定文件输出待测表，传 - 从标准输入读取。默认输出中文 Markdown。',
  '每行一个 JSON 对象。同条件内 attempt 不可重复。输入须先脱敏。',
  '  version,device,webview,hz,mode,network,cache,case,attempt,elapsed_ms,success,trace',
  '  device 和 trace 用设备及跟踪代号。hz、attempt、elapsed_ms 填数字。',
  '  success 填布尔值。失败也记录实测等待时长，确无计时用 null。',
  '  cause 可记录探针失败阶段。仅接受固定代号，不填异常原文。',
  '  tier 取 low（约 4 GB 真机）、mid（中端真机）、emulator（模拟器）。',
  '  mode 取 profileable（可分析构建）或 debug（调试）。未知档位仅汇总。',
  '  os、renderer、resolution、assets 为可选分组条件。',
  '  P01/cold、P01/first、P01/offline 分开，P02/resume 与 P02/rebuild 分开。',
  '  P03/search-zh 和 P03/search-en 分开。P04/toc、prev、next、article、term 分开。',
  '  P03、P04 在 cache 为 hot、warm 或 cached 时比较热缓存预算。',
  '  P05/scroll 与 P05/drag 每行一轮。附 frames 数组，每帧填 duration_ms 和该帧',
  '  实际可用的相对截止时长 deadline_ms，或填实测 frame_count、slow_frames、',
  '  longest_frame_ms。不要仅从刷新率推算慢帧。100 ms 停顿须结合跟踪复查。',
  '  P06 在 attempt 0、10、20、30、50 取样。P06 到 P08 可附 metrics 数值对象，',
  '  如 app_pss_kb、renderer_pss_kb、dom_nodes、requests、transfer_bytes。',
  '同一条件至少 50 次才给 P95。未计时失败导致整体分位数不可计算。'
].join('\n');
const TIERS={low:'约 4 GB 真机',mid:'中端真机',emulator:'模拟器',unknown:'设备档位未注明'};
const REQUIRED=['version','device','webview','mode','network','cache','case'];
const OPTIONAL=['tier','os','renderer','resolution','assets'];
const positive=x=>Number.isFinite(x)&&x>0;
const time=x=>Number.isFinite(x)&&x>=0;
const count=x=>Number.isSafeInteger(x)&&x>=0;
function check(valid,message){if(!valid)throw Error(message)}

/** P05 按每帧实际时间预算判断，支持直接读取等效跟踪工具给出的整轮结果。 */
function frameStats(row){
  let {frame_count:total,slow_frames:slow,longest_frame_ms:longest}=row;
  if(row.frames!==undefined){
    check([total,slow,longest].every(x=>x===undefined),'逐帧与整轮数据只能选一种');
    check(Array.isArray(row.frames)&&row.frames.length,'逐帧数据不能为空');
    total=row.frames.length;
    slow=longest=0;
    for(const frame of row.frames){
      check(time(frame?.duration_ms)&&positive(frame?.deadline_ms),'每帧需有效耗时和截止时长');
      if(frame.duration_ms>frame.deadline_ms)slow++;
      longest=Math.max(longest,frame.duration_ms);
    }
  }
  if([total,slow,longest].every(x=>x===undefined))return null;
  check(count(total)&&total>0&&count(slow)&&slow<=total&&time(longest),'帧总数、慢帧数或最长帧无效');
  return {total,slow,slow_ratio:slow/total,longest_ms:longest};
}

/** 输入有误就停止，避免静默跳过异常记录。错误只报行号，不回显可能含正文的原始行。 */
function parseJsonl(text,source='输入'){
  const rows=[];
  for(const [n,line] of text.replace(/^\uFEFF/,'').split(/\r?\n/).entries()){
    if(!line.trim())continue;
    try{rows.push(JSON.parse(line))}
    catch{throw Error(source+' 第 '+(n+1)+' 行不是有效 JSON')}
  }
  return rows;
}

function validate(row){
  check(row&&typeof row==='object'&&!Array.isArray(row),'每行应为对象');
  for(const field of [...REQUIRED,...OPTIONAL,'trace']){
    if(OPTIONAL.includes(field)&&row[field]===undefined)continue;
    const value=row[field];
    check(typeof value==='string'&&value.trim()&&!/[\r\n]/.test(value),'字段缺失或无效 '+field);
  }
  check(row.tier===undefined||Object.hasOwn(TIERS,row.tier),'设备档位无效');
  check(positive(row.hz),'刷新率必须为正数');
  check(/^P0[1-8](?:\/[^\s]+)?$/.test(row.case),'用例应为 P01 至 P08，可附子项');
  check(count(row.attempt)&&(row.attempt>0||row.case.startsWith('P06')),'尝试编号无效');
  check(typeof row.success==='boolean','成功标志必须是布尔值');
  if(row.cause!==undefined)check(!row.success&&typeof row.cause==='string'&&
    /^(?:renderer_gone|failure|probe_miss|paused|recreated|out_of_order|process_missing|launch_failed|log_unavailable|missing_(?:start|cover|web_ready|content|visible|probe_start|probe_changed|probe_frame|resumed))$/.test(row.cause),
    '失败阶段代号无效');
  check(time(row.elapsed_ms)||(!row.success&&row.elapsed_ms===null),'缺少有效耗时，未计时失败请显式填 null');
  if(row.metrics!==undefined){
    check(row.metrics&&!Array.isArray(row.metrics)&&typeof row.metrics==='object'&&
      Object.entries(row.metrics).every(([k,v])=>/^[a-z][a-z0-9_]*$/i.test(k)&&Number.isFinite(v)),
      'metrics 仅接收数值指标');
  }
}

/** 仅对明确预算做数值比较。功能、主线程归因和停顿复现仍需结合跟踪复核。 */
function assess(g){
  const {case:name,network,cache,samples,measured,failures,median_ms,p95_ms}=g;
  if(failures)return '存在失败，须复查';
  if(!measured)return '仅供诊断';
  if(name.startsWith('P05')){
    if(samples.some(r=>!r.frame_stats))return '缺帧记录';
    if(samples.some(r=>r.frame_stats.slow_ratio>=0.05))return '慢帧占比超预算';
    if(samples.some(r=>r.frame_stats.longest_ms>=100))return '有 ≥100 ms 停顿，须复查';
    const duration={'P05/scroll':60000,'P05/drag':30000}[name];
    if(!duration)return '请区分滚动和拖图';
    return samples.length<3||samples.some(r=>r.elapsed_ms<duration)?'轮数或时长不足':'慢帧占比达标';
  }
  if(name.startsWith('P06')){
    const missing=[0,10,20,30,50].filter(n=>!samples.some(r=>r.attempt===n&&Object.keys(r.metrics||{}).length));
    return missing.length?'缺采样轮次 '+missing.join('、'):'须复查资源增长与退出清理';
  }
  const hot=/^(?:hot|warm|cached|热|热缓存|已缓存)$/i.test(cache);
  if((name.startsWith('P01')||name==='P02/resume')&&samples.length<20)return '样本不足';
  const within=ok=>ok?'耗时达标':'耗时超预算';
  if(name==='P01/cold'&&!/offline|断网|离线/i.test(network))return within(median_ms<=1500);
  if(name==='P02/resume')return within(median_ms<=500);
  if(hot&&/^P03\/search(?:-zh|-en)?$/.test(name))return p95_ms===null?'样本不足':within(p95_ms<=100);
  if(hot&&/^P04\/(?:toc|prev|next|article|term)$/.test(name))return p95_ms===null?'样本不足':within(p95_ms<=200);
  return '单列，须复查跟踪';
}

/** 按相同条件分组。保留全部尝试和顺序，仅对耗时副本排序。 */
function summarize(rows){
  const groups=new Map();
  for(const [index,row] of rows.entries()){
    try{
      validate(row);
      const dims=Object.fromEntries([...REQUIRED,'hz',...OPTIONAL].map(k=>[k,row[k]??(k==='tier'?'unknown':null)]));
      const key=JSON.stringify(dims);
      if(!groups.has(key))groups.set(key,{...dims,samples:[],seen:new Set()});
      const group=groups.get(key);
      check(!group.seen.has(row.attempt),'同条件下尝试编号重复');
      group.seen.add(row.attempt);
      const {attempt,elapsed_ms,success,trace,metrics,cause}=row;
      group.samples.push({attempt,elapsed_ms,success,trace,metrics,cause,
        frame_stats:row.case.startsWith('P05')?frameStats(row):undefined});
    }catch(e){throw Error('第 '+(index+1)+' 条记录错误，'+e.message)}
  }
  const results=[];
  for(const {seen,...g} of groups.values()){
    const n=g.samples.length;
    const sorted=g.samples.map(r=>r.elapsed_ms).filter(time).sort((a,b)=>a-b);
    const mid=Math.floor(n/2);
    g.attempts=n;
    g.failures=g.samples.filter(r=>!r.success).length;
    g.untimed=n-sorted.length;
    g.median_ms=g.untimed?null:n%2?sorted[mid]:(sorted[mid-1]+sorted[mid])/2;
    g.p95_ms=!g.untimed&&n>=50?sorted[Math.ceil(95*n/100)-1]:null;
    g.slowest_ms=sorted.at(-1)??null;
    g.measured=g.mode==='profileable'&&['low','mid'].includes(g.tier);
    g.assessment=assess(g);
    results.push(g);
  }
  const coverage=[];
  for(let i=1;i<=8;i++){
    const id='P0'+i;
    const status=tier=>results.some(g=>g.tier===tier&&g.case.startsWith(id)&&
      (tier==='emulator'||g.measured))?'有样本':'待测';
    coverage.push({case:id,low:status('low'),mid:status('mid'),emulator:status('emulator')});
  }
  return {coverage,groups:results};
}

const cell=x=>String(x??'—').replaceAll('|','\\|').replaceAll('<','&lt;');
function render({coverage,groups}){
  const lines=['# Android 性能样本','','|场景|约 4 GB 真机|中端真机|模拟器|','|---|---|---|---|'];
  for(const c of coverage)lines.push('|'+[c.case,c.low,c.mid,c.emulator].join('|')+'|');
  lines.push('','有样本仅表示收到记录。耗时单位为毫秒。少于 50 次不报 P95，有未计时失败时不报整体分位数。');
  for(const g of groups){
    lines.push('','## '+[g.case,TIERS[g.tier],g.device,g.version].map(cell).join(' · '),'',
      'WebView '+[g.webview,g.hz+' Hz',g.mode,g.network,g.cache,g.os,g.renderer,g.resolution,g.assets].filter(Boolean).map(cell).join(' · '),'',
      '|尝试|失败|未计时|中位数|P95|已知最慢|判断|','|---|---|---|---|---|---|---|',
      '|'+[g.attempts,g.failures,g.untimed,g.median_ms,g.p95_ms,g.slowest_ms,g.assessment].map(cell).join('|')+'|','',
      '|序号|耗时|结果|跟踪编号|帧与指标|','|---|---|---|---|---|');
    for(const r of g.samples){
      const f=r.frame_stats;
      const details=Object.entries(r.metrics||{}).map(([k,v])=>k+'='+v);
      if(r.cause)details.unshift('诊断 '+r.cause);
      if(f)details.unshift('慢帧 '+f.slow+'/'+f.total+'（'+(100*f.slow_ratio).toFixed(3)+'%），最长 '+f.longest_ms+' ms');
      lines.push('|'+[r.attempt,r.elapsed_ms,r.success?'成功':'失败',r.trace,details.join('，')].map(cell).join('|')+'|');
    }
  }
  return lines.join('\n');
}

if(require.main===module){
  const args=process.argv.slice(2);
  if(args.includes('--help'))console.log(HELP);
  else try{
    const files=args.filter(a=>a!=='--json');
    const rows=files.flatMap(file=>{
      check(!file.startsWith('-')||file==='-','未知选项，请用 --help 查看用法');
      return parseJsonl(fs.readFileSync(file==='-'?0:file,'utf8'),basename(file));
    });
    const report=summarize(rows);
    console.log(args.includes('--json')?JSON.stringify(report,null,2):render(report));
  }catch(e){console.error(e.code?'无法读取输入文件，请核对文件名和权限':e.message);process.exitCode=1}
}
module.exports={parseJsonl,summarize,render};

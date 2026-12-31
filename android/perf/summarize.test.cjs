'use strict';
// 全部输入只在测试进程内生成。以下数值用于校验统计规则，不表示任何设备的测量结果。
const assert=require('node:assert/strict');
const test=require('node:test');
const {execFileSync}=require('node:child_process');
const {summarize,parseJsonl,render}=require('./summarize.cjs');
const row=(patch={})=>({
  version:'sample',device:'test-a',webview:'test-view',hz:60,mode:'profileable',tier:'low',
  network:'online',cache:'hot',case:'P03/search-zh',attempt:1,elapsed_ms:5,success:true,trace:'test',...patch
});
const series=(n,patch={})=>Array.from({length:n},(_,i)=>row({attempt:i+1,elapsed_ms:i+1,...patch}));
const group=rows=>summarize(rows).groups[0];

test('无设备保留待测行。模拟器、调试版和未知设备不充当低端或中端真机',()=>{
  const empty=summarize([]);
  assert.equal(empty.groups.length,0);
  assert.equal(empty.coverage.length,8);
  assert.equal(render(empty).match(/待测/g).length,24);
  const report=summarize([row({tier:'emulator'}),row({mode:'debug'}),row({tier:undefined})]);
  assert.deepEqual(report.coverage[2],{case:'P03',low:'待测',mid:'待测',emulator:'有样本'});
  assert.ok(report.groups.every(g=>g.assessment==='仅供诊断'));
});

test('中位数取有序中间值，P95 至少 50 个，排序不改变原始顺序',()=>{
  const samples=series(50).reverse();
  assert.equal(group(series(49)).median_ms,25);
  assert.equal(group(series(49)).p95_ms,null);
  const g=group(samples);
  assert.equal(g.median_ms,25.5);
  assert.equal(g.p95_ms,48);
  assert.equal(g.slowest_ms,50);
  assert.equal(group(series(100)).p95_ms,95);
  assert.equal(g.samples[0].elapsed_ms,50);
  assert.equal(samples[0].elapsed_ms,50);
});

test('有实测等待的失败照常计入。无计时失败保留编号并使分位数不可计算',()=>{
  const samples=series(50);
  Object.assign(samples[0],{success:false,elapsed_ms:3000,trace:'failure-id'});
  const g=group(samples);
  assert.equal(g.failures,1);
  assert.equal(g.attempts,50);
  assert.equal(g.slowest_ms,3000);
  assert.equal(g.median_ms,26.5);
  assert.equal(g.p95_ms,49);
  assert.match(g.assessment,/失败/);
  samples[0].elapsed_ms=null;
  const incomplete=group(samples);
  assert.equal(incomplete.untimed,1);
  assert.equal(incomplete.median_ms,null);
  assert.equal(incomplete.p95_ms,null);
  assert.equal(incomplete.slowest_ms,50);
  assert.match(render(summarize(samples)),/失败\|failure-id/);
});

test('按所有可变条件分组。相同条件不能重复计入一次尝试',()=>{
  const changes={version:'other',device:'test-b',webview:'test-v2',hz:120,mode:'debug',tier:'mid',network:'offline',
    cache:'cold',case:'P03/search-en',os:'other-os',renderer:'other-view',resolution:'test-size',assets:'different'};
  const variants=Object.entries(changes).map(([name,value])=>row({[name]:value}));
  assert.equal(summarize([row(),...variants]).groups.length,variants.length+1);
  assert.throws(()=>summarize([row(),row()]),/重复/);
});

test('P01 到 P04 预算包含等号，样本不足不判通过，冷索引或离线条件单列',()=>{
  for(const [name,n,limit] of [['P01/cold',20,1500],['P02/resume',20,500],['P03/search-en',50,100],['P04/toc',50,200]]){
    const opt={case:name,elapsed_ms:limit};
    assert.equal(group(series(n,opt)).assessment,'耗时达标');
    assert.equal(group(series(n-1,opt)).assessment,'样本不足');
    assert.equal(group(series(n,{...opt,elapsed_ms:limit+0.1})).assessment,'耗时超预算');
  }
  assert.match(group(series(20,{case:'P01/cold',network:'offline'})).assessment,/单列/);
  assert.match(group(series(50,{cache:'cold'})).assessment,/单列/);
});

test('P05 每帧使用自身截止时长，各轮独立比较，5% 及 100 ms 不能放过',()=>{
  const p={case:'P05/scroll',elapsed_ms:60000,frame_count:3000,slow_frames:0,longest_frame_ms:16};
  const rounds=series(3,p);
  assert.equal(group(rounds).assessment,'慢帧占比达标');
  rounds[1].slow_frames=150;
  assert.equal(group(rounds).assessment,'慢帧占比超预算');
  Object.assign(rounds[1],{slow_frames:1,longest_frame_ms:100});
  assert.match(group(rounds).assessment,/100 ms/);
  const frames=[{duration_ms:12,deadline_ms:16.7},{duration_ms:12,deadline_ms:8.3},{duration_ms:8,deadline_ms:8}];
  const f=group([row({case:'P05/drag',frames})]).samples[0].frame_stats;
  assert.deepEqual(f,{total:3,slow:1,slow_ratio:1/3,longest_ms:12});
  assert.throws(()=>group([row({...p,frames})]),/只能选一种/);
  assert.throws(()=>group([row({...p,slow_frames:3001})]),/慢帧数/);
  assert.match(group(series(3,{...p,elapsed_ms:59000})).assessment,/时长不足/);
  assert.match(group([row({case:'P05/drag'})]).assessment,/缺帧记录/);
});

test('P06 基线为第 0 轮，缺少采样须说明。P07、P08 保留数值指标并留待人工复核',()=>{
  const snapshots=[0,10,20,30,50].map(attempt=>row({case:'P06',attempt,metrics:{app_pss_kb:100}}));
  assert.match(group(snapshots).assessment,/退出清理/);
  assert.match(group(snapshots.slice(1)).assessment,/缺采样轮次 0/);
  for(const name of ['P07/429','P08/article']){
    const sample=row({case:name,metrics:{requests:10,transfer_bytes:100}});
    assert.match(render(summarize([sample])),/requests=10，transfer_bytes=100/);
    assert.match(group([sample]).assessment,/须复查/);
  }
});

test('错误输入不静默过滤，也不回显原行。支持带 BOM 的多行 JSON',()=>{
  const input='\uFEFF'+JSON.stringify(row())+'\r\n\r\n'+JSON.stringify(row({attempt:2}));
  assert.equal(group(parseJsonl(input)).attempts,2);
  assert.throws(()=>parseJsonl(input+'\nINVALID'),/第 4 行不是有效 JSON$/);
  for(const wrong of [{success:1},{elapsed_ms:-1},{elapsed_ms:null},{hz:0},{attempt:0},{case:'P09'},
    {tier:'unknown-tier'},{trace:''},{metrics:{secret:'private'}}]){
    assert.throws(()=>summarize([row(wrong)]),/第 1 条记录/);
  }
});

test('命令行无文件不虚构实测，标准输入和 JSON 输出可串联',()=>{
  const cli=(args,input='')=>execFileSync(process.execPath,[require.resolve('./summarize.cjs'),...args],
    {input,encoding:'utf8',windowsHide:true});
  assert.equal(JSON.parse(cli(['--json'])).groups.length,0);
  assert.match(cli(['--help']),/用法/);
  assert.equal(JSON.parse(cli(['-','--json'],JSON.stringify(row()))).groups[0].attempts,1);
});
test('保存启动失败阶段但不允许错误正文进入摘要',()=>{
  const failed=row({case:'P01/probe',success:false,elapsed_ms:null,cause:'missing_visible'});
  assert.match(render(summarize([failed])),/诊断 missing_visible/);
  assert.throws(()=>summarize([{...failed,cause:'private details'}]),/失败阶段代号无效/);
  assert.throws(()=>summarize([row({cause:'failure'})]),/失败阶段代号无效/);
});

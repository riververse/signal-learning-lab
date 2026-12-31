'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const {numericRows,diagnose}=require('./frames.cjs');
const keys='Flags,IntendedVsync,FrameDeadline,FrameCompleted,SyncQueued,';
const fake=(start,budget,time,flag=0)=>[flag,start,start+budget,start+time,start+1].map(n=>n*1e6).join(',');

test('截取数值行，处理尾逗号、多窗口、旧数据与重复项',()=>{
  const pre=numericRows('Window secret\r\n'+keys+'\n'+fake(10,16,600));
  assert.equal(pre.length,2);
  const later=numericRows([keys,fake(10,16,600),fake(30,16,12),keys,fake(30,16,12),fake(42,8,12)].join('\n'));
  const d=diagnose(pre,later,60);
  assert.equal(d.frame_count,2);assert.equal(d.slow_ratio,.5);
  assert.equal(d.excluded.old,1);assert.equal(d.excluded.duplicate,1);
  assert.equal(d.at_least_100ms,0);assert.equal(d.span_ms,24);
  assert.equal(d.scope,'diagnostic-only');assert.equal(d.requested_ms,60000);
});
test('相等不算超时，100 毫秒保留，识别绝对截止值、主线程提交和后续区间',()=>{
  const raw=[keys,fake(100,8,8),fake(110,16,100),fake(210,16,201,1)];
  const d=diagnose([],raw,30);
  assert.equal(d.slow_frames,1);assert.equal(d.at_least_100ms,1);
  assert.equal(d.excluded.flagged,1);assert.equal(d.baseline_seen,false);
  assert.deepEqual(d.worst,{duration_ms:100,deadline_ms:16,before_sync_ms:1,after_sync_ms:99});
});
test('旧系统缺列、字段顺序变化、未完成帧与哨兵值都单独处理',()=>{
  const bad=['Flags,FrameCompleted,IntendedVsync,','0,9000,8000,',keys,'0,100,200,0,','0,110,400,9223372036854775807,'];
  const d=diagnose([],bad,30);
  assert.equal(d.excluded.missing_deadline,1);assert.equal(d.excluded.invalid,2);
  assert.equal(d.slow_ratio,null);assert.equal(d.worst,null);
  const good=diagnose([],['Flags,FrameCompleted,FrameDeadline,IntendedVsync,','0,26000000,25000000,16000000,'],30);
  assert.deepEqual(good.worst,{duration_ms:10,deadline_ms:9});
});

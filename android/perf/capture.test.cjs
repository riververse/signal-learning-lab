'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const {sample}=require('./capture.cjs');
const sequence=(...names)=>names.map((name,i)=>name+' '+(i+1)*1000000).join('\n');
const cold=['start','cover','web_ready','content','visible','probe_start','probe_changed','probe_frame'];
test('默认命令不使用 ADB，路径不存在仍只显示帮助',()=>{
  const output=execFileSync(process.execPath,[require.resolve('./capture.cjs')],{encoding:'utf8',env:{...process.env,PATH:''}});
  assert.match(output,/仅预览/);
});
test('封面、内容就绪和 JS 改数都不能单独当成成功',()=>{
  for(let i=0;i<cold.length;i++)assert.equal(sample(sequence(...cold.slice(0,i)),false,0n).success,false);
  const r=sample(sequence(...cold),false,0n);
  assert.equal(r.elapsed_ms,7);assert.equal(r.success,true);
  assert.equal(sample(sequence(...cold),false,2000000n).success,false);
});
test('暖恢复拒绝新进程，异常和时间乱序不冒充成功',()=>{
  const warm=['resumed',...cold.slice(-3)];
  assert.equal(sample(sequence(...warm),true,0n).success,true);
  for(const event of ['start','failure','probe_miss','renderer_gone'])
    assert.equal(sample(sequence(event,...warm),true,0n).success,false);
  assert.equal(sample(sequence(...warm.reverse()),true,0n).success,false);
});
test('日志只解析允许的数值标记',()=>{
  const s=sample(sequence(...cold)+'\nother 45000000\nfailure synthetic',false,0n);
  assert.equal(s.success,true);assert.ok(!('other_ms' in s.metrics));
});
test('失败归因保留最后可识别环节，异常和进程重建优先',()=>{
  const cause=(list,resume=false)=>sample(sequence(...list),resume,0n).cause;
  for(let n=0;n<cold.length;n++)assert.equal(cause(cold.slice(0,n)),'missing_'+cold[n]);
  assert.equal(cause([...cold,'renderer_gone']),'renderer_gone');
  assert.equal(cause([...cold,'paused']),'paused');
  assert.equal(cause([...cold,'failure']),'failure');
  assert.equal(cause([...cold,'probe_miss']),'probe_miss');
  assert.equal(cause(['start','resumed'],true),'recreated');
  assert.equal(cause([...cold].reverse()),'out_of_order');
  assert.equal(cause(cold),undefined);
});

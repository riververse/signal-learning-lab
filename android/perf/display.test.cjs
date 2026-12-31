'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const {frame,focused,inspect}=require('./display.cjs');

// 合成的是屏幕输入缓冲区，不访问 ADB，也不加载个人数据。
function raw(value,header=16,format=1){
  const w=96,h=180;
  const b=Buffer.alloc(header+w*h*4);
  [w,h,format].forEach((n,i)=>b.writeUInt32LE(n,i*4));
  for(let j=header;j<b.length;j+=4){
    const y=Math.floor((j-header)/(4*w));
    const v=y<20||y>=160?70:value;
    b[j]=b[j+1]=b[j+2]=v;
    b[j+3]=255;
  }
  return b;
}
test('识别白、黑、纯色的正文，保留导航图案也不会掩盖中部白屏',()=>{
  assert.equal(frame(raw(255)).kind,'white');
  assert.equal(frame(raw(0,12,2)).kind,'black');
  assert.equal(frame(raw(122,16,5)).kind,'solid');
  const b=raw(248);b.fill(53,96*4*66,96*4*72);
  assert.equal(frame(b).kind,'varied');
});
test('透明、损坏、超大尺寸和不支持格式不强行给出诊断',()=>{
  const b=raw(0);b.fill(0,16);
  assert.throws(()=>frame(b),/透明/);
  assert.throws(()=>frame(raw(1,14)),/尺寸不一致/);
  assert.throws(()=>frame(raw(0,16,4)),/格式/);
  b.writeUInt32LE(0xffffffff,0);
  assert.throws(()=>frame(b),/尺寸/);
});
test('仅在独立包位于前台且独占焦点时取样',()=>{
  const p='io.github.riververse.reader.isolated';
  const windows='mCurrentFocus=Window{1234 u0 '+p+'/io.github.riververse.reader.MainActivity}';
  const task='topResumedActivity=ActivityRecord{aaa u0 '+p+'/.MainActivity t50}';
  assert.ok(focused(windows,task,p));
  for(const other of [windows.replace(p,p+'.other'),windows+'\nmInputShown=true',windows+'\n'+windows,'mCurrentFocus=null'])
    assert.ok(!focused(other,task,p));
  assert.ok(!focused(windows,task.replace(p,p+'.other'),p));
});
test('焦点改变立即停止，检查结束后清零图像内存',async()=>{
  let attempts=0;
  const b=raw(255);
  const result=await inspect({guard:()=>++attempts===1,read:()=>b});
  assert.deepEqual(result,{status:'focus-changed',frames:[]});
  assert.ok(b.every(n=>n===0));
  const r=await inspect({guard:()=>false,read:()=>assert.fail()});
  assert.equal(r.status,'focus-changed');
});
test('两次检查间隔共三帧，区分持续与偶发纯色，结果仅带数字特征和分类',async()=>{
  for(const [count,status] of [[3,'persistent-flat'],[1,'intermittent-flat'],[0,'varied']]){
    const originals=[];
    let delays=0;
    const result=await inspect({guard:()=>true,pause:()=>{delays++},read:()=>{
      const b=raw(255);
      if(originals.length>=count)b.fill(53,96*4*66,96*4*72);
      originals.push(b);return b;
    }});
    assert.equal(delays,2);assert.equal(result.status,status);
    assert.equal(result.frames.length,3);
    assert.deepEqual(Object.keys(result.frames[0]),['width','height','samples','flat_ratio','kind']);
    assert.ok(originals.every(b=>b.every(n=>n===0)));
  }
});

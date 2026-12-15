// 验证十个示教模型的参数边界、锚点和频谱，直接执行 node test-math-path.cjs。
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const lessons=require('./math-path.js');
const home=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const equal=(x,y)=>assert.ok(Math.abs(x-y)<1e-9,x+' ≠ '+y);
assert.equal(new Set(lessons.map(c=>c.id)).size,10);
let checked=0;
for(const l of lessons){
  assert.ok(home.includes('math-path.html#'+l.id));
  const target=l.more[1].split(/[?#]/)[0];
  assert.ok(fs.existsSync(path.join(__dirname,target)));
  const [, , min,max,step]=l.input;
  for(let i=0;i<=Math.round((max-min)/step);i++){
    const m=l.calc(min+i*step);
    assert.ok(m.result&&m.explain&&m.legend);
    assert.doesNotMatch(JSON.stringify(m),/null|NaN|Infinity|undefined/);
    if(m.range)for(const n of [m.lines,m.bars,m.dots].flat(2).filter(v=>v!=null))assert.ok(n>=m.range[0]&&n<=m.range[1]);
    checked++;
  }
}
const run=(id,v)=>lessons.find(l=>l.id===id).calc(v);
for(const f of [6,10,15,24]){
  const bars=run('fourier',f*60).bars;
  equal(bars[f],6);equal(bars[f*2],3);equal(bars[50],4);
  equal(bars.reduce((s,n)=>s+n,0),13);
}
equal(run('laplace',5).mark[1],run('z-transform',5).dots[2]);
equal(run('kalman',2).mark[1],12);
equal(run('state',100).mark[1],19);
equal(run('pll',1).dots[1],0);
equal(run('measure',5).dots[1],60000/5120);
console.log('已检查十步数学路线共 '+checked+' 种输入。');

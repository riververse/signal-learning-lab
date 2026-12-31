/* 录下 Chrome 实际绘制的视口帧，保留操作前后的停顿和动画。
 * 测试环境没有外部视频编码器。将录屏帧按浏览器时间戳存进独立 HTML，
 * 便于离线拖动、按动作回看，或核对某个输入和紧随其后的判定。 */
'use strict';
const fs = require('node:fs');
const {performance} = require('node:perf_hooks');

/** 每组场景使用独立上下文。attach 只接受本脚本创建的本机合成页面。 */
function replay() {
  const frames = [], cues = [];
  let total = 0, started, client;
  const clock = () => total + Math.round(performance.now() - started);
  async function attach(page) {
    if (client) throw Error('上一段录屏尚未结束');
    if (!page.url().startsWith('http://127.0.0.1:8317/signal-learning-lab/start/')) throw Error('仅录制本机隔离样本');
    const c = client = await page.context().newCDPSession(page);
    started = performance.now();
    c.on('Page.screencastFrame', ({data,sessionId}) => {
      c.send('Page.screencastFrameAck', {sessionId}).catch(() => {});
      if (client !== c || frames.at(-1)?.[1] === data) return;
      const t = clock();
      // 按时间桶限帧。保留每桶最后一次绘制，避免丢失停住后的判定。
      if (Math.floor(t / 40) === Math.floor((frames.at(-1)?.[0] ?? -100) / 40) && frames.length > 1) frames.pop();
      frames.push([t, data]);
    });
    await c.send('Page.startScreencast', {format:'jpeg', quality:88, everyNthFrame:1});
  }
  function cue(title, detail) {
    if (client) cues.push([clock(), title, detail]);
  }
  async function detach() {
    if (!client) return;
    await client.send('Page.stopScreencast');
    await client.detach();
    total = clock();
    client = null;
  }
  function write(file) {
    if (client || frames.length < 2 || !cues.length) throw Error('请在录屏结束后生成回放。');
    const data = JSON.stringify({frames,cues,total}).replaceAll('<','\\u003c');
    const ui = `<!DOCTYPE html>
<html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline';script-src 'unsafe-inline';img-src data:">
<title>江河奔涌 · 随身版交互录屏</title>
<style>
*{box-sizing:border-box}body{background:#f3f3eb;color:#12353b;margin:0;font:16px/1.55 system-ui,sans-serif}
main{display:grid;grid-template-columns:minmax(250px,390px) minmax(300px,450px);justify-content:center;align-items:center;gap:clamp(20px,5vw,64px);min-height:100svh;padding:20px}
img{width:auto;max-width:100%;height:auto;max-height:calc(100svh - 40px);aspect-ratio:390/844;justify-self:center;box-shadow:0 10px 40px #18363124;background:#faf9f3}
small,output{color:#54716f;font-variant-numeric:tabular-nums}h1{font:600 29px/1.4 Georgia,'SimSun',serif;margin:8px 0 0}
h2{font-size:19px;margin:16px 0 4px}p{min-height:3.15em;margin:0 0 18px}button,select{font:inherit;border:0;color:inherit;background:transparent;cursor:pointer}
input{width:100%;margin:0 0 12px;accent-color:#096758}header{display:flex;gap:12px;align-items:center}
#play{border-radius:10px;background:#096758;color:white;padding:9px 20px}select{margin-left:auto}nav{max-height:40svh;overflow:auto;margin-top:18px;border-top:1px solid #cbdbd4}
nav button{display:block;text-align:left;width:100%;padding:10px;font-size:15px;border-bottom:1px solid #cbdbd4}
nav button[aria-current=true]{background:#d2eae0;color:#075950;font-weight:bold}button:hover{background:#e6efe9}
@media(max-width:670px){main{display:flex;flex-direction:column;align-items:center;padding:10px;gap:12px}img{max-height:58svh}section{width:100%;max-width:450px}h1{display:none}h2{margin-top:6px;font-size:16px}p{font-size:14px;margin-bottom:8px}nav{max-height:28svh}}
</style>
<main><img id="screen" alt="手机视口实际录屏"><section>
<small>Chrome 手机视口 · 390 × 844 · 合成记录</small>
<h1>江河奔涌 · 随身版交互录屏</h1>
<h2 id="title"></h2><p id="detail"></p>
<input id="seek" type="range" min="0" step="25" value="0" aria-label="播放位置">
<header><button id="play">播放</button><output id="time"></output>
<select id="rate" aria-label="播放速度"><option value="0.5">半速</option><option value="1" selected>原速</option><option value="1.5">1.5 倍</option><option value="2">2 倍</option></select></header>
<nav aria-label="按操作跳转"></nav>
</section></main>
<script>
const {frames,cues,total}=${data};
const q=id=>document.getElementById(id),seek=q('seek'),play=q('play'),nav=document.querySelector('nav');
let position=0,playing=false,last=0,active=-1,shown=-1;
const fmt=ms=>Math.floor(ms/60000)+'∶'+String(Math.floor(ms/1000)%60).padStart(2,'0');
const locate=(rows,t)=>{let a=0,b=rows.length;while(a+1<b){const mid=(a+b)>>1;if(rows[mid][0]<=t)a=mid;else b=mid}return a};
seek.max=total;
function render(t){
  position=Math.max(0,Math.min(t,total));
  const i=locate(frames,position),j=locate(cues,position);
  if(i!==shown){q('screen').src='data:image/jpeg;base64,'+frames[i][1];shown=i}
  if(active!==j){
    if(active>=0)nav.children[active].removeAttribute('aria-current');
    q('title').textContent=cues[j][1];q('detail').textContent=cues[j][2];active=j;
    const b=nav.children[j];b.setAttribute('aria-current','true');
    const item=b.getBoundingClientRect(),box=nav.getBoundingClientRect();
    if(item.bottom>box.bottom||item.top<box.top)nav.scrollTop+=item.top-box.top-8;
  }
  seek.value=position;q('time').textContent=fmt(position)+' / '+fmt(total);
  if(position===total)pause();
}
let task;
function pause(){playing=false;play.textContent=position===total?'重播':'播放';cancelAnimationFrame(task)}
function tick(now){if(!playing)return;render(position+(now-last)*Number(q('rate').value));last=now;if(playing)task=requestAnimationFrame(tick)}
function start(){if(playing)return;if(position===total)render(0);playing=true;play.textContent='暂停';last=performance.now();task=requestAnimationFrame(tick)}
for(const [ms,title] of cues){const b=document.createElement('button');b.textContent=fmt(ms)+'　'+title;b.onclick=()=>{render(ms);start()};nav.append(b)}
play.onclick=()=>playing?pause():start();seek.oninput=()=>render(+seek.value);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
document.addEventListener('keydown',e=>{if(e.target!==document.body)return;if(e.code==='Space'){e.preventDefault();play.click()}else if(e.key==='ArrowLeft')render(position-2000);else if(e.key==='ArrowRight')render(position+2000)});
render(0);
</script></html>`;
    fs.writeFileSync(file, ui);
    return {frames:frames.length, durationMs:total, chapters:cues};
  }
  return {attach, cue, detach, write};
}
module.exports = {replay};

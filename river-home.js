/* Signal decomposition: actual samples, user-driven updates only; no progress/storage changes. */
(()=>{
'use strict';
const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s));
const M={signal:(t,a)=>a*Math.sin(4*Math.PI*t)+.35*Math.sin(12*Math.PI*t)+.18*Math.sin(28*Math.PI*t)};
const pal={blue:'#3361d8',violet:'#6c4fce',cyan:'#2d7391',ink:'#192c43',muted:'#586b82',rule:'#d9e1ec'};
const points=(arr)=>arr.map((p,i)=>(i?'L':'M')+p.map(v=>v.toFixed(2)).join(',')).join(' ');
const svgPath=(ps,color,width=2,extras='')=>`<path d="${points(ps)}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round" ${extras}/>`;
const text=(x,y,t,size=12,fill=pal.muted,extras='')=>`<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" ${extras}>${t}</text>`;
const line=(x1,y1,x2,y2,color=pal.rule,extras='')=>`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" ${extras}/>`;
const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
if($('#river-signal-art')){
 let split=true;
 function draw(){
  const amplitude=Number($('#river-amplitude').value);$('#river-amplitude-output').textContent=amplitude.toFixed(2);
  let b='<title>2、6、14 Hz 的分量与合成波形；分量共用幅值比例，合成图独立缩放</title>';
  // The component and output panels share a time axis, not their amplitude scales.
  // Straight lanes keep phase aligned; no perspective or decorative signal is drawn.
  const mobile=window.innerWidth<=760;
  const w=mobile?380:660,h=mobile?270:336;
  const left=mobile?50:74,right=w-(mobile?15:26),width=right-left;
  const top=mobile?27:28, lanes=mobile?[45,86,127]:[53,104,155];
  const labelY=mobile?170:211,sumY=mobile?207:255,bottom=mobile?244:303;
  const scale=mobile?12.7:16, sumScale=mobile?16:23;
  const labels=mobile?12:14;
  const font='font-family="system-ui,sans-serif"';
  const fig=$('#river-signal-art');
  fig.setAttribute('viewBox',`0 0 ${w} ${h}`);
  fig.setAttribute('width',w);fig.setAttribute('height',h);
  // The abscissa is seconds for every trace, including the summed output.
  for(let i=0;i<=4;i++){
   const x=left+i*width/4;
   b+=line(x,top,x,lanes[2]+17,'#dce1eb','stroke-dasharray="2 4"');
   b+=line(x,labelY+7,x,bottom,'#dce1eb','stroke-dasharray="2 4"');
   b+=text(x,bottom+15,['0','0.25','0.5','0.75','1 秒'][i],labels-1,pal.muted,
    font+' text-anchor="'+(i===0?'start':i===4?'end':'middle')+'"');
  }
  const sample=(fn,y,k)=>Array.from({length:421},(_,i)=>[left+width*i/420,y-k*fn(i/420)]);
  [[14,.18,pal.cyan],[6,.35,pal.violet],[2,amplitude,pal.blue]].forEach(([f,a,col],i)=>{
   const yy=split?lanes[i]:lanes[1];
   if(split||i===0)b+=line(left,yy,right,yy,'#cbd2e0');
   b+=svgPath(sample(t=>a*Math.sin(2*Math.PI*f*t),yy,scale),col,mobile?1.7:2.1);
   if(split)b+=text(left-8,lanes[i]+4,f+' Hz',labels,col,font+' text-anchor="end" font-weight="650"');
   else {const legendX=left+i*(width/3);b+=line(legendX,top+4,legendX+12,top+4,col,'stroke-width="3"')+text(legendX+16,top+8,f+' Hz',labels,col,font+' font-weight="650"');}
   if(split&&!mobile)b+=text(left-8,lanes[i]+18,a.toFixed(2)+' A',10,pal.muted,font+' text-anchor="end"');
  });
  b+=text(left,labelY,split?'三种频率，组成同一条信号':'相同时刻，把三个分量相加',labels,pal.ink,font);
  b+=text(right,labelY,'合成图独立缩放',labels-1,pal.muted,font+' text-anchor="end"');
  b+=line(left,sumY,right,sumY,'#b9c4d5')+text(left-8,sumY+4,'x(t)',labels+2,pal.ink,'font-family="Georgia,serif" font-style="italic" text-anchor="end"');
  const sum=sample(t=>M.signal(t,amplitude),sumY,sumScale);
  b+=`<path d="${points([...sum,[right,sumY],[left,sumY],sum[0]])}" fill="#445bc9" opacity=".075"/>`+svgPath(sum,pal.ink,mobile?2.1:2.7);
  $('#river-signal-art').innerHTML=b;
 }
 $$('[data-river-view]').forEach(b=>b.addEventListener('click',()=>{split=b.dataset.riverView==='split';$$('[data-river-view]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));draw();}));
 $('#river-amplitude').addEventListener('input',draw);window.addEventListener('resize',draw);draw();
}

})();

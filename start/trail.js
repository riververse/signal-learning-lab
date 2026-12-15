/* 同一根轴做两次稳速试验。示例只用于决定下一项验证，
 * 不用峰值直接诊断故障，也不拿点击和浏览时长替读者登记掌握。 */
(()=>{
  'use strict';
  const root=document.querySelector('#speed-trail');
  if(!root)return;
  const examples=[
    ['跟着转速变',10,15,0,'两次都是每转一次。先查安装偏心，再用独立参考测速，排除轴本身就在周期性加减速。'],
    ['每圈出现两次',20,30,0,'两次都是每转两次。先对照正余弦幅度，再换独立参考。多极传感器还要区分电角周期与机械整圈。'],
    ['总在 50 Hz',50,50,2,'转速变了，峰值频率却没动。先对照模拟输入与电源，再改变采样率查混叠。只凭 50 Hz 不能断定是市电干扰。'],
    ['记录出现缺口',null,null,3,'时间戳或帧不连续时，不要直接把行号当成等间隔时间。先核对采样序号、缓冲版本和日志丢弃计数。']
  ];
  const paths=[
    ['传感器','对照安装偏心与通道幅差','单独打开每种误差，记录机械一圈内速度偏差出现几次。','/sensor-engineering-lab/encoder/#ripple'],
    ['信号','把频率换算成每转次数','比较两个转速下的频谱，找出随转速一起移动的峰。','/signal-learning-lab/math-path.html#fourier'],
    ['硬件','换电容，再单独改采样率','分别观察干扰幅度与假低频的位置，区分电路衰减和混叠。','/hardware-learning-lab/#chain/ripple'],
    ['MCU','旧时间戳会配上新数据吗？','延后处理双缓冲中的一帧，核对读取时的数据版本。','/mcu-software-lab/#dma'],
    ['AI 现场','让相同的日志缺口重现两次','比对采样失败与日志丢失的证据，再判断还要记录哪些计数。','/ai-fieldnotes/#post/mcu-log-replay-bench']
  ];
  root.innerHTML=`<details class="route-desk"><summary><span>五站联合排查</span>
    <strong>编码器匀速转，为什么算出来的速度周期性波动？</strong><i aria-hidden="true"></i></summary>
    <div class="rd-body"><div class="rd-sim"><h3>先换一个转速，再下判断</h3>
      <p>两组稳速教学数据。选一个现象，比较转速从 600 升到 900 转/分后，波动的峰值频率有没有跟着变。</p>
      <div class="rd-choices" role="group" aria-label="切换测速现象"></div>
      <div class="rd-readings"></div>
      <p class="rd-calc">每转次数 = 波动频率 ÷（转速 ÷ 60）。先检查采样是否连续，再比较同一来源的峰。</p>
      <p class="rd-hint" role="status"></p>
      <a class="rd-source" href="https://www.ni.com/docs/ne-NP/bundle/diadem/page/genmaths/genmaths/calc_oa_resampling.htm" target="_blank" rel="noopener">延伸阅读 · 转速变化时的阶次分析（NI）↗</a>
    </div><div class="rd-labs"><h3>下一步查什么？</h3><ol></ol></div></div>
    <div class="rd-quiz"><strong>独立判断</strong>　轴速从 12 转/秒升至 18 转/秒，波动峰从 24 Hz 移到 36 Hz。仅凭这些数据能确定什么？
      <div class="rd-choices" role="group" aria-label="选择你的判断"><button type="button">轴一定偏心</button><button type="button">两次都为每转两次</button><button type="button">固定频率干扰</button></div>
      <p role="status"></p></div></details>`;
  const panel=root.querySelector('details'),buttons=root.querySelector('.rd-choices'),list=root.querySelector('ol');
  const key='river.trail.ripple';
  // 缓存同一标签页内的选择，从任一分站返回时保留排查线索。
  function inspect(i){
    const [,first,second,lead,hint]=examples[i];
    [...buttons.children].forEach((b,k)=>b.setAttribute('aria-pressed',String(k===i)));
    root.querySelector('.rd-readings').innerHTML=[first,second].map((hz,j)=>{
      const rpm=j?900:600,cycles=hz?hz/(rpm/60):0;
      // 绘制一整圈的示意，缺失数据只显示断点，不在缺口处插值。
      const d=Array.from({length:201},(_,n)=>{
        const y=24-15*Math.sin(n/200*2*Math.PI*(cycles||1));
        if(!hz&&n>65&&n<105)return '';
        return (n===0||(!hz&&n===105)?'M':'L')+n+' '+y.toFixed(2);
      }).join('');
      return `<div><strong>${rpm} 转/分</strong><span>${hz?hz+' Hz':'帧不连续'}</span><svg viewBox="0 0 200 48" aria-hidden="true"><path stroke="currentColor" opacity=".2" d="M0 24h200"/><path d="${d}" fill="none" stroke="currentColor" stroke-width="1.65"/></svg><small>${hz?'每转 '+Number(cycles.toFixed(2))+' 次':'暂不换算'}</small></div>`;
    }).join('');
    root.querySelector('.rd-hint').textContent=hint;
    list.innerHTML=paths.map(([site,title,step,url],n)=>`<li${n===lead?' class="rd-first"':''}><a href="${url}"><span>${site}${n===lead?'<em>先查</em>':''}</span><div><strong>${title}</strong><small>${step}</small></div></a></li>`).join('');
    try{sessionStorage.setItem(key,String(i))}catch{}
  }
  examples.forEach(([label],i)=>{
    const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=()=>inspect(i);buttons.append(b);
  });
  let start=0;
  try{const last=Number(sessionStorage.getItem(key));if(Number.isInteger(last)&&examples[last])start=last}catch{}
  inspect(start);
  const quiz=root.querySelector('.rd-quiz');
  quiz.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{
    quiz.querySelectorAll('button').forEach(n=>n.setAttribute('aria-pressed',String(n===b)));
    quiz.querySelector('p').textContent=[
      '证据不足。幅度不匹配或真实的速度波动也可能与转角同步。先算两次的频率比。',
      '判断正确。24 ÷ 12 和 36 ÷ 18 都等于 2。下一步用独立测速或原始通道记录区分原因。',
      '再看一次频率。24 Hz 变成了 36 Hz，变的是峰的位置，保持不变的是每转出现的次数。'
    ][i];
  });
  const S=window.RiverStudy;
  if(S)panel.append(S.bar({url:S.canonical('#speed-trail'),title:'编码器匀速转，怎样区分测速波动的来源？'}));
  function reveal(){
    if(location.hash!=='#speed-trail')return;
    panel.open=true;requestAnimationFrame(()=>root.scrollIntoView({block:'start'}));
  }
  addEventListener('hashchange',reveal);reveal();
})();

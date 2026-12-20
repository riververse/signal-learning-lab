/* 日课在原处解释“由何得出”和“何时失效”。直接调用软件站的同一套推演模型，
 * 只保留预设的对照实验，不读取笔记，不改变主课的自评、进度或定位。 */
(()=>{
  'use strict';
  const lessons=[
    {
      day:'1-5',key:'offset',title:'时钟偏移未知，怎样证明位置帧还没过期？',
      context:'使用时刻减去另一台机器的采样时刻，得到 −600 μs。设校准期间两钟同速，采集端比使用端快 θ。先按 220 μs 的时限，比较两轮校准和三轮校准的结论。',
      rule:'一次请求依次记录本端发出、对端收到、对端回复、本端收到四个时刻 T1 到 T4。两段传输时间都不能为负，因此 T3 − T4 ≤ θ ≤ T2 − T1。逐轮取交集，减去 600 μs，再把校准后的漂移余量加到区间两端。',
      test:'第二轮允许偏移 740 到 840 μs。取 790 或 830 都能解释记录，帧龄却分别为 190 和 230 μs。只有年龄上界不超过时限，才能保证放行。'
    },
    {
      day:'2-4',key:'grace',title:'参数已经原子切换，旧版本何时才能复用？',
      context:'把采样参数换成一棵只读索引。甲拿着最初版本不放，乙每拍做一次短查询。每拍先尝试发布一版，再由读者报告旧引用是否已放下。先试立即回收，再多留一个槽。',
      rule:'换掉入口只能让新查询读到新版。旧版要等所有可能持有它的读者都报告已放手，才允许复用。假定每拍发布一次，甲到第 3 拍末才首次报告，想接住前三次更新，就要留出最初的 1 槽和新增的 3 槽。',
      test:'如果甲始终不报告，增加容量只能推迟首次拒绝。若指标还要求写入不间断，就得给读者持有时间设上界，或明确什么时候允许合并更新。'
    },
    {
      day:'7-1',key:'range',title:'累加结果不溢出，中间的乘积安全吗？',
      context:'把低通改为定点实现。旧值 s 和样本 x 都在 −128 到 127 之间，先算 A = 256s、B = k(x−s)，再把 P = A+B 除以 256。逐项核对有符号 16 位的范围，重点比较 k 从 128 到 129 的变化。',
      rule:'A 和 B 用到同一个 s，它们的最大值不能同时出现。合并后 P = (256−k)s + kx。这里 k 在 0 到 256 之间，两项权重都非负且总和为 256，所以 P 始终落在 −32768 到 32512。',
      test:'原写法仍要暂存 B。两端输入之差可达 255，128 × 255 = 32640 尚能存下，129 × 255 = 32895 已越界。改写时保留最后一次除法，提前截断会改变数值。'
    },
    {
      day:'8-1',key:'rta',title:'原本提前 20 μs 完成，加 1 μs 检查就超期？',
      context:'单核完全抢占，三项任务同时就绪，优先级 A 高于 B，B 高于 L。A 每 100 μs 用 18 μs，B 默认每 118 μs 用 24 μs。先看 L 的原版本，再加一项检查。模型忽略阻塞、抖动和切换开销。',
      rule:'先用 L 自身执行量作为窗口，再把窗口内 A、B 每次释放带来的占用加到自身执行量上。若窗口变长，又纳入了新一轮抢占，就再算一次。恰在 L 完成时释放的任务不计入本次干扰。',
      test:'L 由 58 增至 59 μs 时，窗口依次变成 59、101、119、143 μs。现在只把 B 的周期改成 119 μs，观察 L 能否赶在第二次 B 释放时做完。'
    },
    {
      day:'8-4',key:'cancel',title:'恢复时已撤销旧超时，为什么回调仍会生效？',
      context:'旧超时已经进入工作队列。约定取消一旦返回成功，旧回调就不能执行。图里 G 表示检查或认领，C 取消，R 在同一个槽重挂，E 执行。先看检查后被抢占，再试将状态与代号一起认领。',
      rule:'把“这是谁的任务”和“它还可执行吗”放进同一个不可分割的认领动作。认领先赢，取消必须报告失败。取消先赢，工作线程就要拒绝旧票。只有检查而没有占有执行权，会给取消留出空隙。',
      test:'两位代号只有四种取值。若旧消息还留在队列里，重挂四次就可能得到同样的代号和状态。这里枚举的是一条旧消息在给定重挂次数内的交错，违约路径占比不能当成实机故障概率。'
    }
  ];
  function element(tag,cls,text){
    const el=document.createElement(tag);
    if(cls)el.className=cls;
    if(text!==undefined)el.textContent=text;
    return el;
  }
  /** 只在第一次展开时执行枚举，切日和收起时保留当前对照。 */
  function render(box,item,model){
    const host=element('div','pi-body');
    const controls=element('div','pi-buttons'),params=element('div','pi-params');
    controls.setAttribute('role','group');
    controls.setAttribute('aria-label','切换推演条件');
    const figure=element('div','pi-figure'),chart=element('div','pi-chart');
    chart.setAttribute('role','region');
    chart.setAttribute('aria-label','推演图，下方可展开逐步读数');
    /* 窄屏先给完整轮廓，读者主动放大后再开启键盘滚动。
     * 切换预设时保留放大状态和视野，方便盯住同一处数据比较。 */
    const ruler=element('div','pi-ruler');
    const hint=element('span','','全图预览');
    const zoom=element('button','','放大读数');
    zoom.type='button';
    zoom.onclick=()=>{
      const expanded=chart.classList.toggle('pi-zoom');
      chart.scrollLeft=0;
      if(expanded)chart.tabIndex=0;
      else chart.removeAttribute('tabindex');
      hint.textContent=expanded?'左右滑动查看':'全图预览';
      zoom.textContent=expanded?'恢复全图':'放大读数';
    };
    ruler.append(hint,zoom);
    const stats=element('div','pi-stats');
    figure.append(ruler,chart,stats);
    const result=element('div','pi-result');
    result.setAttribute('role','status');
    result.setAttribute('aria-atomic','true');
    const trace=element('details','pi-trace');
    const values=element('div','pi-values');
    trace.append(element('summary','','逐步核对图中数据'),values);
    const entry=element('a','pi-link','完整推导、自由调参与 C 源码 ↗');
    entry.href='/mcu-software-lab/#proof-'+item.key;
    const names=element('div','pi-footer');
    names.append(element('small','','模拟数据'),entry);
    host.append(element('p','pi-context',item.context),controls,params,figure,result,trace);
    for(const [label,body] of [['判断依据',item.rule],['检验边界',item.test]]){
      const p=element('p','pi-rule');
      p.append(element('b','',label),body);
      host.append(p);
    }
    host.append(names);
    const buttons=model.presets.map(([label],i)=>{
      const b=element('button','',label);
      b.type='button';
      b.onclick=()=>draw(i);
      controls.append(b);
      return b;
    });
    function draw(index){
      const args=model.presets[index][1],out=model.run(args);
      buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(index===i)));
      params.replaceChildren(...model.controls.map((c,i)=>element('span','',c.label+' · '+c.options[args[i]])));
      // 图由站内固定模型生成。参数为静态选项序号，所有读数和文字独立渲染。
      const left=chart.scrollLeft;
      chart.innerHTML=out.plot;
      chart.scrollLeft=left;
      stats.replaceChildren(...out.metrics.map(([k,v])=>{
        const cell=element('div');
        cell.append(element('small','',k),element('strong','',v));
        return cell;
      }));
      result.replaceChildren(element('strong','',out.verdict),element('p','',out.summary));
      // 小屏及读屏可按行复核，不必来回对照宽图的纵横坐标。
      values.replaceChildren(...out.rows.map((row,i)=>{
        const group=element('div',i===out.highlight?'pi-focus':'');
        row.forEach((val,j)=>{
          const line=element('div');
          line.append(element('span','',out.columns[j]),element('b','',val));
          group.append(line);
        });
        return group;
      }));
    }
    box.append(host);
    draw(0);
  }
  function mount(){
    for(const item of lessons){
      const model=window.RiverDepth?.[item.key];
      const body=document.querySelector('#course-'+item.day+' .rc-action');
      const quiz=body?.querySelector('.w1-quiz');
      if(!model||!quiz||body.querySelector('.proof-inset'))continue;
      const box=element('details','proof-inset');
      const summary=element('summary');
      summary.append(element('b','','进阶推演'),element('span','',item.title));
      box.append(summary);
      box.addEventListener('toggle',()=>{
        if(box.open&&!box.querySelector('.pi-body'))render(box,item,model);
      });
      quiz.before(box);
    }
  }
  // 题解由读者展开后才创建。mount 内按已存在的节点去重，不重复绑定按钮。
  document.addEventListener('river-course-archive-mounted',mount);
  if(document.readyState==='complete')mount();
  else document.addEventListener('DOMContentLoaded',mount,{once:true});
})();

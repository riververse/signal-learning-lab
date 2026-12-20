/* 课程阅读器按需挂载本课。教学演示和独立验收严格分离，用户输入只作文本或数字处理。
 * 不监听每一次跨标签写入来重建题面，避免覆盖正在编辑的作答。提交前由引擎复核实例。 */
(()=>{
  'use strict';
  const A=window.RiverAdaptive, models=window.RiverLessons;
  const names=['回忆','猜想','观察','理解','实现','迁移'];
  const tracks={theory:'原理与数学',practice:'工程判断'};
  const labels=Object.keys(tracks);
  const mounts=new Map();
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const el=(tag,cls,text)=>{
    const n=document.createElement(tag);
    if(cls)n.className='at-'+cls;
    if(text!=null)n.textContent=text;
    return n;
  };
  const box=cls=>el('div',cls), p=(text,cls='text')=>el('p',cls,text);
  const heading=t=>el('h4','heading',t);
  const fold=(title,...nodes)=>{
    const d=el('details','details');d.append(el('summary','',title),...nodes);return d;
  };
  function btn(text,click,cls='link'){
    const b=el('button',cls,text);b.type='button';b.onclick=click;return b;
  }
  function a(text,url){
    const link=el('a','link',text);link.href=url;return link;
  }
  function row(...nodes){
    const n=box('actions');n.append(...nodes.filter(Boolean));return n;
  }
  function copyable(code){
    const n=box('code'),pre=el('pre','',code);
    const copy=btn('复制片段',async()=>{
      try{await navigator.clipboard.writeText(code);copy.textContent='已复制'}
      catch{getSelection()?.selectAllChildren(pre);copy.textContent='已选中，请复制'}
    });
    pre.tabIndex=0;n.append(copy,pre);return n;
  }
  function download(name,text){
    const url=URL.createObjectURL(new Blob(['\ufeff',text],{type:'text/plain;charset=utf-8'}));
    const link=document.createElement('a');link.download=name;link.href=url;link.click();
    setTimeout(()=>URL.revokeObjectURL(url),15000);
  }
  // 一次仅保留一个运行中的回放。切后台、切课和滚出观察区立即暂停。
  let pause=null;
  function stop(){if(pause)pause();pause=null}
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
  window.addEventListener('pagehide',stop);
  window.addEventListener('hashchange',stop);
  reduced.addEventListener?.('change',stop);
  const defaults=m=>Object.fromEntries(m.controls.map(c=>[c.key,c.value]));
  // 有些题问的是“改动后怎样”。保留默认值作基线，单独计算提问指向的那一组输入。
  const targetCases={
    '1-2':{drop:3},'3-1':{fs:1200},'3-4':{gap:4,gate:1},
    '4-3':{reset:1},'4-4':{cap:100},'7-3':{shared:1},'7-6':{bug:1},
    '9-1':{tau:20},'9-4':{period:25},'12-6':{change:1}
  };
  // 只接纳当前课程声明的输入，历史版本或手工损坏的枚举回退到原默认值。
  function params(m,state){
    const out=defaults(m);
    for(const c of m.controls){
      const x=state?.[c.key];
      if(Number.isFinite(x)&&(c.options?Number.isInteger(x)&&c.options[x]!=null:
        x>=c.min&&x<=c.max&&Math.abs((x-c.min)/c.step-Math.round((x-c.min)/c.step))<1e-6))out[c.key]=x;
    }
    return out;
  }
  const config=(m,v)=>m.controls.map(c=>c.label+' '+(c.options?c.options[v[c.key]]:v[c.key]+' '+c.unit)).join(' · ');
  const good=(id,t)=>['独立通过','换条件复验通过'].includes(A.status(id,t));
  const pad=k=>String(k).padStart(2,'0');
  function snapshot(id){return A.read().sessions?.[id]||{}}
  function restore(id){const cur=mounts.get(id);if(cur?.isConnected)mount(cur,id)}
  // 今日任务可能在跨日、撤回或另一标签作答后变化。只在主动返回日课时重读快照。
  document.addEventListener('click',event=>{
    const link=event.target.closest?.('#td-go,.at-review-link');
    if(!link||event.defaultPrevented||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
    const match=link.hash.match(/^#course-(\d+-\d+)$/);
    if(match)restore(match[1]);
  });
  // 不同轨道同一序号时也变更呈现顺序。去重依赖实例输入，选项位置不参与记分。
  function shuffled(values,key){
    const a=[...new Set(values)];
    let seed=42;for(const c of key)seed=(Math.imul(seed,31)+c.charCodeAt(0))>>>0;
    for(let i=a.length-1;i>0;i--){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const j=seed%(i+1);[a[j],a[i]]=[a[i],a[j]];
    }
    return a;
  }
  function units(unit){
    const groups=[['μs','ms','s','ns'],['Hz','kHz','MHz'],['°','rad','圈'],['mm','cm','m'],['V','mV','μV'],['B','KiB','MiB'],['转/分','转/秒','°/s'],['次','帧','拍','点'],['%','倍','无量纲']];
    return groups.find(g=>g.includes(unit))||[unit,'无单位','ms'];
  }
  /** 挂载一个课次。首次打开仅展示输入。主动选择做题、保存参数或切步骤才标为学习。 */
  function mount(host,id){
    const m=models?.[id];if(!m||!A)return;
    stop();mounts.set(id,host);
    const [week,day]=id.split('-').map(Number),weekend=day===6;
    const times=weekend?[10,15,30,20,50,25]:[5,5,10,10,10,5];
    const root=box('root'),nav=el('nav','steps'),body=box('page'),notice=p('','notice');
    root.dataset.lesson=id;nav.setAttribute('aria-label','本课教学步骤');
    body.tabIndex=-1;
    let state=snapshot(id),step=Number.isInteger(state.step)&&names[state.step]?state.step:0;
    let track=labels.includes(state.track)?state.track:null;
    const save=(patch,preview=false)=>{
      state={...state,...patch};
      (preview?A.preview:A.save)(id,patch);
      notice.hidden=!A.memory();
    };
    const suggested=A.recommend();
    const proposed=A.suggest(id);
    if(!state.depth)state.depth=proposed?.depth||'normal';
    const recommended=suggested?.lessonId===id;
    const review=suggested.action==='review'?suggested:suggested.review;
    let due=review?.lessonId===id;
    if(due){step=0;track=null}
    const passed=t=>good(id,t);
    const gap=()=>labels.find(t=>!passed(t));
    const label=t=>tracks[t]+' · '+A.status(id,t);
    const see=(at,patch={})=>{
      stop();
      if(at>=2&&at<=4&&!state.prediction&&!patch.prediction){
        if(at===2)at=1;else patch.prediction='先看示范';
      }
      step=at;track=patch.track||null;
      save({...patch,step,track});
      render(true);
    };
    function test(t,mode='challenge',fresh=false){
      due=false;
      // 这组参数和 9-2 的第一道手算题完全相同。若已在演示中算过，直接换未见条件。
      if(id==='9-2'&&state.exposedEuler&&t==='theory'&&A.trial(id,t).n===0)fresh=true;
      if(fresh)A.fresh(id,t);
      see(mode==='diagnose'?0:5,{track:t,mode});
    }
    const goTest=()=>test(gap()||'practice','challenge',!gap());
    const seen=()=>see(2,{prediction:state.prediction||'先看示范'});
    const mini=()=>{save({short:!state.short},true);render(false)};
    function intro(){
      const lead=box('intro'),sketch=box('scene');
      const text=box('setup');
      text.append(p(m.scene,'scenario'),p(m.goal,'goal'));
      lead.append(text,sketch);
      body.append(lead);window.RiverSketch?.mount(sketch,id);
    }
    function options(){
      const form=box('predict');form.setAttribute('role','group');form.setAttribute('aria-label',m.prediction);
      form.append(heading(m.prediction));
      const choices=box(id==='4-2'?'axis':'choices');
      const predict=(s)=>{
        see(2,{prediction:s,params:defaults(m),baseline:null,index:null,faulted:false});
        // 预测只保存继续观察的断点，不把猜测、点击示范或任何原文当成判题证据。
        if(!A.memory()&&s!=='暂时不会')window.RiverFacts?.cursor(id,'resume');
      };
      if(m.sketch){
        const area=box('sketch');form.append(area);
        m.sketch(area,state.sketch,value=>save({sketch:value}));
      }
      for(const value of m.options){
        const b=btn(id==='4-2'?value.split(' ')[0]:value,()=>predict(value),'choice');
        b.setAttribute('aria-label',value);
        b.setAttribute('aria-pressed',String(state.prediction===value));choices.append(b);
      }
      if(id==='4-2')form.append(p('在时间轴上选一点，单位 ms。首个新样本在 0。','tip'));
      if(id==='1-6'){
        const picked={},items=box('frames');
        for(const frame of [100,99,101,102,103]){
          const label=el('label','frame','第 '+frame+' 帧'),sel=el('select','frame-select');
          for(const v of ['待判断','接收','拒绝 · 乱序','拒绝 · 校验失败','拒绝 · 超时'])sel.add(new Option(v,v));
          sel.value=state.frames?.[frame]||'待判断';picked[frame]=sel.value;
          sel.onchange=()=>{picked[frame]=sel.value;save({frames:{...picked}})};
          label.append(sel);items.append(label);
        }
        form.append(items,btn('提交逐帧预判',()=>predict('已记录五帧预判'),'primary'));
      }
      form.append(choices,btn('暂时不会，先看演示 →',()=>predict('暂时不会')));
      body.append(form);
    }
    function start(){
      intro();
      if(state.short){
        body.append(p('15 分钟 · 先做一个小验证。'+m.practice,'callout'));
      }
      if(due){
        body.append(p(review.reason,'callout'),row(btn('换条件复验 · '+tracks[review.track],()=>test(review.track,'review',true),'primary')));
        return;
      }
      body.append(p(m.recall,'recall'));
      const next=btn('先做判断 →',()=>see(1),'primary');
      const diag=btn('我会了，做短测',()=>test(gap()||'theory','diagnose',!gap()),'secondary');
      const rec=proposed;
      if(recommended&&suggested.reason)body.append(p(suggested.reason,'tip'));
      if(rec?.action==='repair'||(recommended&&suggested.action==='repair')){
        const focus=rec?.track||suggested.track||gap()||'practice';
        body.append(row(btn('只补'+tracks[focus],()=>test(focus),'primary'),next));
      }else if(passed('theory')||passed('practice')){
        body.append(row(btn(gap()?'只测'+tracks[gap()]:'换条件挑战 →',goTest,'primary'),btn('从头讲',()=>see(1))));
      }else body.append(row(next,diag));
      body.append(row(btn('先看示范',seen),btn('直接挑战',goTest),btn(state.short?'恢复完整课':'今天只有 15 分钟',mini)));
      body.append(fold('约 3 分钟的短测怎么判？',p('原理、工程判断各一题。先用新条件做判断，再核对依据。分开记证，不替你勾选课程。已看过提示的题可换成新题再测。'),p(label('theory')+'　'+label('practice'))));
    }
    function history(){
      const next=A.recommend(),block=box('recap');
      block.append(heading('本次验证'),p(label('theory')+'　'+label('practice')),p(m.next));
      if(next?.reason)block.append(p(next.reason,'tip'));
      if(next?.lessonId!==id&&models[next?.lessonId])block.append(a('接下来 · '+models[next.lessonId].name+' →','#course-'+next.lessonId));
      if(labels.every(passed)){
        const skip=!!A.read().skips?.[id];
        block.append(row(btn(skip?'撤销本课快进':'跳过已会部分',()=>{(skip?A.unskip:A.skip)(id);render(false)},'secondary'),a('查看学习规划','#today')));
      }
      body.append(block);
    }
    function render(scroll){
      stop();body.replaceChildren();root.dataset.step=step;
      Array.from(nav.children).forEach((b,k)=>{if(k===step)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current')});
      const topline=box('meta');
      topline.append(el('span','',track?(state.mode==='diagnose'?'入口短测 · 约 3 分钟':tracks[track]):names[step]+' · '+(state.short?'15 分钟小练习':times[step]+' 分钟')),
        el('span','',track?'独立题 '+id+' · '+(track==='theory'?'A':'B'):'合成演示 '+id));
      body.append(topline);
      if(suggested.review&&recommended&&!track){
        const link=a('今日可复验 · '+models[review.lessonId].name,'#course-'+review.lessonId);
        link.classList.add('at-review-link');body.append(link);
      }
      if(track)challenge();
      else if(step===0)start();
      else if(step===1){intro();options()}
      else if(step===2||step===4)experiment(step===4);
      else if(step===3)understand();
      else {
        body.append(heading('换一组条件，独立判断'),p(m.goal));
        for(const t of labels)body.append(row(btn(label(t)+' →',()=>test(t),'secondary')));
        history();
      }
      if(scroll){
        body.focus({preventScroll:true});
        const rect=root.getBoundingClientRect(),top=host.closest('.rc-panel')?.querySelector('.w1-guide')?.getBoundingClientRect().height||0;
        if(rect.top<top||rect.top>innerHeight*.38)window.scrollBy({top:rect.top-Math.min(top,innerHeight*.3)-14,behavior:'instant'});
        if(!reduced.matches)body.animate([{opacity:.48,transform:'translateY(7px)'},{opacity:1,transform:'none'}],{duration:235,easing:'cubic-bezier(.2,.72,.22,1)'});
      }
    }
    function understand(){
      const current=params(m,state.params),out=m.run(current);
      body.append(heading('把现象还原成一步计算'),p(config(m,current),'tip'));
      const terms=box('terms');
      for(const [term,plain,ex,trap] of m.terms){
        const def=fold(term,p(plain),p(ex),p(trap,'warning'));def.open=state.depth==='slow';terms.append(def);
      }
      body.append(terms,p(m.principle),p(out.explain,'callout'),copyable(m.code),p(m.trap,'warning'));
      body.append(row(btn('做反例 →',()=>see(4),'primary'),btn(state.depth==='slow'?'收起术语':'讲慢一点',()=>{
        save({depth:state.depth==='slow'?'normal':'slow'},true);render(false);
      }),btn('直接挑战',goTest)));
      if(labels.includes(state.returnTrack))body.append(btn('返回刚才的题目',()=>test(state.returnTrack),'secondary'));
    }

    /** 合成输入一经改变，图、逐行读数、解释和导出共用同一份输出。
     * 拖动即时预览，松开后保存；回放只推进观察指针，不修改输入或能力证据。 */
    function experiment(failure){
      let current=params(m,state.params), baseline=params(m,state.baseline||defaults(m));
      let result=m.run(current),locked=m.run(baseline),last=result.rows.length-1;
      let index=Number.isInteger(state.index)?Math.min(last,Math.max(0,state.index)):last;
      const challenge=box('pair'),guess=box('guess'),answer=box('actual');
      guess.append(el('b','','原预测'),p(state.prediction||'先看示范'));
      if(id==='9-1'&&Number.isFinite(state.sketch?.[1]))guess.append(p('你画的 10 ms 读数为 '+state.sketch[1]+'%'));
      challenge.append(guess,answer);
      const panel=box('lab'),controls=box('controls'),stage=box('graph'),monitor=box('monitor');
      const context=box('tools'),player=box('player'),formula=box('explain');
      const time=el('input','scrub'),readout=el('output','position');
      const note=el('span','note','');note.setAttribute('role','status');
      const stored=()=>save({params:{...current},baseline:{...baseline},index,
        exposedEuler:state.exposedEuler||(id==='9-2'&&current.period===2&&current.tau===10&&current.time>=4)});
      const introText=failure?m.practice:(state.short?'先完成这一小步，余下部分保留在这里。'+m.practice:m.prediction);
      body.append(heading(introText));
      const stageName=el('span','',failure?'故障复跑':'参数对照');
      stageName.id='at-controls-'+id;controls.setAttribute('aria-labelledby',stageName.id);
      const syncs=[];
      const go=(value,write=true)=>{
        index=Math.min(last,Math.max(0,value));draw();if(write)stored();
      };
      const reset=btn('重置',()=>{baseline=defaults(m);locked=m.run(baseline);update(defaults(m),true);note.textContent='已恢复初始条件'});
      const lock=btn('锁定基线',()=>{baseline={...current};locked=m.run(baseline);draw();stored();note.textContent='当前输入已锁定，改一项看差异。'});
      const fault=btn('注入反例',()=>{
        baseline=defaults(m);locked=m.run(baseline);
        update({...baseline,...m.fault},true);save({faulted:true});
        note.textContent='与原始输入对照。'+Object.keys(m.fault).map(k=>m.controls.find(x=>x.key===k)?.label).join('、')+'已改变。';
      },'fault');
      context.append(stageName,lock,reset,fault);
      const target=targetCases[id];
      if(target){
        const predicted={...defaults(m),...target};
        guess.append(btn('还原预测条件',()=>{baseline=defaults(m);locked=m.run(baseline);update(predicted,true)}));
        guess.append(p(m.run(predicted).verdict,'tip'));
      }
      if(id==='12-4'){
        guess.append(p([0,1,2].map(mode=>m.controls[0].options[mode]+' · '+m.run({...defaults(m),mode}).verdict.split('。')[1]).join('。'),'tip'));
      }
      const details=fold('查看当前输入和基线');
      const description=box('param-info');details.append(description);
      for(const c of m.controls){
        const band=box('knob'),name=el('label','',c.label);
        const aid='at-'+id+'-'+c.key;band.dataset.param=c.key;
        if(c.options){
          const group=box('modes');
          group.setAttribute('role','group');group.setAttribute('aria-label',c.label);
          const buttons=c.options.map((v,i)=>{
            const b=btn(v,()=>update({...current,[c.key]:i},true),'mode');
            group.append(b);return b;
          });
          band.append(name,group);
          syncs.push(()=>buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(current[c.key]===i))));
        }else{
          const slider=el('input','range'),number=el('input','number'),unit=el('span','unit',c.unit);
          name.htmlFor=aid;number.id=aid;
          number.type='number';slider.type='range';
          number.inputMode=c.min<0?'text':'decimal';
          const limit=c.min+'–'+c.max+' '+c.unit+'，初始 '+c.value;
          for(const control of [slider,number]){
            control.min=c.min;control.max=c.max;control.step=c.step;control.title=limit;
            control.setAttribute('aria-label',c.label+'（'+c.unit+'）'+(control===number?'精确输入':'滑杆'));
          }
          const commit=()=>{
            if(!number.value||!number.validity.valid||!Number.isFinite(number.valueAsNumber)){
              note.textContent=c.label+'需在 '+limit+'，步长 '+c.step+'。';number.value=current[c.key];return;
            }
            update({...current,[c.key]:number.valueAsNumber},true);
          };
          number.onchange=commit;
          number.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();commit()}};
          slider.oninput=()=>update({...current,[c.key]:slider.valueAsNumber},false);
          slider.onchange=stored;
          band.append(name,number,unit,slider);
          syncs.push(()=>{
            slider.value=number.value=current[c.key];
            slider.style.setProperty('--fill',100*(current[c.key]-c.min)/(c.max-c.min||1)+'%');
          });
        }
        controls.append(band);
      }
      function update(value,write){
        stop();note.textContent='';current=params(m,value);
        result=m.run(current);last=result.rows.length-1;
        index=last;
        draw();if(write)stored();
      }
      let timer=null,watch=null;
      const play=btn('重放',()=>{
        if(timer){stop();return}
        stop();
        if(index>=last)go(0,false);
        play.textContent='暂停';play.setAttribute('aria-pressed','true');
        pause=()=>{
          clearInterval(timer);timer=null;watch?.disconnect();
          play.textContent=index===last?'重放':'继续';play.setAttribute('aria-pressed','false');
          if(root.isConnected)save({index},true);
        };
        if(window.IntersectionObserver){
          watch=new IntersectionObserver(entries=>{
            if(!entries[0].isIntersecting&&timer)stop();
          });watch.observe(monitor);
        }
        timer=setInterval(()=>{
          if(!stage.isConnected||!stage.getClientRects().length||document.hidden)return stop();
          go(index+1,false);if(index===last)stop();
        },Math.max(130,Math.min(850,6500/(last||1))));
      },'play');
      time.type='range';time.min=0;time.step=1;time.setAttribute('aria-label','查看第几条记录');
      time.oninput=()=>{stop();go(time.valueAsNumber,false)};time.onchange=stored;
      const next=btn('走一步',()=>{stop();go(index===last?0:index+1)},'walk');
      player.append(play,next,time,readout);
      monitor.append(player,stage);
      panel.append(context,controls,note,monitor);
      const report=box('report');
      function draw(){
        for(const sync of syncs)sync();
        time.max=last;time.value=index;time.style.setProperty('--fill',100*index/(last||1)+'%');
        readout.textContent=(index+1)+' / '+(last+1);
        time.setAttribute('aria-valuetext',readout.textContent);
        if(!timer)play.textContent=index===last?'重放':'播放';
        const same=m.controls.every(c=>current[c.key]===baseline[c.key]);
        window.RiverPlot.draw(stage,{id,p:current,result,baseline:same?null:locked,index});
        answer.replaceChildren(el('b','','本次演算'),p(result.verdict));
        formula.replaceChildren(p(result.explain));
        description.replaceChildren(p('当前　'+config(m,current)),p('基线　'+config(m,baseline)));
        for(const c of m.controls)description.append(p(c.label+'　'+(c.options?'初始为'+c.options[c.value]:c.min+' ~ '+c.max+' '+c.unit+'，步长 '+c.step+'，初始 '+c.value),'tip'));
        if(state.frames&&id==='1-6'){
          for(const r of result.rows)formula.append(p('第 '+r[1]+' 帧 · 预判 '+(state.frames[r[1]]||'待判断')+'，演算 '+r[4],'tip'));
        }
        if(result.command)formula.append(copyable(result.command));
        report.replaceChildren(p('重点核对　'+(result.mark<0?'本组未标出异常行':'第 '+(result.mark+1)+' 行 · '+result.rows[result.mark]?.join(' / '))));
      }
      function exportRun(){
        const sample=m.run({...defaults(m),...m.fault});
        const text=['江河奔涌 · 合成教学记录 '+id+' · 版本 '+A.version,m.question,m.scene,
          '判据　'+m.goal,'本次输入　'+config(m,current),'锁定基线　'+config(m,baseline),
          result.verdict,result.explain,report.innerText,result.columns.join('\t'),...result.rows.map(r=>r.join('\t')),
          ...(result.aux?.rows?[result.aux.columns.join('\t'),...result.aux.rows.map(r=>r.join('\t'))]:[]),
          '锁定基线的结论　'+locked.verdict,'反例复跑　'+config(m,{...defaults(m),...m.fault}),sample.verdict,
          '适用条件　'+m.principle,'复跑　重新打开 #course-'+id+'，输入上面的参数。合成模拟，不作实机结论。'];
        download('RIVER-'+id+'-记录.txt',text.join('\r\n'));
      }
      const calc=fold('这组参数怎么算？',formula);
      calc.open=state.depth==='slow';
      body.append(panel,challenge,calc,details,report);
      if(id==='1-6')body.append(a('下载回放脚本','feedback_lab.py'));
      if(failure){
        body.append(p(m.trap,'warning'));
        if(weekend){
          const kits=box('kit');body.append(kits);window.RiverDelivery?.mount(kits,week,()=>current);
        }
        if(id==='12-4'||id==='12-6'){
          const bridge=box('kit');body.append(bridge);window.RiverDelivery?.bridge(bridge,id,()=>current);
        }
      }
      const finish=btn(failure?'换条件验收 →':'看懂原理 →',()=>see(failure?5:3,{short:false}),'primary');
      const small=btn('保存，今天到这里',()=>{
        stop();stored();save({short:false});
        if(!A.memory())window.RiverFacts?.cursor(id,'pause');
        location.hash='#today';
      },'secondary');
      body.append(row(finish,state.short||weekend?small:null,btn('下载本次记录',exportRun),failure?null:btn('直接挑战',goTest)));
      if(!weekend)body.append(fold('选做 · 15 分钟拓展建议',p(m.next),p('固定基线，另改一个输入。导出两组数据并记录第一个分歧，给出原结论仍能成立的范围。')));
      draw();
    }

    // 每道题的答案仅在主动求助或提交之后构造为可见节点。草稿和提示均绑定轨道、版本、题号。
    function challenge(){
      const t=A.trial(id,track),q=m.variant(track,t.n),key=track+'-'+A.version+'-'+t.n;
      const answers=q.fields.map((f,i)=>{
        const saved=(state.draftKey===key?state.draft:t.answers)?.[i];
        return {value:saved?.value??'',unit:saved?.unit??''};
      });
      const draft=()=>save({draftKey:key,draft:answers},true);
      const title=el('div','challenge-title');
      title.append(heading(m.name),el('span','serial','变式 '+pad(t.n+1)));
      const lines=box('fields'),help=box('help'),out=box('result'),actions=box('actions');
      const hint=btn('给一点提示',()=>hintAt(1)),full=btn('看完整演算',()=>hintAt(2));
      const fresh=btn('换一题',()=>test(track,state.mode,true),'secondary');
      function hintAt(level){
        if(A.trial(id,track).n!==t.n){help.replaceChildren(p('题目已在另一页更换，请刷新后查看。'));return}
        A.assist(id,track,level);save({hintKey:key,hint:level},true);showHelp(level);
      }
      function showHelp(level){
        help.replaceChildren();
        if(!level)return;
        help.append(p('本题已转为练习。换一题仍可独立验证。','tip'));
        if(level===1)help.append(p(q.hint,'callout'));
        else help.append(solution());
      }
      function solution(){
        const block=box('solution');
        const table=el('ol','deduction');
        for(const s of q.steps)table.append(el('li','',s));
        block.append(table);
        for(const f of q.fields)block.append(p(f.label+'　'+f.answer+(f.unit?' '+f.unit:''),'answer'));
        return block;
      }
      function feedback(r){
        out.replaceChildren();out.tabIndex=-1;
        out.dataset.pass=String(r.passed);
        for(const [k,field] of Array.from(lines.children).entries()){
          field.classList.toggle('at-miss',r.wrong===k&&!r.passed);
        }
        out.append(p(r.message,'response'));
        if(r.stale)return;
        if(r.passed){
          out.append(fold('对照解题步骤',solution()));
          const another=gap();
          if(another)out.append(row(btn(another===track?'换题独立验证':'接着测'+tracks[another]+' →',()=>test(another,state.mode,another===track),'primary')));
          else out.append(row(btn('再换一组输入',()=>test(track,'challenge',true),'secondary')));
        }else{
          if(r.failures===1)out.append(p(q.hint));
          if(r.failures>=2){
            out.append(heading('换成逐步推算'),solution());
            if(r.failures>=3)out.append(p('先拆一步　'+q.remedial,'callout'));
          }
          out.append(row(btn('换一组输入再练',()=>test(track,state.mode,true),'primary'),
            btn('回到这道题的原理',()=>see(3,{returnTrack:track}))));
        }
      }
      if(proposed?.action==='repair'&&proposed.track===track){
        body.append(p(proposed.reason,'callout'));
      }
      body.append(title,p(q.prompt,'problem'),lines,actions,help,out);
      q.fields.forEach((f,i)=>{
        const field=el('fieldset','field'),a=answers[i],seed=id+key+i;
        field.append(el('legend','',pad(i+1)+'　'+f.label));
        if(typeof f.answer==='number'){
          const input=el('input','answer-input');
          input.type='text';input.autocomplete='off';input.spellcheck=false;
          input.setAttribute('aria-label',f.label);input.value=a.value;
          input.placeholder='填数值';
          input.oninput=()=>{a.value=input.value;draft()};
          const choices=el('select','unit-select');
          choices.setAttribute('aria-label',f.label+'的单位');
          choices.add(new Option('选单位',''));
          for(const u of shuffled(units(f.unit),seed))choices.add(new Option(u,u));
          choices.value=a.unit;choices.onchange=()=>{a.unit=choices.value;draft()};
          field.append(row(input,choices,el('small','tol',f.tol?'容差 ±'+f.tol:'精确值')));
        }else{
          const choices=box('choices');field.append(choices);
          for(const s of shuffled(f.options,seed)){
            const option=btn(s,()=>{
              a.value=s;draft();
              for(const b of choices.children)b.setAttribute('aria-pressed',String(b===option));
            },'choice');
            option.setAttribute('aria-pressed',String(s===a.value));choices.append(option);
          }
        }
        lines.append(field);
      });
      const submit=btn('核对我的判断',()=>{
        const missing=answers.findIndex((x,i)=>!String(x.value).trim()||typeof q.fields[i].answer==='number'&&!x.unit);
        if(missing!==-1){
          const f=lines.children[missing];
          f.classList.add('at-miss');f.querySelector(!String(answers[missing].value).trim()?'input,button':'select').focus();
          out.replaceChildren(p('请先填完第 '+(missing+1)+' 项，数值请同时选单位。','tip'));return;
        }
        const r=A.grade(id,track,answers,t.n);
        feedback(r);help.replaceChildren();
        body.querySelector('.at-recap')?.remove();
        if(r.passed)history();
        if(!reduced.matches)out.animate([{opacity:.6,transform:'translateY(5px)'},{opacity:1,transform:'none'}],{duration:280});
        out.focus({preventScroll:true});out.scrollIntoView({block:'nearest'});
      },'primary');
      actions.append(submit,hint,full,fresh);
      if(t.submitted){
        feedback(t);
        if(t.passed)history();
      }else if(t.assisted)showHelp(state.hintKey===key?state.hint:1);
      body.append(row(btn('从头讲',()=>see(1)),btn('先看示范',seen),btn('返回两项验证',()=>see(5))));
    }
    // 读者允许直接预览其他课，结束后仍能找到正式主线。
    const footer=box('tail');
    const reset=btn('稍后再做',()=>{stop();A.defer(id);location.hash='#today'});
    const why=fold('为什么推荐',p(suggested?.reason||'按课程与已有记录安排。'));
    if(!recommended&&suggested?.lessonId&&models[suggested.lessonId]){
      why.append(a('返回主线 · '+models[suggested.lessonId].name,'#course-'+suggested.lessonId));
    }
    footer.append(why,reset);
    names.forEach((s,k)=>{
      const b=btn(s,()=>see(k),'stage');
      b.title=s+' · 约 '+times[k]+' 分钟';b.dataset.step=k;
      nav.append(b);
    });
    notice.textContent='本机保存不可用。可以继续练习，关闭页面后本次进度可能丢失。';
    notice.hidden=!A.memory();
    root.append(nav,notice,body,footer);host.replaceChildren(root);render(false);
  }
  window.RiverTutor={mount,stop,refresh:restore};
})();

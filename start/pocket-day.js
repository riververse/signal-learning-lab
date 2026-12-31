/* 随身完整日课。保留正式六步、题目与证据，手机层只负责按周装载、导航及字号。
 * 单课入口不会初始化桌面首页、十二周其他模型和图册。 */
(()=>{
  'use strict';
  const steps=['回忆','预测','观察','推导','实现','迁移'];
  const M=window.RiverMobile,R=window.RiverResume;
  const node=(tag,cls,text)=>{
    const n=document.createElement(tag);n.className=cls;
    if(text)n.textContent=text;
    return n;
  };
  function button(text,cls,handler){
    const n=node('button',cls,text);n.type='button';n.onclick=handler;return n;
  }

  /** 只从验证过的正式课程号构造文件名。目录中已有 skill 并不代表已加载 run 与 variant。
   * 容器由导航栈提供，离开后晚到的资源可以留在缓存，但不得覆盖新页面的标题或操作栏。 */
  async function mount(host,article,options){
    const id=/^course-((?:[1-9]|1[0-2])-[1-6])$/.exec(article)?.[1];
    if(!id)throw Error('没有找到这节完整日课');
    const [week,day]=id.split('-').map(Number),weekend=day===6;
    const {head,dock,scroll}=options;
    const files=['adaptive-tutor.css','adaptive-plot.css','adaptive-plot.js'];
    if(!window.RiverCourse?.[week-1]?.days?.[day-1]?.check)files.push('course-days.js');
    if(!window.RiverLessons?.[id]?.variant)files.push('adaptive-w'+String(week).padStart(2,'0')+'.js');
    if(!window.RiverAdaptive)files.push('adaptive-engine.js');
    if(['1-1','1-2','4-2'].includes(id))files.push('river-labs.css','river-labs.js');
    if(weekend)files.push('adaptive-delivery.js');
    files.push('adaptive-tutor.js','pocket-day.css');
    await M.load(...files);
    if(!options.active())return;
    const task=window.RiverCourse[week-1].days[day-1];
    const model=window.RiverLessons[id];
    if(!task?.check||!model?.variant||!model.run||!window.RiverTutor)throw Error('对应周次的模型未能加载');
    // 日课沿用目录中的完整教学标题，旧课表的简写只作离线旧版本回退。
    const title=window.RiverPocket?.find(entry=>entry.id===article)?.title||task.title;
    host.classList.add('pocket-day','pad');
    const starKey='star/'+article;
    let current;
    // 只接受同一公开课文段落中的主动选区。笔记、试卷、输入框和反馈不作为提问上下文。
    function ask(){
      const view=current;
      if(!view)return;
      const selection=window.getSelection(),range=selection?.rangeCount?selection.getRangeAt(0):null;
      const parent=range?.commonAncestorContainer;
      const source=parent?.nodeType===1?parent:parent?.parentElement;
      const quote=!view.track&&view.body.contains(source)&&source?.closest('.at-scenario,.at-recall,.at-derivation,.at-text,.at-pivot,.at-goal,.at-warning,.at-code pre')
        ?String(selection).trim().slice(0,500):'';
      const condition=view.body.querySelector('.at-actual .at-text')?.innerText;
      M.ask(article,{
        section:title+' · '+(view.track?'独立判断':steps[view.step]),
        selection:quote,summary:view.track?model.goal:condition||model.dayBrief.scene,
        hints:view.track?[]:model.terms.map(([question,plain,example])=>({question,answer:plain+' '+example}))
      });
    }
    function header(){
      const star=!!R.get(starKey);
      const actions=M.ib('chat','dayAsk','随课提问')+M.ib('bookmark','dayStar',star?'取消收藏':'收藏本课',star);
      const html=M.subhead(weekend?'周末实践 · 150 分钟':'完整日课 · 45 分钟',actions);
      if(typeof html==='string')head.innerHTML=html;
      head.querySelector('[data-do="dayAsk"]').onclick=ask;
      const marker=head.querySelector('[data-do="dayStar"]');
      marker.setAttribute('aria-pressed',String(star));
      marker.onclick=()=>{
        R.set(starKey,star?null:true);header();
        head.querySelector('[data-do="dayStar"]').focus({preventScroll:true});
        M.toast(star?'已取消收藏':'已收藏');
      };
    }
    header();
    const unsubscribe=R.subscribe(({keys,remote})=>{
      if(remote&&options.active()&&keys.includes(starKey))header();
    });
    // 主体每次只渲染当前一步。按钮直接调用同一状态机，不另存一套手机进度或成绩。
    function render(view){
      current=view;
      const {body,root,step,minutes,track,see,goTest,borrowed}=view;
      const rail=root.querySelector('.at-steps');
      Array.from(rail.children).forEach((n,i)=>{n.textContent=steps[i];n.title=n.title.replace(/^(猜想|理解)/,steps[i])});
      const meta=body.querySelector('.at-meta');
      const amount=track?(track==='theory'?'原理与数学':'工程判断'):'本步 '+minutes+' 分钟';
      meta.firstChild.textContent='第 '+week+' 周 · '+(weekend?'周末实践':'第 '+day+' 课')+'　·　'+amount;
      if(meta.lastChild.tagName==='SPAN')meta.lastChild.remove();
      const heading=node('h1','big',title);
      meta.after(heading);
      if(track){
        body.querySelector('.at-challenge-title .at-heading')?.remove();
        meta.append(body.querySelector('.at-serial'));
        body.querySelector('.at-challenge-title')?.remove();
      }
      if(view.temporary)heading.after(node('p','at-tip','临时查阅 · 试算和笔记只保存在本机，原来的学习位置保持不变。'));
      const studyLinks=node('div','day-links');
      studyLinks.append(button('回看短读','at-link',()=>options.read(article,undefined,!!track||view.temporary)));
      if(!track)studyLinks.append(button('随堂短测','at-link',()=>options.quiz(article,false)));
      body.append(studyLinks);
      const left=(text,fn)=>button(text,'btn outline',fn);
      const main=(text,fn)=>button(text,'btn primary grow',fn);
      if(view.temporary){
        dock.replaceChildren(left('返回原文',options.back),main('从这里继续',view.adopt));
        if(borrowed&&R.get('day/'+article))studyLinks.append(button('接着学原课','at-link',()=>M.day(article,null,{temporary:false})));
      }else if(track){
        // 复用原生表单的同一个提交按钮，键盘弹起时仍能直接核对。绝不模拟自动提交。
        const submit=body.querySelector('.at-actions > .at-primary');
        submit.classList.add('btn','primary','grow');
        dock.replaceChildren(left('返回日课',()=>see(step)),submit);
      }else{
        const previous=step?left('上一步',()=>see(step-1)):left('直接挑战',goTest);
        const next=()=>{
          if(!step&&view.due){body.querySelector('.at-actions .at-primary')?.click();return}
          if(step===1){view.seen();return}
          if(step<5){see(step+1);return}
          view.remember();
          window.RiverReading.close(article);
          M.open('today');
        };
        const label=step===5?'今天到这里':!step&&view.due?'换条件复验':'继续 · '+steps[step+1];
        const go=main(label,next);go.insertAdjacentHTML('beforeend',M.icon('arrow',18));
        dock.replaceChildren(previous,go);
      }
      if(view.scroll){
        scroll.scrollTop=0;
        body.focus({preventScroll:true});
        if(!matchMedia('(prefers-reduced-motion: reduce)').matches&&!document.documentElement.classList.contains('still'))
          body.animate([{opacity:.5,transform:'translateY(6px)'},{opacity:1,transform:'none'}],{duration:180,easing:'ease-out'});
      }
    }
    const dispose=window.RiverTutor.mount(host,id,{...options,mobile:true,render});
    function cleanup(){unsubscribe();dispose?.()}
    cleanup.back=()=>{
      if(!current?.track||current.temporary)return false;
      current.see(current.step);
      return true;
    };
    return cleanup;
  }
  window.RiverDay={mount};
})();

/* 随堂判断是正文的一部分。答案和展开状态只留在当前这份视图，
 * 不推断掌握度、不写练习成绩，也不占用原实验的续学字段。 */
(() => {
  'use strict';
  let serial = 0;
  /** 在合适的小节末尾放一个课内问题。周稿随原课加载，旧周稿没有问题时保留正常阅读。
   * body 为小节容器，id、section 为课号和小节名，均由教材目录指定。 */
  function mount(body,id,section){
    const spec=window.RiverCheckpoints?.[id];
    if(!spec||spec.after!==section||body.querySelector('.rcheck'))return;
    const doc=body.ownerDocument, prefix='rcheck-'+(++serial)+'-';
    function make(tag,cls,text){
      const el=doc.createElement(tag);
      if(cls)el.className=cls;
      if(text)window.RiverReaderCore.units(el,text);
      if(tag==='button')el.type='button';
      return el;
    }
    const root=make('div','rcheck');
    root.dataset.blockId='reason-check';
    root.setAttribute('role','group');
    root.setAttribute('aria-labelledby',prefix+'question');
    const label=make('div','rcheck-label','换个条件');
    const question=make('div','rcheck-question',spec.ask);
    question.id=prefix+'question';
    const actions=make('div','rcheck-actions');
    const start=make('button','rcheck-start','试着判断');
    const guide=make('button','rcheck-guide','看推导');
    const choices=make('div','rcheck-choices');
    const feedback=make('div','rcheck-response');
    feedback.setAttribute('role','status');
    feedback.setAttribute('aria-atomic','true');
    const steps=make('div','rcheck-explain');
    steps.append(make('div','rcheck-heading','逐步核对'));
    for(const [i,step] of spec.steps.entries()){
      const line=make('div','rcheck-line');
      line.append(make('span','rcheck-number',String(i+1)),make('span','',step));
      steps.append(line);
    }
    const test=make('div','rcheck-follow');
    const show=make('button','rcheck-guide','核对答案');
    const answer=make('div','rcheck-result',spec.transfer[1]);
    test.append(make('strong','','再变一个条件'),make('div','',spec.transfer[0]),show,answer);
    steps.append(test);
    const pair=(button,area,key)=>{
      area.hidden=true;area.id=prefix+key;
      button.setAttribute('aria-controls',area.id);
      button.setAttribute('aria-expanded','false');
      return value=>{
        area.hidden=!value;
        button.setAttribute('aria-expanded',String(value));
      };
    };
    const openChoices=pair(start,choices,'options');
    const openSteps=pair(guide,steps,'steps');
    const openAnswer=pair(show,answer,'answer');
    const buttons=spec.choices.map(([value],i)=>{
      const button=make('button','rcheck-pick');
      button.setAttribute('aria-pressed','false');
      button.append(make('span','rcheck-letter','ABC'[i]),make('span','',value));
      button.onclick=()=>{
        const correct=i===spec.answer;
        for(const item of buttons)item.setAttribute('aria-pressed',String(item===button));
        root.dataset.correct=String(correct);
        feedback.replaceChildren(make('strong','',correct?'判断成立':'再想一步'),make('span','',spec.choices[i][1]));
        // 已读过推导的人可直接重试，不强行收起正在看的提示或滚动到下一题。
        if(correct)explain(true);
        reveal(feedback);
      };
      choices.append(button);
      return button;
    });
    function explain(value){
      openSteps(value);
      guide.textContent=value?'收起推导':'看推导';
    }
    // 只在点击后按需挪动局部读区，避免末行反馈被手机底栏挡住。
    // 长推导仅展示开头，保留按钮焦点，也不触发自动翻节。
    function reveal(el){
      const view=root.closest('#scroll,.rb-scroll')?.getBoundingClientRect();
      const box=el.getBoundingClientRect();
      if(box.bottom>(view?.bottom||window.innerHeight)-6){
        el.scrollIntoView({block:box.height>(view?.height||window.innerHeight)*.6?'start':'nearest',behavior:'auto'});
      }
    }
    start.onclick=()=>{
      const willOpen=choices.hidden;
      openChoices(willOpen);
      start.textContent=willOpen?'收起选项':'试着判断';
      feedback.hidden=!willOpen;
      if(willOpen)reveal(choices);
    };
    guide.onclick=()=>{
      explain(steps.hidden);
      if(!steps.hidden)reveal(steps.firstElementChild.nextElementSibling);
    };
    show.onclick=()=>{
      openAnswer(answer.hidden);
      show.textContent=answer.hidden?'核对答案':'收起答案';
      if(!answer.hidden)reveal(answer);
    };
    actions.append(start,guide);
    root.append(label,question,actions,choices,feedback,steps);
    const old=body.querySelector(':scope > .rc-source');
    body.insertBefore(root,old);
  }
  window.RiverCoach=Object.freeze({mount});
})();


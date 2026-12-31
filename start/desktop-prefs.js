/* 连续读本的本机偏好。与随身读本共用 prefs 的字段，不进入学习断点和同步队列。 */
(()=>{
  'use strict';
  const defaults={theme:'auto',size:17,line:1.87,motion:true};
  const groups=[
    ['theme','主题',[['auto','跟随系统'],['light','日间'],['dark','夜间']]],
    ['size','正文字号',[[16,'16'],[17,'17'],[20,'20'],[23,'23']]],
    ['line','行间距',[[1.6,'紧凑'],[1.87,'舒适'],[2.1,'宽松']]],
    ['motion','页面动效',[[true,'开启'],[false,'减少']]]
  ];
  const element=(tag,cls,text)=>{
    const el=document.createElement(tag);
    if(cls)el.className=cls;
    if(text)el.textContent=text;
    if(tag==='button')el.type='button';
    return el;
  };
  // 旧随身读本还允许 150% 的字号。尊重已有选择，仅在用到它时显示这一档。
  function preferences(){
    const saved=window.RiverResume?.local('prefs')||{};
    const prefs={...defaults};
    for(const [name,,values] of groups){
      if(values.some(([value])=>value===saved[name]))prefs[name]=saved[name];
    }
    if(saved.size===25.5)prefs.size=25.5;
    return prefs;
  }

  /** 在桌面阅读器创建后、首次正文排版前调用一次。
   * container 是整个读本。before 返回宿主的语义锚点，after 负责恢复相同段落。
   * 返回 open(trigger)、close()、isOpen()、destroy()。只在用户挑选时写本机偏好。
   * 关闭面板通知宿主 close；销毁读本时释放监听并取消待执行的排版恢复。 */
  function init(container,{before,after,close:onClose}={}){
    const media=matchMedia('(prefers-color-scheme: dark)');
    const motion=matchMedia('(prefers-reduced-motion: reduce)');
    const prefs=preferences(),buttons=new Map();
    const dialog=element('dialog');dialog.id='rb-prefs';
    dialog.setAttribute('aria-labelledby','rb-prefs-heading');
    const entry=container.querySelector('[data-rb-settings]');
    if(entry){
      entry.setAttribute('aria-haspopup','dialog');
      entry.setAttribute('aria-controls',dialog.id);
      entry.setAttribute('aria-expanded','false');
    }
    const top=element('div','rbp-head'),heading=element('h2','','阅读设置');
    heading.id='rb-prefs-heading';
    const dismiss=element('button','rbp-dismiss','×');
    dismiss.setAttribute('aria-label','关闭阅读设置');
    const content=element('div','rbp-scroll'),preview=element('p','rbp-preview',
      '从第一次到第四次采样，共经过三个采样间隔。');
    const warn=element('p','rbp-warning');warn.setAttribute('role','status');
    const done=element('button','rbp-done','完成');done.dataset.rbpDone='';
    let opener=null,point,frame=0,removed=false,backdrop=false;
    top.append(heading,dismiss);

    let eclipse;
    function paint(manual=false){
      const dark=prefs.theme==='dark'||(prefs.theme==='auto'&&media.matches);
      const still=!prefs.motion||motion.matches;
      container.classList.toggle('dark',dark);
      container.classList.toggle('still',still);
      container.dataset.theme=dark?'dark':'light';
      container.dataset.motion=still?'off':'on';
      eclipse?.sync(dark,still,manual===true);
      container.style.setProperty('--rb-size',prefs.size+'px');
      container.style.setProperty('--rb-leading',String(prefs.line));
      for(const [name,choices] of buttons){
        for(const [value,button] of choices){
          const selected=prefs[name]===value;
          button.setAttribute('aria-checked',String(selected));
          button.tabIndex=selected?0:-1;
        }
      }
      // 系统减弱动效优先于页面开启选项。保留用户选项，随系统偏好变化即时重算。
      const normal=buttons.get('motion').get(true);
      normal.textContent=motion.matches?'跟随系统':'开启';
      normal.title=motion.matches?'当前系统已启用减少动态效果':'随系统偏好开启页面动效';
    }
    function change(name,value){
      if(prefs[name]===value)return;
      prefs[name]=value;
      paint(name==='theme');
      const saved=window.RiverResume?.local('prefs',{...prefs});
      warn.textContent=saved===true?'':'当前页面已应用设置，浏览器未能保存到本机。';
      // 连续按方向键会多次换行，始终回到打开面板时的同一段，不从中间布局重新取点。
      cancelAnimationFrame(frame);
      frame=requestAnimationFrame(()=>{frame=0;if(dialog.open&&!removed)after?.(point)});
    }
    for(const [name,label,options] of groups){
      const title=element('div','rbp-label',label),group=element('div','rbp-options');
      title.id='rb-prefs-'+name;
      group.setAttribute('role','radiogroup');group.setAttribute('aria-labelledby',title.id);
      const values=name==='size'&&prefs.size===25.5?[...options,[25.5,'150%']]:options;
      const choices=new Map();buttons.set(name,choices);
      for(const [value,text] of values){
        const button=element('button','',text);
        button.dataset.rbpName=name;button.dataset.rbpValue=String(value);
        button.setAttribute('role','radio');
        button.onclick=()=>change(name,value);
        choices.set(value,button);group.append(button);
      }
      // 一个单选组只占一个 Tab 停靠点。方向键在组内循环，Home / End 选首末项。
      group.onkeydown=e=>{
        if(e.altKey||e.ctrlKey||e.metaKey||e.isComposing)return;
        const items=Array.from(choices.values()),i=items.indexOf(e.target),len=items.length;
        const dest={ArrowRight:(i+1)%len,ArrowDown:(i+1)%len,ArrowLeft:(i+len-1)%len,
          ArrowUp:(i+len-1)%len,Home:0,End:len-1}[e.key];
        if(i<0||!Number.isInteger(dest))return;
        e.preventDefault();items[dest].click();items[dest].focus();
      };
      content.append(title);
      if(name==='theme'){
        const scene=element('button');
        eclipse=window.RiverEclipse?.attach(scene,container,dark=>change('theme',dark?'dark':'light'));
        if(eclipse)content.append(scene);
      }
      content.append(group);
    }
    content.append(preview,warn);dialog.append(top,content,done);
    container.append(dialog);paint();
    const off=[];
    for(const query of [media,motion]){
      query.addEventListener('change',paint);
      off.push(()=>query.removeEventListener('change',paint));
    }
    function open(trigger){
      if(removed||dialog.open||!container.isConnected)return false;
      opener=trigger||document.activeElement;point=before?.();
      opener?.setAttribute('aria-expanded','true');
      dialog.showModal();content.scrollTop=0;
      buttons.get('theme').get(prefs.theme).focus({preventScroll:true});
      return true;
    }
    function close(){
      if(removed||!dialog.open)return false;
      const target=opener,previous=point;
      opener=null;point=undefined;
      cancelAnimationFrame(frame);frame=0;
      eclipse?.settle();
      dialog.close();
      target?.setAttribute('aria-expanded','false');
      // 短屏下对话框可能改变可用滚动区域；关掉后让宿主按最终布局校准。
      after?.(previous);
      if(target?.isConnected)target.focus({preventScroll:true});
      onClose?.();
      return true;
    }
    function destroy(){
      if(removed)return;
      removed=true;cancelAnimationFrame(frame);off.forEach(stop=>stop());
      eclipse?.destroy();
      if(dialog.open)dialog.close();
      opener?.setAttribute('aria-expanded','false');
      dialog.remove();opener=null;point=undefined;
    }
    dismiss.onclick=done.onclick=close;
    dialog.oncancel=e=>{e.preventDefault();close()};
    dialog.onkeydown=e=>{
      e.stopPropagation();
      if(e.key==='Escape'&&!e.isComposing){e.preventDefault();close()}
      if(e.key!=='Tab')return;
      if(e.shiftKey&&e.target===dismiss){e.preventDefault();done.focus()}
      else if(!e.shiftKey&&e.target===done){e.preventDefault();dismiss.focus()}
    };
    // 按下与抬起都在遮罩才关闭；滚动面板、从按钮拖出和点面板空白均不能穿透。
    function outside(e){
      const r=dialog.getBoundingClientRect();
      return e.target===dialog&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom);
    }
    dialog.onpointerdown=e=>{backdrop=outside(e)};
    dialog.onpointercancel=()=>{backdrop=false};
    dialog.onclick=e=>{if(backdrop&&outside(e))close();backdrop=false};
    dialog.addEventListener('wheel',e=>{if(!content.contains(e.target))e.preventDefault()},{passive:false});
    return {open,close,isOpen:()=>dialog.open,destroy};
  }
  window.RiverDesktopPrefs=Object.freeze({init});
})();

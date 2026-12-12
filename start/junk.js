/* 海上三桅帆船。两张透明图层共用 1000 × 1000 的版心，原点在左上。
 * 建议在独立的空白画布上各绘制一次，缓存后由远到近叠放帆装和船身。
 * 索具的落点延伸到舷墙之后，使镜头经过时前后层能有少量视差。 */
(() => {
  'use strict';
  let paper;
  function grain(){
    // 纸纤维使用固定种子，重新栅格化、拉动进度或倒放时不会有跳动的噪点。
    if(paper)return paper;
    let seed=19321;
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    paper=document.createElement('canvas');
    paper.width=paper.height=192;
    const g=paper.getContext('2d'),img=g.createImageData(192,192);
    for(let i=0;i<img.data.length;i+=4){
      const v=rand()>.52;
      img.data[i]=v?255:37;img.data[i+1]=v?234:47;img.data[i+2]=v?171:51;
      img.data[i+3]=rand()**2*(v?44:57);
    }
    g.putImageData(img,0,0);
    for(let i=0;i<740;i++){
      const x=rand()*192,y=rand()*192;
      g.strokeStyle=i%2?'#fbba7333':'#30172427';
      g.beginPath();g.moveTo(x,y);g.lineTo(x+rand()*6,y-rand()*2);g.stroke();
    }
    return paper;
  }

  /** 在 ctx 的当前变换下绘制 part 指定的帆装（sails）或船身（hull）。
   * night 为真时采用月下配色和点灯的舱窗。调用完成后恢复画布状态。 */
  window.RiverJunk=function(ctx,part,night){
    const c=ctx;
    c.save();c.lineCap=c.lineJoin='round';
    const ink=night?'#091827':'#193637',shade=night?'#112634':'#344846',
      wood=night?'#3e3435':'#744838',red=night?'#8c443a':'#bf5031',
      brass=night?'#c09a6a':'#e9af67',lit=night?'#f9cb82':'#ffe3a1',
      rim=night?'#99b3bf':'#f7dc9b',tile=night?'#36536b':'#5a8c87';
    function path(d,fill,stroke,width=1){
      const p=new Path2D(d);
      if(fill){c.fillStyle=fill;c.fill(p)}
      if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke(p)}
      return p;
    }
    const line=(d,color=ink,w=1)=>path(d,null,color,w);
    function grad(x,y,u,v,...colors){
      const g=c.createLinearGradient(x,y,u,v);
      colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
      return g;
    }
    function dot(x,y,r,color){
      c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fillStyle=color;c.fill();
    }
    function rope(x,y,u,v,sag=4,w=1.6,color=ink){
      line('M'+x+' '+y+'Q'+(x+u)/2+' '+((y+v)/2+sag)+' '+u+' '+v,color,w);
    }
    function mast(x,y,u,v,s){
      line('M'+x+' '+y+'L'+u+' '+v,ink,s*1.14);
      line('M'+(x-1)+' '+y+'L'+(u-1)+' '+v,wood,s*.72);
      line('M'+(x-s*.3)+' '+y+'L'+(u-s*.3)+' '+v,rim,s*.14);
      for(const a of [.014,.022,.08,.084,.88,.9,.91,.95]){
        const left=x+(u-x)*a-s*.58,top=y+(v-y)*a;
        rope(left,top,left+1.16*s,top-1,2,2.6,brass);
      }
      dot(x,y,4.7,ink);dot(x-1,y-1,2.7,lit);
    }
    function banner(x,y,s){
      c.save();c.translate(x,y);c.scale(s,s);
      path('M0 1C-66 29 -66 -29 -149 21C-101 2 -79 37 -36 37L0 34Z',red,ink,1.3);
      path('M-142 18C-90 -10 -75 8 -44 8C-74 21 -96 7 -142 18',brass);
      line('M-5 8C-63 25 -76 -16 -127 12M-5 29Q-28 34 -64 28',lit,1.4);
      path('M-2 38Q-48 32 -71 51Q-40 44 -2 49Z',brass);
      c.restore();
    }

    // 各根帆骨的两个端点单独标定。帆面随帆骨扇形张开，每一幅布还各有向背光。
    function sail(bars,s){
      const last=bars.length-1;
      const arc=(b,t)=>{
        const [x,y,u,v]=b;
        return [x+(u-x)*t,y+(v-y)*t+4*t*(1-t)*s*8];
      };
      const poly=b=>'M'+b[0]+' '+b[1]+'Q'+(b[0]+b[2])/2+' '+((b[1]+b[3])/2+s*16)+' '+b[2]+' '+b[3];
      for(let j=1;j<=last;j++){
        const top=bars[j-1],bottom=bars[j];
        const [x,y,u,v]=top,[a,b,d,e]=bottom;
        const cloth=grad(x,y,u,v,...(night?
          ['#6c3532','#a54533','#ba5b3e','#783937','#392c35']:
          ['#b04526','#ee793b','#f49b50','#d95c2f','#983620']));
        const edge=poly(top)+'Q'+((u+d)/2-3*s)+' '+(v+e)/2+' '+d+' '+e+
          'Q'+(a+d)/2+' '+((b+e)/2+16*s)+' '+a+' '+b+'Q'+((x+a)/2+2*s)+' '+(b+y)/2+' '+x+' '+y+'Z';
        const fabric=path(edge,cloth,ink,2*s);
        c.save();c.clip(fabric);
        const mid=arc(top,.5),end=arc(bottom,.5);
        const normalX=(y-v)/(u-x);
        const light=grad(mid[0],mid[1],mid[0]+(end[1]-mid[1])*normalX,end[1],
          '#59201b8a','#92211711','#fda86811','#60202d22','#5d261c77');
        c.fillStyle=light;c.fillRect(x-8,v-18,d+u-x,b-v+58);
        // 缝边、高光和斜向受力褶皱，不需要在运动时重新计算。
        for(let k=1;k<10;k++){
          const l=arc(top,k/10),r=arc(bottom,k/10);
          line('M'+l+'Q'+(l[0]-8*s)+' '+(l[1]+r[1])/2+' '+r,'#5c241965',1.8*s);
          line('M'+(l[0]+2)+' '+l[1]+'Q'+(l[0]-6*s)+' '+(l[1]+r[1])/2+' '+(r[0]+2)+' '+r[1],'#ffdc8b8f',1.1*s);
          if(k%3===0)path('M'+l+'L'+(l[0]+18*s)+' '+(l[1]+6*s)+'L'+r+'Z','#8b27181c');
        }
        for(let k=1;k<6;k++){
          const r=arc(bottom,.022*k);
          line('M'+x+' '+y+'L'+r,'#ffda9675',1.8*s);
          const l=arc(top,1-.017*k);
          line('M'+d+' '+e+'L'+l,'#66231760',1.4*s);
        }
        line('M'+x+' '+y+'L'+a+' '+b,'#fbd182be',7*s);
        line('M'+u+' '+v+'L'+d+' '+e,'#4616237a',9*s);
        c.restore();
      }
      bars.forEach((b,i)=>{
        const [x,y,u,v]=b;
        c.save();c.translate(0,2.6*s);line(poly(b),'#3e201b72',5*s);c.restore();
        line(poly(b),ink,(i&&i<last?3.3:7)*s);
        c.save();c.translate(0,-1*s);line(poly(b),brass,1.3*s);c.restore();
        for(const [ax,ay] of [[x,y],[u,v]]){
          dot(ax,ay,3.8*s,ink);dot(ax-1,ay-1,1.8*s,brass);
        }
      });
      // 后缘用分叉帆脚索归拢成一束，端点跟随真实帆骨。
      const end=bars[last];
      for(let i=1;i<last;i+=2){
        const l=bars[i],r=bars[i+1];
        const x=Math.max(l[2],r[2])+22*s,y=r[3]+25*s;
        rope(l[2],l[3],x,y,2,1.55*s);rope(r[2],r[3],x,y,2,1.55*s);
        rope(x,y,end[2]+(end[2]>800?16:61)*s,end[3]+(end[2]>800?64:98)*s,3,1.45*s);
        dot(x,y,2.6*s,ink);
      }
    }
    if(part==='sails'){
      // 远侧支索先画，近侧绳结和滑轮最后压印。
      rope(44,722,181,225,12,2.5);rope(104,747,440,68,24,2.8);
      rope(176,246,441,35,38,2.4);rope(440,39,813,245,36,2.6);
      rope(442,95,926,708,22,2.5);rope(812,253,960,672,14,2.2);
      mast(814,244,804,731,9);
      banner(813,252,.52);
      sail([[750,393,889,277],[752,425,932,345],[754,461,954,415],
        [756,499,959,479],[759,542,948,539],[762,591,923,598],[765,641,887,650]],.69);
      mast(178,226,266,797,10);
      banner(179,237,.74);
      sail([[61,390,235,266],[68,425,278,319],[77,462,310,377],[87,503,329,443],
        [99,548,334,511],[112,596,331,577],[126,647,317,635],[141,699,291,694]],.78);
      mast(440,21,466,820,14);banner(440,31,1);
      sail([[323,238,567,65],[326,272,644,126],[329,311,695,196],[334,354,725,267],
        [339,400,741,339],[344,449,741,410],[349,501,730,482],[354,556,708,550],
        [359,614,678,615],[365,675,639,678]],1);
      rope(440,82,323,238,4,2.7);rope(440,82,567,65,4,2.5);
      rope(440,39,567,65,5,2);rope(178,253,61,390,6,1.9);rope(812,275,889,277,4,1.5);
      for(const [x,y,u,v] of [[324,239,302,782],[361,674,447,790],[142,698,198,784],
          [639,678,505,812],[678,615,762,738],[887,650,809,764],[292,694,339,798]]){
        rope(x,y,u,v,5,2);rope(x+4,y+1,u+4,v,5,1,brass);
        dot(x,y,3.8,ink);dot(x-1,y-1,2,lit);
      }
    }
    if(part==='hull')hull();

    function hull(){
      // 舷线的两头翘起，船首较低，船尾的舱楼高过甲板。
      const hullColor=grad(0,722,0,964,wood,ink,shade,ink);
      path('M39 713Q158 717 288 757C515 797 780 697 941 660L891 793L166 848Z',shade,ink,5);
      path('M56 716C237 773 422 765 633 738L788 774Q511 845 143 800Z',grad(70,730,71,832,brass,wood),ink,2);
      for(let n=0;n<8;n++)line('M'+(91+n*46)+' '+(733+3*n)+'l110 73',wood,2);
      // 船首斜伸出的撑杆、前舱卷篷。
      line('M24 677L271 793',ink,10);line('M24 674L271 790',brass,2);
      rope(25,677,151,633,9,1.9);rope(28,679,41,710,1,2.4);
      for(let j=0;j<4;j++)line('M'+(30+4*j)+' '+(674+2*j)+'l-4 8',brass,2);
      path('M269 768Q285 722 335 720L452 723Q496 730 508 801L269 800Z',wood,ink,4);
      path('M268 776Q267 710 422 725Q395 739 394 791Z',grad(260,735,268,791,lit,brass,wood),ink,3);
      for(let i=1;i<9;i++)line('M'+(270+14*i)+' '+(777+i)+'q8 -39 32 -52',wood,1.7);
      path('M435 749Q449 730 471 755L482 786L432 794Z',ink);
      // 后舱屋檐与格窗。
      path('M507 802L518 684L705 651L872 636L864 751L676 809Z',wood,ink,5);
      path('M507 798L518 685L678 684L679 809Z',ink);
      path('M497 678L561 628L786 596L903 625L897 644L680 696L497 691Z',shade,ink,4);
      path('M558 630Q673 609 801 596Q829 624 914 623Q818 662 661 680Q618 640 558 630Z',grad(705,608,720,673,tile,ink,shade),ink,4);
      for(let i=0;i<25;i++){
        const t=i/25;
        line('M'+(570+231*t)+' '+(630-34*t)+'q26 30 96 '+(45-22*t),rim,1.2);
      }
      line('M494 678Q587 688 661 680Q820 663 913 623',brass,5);
      line('M551 628Q688 608 809 593',ink,7);line('M550 626Q686 607 809 591',brass,2);
      for(let n=0;n<9;n++){
        const x=n<4?524+n*37:688+(n-4)*35;
        const y=n<4?705:693-(n-4)*8;
        const fall=n<4?0:-6,h=47;
        path('M'+x+' '+y+'l25 '+fall+'v'+h+'l-25 '+(-fall)+'Z',night?grad(x,y,x,y+h,'#cc6a34','#ffd373','#f3a452'):grad(x,y,x,y+h,ink,shade,tile),ink,4);
        for(let j=1;j<4;j++)line('M'+(x+6.25*j)+' '+(y+fall*j/4)+'v47',ink,1.6);
        for(const k of [7,31,38,48])line('M'+x+' '+(y+k)+'l25 '+fall,ink,2);
        line('M'+(x-4)+' '+(y-10)+'v71',brass,2);
        line('M'+(x-2)+' '+(y+50)+'l29 '+fall,brass,2);
      }
      // 透视外舷，底部留出水线，外部渲染器负责水波及反射。
      path('M41 711C133 755 185 781 224 785C458 822 728 780 942 658Q916 802 839 883Q617 962 243 962Q110 927 41 711Z',hullColor,ink,6);
      const shell=new Path2D('M41 711C133 755 185 781 224 785C458 822 728 780 942 658Q916 802 839 883Q617 962 243 962Q110 927 41 711Z');
      c.save();c.clip(shell);
      path('M35 707L218 769Q169 883 266 967L94 966Z',grad(80,737,152,923,red,wood,ink));
      path('M112 876Q523 961 901 794L880 924L160 991Z',night?'#18212e':'#442f28');
      for(let n=0;n<12;n++){
        const k=n*16;
        const d='M41 '+(719+k*.78)+'C117 '+(758+k)+' 185 '+(781+k*.84)+' 221 '+(786+k*.84)+'Q575 '+(848+k*.77)+' 963 '+(661+k*1.39);
        line(d,n%4===0?wood:ink,n%4===0?10:4);
        c.save();c.translate(0,-2);line(d,n%4===0?brass:'#978069',n%4===0?2.2:1);c.restore();
      }
      path('M147 765Q222 895 530 943L387 981L100 960Z','#182b305c');
      for(let i=0;i<14;i++){
        const x=235+i*49,y=792+i*6-i*i*1.05;
        line('M'+x+' '+y+'l-6 85',ink,6);line('M'+(x+2)+' '+y+'l-6 85',wood,2);
        for(const k of [12,34,64,78])dot(x-2,y+k,1.9,brass);
      }
      c.restore();
      line('M41 712C133 755 185 781 224 785C458 822 728 780 942 658',ink,13);
      line('M41 709C133 752 185 778 224 782C458 819 728 777 942 655',brass,4);
      line('M47 718Q107 866 209 905Q269 940 437 953',rim,3.5);
      // 船眼与雕花。
      path('M70 752Q162 789 214 798L182 833L109 830Z',red,ink,3);
      line('M89 773Q165 825 205 803M122 829Q168 842 189 816',brass,3);
      for(const [r,col] of [[27,ink],[23,brass],[19,lit],[13,ink]])dot(149,803,r,col);
      dot(144,796,4,rim);
      for(const x of [562,700,860]){
        const y=x===562?776:x===700?739:677;
        line('M'+x+' '+y+'l-8 80',ink,6);
        for(let j=0;j<4;j++){
          c.save();c.translate(x-4,y+55+j*4);c.rotate(-.21);
          c.beginPath();c.ellipse(0,0,11,20,0,0,Math.PI*2);c.lineWidth=3;c.strokeStyle=j===0?brass:wood;c.stroke();c.restore();
        }
      }
      for(const [x,y] of [[513,683],[884,633]]){
        if(night){
          c.save();c.globalCompositeOperation='source-atop';
          const light=c.createRadialGradient(x,y+35,7,x,y+35,66);
          light.addColorStop(0,'#ffc5588f');light.addColorStop(1,'#fbb55300');
          dot(x,y+35,67,light);c.restore();
        }
        line('M'+x+' '+y+'v42',ink,3);
        const light=night?'#ffd972':'#c54825';
        path('M'+(x-9)+' '+(y+17)+'q-14 15 0 36h18q13 -21 0 -36Z',light,ink,2.8);
        for(const k of [16,53])line('M'+(x-9)+' '+(y+k)+'h18',ink,4);
        line('M'+x+' '+(y+56)+'v15',red,4);
        for(const k of [-5,0,5])line('M'+(x+k)+' '+(y+21)+'v27',night?'#da7d36':brass,1);
      }
    }
    c.globalCompositeOperation='source-atop';
    c.globalAlpha=night?.66:1;
    c.fillStyle=c.createPattern(grain(),'repeat');
    c.fillRect(0,0,1000,1000);
    c.restore();
  };
})();

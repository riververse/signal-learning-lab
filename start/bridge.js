/* 桥的正立面使用 2000 × 1000 的工程坐标。桥孔轮廓与镜头里的石拱内壁共用尺寸，
 * 在贴图上留透，孔后山水、券洞深度和视差由外部相机绘制。 */
(() => {
  'use strict';
  const W=2000,H=1000,R=460;
  function paint(c,night){
    // 采用固定种子，使日暮交接和缩放时每一块石头的裂纹都能重合。
    let seed=65151;
    const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
    const pi=Math.PI;
    const ink=night?'#091829':'#173c42',shade=night?'#0a2034':'#2d5252';
    const stone=night?'#43657b':'#829184',edge=night?'#7292a2':'#bfc1a0';
    const light=night?'#aec5ce':'#ffdea4',wood=night?'#40272a':'#713f2a';
    const gold=night?'#ca8750':'#db9b51',red=night?'#c2562d':'#b2401e';
    const fill=(color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
    const oval=(x,y,rx,ry,color)=>{
      c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,0,0,2*pi);c.fill();
    };
    function line(points,color,width=1){
      c.beginPath();c.moveTo(...points[0]);
      for(let i=1;i<points.length;i++)c.lineTo(...points[i]);
      c.lineWidth=width;c.strokeStyle=color;c.stroke();
    }
    function shape(points,color,outline,width=1){
      c.beginPath();c.moveTo(...points[0]);
      for(let i=1;i<points.length;i++)c.lineTo(...points[i]);
      c.closePath();c.fillStyle=color;c.fill();
      if(outline){c.strokeStyle=outline;c.lineWidth=width;c.stroke()}
    }
    function gradient(x,y,x2,y2,...colors){
      const g=c.createLinearGradient(x,y,x2,y2);
      colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
      return g;
    }
    const deck=x=>295+309*((x-1000)/1000)**2;
    const polar=(r,a)=>[1000+r*Math.sin(a),900-r*Math.cos(a)];
    c.lineJoin='round';c.lineCap='round';

    // 桥腹。两侧石块沿水平灰缝错列，桥心石块沿券洞法向排布。
    c.save();c.beginPath();c.moveTo(0,deck(0));
    c.quadraticCurveTo(1000,-14,2000,deck(2000));
    c.lineTo(W,H);c.lineTo(1460,H);c.lineTo(1460,900);
    c.arc(1000,900,R,0,-pi,true);
    c.lineTo(540,H);c.lineTo(0,H);c.closePath();c.clip();
    fill(ink,0,0,W,H);

    const palette=night?['#335266','#28445e','#294b61','#365369','#233f59','#3a5968']:
      ['#526f6b','#72867a','#788b7b','#547170','#8d927a','#67817a'];
    const detail=night?'#90bec417':'#ffeabe22';
    for(let y=300;y<1000;){
      const h=32+rand()*15;
      for(let x=-rand()*134;x<W;){
        const w=75+rand()*112;
        if(y+h>=deck(x<1000?x+w:x)){
          const pts=[[x+2,y+4],[x+9,y+1],[x+w*.5,y+rand()*3],[x+w-5,y+2],[x+w-1,y+4],
            [x+w-rand()*3,y+h-5],[x+w-7,y+h-1],[x+w*.38,y+h-rand()*3],[x+4,y+h-2],[x+1,y+h-6]];
          shape(pts,palette[Math.floor(rand()*palette.length)]);
          line(pts.slice(0,4),light+'66',1.6);
          line(pts.slice(5,9),ink+'99',3);
          for(let n=0;n<8;n++){
            const sx=x+rand()*.74*w,sy=y+rand()*(h-10)+6;
            line([[sx,sy],[sx+rand()*.26*w,sy-rand()*3]],n%2?detail:ink+'2d',rand()*3+.5);
          }
          if(rand()<.37){
            const a=x+rand()*w*.73+5;
            line([[a,y+1],[a+6,y+11],[a+3,y+16],[a+14,y+h-3]],ink+'83',1);
          }
        }
        x+=w;
      }
      y+=h;
    }
    // 雨水沿竖缝渗下，湿痕向桥脚汇聚。
    for(let i=0;i<196;i++){
      const x=rand()*W,y=deck(x)+rand()*270;
      const w=rand()*27+2,h=rand()*220+20;
      shape([[x,y],[x+w,y],[x+w*.7,y+h*.82],[x+w*.52,y+h*.47],[x+w*.28,y+h],[x,y+h*.59]],
        gradient(0,y,0,y+h,ink+'03',ink+'34',ink+'00'));
    }
    fill(gradient(0,450,0,1000,ink+'0c',shade+'50',ink+'e3'),0,295,W,705);
    for(const x of [0,1460]){
      for(let i=0;i<3;i++){
        const y=900+42*i;
        fill(ink,x,y,540,43);
        fill(shade,x,y+3,540,35);
        fill(edge+'40',x,y+3,540,2);
        for(let j=0;j<4;j++)fill(ink,x+35+i*29+j*132,y,2,43);
      }
    }

    // 锁石位于正中。用两重放射状石券收口，砌块侧缘和内沿有反光。
    function ring(r0,r1,n,main){
      const step=pi/n;
      for(let i=0;i<n;i++){
        const a=-pi/2+step*i,b=a+step,mid=(a+b)/2;
        const cap=main&&i===Math.floor(n/2);
        const u=r1+(cap?11:0);
        // 以折线逼近圆弧。内缘略超出裁切边界，防止在桥孔处产生亮缝。
        const lower=polar(r0,a),upper=polar(u,a),end=polar(u,b),foot=polar(r0,b);
        const face=main?palette[Math.floor(rand()*palette.length)]:stone;
        shape([lower,upper,polar(u,mid),end,foot,polar(r0,mid)],
          gradient(...polar(r0,mid),...polar(u,mid),shade,cap?edge:face,cap?light:edge),ink,2);
        line([upper,polar(u,mid),end],light+'88',main?3:1.3);
        line([lower,polar(r0,mid),foot],ink,main?9:3);
        line([lower,upper],ink+'ae',main?3:1.4);
        if(!main)continue;
        line([polar(r0+8,a+.006),polar(u-3,a+.006)],light+'84',1.5);
        for(let j=0;j<35;j++){
          const rad=r0+11+rand()*(u-r0-16),angle=a+(.06+.75*rand())*step;
          line([polar(rad,angle),polar(Math.max(r0+6,rad-rand()*14),angle+step*.1)],
            j%3?ink+'3d':light+'4d',rand()*1.6+.5);
        }
        if(cap){
          // 莲纹锁石。
          const [x,y]=polar(504,mid);
          for(let j=0;j<8;j++){
            c.save();c.translate(x,y);c.rotate(j*pi/4);
            oval(0,-13,4,9,shade);oval(-1,-15,2,6,light+'9d');c.restore();
          }
          oval(x,y,9,9,ink);oval(x,y-1,6,6,gold);
        }
      }
    }
    ring(540,560,43,false);ring(458,542,33,true);
    // 斑驳的青苔与悬藤沿桥肩生长，限定在石砌面内。
    for(let i=0;i<57;i++){
      const x=rand()*W,y=deck(x)+15+rand()*143;
      if(Math.abs(x-1000)<387)continue;
      const size=5+rand()*16;
      for(let j=0;j<21;j++){
        const a=rand()*pi*2,d=rand()*size;
        oval(x+1.82*d*Math.cos(a),y+d*Math.sin(a),rand()*6+.8,rand()*3+1,
          j%3===0?ink+'87':night?'#254654b4':'#415c40b4');
      }
      if(rand()>.35)continue;
      for(let v=0;v<3;v++){
        const sx=x+rand()*24-12,h=rand()*130+18;
        let xx=sx,yy=y;
        for(let k=4;k<h;k+=5){
          const dx=rand()*6-3;
          line([[xx,yy],[xx+=dx,yy+=5]],ink+'b5',1.5);
          oval(xx+dx,yy,rand()*4+.9,rand()*3+1,rand()>.77?night?'#63848a':'#96a16b':shade);
        }
      }
    }
    c.restore();

    function lantern(x,y,s){
      c.save();c.translate(x,y);c.scale(s,s);
      line([[0,-17],[0,3]],ink,2);
      fill(wood,-6,-1,12,5);fill(gold,-5,-1,10,1);
      const lightColor=night?'#ffe78d':'#e76727';
      oval(0,16,12,16,red);oval(0,16,9,16,night?'#ff913f':'#d65721');
      oval(-1,15,6,15,lightColor);
      for(let j=0;j<5;j++)line([[-10,7+4*j],[0,9+4*j],[10,7+4*j]],wood+'59',.8);
      fill(wood,-6,30,12,4);fill(gold,-5,30,10,1);
      line([[0,34],[0,38],[1,48]],red,2.5);oval(0,38,2.5,2.5,gold);
      if(night){
        const g=c.createRadialGradient(0,16,0,0,16,56);
        g.addColorStop(0,'#ffcd7077');g.addColorStop(1,'#f8913800');
        oval(0,16,56,56,g);
      }
      c.restore();
    }

    // 歇山小亭。飞檐、瓦垄与斗拱分道描绘，梁柱间留出透明的远景。
    function pavilion(){
      c.save();c.translate(1000,0);
      for(const side of [-1,1]){
        c.save();c.scale(side,1);
        for(const x of [56,126]){
          fill(ink,x-7,137,14,161);
          fill(wood,x-5,143,9,153);fill(gold+'9d',x-5,145,2.5,148);
          for(let i=0;i<3;i++){
            const y=146+i*9,w=30-i*9;
            fill(ink,x-w,y,w*2,9);fill(wood,x-w+2,y+1,w*2-4,5);
            fill(gold,x-w+5,y+1,w*2-10,1.3);
          }
          for(let n=0;n<3;n++){
            const y=175+6*n;
            fill(ink,x-9,y,18,4);fill(gold,x-8,y,16,1);
          }
        }
        // 斜撑采用内外两道曲线，斗拱外留小空隙。
        line([[55,207],[72,193],[85,171],[96,163]],ink,5);
        line([[129,206],[112,189],[100,167],[91,161]],ink,5);
        line([[123,206],[92,182],[60,207]],wood,2.5);
        fill(ink,0,144,156,17);fill(wood,0,147,155,8);fill(gold,0,156,156,1.6);
        fill(shade,0,165,126,6);
        c.restore();
      }
      // 脊线从远端翘起向肩部收束，细描各道瓦沟。
      const color=gradient(0,55,0,145,ink,shade,stone,shade);
      for(const side of [-1,1]){
        c.save();c.scale(side,1);
        c.beginPath();c.moveTo(-1,53);c.lineTo(57,53);
        c.bezierCurveTo(98,102,159,127,210,92);
        c.bezierCurveTo(182,140,142,149,-1,149);
        c.closePath();c.fillStyle=color;c.fill();
        c.beginPath();c.moveTo(-1,132);c.quadraticCurveTo(171,137,210,92);
        c.bezierCurveTo(166,157,121,150,-1,151);
        c.fillStyle=ink;c.fill();
        for(let i=0;i<=30;i++){
          const a=i/30;
          const x=200*a,y=132-29*a**5;
          c.beginPath();c.moveTo(54*a,54);c.quadraticCurveTo(112*a,111+a*10,x,y);
          c.strokeStyle=i%3?ink:ink+'ad';c.lineWidth=1.95;c.stroke();
          c.beginPath();c.moveTo(54*a+.8,54);c.quadraticCurveTo(112*a+2,111+a*10,x+1.8,y);
          c.strokeStyle=light+'89';c.lineWidth=1.4;c.stroke();
          oval(x,y,2.8,2.9,shade);oval(x,y-1,2,1,light+'90');
        }
        c.beginPath();c.moveTo(52,52);c.bezierCurveTo(101,104,170,126,213,88);
        c.strokeStyle=ink;c.lineWidth=6;c.stroke();c.strokeStyle=edge;c.lineWidth=2;c.stroke();
        line([[189,102],[202,99],[205,90],[218,85],[223,78]],ink,4);
        line([[207,95],[214,94],[214,100]],shade,2);
        oval(214,103,3,4,gold);
        line([[0,55],[48,55],[70,50],[80,42],[81,34]],ink,9);
        line([[0,52],[48,52],[71,46],[78,40]],light+'ce',1.7);
        shape([[60,51],[64,37],[72,33],[80,37],[84,26],[89,39],[80,49]],shade,ink,1.8);
        oval(73,38,2,2,gold);
        c.restore();
      }
      fill(ink,-44,40,88,11);fill(edge,-40,43,80,2.2);
      line([[0,11],[0,44]],ink,4);
      oval(0,20,5,6,gold);oval(0,29,8,6,shade);oval(0,37,13,4,ink);
      for(const x of [-152,-36,36,152])lantern(x,x===152||x===-152?152:174,.79);
      c.restore();
    }
    pavilion();

    // 过桥人的身高给近景一个尺度，低头行走，伞沿受夕照。
    function traveller(x,dir,s,umbrella){
      c.save();c.translate(x,deck(x));c.scale(dir*s,s);
      shape([[-12,-66],[7,-70],[6,-42],[16,-20],[5,-9],[-5,-10],[-16,-18],[-9,-38]],ink);
      line([[-6,-20],[-9,0]],ink,6);line([[4,-21],[9,-2]],ink,6);
      oval(-2,-76,7.2,9,ink);oval(-5,-85,3.8,4.5,ink);
      line([[-5,-61],[9,-49],[15,-52]],shade,8);
      line([[-11,-61],[-8,-43],[-13,-23]],stone,2.5);
      if(umbrella){
        line([[15,-45],[4,-111]],ink,2.5);
        shape([[-40,-84],[-25,-96],[0,-106],[23,-103],[48,-93],[38,-91],[-28,-82]],red,wood,1);
        for(let d=-32;d<48;d+=12)line([[1,-105],[d,-88-.15*d]],gold,1);
        line([[-35,-87],[-10,-101],[1,-105],[25,-101]],light+'91',1.6);
      }else shape([[-19,-78],[0,-91],[20,-81],[0,-78]],gold,ink);
      c.restore();
    }
    traveller(591,1,1.17,true);traveller(552,1,.97,false);
    traveller(1568,-1,1.11,false);

    // 按原抛物线取样每段栏板，平台、望柱和上枋分别受光。
    function band(x0,x1,top,bottom,color){
      const y0=deck(x0),y1=deck(x1);
      shape([[x0,y0+top],[x1,y1+top],[x1,y1+bottom],[x0,y0+bottom]],color);
    }
    for(let i=0;i<16;i++){
      const a=i*125,b=a+125;
      band(a,b,-5,17,ink);band(a,b,-4,5,stone);band(a,b,-5,-2,light);
      band(a,b,5,10,shade);band(a,b,9,11,edge);
      band(a,b,-56,-45,ink);band(a,b,-55,-51,edge);band(a,b,-56,-54,light);
      band(a,b,-30,-24,stone);band(a,b,-31,-29,edge);
      for(let j=1;j<=5;j++){
        const x=a+j*125/6,y=deck(x);
        fill(ink,x-3,y-46,6,42);fill(edge,x-2,y-45,2,39);
        fill(stone,x-5,y-20,10,6);fill(edge,x-5,y-20,10,1.7);
      }
    }
    for(let i=0;i<=16;i++){
      const x=i*125;
      c.save();c.translate(x,deck(x));
      const post=gradient(-10,0,10,0,edge,stone,shade,ink);
      fill(ink,-11,-72,22,75);fill(post,-10,-69,20,71);
      fill(ink,-13,-6,26,9);fill(edge,-12,-6,22,3);
      fill(ink,-13,-72,26,11);fill(edge,-12,-71,21,4);
      oval(0,-79,8,11,post);oval(-1,-84,3,3,edge);
      oval(0,-73,11,5,shade);oval(-4,-75,5,2,light);
      for(let j=0;j<3;j++)fill(ink+'40',-8+j*6,-55,1.5,41);
      c.restore();
    }

    // 小块重复纤维压印到已有笔画，保持天空和桥洞完全透明。
    const grain=document.createElement('canvas');grain.width=199;grain.height=167;
    const brush=grain.getContext('2d');
    const pixels=brush.createImageData(grain.width,grain.height),data=pixels.data;
    for(let i=0;i<data.length;i+=4){
      const v=rand();
      data[i]=v<.54?7:246;data[i+1]=v<.54?32:219;data[i+2]=v<.54?44:161;
      data[i+3]=(night?18:30)*rand();
    }
    brush.putImageData(pixels,0,0);
    c.globalCompositeOperation='source-atop';
    fill(c.createPattern(grain,'repeat'),0,0,W,H);
  }

  /** 在空白离屏画布绘制一次桥面，再交给镜头按距离投影。night 选择月照配色。 */
  window.RiverBridge=function RiverBridge(ctx,night){
    ctx.save();
    try{paint(ctx,night)}finally{ctx.restore()}
  };
})();

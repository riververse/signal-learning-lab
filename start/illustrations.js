/* 两张同版印刷插图分别取 MCU 与汤锅。光影实验室沿用弧形胶片和原片的曝光信息。
 * 绘制入口由舞台统一调用，t 为秒，energy 代表这次选择的冲量，mx 和 my 表示指针位置。 */
(()=>{
  'use strict';
  const image=new Image();
  image.onload=()=>dispatchEvent(new Event('river-art-ready'));
  image.src='plate-duo.webp';
  const loaded=()=>image.complete&&image.naturalWidth>0;
  const {sin,cos,PI}=Math;
  function mcu(c,t,energy,mx,my,quiet){
    if(!loaded())return;
    c.save();
    c.translate(380+mx*6,156+my*4);
    const scale=1.04+.033*energy;
    c.scale(scale,scale);c.translate(-380,-156);
    c.drawImage(image,0,0,1402,535,0,0,760,290);
    if(!quiet){
      // 以画中真实线迹的坐标给收发脉冲定位，三个总线层交替亮起。
      c.scale(760/1402,290/535);
      const lines=[[0,240,257,240,290,270,439,270],[278,425,350,425,393,385,503,385],[1402,253,1217,253,1176,289,965,289],[1230,200,1098,200,1045,244,965,244],[1402,395,1094,395,1042,354,951,354]];
      lines.forEach((line,i)=>{
        const p=(t*.58+i*.341+.23*energy)%1;
        const u=p<.64?p/.64:p<.78?1+(p-.64)/.14:2+(p-.78)/.22;
        const a=Math.floor(u)*2,k=u%1;
        const x=line[a]+(line[a+2]-line[a])*k,y=line[a+1]+(line[a+3]-line[a+1])*k;
        c.fillStyle=i%2?'#dc632d':'#05888e';c.beginPath();c.arc(x,y,6+3*energy,0,PI*2);c.fill();
      });
      for(let i=0;i<3;i++){
        c.beginPath();const y=210+i*35;c.moveTo(621,y);c.lineTo(702,y-35);c.lineTo(782,y);c.lineTo(702,y+35);c.closePath();
        c.fillStyle=i===1?'#ea682d':'#2b7bb5';c.globalAlpha=.1+.23*Math.max(0,cos(t*4-i*1.8));c.fill();
      }
    }
    c.restore();
  }
  function kitchen(c,t,energy,mx,my,quiet){
    if(!loaded())return;
    c.save();
    c.translate(mx*7,9+my*2-6*energy);
    c.drawImage(image,0,561,1402,561,0,0,760,304);
    // 蒸汽随上升变细并偏向一侧，末端透明度归零，三股蒸汽各自错开。
    for(let i=0;i<3;i++){
      const start=323+58*i;
      c.beginPath();
      for(let k=0;k<52;k++){
        const p=k/51,h=99+energy*14;
        c.lineTo(start+sin(7*p-3*t+i)*p*18+mx*30*p,106-h*p);
      }
      const g=c.createLinearGradient(start,106,start,-6);
      g.addColorStop(0,'#bc441d00');g.addColorStop(.5,'#ad401dba');g.addColorStop(1,'#ad401d00');
      c.strokeStyle=g;c.lineWidth=2.45;c.stroke();
    }
    if(!quiet)for(let j=0;j<7;j++){
      const p=(t*.82+j*.37)%1;
      c.beginPath();c.ellipse(285+j*32,126+sin(j*3.7)*19-8*p,10*p,5*p,0,0,PI*2);
      c.strokeStyle='rgba(174,63,24,'+(1-p)*.76+')';c.lineWidth=1.8;c.stroke();
    }
    c.restore();
  }
  function photo(c,t,energy,mx,my,quiet){
    if(!window.RiverArt?.photo)return;
    c.save();
    c.translate(380,159-energy*9);c.scale(.84,.84);c.translate(-380,-200);
    window.RiverArt.photo(c,t,0,1,mx,my,quiet);
    c.restore();
  }
  Object.assign(window.RiverPlates||={}, {mcu,kitchen,photo});
})();

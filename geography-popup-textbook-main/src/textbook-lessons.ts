import { type Plate, green, red, blue, gold, ink, clamp, text, line, point, pin, bar, arrow } from './textbook-plotter';

// Constant scale heights for two idealised air columns, p(z)=p0 exp(-z/H).
// A warmer column expands vertically, while near-surface mass is redistributed.
const base=(warm:number)=>1015-10*warm;
const height=(warm:number)=>8+.7*warm;
export const pressure=(z:number,warm:number)=>base(warm)*Math.exp(-z/height(warm));
export const isobar=(p:number,warm:number)=>height(warm)*Math.log(base(warm)/p);
export const equalHeight=Math.log(base(0)/base(1))/(1/height(0)-1/height(1));
const sample=(t:number)=>.16+2.04*t;
const equalPosition=(equalHeight-.16)/2.04;
const thermal:Plate={
  page:36,source:'图 2.11',question:'热区上方，为什么近地面低压、高空高压？',
  guide:'水平尺的三根探针始终等高。拖动铜柄升高尺子，比较中间热区和两侧冷区的气压。读数单位为百帕，数值为示意。',
  control:'测压尺的高度',initial:.16,
  stops:[['近地面',.16],['气压相同',equalPosition],['高空',.86]],
  draw(t){
    const z=sample(t),Y=(h:number)=>273-106*h,y=Y(z);
    const warm=pressure(z,1),cold=pressure(z,0),delta=Number(warm.toFixed(1))-Number(cold.toFixed(1)),near=delta<0;
    const same=Math.abs(delta)<.05;
    let body='';
    for(const [x,color,name] of [[85,blue,'冷区 B'],[280,red,'热区 A'],[475,blue,'冷区 C']] as const){
      body+=`<rect x="${x-44}" y="33" width="88" height="240" fill="${color}" opacity=".06"/>`;
      body+=line(x,36,x,273,color,1,'3 5')+line(x-44,273,x+44,273,color,5)+text(x,298,name,color,17);
    }
    body+=text(280,21,'沿每一条细线，气压相同',ink,15);
    for(const p of [1000,950,900,850,800]){
      const pts=Array.from({length:99},(_,i)=>{
        const x=35+i*5, factor=.5+.5*Math.cos(Math.PI*clamp(Math.abs(x-280)/195));
        return x+','+Y(isobar(p,factor));
      });
      body+=`<polyline points="${pts.join(' ')}" fill="none" stroke="#649388" stroke-width="1.8"/>`;
      body+=text(45,Y(isobar(p,0))-4,String(p),green,14);
    }
    body+=bar(67,y,495,y,6);
    for(const [x,p] of [[85,cold],[280,warm],[475,cold]]){
      body+=pin(x,y,7)+text(x,y<58?y+24:y-13,p.toFixed(1),x===280?red:blue,18);
    }
    if(!same)for(const s of [1,-1]){
      const a=280+s*(near?146:40),b=280+s*(near?40:146);
      body+=arrow(a,y-8,b,y-8,green,3);
    }
    body+=bar(522,38,522,270,8)+bar(490,y,522,y,8)+pin(522,y,7);
    const readout=same?'同高处气压相等，水平气压差为零':
      '热区比同高度冷区'+(near?'低 ':'高 ')+Math.abs(delta).toFixed(1)+' 百帕';
    const result=same?'两种气柱的气压都随高度降低。暖空气柱膨胀，气压随高度下降得较慢，升到这里恰好追平。':
      near?'热区空气上升并在高空向外流出，近地面气压相对较低。看绿色箭头，两侧的冷空气向热区补充。':
      '暖气柱里气压随高度下降得较慢，到高空反而高于同高度的冷区。把尺子降回近地面，热区自己的气压仍是下大上小。';
    return {ink:body,readout,result};
  },
  tryIt:['等压面向上凸的地方，同一高度气压更高还是更低？','更高。看上方的 850 百帕线。热区要升到更高处才降到 850 百帕。在冷区刚好为 850 百帕的高度，热区气压仍大于 850 百帕。'],
};

// Steady-state horizontal balance with linear drag. Use the textbook orientation
// (pressure falls to the right) and the downward-positive screen y axis.
export function windTriangle(t:number,south:boolean){
  const k=.95*t, sign=south?-1:1, c=1/Math.sqrt(1+k*k), s=k*c;
  return {speed:c, vx:s, vy:sign*c, cx:-c*c, cy:sign*c*s, fx:-s*s, fy:-sign*c*s, angle:Math.atan(k)*180/Math.PI};
}
const wind:Plate={
  page:39,source:'图 2.15、2.16',question:'近地面的风，为什么斜穿等压线？',
  guide:'向右推铜柄，逐渐增加摩擦。左侧风标和右侧三力连杆联动。观察风向偏离等压线多少，再换到南半球。',
  control:'从高空无摩擦到近地面摩擦增强',initial:.6,
  stops:[['高空',0],['较弱摩擦',.27],['近地面',.6],['增强摩擦',1]],
  alternate:['切到南半球','切到北半球'],
  draw(t,south){
    const v=windTriangle(t,south), ox=300,oy=153,L=205,ex=ox+L,px=ox-L*v.fx,py=oy-L*v.fy;
    let body=text(121,24,(south?'南':'北')+'半球 · 风向',green,17)+text(403,24,'三力首尾相接',ink,17);
    body+=line(245,16,245,296,'#b5bea5',1);
    for(let i=0;i<5;i++){
      const x=27+47*i;
      body+=line(x,43,x,259,'#85aaa7',1.5)+text(x,281,String(1010-i*2),ink,14);
    }
    body+=text(120,302,'气压（百帕）',ink,14);
    body+=`<circle cx="121" cy="153" r="87" fill="none" stroke="#9c885c" stroke-width="1.6"/>`;
    for(let i=0;i<72;i++){
      const r=i%6===0?77:82,a=i*Math.PI/36;
      body+=line(121+r*Math.cos(a),153+r*Math.sin(a),121+87*Math.cos(a),153+87*Math.sin(a),gold,i%6===0?1.6:.8);
    }
    body+=line(121,57,121,249,ink,1.6,'4 3');
    const tipX=121+84*v.vx*v.speed,tipY=153+84*v.vy*v.speed;
    body+=bar(121-30*v.vx,153-30*v.vy,121+84*v.vx,153+84*v.vy,11);
    body+=arrow(121,153,tipX,tipY,green,5)+pin(121,153,8);
    body+=text(169,south?208:102,v.angle.toFixed(0)+'°',green,21);
    // P lies on the circle with diameter O-E because Coriolis and friction are perpendicular.
    body+=`<circle cx="${ox+L/2}" cy="${oy}" r="${L/2}" fill="none" stroke="#b7a177" stroke-width="1.6" stroke-dasharray="3 4"/>`;
    body+=bar(ox,oy,ex,oy,10)+bar(ex,oy,px,py,9);
    if(t>0)body+=bar(px,py,ox,oy,10);
    const gap=t<.09?6:0;
    body+=arrow(ox+7,oy-(south?-gap:gap),ex-7,oy-(south?-gap:gap),red,3);
    body+=arrow(ex-6,oy+(south?-gap:gap),px+6,py+(south?-gap:gap),blue,3);
    if(t>.04)body+=arrow(px-4*v.vx,py-4*v.vy,ox+5*v.vx,oy+5*v.vy,green,3);
    if(t>.12){
      const side=south?-1:1;
      const ax=px-18*v.vx,ay=py-18*v.vy;
      const bx=px+18*v.vy*side,by=py-18*v.vx*side;
      body+=line(ax,ay,ax+bx-px,ay+by-py,ink,1.6)+line(bx,by,ax+bx-px,ay+by-py,ink,1.6);
    }
    body+=pin(ox,oy,5)+pin(ex,oy,5)+pin(px,py,5);
    body+=text(404,south?182:132,'气压梯度力 →',red,16);
    body+=text(451,south?py-12:py+24,'地转偏向力',blue,16);
    if(t>.04)body+=text(309,south?57:265,'摩擦力',green,16);
    else body+=text(401,277,'摩擦力为零',green,16);
    const readout=(south?'南':'北')+'半球　与等压线夹角 '+v.angle.toFixed(0)+'°';
    const result=t===0?'高空忽略摩擦。红、蓝两力等大反向，风沿等压线吹。地转偏向力始终垂直于风向。':
      '摩擦使风速减小，蓝色的地转偏向力也变小。它指向风的'+(south?'左':'右')+'侧。它和逆风的摩擦力要合起来抵住向右的气压梯度力，风就斜着吹向低压。';
    return {ink:body,readout,result};
  },
  tryIt:['换到另一半球，风会改吹向高压吗？','不会。地转偏向力换边，沿等压线的风向分量反转，跨越等压线的分量仍指向低压。这里展示的是平直等压线、三力平衡和简化摩擦条件下的示意角度。'],
};

export function warningWindow(path:number,delay:number) {
  const detected=12/6, alert=detected+delay, shaking=path/3.5;
  return {alert,shaking,lead:shaking-alert,threshold:3.5*alert};
}
const quake:Plate={
  page:111,related:107,source:'地震预警系统',question:'同一次地震，为什么有的地方来不及预警？',
  guide:'拖动铜柄，改变震源到居民点的传播距离。假设监测站距震源 12 千米，纵波每秒 6 千米，横波每秒 3.5 千米。',
  control:'震源到居民点的示意传播距离',initial:.6,
  stops:[['近处',.1],['17.5 千米',.25],['远处',.6],['更远处',1]],
  alternate:['增加处理时间','恢复处理时间'],
  draw(t,slower){
    const path=70*t,delay=slower?6:3,{alert,shaking,lead,threshold}=warningWindow(path,delay);
    const X=(s:number)=>47+23.5*s,a=X(alert),b=X(shaking);
    let body=text(25,26,'从地震发生开始计时（秒）',ink,16,'start');
    body+=line(47,60,517,60,ink,1.6);
    for(let i=0;i<=20;i++)body+=line(X(i),60,X(i),i%5?54:49,ink)+text(X(i),45,i%5?'':String(i),ink,14);
    body+=text(47,88,'监测站收到纵波，再处理和发布信息',green,16,'start');
    body+=line(47,110,517,110,'#d7dccc',9)+line(47,110,X(2),110,'#9c7534',9)+line(X(2),110,a,110,green,9);
    body+=pin(X(2),110,5)+text(X(2),139,'2 秒',gold,16)+text(a+12,116,'收到预警',green,16,'start');
    body+=line(47,236,517,236,'#e3d9cd',9)+line(47,236,b,236,red,9);
    body+=bar(a,110,a,177,6)+bar(b,236,b,177,6)+bar(a,177,b,177,10)+pin(a,110,6)+pin(b,236,6)+pin(a,177)+pin(b,177);
    body+=text((a+b)/2,203,Math.abs(lead).toFixed(1)+' 秒',lead>0?green:red,17);
    body+=text(47,266,'横波到达居民点',red,16,'start')+text(517,266,shaking.toFixed(1)+' 秒',red,16,'end');
    body+=text(280,297,'传播距离 '+path.toFixed(1)+' 千米',ink,18);
    const readout=Math.abs(lead)<.05?'几乎同时到达':lead>0?'可提前 '+lead.toFixed(1)+' 秒':'横波先到，预警晚了 '+(-lead).toFixed(1)+' 秒';
    return {ink:body,readout,result:'纵波到站用 2 秒，处理和发布再用 '+delay+' 秒。此时横波已传播 '+threshold+' 千米。只有传播距离超过这个值，居民点才有提前量。'};
  },
  tryIt:['监测站不动，怎样缩小来不及预警的范围？','缩短处理与发布用时。每省 1 秒，本例的临界传播距离就缩短 3.5 千米。这里用横波到达代表较强震动开始，实际还取决于震源深度、台站布局和传播介质。'],
};
export const plates:Record<string,Plate>={thermal,'wind-forces':wind,earthquake:quake};


import {studyPlates} from './book2-diagrams';
import { type Plate, green, red, blue, gold, ink, clamp, text, line, point, pin, bar, arrow } from './textbook-plotter';

type P=[number,number];
const centre:P=[280,155], spacing=140;
const neighbours:P[]=Array.from({length:6},(_,i)=>[280+spacing*Math.cos(i*Math.PI/3),155+spacing*Math.sin(i*Math.PI/3)]);

// Intersect the half planes on the home side of every perpendicular bisector.
// This keeps the construction valid even when one service centre moves.
export function serviceCell(home:P,others:P[]) {
  let polygon:P[]=[[0,0],[560,0],[560,310],[0,310]];
  for(const other of others){
    const dx=other[0]-home[0],dy=other[1]-home[1];
    const side=([x,y]:P)=>(x-(home[0]+other[0])/2)*dx+(y-(home[1]+other[1])/2)*dy;
    const next:P[]=[];
    polygon.forEach((p,i)=>{
      const q=polygon[(i+1)%polygon.length],a=side(p),b=side(q);
      if(a<=0)next.push(p);
      if((a<=0)!==(b<=0)){
        const fraction=a/(a-b);
        next.push([p[0]+fraction*(q[0]-p[0]),p[1]+fraction*(q[1]-p[1])]);
      }
    });
    polygon=next;
  }
  return polygon;
}
export function layout(t:number) {
  const shift=clamp((t-.8)/.2);
  const towns:P[]=[centre,...neighbours];
  towns[1]=[420+54*shift,155+23*shift];
  for(let row=-2;row<=2;row++)for(let col=-3;col<=3;col++){
    const x=280+spacing*(col+row/2),y=155+spacing*row*Math.sqrt(3)/2;
    if(Math.hypot(x-280,y-155)>spacing*1.01)towns.push([x,y]);
  }
  return {towns,polygon:serviceCell(centre,towns.slice(1)),radius:spacing*(.34+.16*clamp(t/.23)+(1/Math.sqrt(3)-.5)*clamp((t-.23)/.23))};
}
const hex:Plate={
  page:41,source:'图 2.29',question:'圆形服务范围，怎么拼成六边形？',
  guide:'假设平原上各镇服务相同，人们就近前往。向右拖动铜柄，先让圆相交，再沿两镇等距的位置划界。',
  control:'圆规半径、等距划界和邻镇位置',initial:.46,
  stops:[['圆相切',.23],['填满空隙',.46],['等距划界',.58],['围成六边',.8],['移开乙镇',1]],
  draw(t){
    const {towns,polygon,radius}=layout(t), [bx,by]=towns[1];
    const step=clamp((t-.58)/.22), reach=Math.sqrt(Math.max(0,radius*radius-spacing*spacing/4));
    const [mx,my]=[(280+bx)/2,(155+by)/2];
    const angle=Math.atan2(by-155,bx-280);
    let body='';
    if(t>.58)body+=towns.slice(1).map((town,i)=>
      `<polygon points="${serviceCell(town,towns.filter((_,j)=>j!==i+1)).join(' ')}" stroke="#598277" stroke-width="1.4" fill="none" opacity="${step*.69}"/>`).join('');
    if(t<.8)body+=`<g opacity="${1-step}">`+towns.map(([x,y],i)=>
      `<circle cx="${x}" cy="${y}" r="${radius}" fill="${i?blue:green}" fill-opacity="${i?.11:.2}" stroke="${i?'#648aa2':green}" stroke-width="${i?1.3:2.5}"/>`).join('')+'</g>';
    if(t>.58)body+=`<polygon points="${polygon.join(' ')}" fill="#50ae8d" fill-opacity="${.21*step}" stroke="${green}" stroke-width="3" stroke-opacity="${step}"/>`;
    if(t>.58&&t<=.8){
      for(let k=1;k<=5;k++){
        const progress=clamp(step*5-(k-1));
        const a=(2*k-1)*Math.PI/6,b=(2*k+1)*Math.PI/6;
        const x=280+radius*Math.cos(a),y=155+radius*Math.sin(a);
        if(progress>0)body+=line(x,y,x+progress*radius*(Math.cos(b)-Math.cos(a)),y+progress*radius*(Math.sin(b)-Math.sin(a)),green,3.5);
      }
    }
    body+=line(280,155,bx,by,ink,1.3,'5 4');
    if(t<=.46){
      const theta=Math.acos(Math.min(1,spacing/(2*radius)));
      const ux=radius*Math.cos(theta),uy=radius*Math.sin(theta);
      for(const [x,sign] of [[280,1],[420,-1]]){
        const end=x+sign*ux, py=155-uy;
        body+=bar(x,155,end,py,7)+bar(x,155,x+sign*ux*.44,155-uy*.44,13)+pin(end,py,3);
      }
      if(reach>0)body+=point(350,155+reach,4,red)+point(350,155-reach,4,red);
      if(t<=.23)body+=text(350,99,'空隙',red,17)+arrow(350,103,350,114,red,2);
      else body+=text(350,227,'重叠',red,17)+arrow(350,210,350,170,red,2);
    }else{
      const length=reach;
      body+=`<g transform="translate(${mx},${my}) rotate(${angle*180/Math.PI})">
       ${bar(-4,-length,-4,length,6)}${line(0,-length,0,length,red,2.7)}
       ${line(0,10,10,10,ink,1.3)}${line(10,10,10,0,ink,1.3)}
       ${pin(-4,0,5)}</g>`;
      body+=text(401,79,'等距线',red)+line(380,82,mx+5,my-length+3,red,1.3);
      if(t<=.8)body+=point(350,155-reach,4,red)+point(350,155+reach,4,red);
      else if(bx>436)body+=point(420,155,4,'#a4aba3')+arrow(423,155,bx-7,by-3,gold,2);
    }
    body+=towns.slice(0,7).map(([x,y],i)=>i<2?pin(x,y,9):pin(x,y,5)).join('');
    body+=text(280,184,'甲镇',green,19)+text(bx,by+29,'乙镇',blue,19);
    if(t>.46&&t<=.58)body+=line(280,155,350,155-reach,green,1.6,'4 3')+line(420,155,350,155-reach,blue,1.6,'4 3');
    const [readout,result]=t<.23?['服务半径还不够','圆与圆之间还有空地，住在这里的人到任何一个镇都超出当前服务半径。']:
      t<=.23?['两圆相切，三圆之间还有空隙','看甲、乙和右上方小镇围成的三角形。圆刚好碰到邻圆时，三角形中间仍有一块地方没有覆盖。']:
      t<.46?['空隙缩小，两圆开始重叠','重叠处的人都能到两个镇。要分清他们会去哪里，还要比较到两镇的路程。']:
      t===.46?['空隙刚好填满，重叠处该归谁？','两个红点都在甲、乙两个等半径圆上，到两镇的距离相同。连起两个红点，就能分出哪一侧离甲更近。']:
      t<=.58?['两交点的连线，恰好平分甲乙之间的距离','红线上的每个位置到甲、乙都一样远。往左一步就更靠近甲，往右一步则更靠近乙。这就是两镇之间的分界。']:
      t<=.8?['六条等距线围出六条边','红线垂直平分甲乙连线。对周围六个等距的邻镇各划一次，离甲最近的部分就围成了正六边形。']:
      ['乙镇移远，边界跟着移动','甲乙之间的分界线仍过两镇连线的中点，但角度和位置都变了。甲的服务范围向右扩展，规则形状随之消失。'];
    return {ink:body,readout,result};
  },
  tryIt:['如果隔着一条难以跨越的河，分界还在中点吗？','不一定。规则图形依赖各方向通行条件相同。绕桥会改变实际通行代价，直线距离相等的居民到两镇可能花费不同时间。'],
};

const A=40/229,B=100/229,C=87/229,H=170/229;
const residence=(1-A/C)/(1-A/H), industry=residence*(1-B/H)/(1-B);
export const bids=[{name:'商业',color:red,start:1,end:C},{name:'住宅',color:green,start:residence,end:H},{name:'工业',color:blue,start:industry,end:1}];
export const rentStops=[A,(1-industry)/(1/C-industry),B];
export function readRent(distance:number){
  const values=bids.map(line=>line.start*(1-distance/line.end));
  const top=Math.max(...values);
  const winners=bids.filter((_,i)=>Math.abs(values[i]-top)<1e-7).map(line=>line.name);
  return {values,top,winners};
}
const rent:Plate={
  page:28,source:'图 2.7',question:'三处交点，为什么只有两处分界？',
  guide:'拖动铜柄，让三只滚轮沿付租线移动。只有位置最高的滚轮能托起横梁，看看它在哪两处换了支点。',
  control:'距市中心的相对距离',initial:rentStops[1],
  stops:[['A 点',A],['商业与工业相交',rentStops[1]],['B 点',B],['远郊',.68]],
  draw(d){
    const x=(p:number)=>26+508*p,y=(v:number)=>257-202*v;
    const {values,winners,top}=readRent(d);
    const mid=x(d),high=y(top);
    let body=arrow(26,257,548,257,ink,1.3)+arrow(26,257,26,22,ink,1.3)+text(37,22,'付租能力',ink,16,'start')+text(466,298,'距市中心距离',ink,15);
    for(const [i,m] of [0,A,B,1].entries()){
      body+=text(x(m),278,'OABC'[i],ink,15);
      if(i===1||i===2)body+=line(x(m),y(readRent(m).top),x(m),258,'#80988d',1,'4 4');
    }
    bids.forEach(({color,start,end,name},i)=>{
      body+=line(26,y(start),x(end),257,color,2.2);
      body+=text([102,253,411][i],[84,184,221][i],name,color);
    });
    const zones=[0,A,B,1];
    for(let i=0;i<3;i++){
      const l=zones[i],r=zones[i+1],to=Math.min(d,r);
      if(to<=l)continue;
      body+=line(x(l),y(readRent(l).top),x(to),y(readRent(to).top),bids[i].color,5);
      body+=line(x(l),288,x(to),288,bids[i].color,6);
    }
    body+=line(mid,26,mid,310,'#152e2b',1.5,'4 3');
    body+=bar(mid,high-11,mid,high-31,7)+bar(mid-25,high-11,mid+25,high-11,7)+pin(mid,high-11,4);
    const seen:number[]=[];
    values.forEach((v,i)=>{
      if(v<0)return;
      const r=7-seen.filter(p=>Math.abs(v-p)<.00001).length*3;
      seen.push(v);
      body+=point(mid,y(v),r+1,'#fff9e7')+point(mid,y(v),r,bids[i].color);
    });
    const stop=rentStops.indexOf(d);
    const [readout,result]=[
      ['A 点　商业与住宅并列最高','在 A 左侧，商业托住横梁。越过 A，改由住宅托住。最高者改变，所以这里是分界。'],
      ['商业和工业相等，住宅却更高','看中间叠在一起的两只滚轮。它们互换高低时，托住横梁的一直是住宅。交点两侧就都归住宅。'],
      ['B 点　住宅与工业并列最高','越过 B，工业取代住宅托住横梁。在这个只考虑付租能力的模型中，土地用途在这里再次改变。']
    ][stop]??[winners[0]+'的付租能力最高','沿同一条竖线比较高度。铜梁下方的滚轮决定这块地的用途，底部色带记录从市中心到此处的功能分区。'];
    return {ink:body,readout,result};
  },
  tryIt:['工业线下降最慢，为什么市中心却由商业占优？','斜率表示付租能力随距离下降的快慢。市中心要比较起点高度，商业的起点最高。实际城市还受交通、规划等因素影响。'],
};

// Equal-width intervals separate the level of a cumulative curve from its rate of change.
export function level(t:number){ return 20+53/(1+Math.exp(-10*(t-.49))); }
export function change(t:number){const start=.8*t;return {start,end:start+.2,gain:level(start+.2)-level(start)}}
const urban:Plate={
  page:35,source:'图 2.19',question:'城镇化水平最高时，速度也最快吗？',
  guide:'拖动铜柄，移动间距固定的双针。两针跨过相同的时间，比较两针之间的高度差。曲线和读数均为教学示意。',
  control:'比较时段在城镇化曲线上的位置',initial:.49,
  stops:[['初期',0],['中期',.49],['后期',1]],
  draw(t){
    const {start,end,gain}=change(t);
    const X=(u:number)=>57+466*u,Y=(v:number)=>261-2.36*v;
    const x=X(start),xx=X(end),y=Y(level(start)),yy=Y(level(end));
    let body=arrow(57,261,542,261,ink,1.6)+arrow(57,261,57,10,ink,1.6)+text(514,286,'时间',ink,16)+text(75,19,'城镇人口比重（%）',ink,15,'start');
    for(let i=0;i<=100;i+=20)body+=text(43,Y(i)+5,String(i),ink,14,'end')+line(57,Y(i),523,Y(i),'#8eaaa2',.7,'4 4');
    body+=`<path d="${Array.from({length:141},(_,i)=>(i?'L':'M')+X(i/140)+' '+Y(level(i/140))).join(' ')}" stroke="${green}" fill="none" stroke-width="3.3"/>`;
    body+=bar(x,y,x,269,5)+bar(xx,yy,xx,269,5)+bar(x,269,xx,269,11)+pin(x,269)+pin(xx,269);
    body+=bar(x,y,xx,yy,7)+pin(x,y)+pin(xx,yy)+line(x,y,xx+14,y,red,1.4,'4 3')+line(xx,yy,xx+14,yy,red,1.4);
    body+=line(xx+12,y,xx+12,yy,red,3)+text((x+xx)/2,297,'相同时长',gold,15);
    body+=text((x+xx)/2,yy-16,'+'+gain.toFixed(1),red,18);
    const readout=level(start).toFixed(1)+'% → '+level(end).toFixed(1)+'%　增加 '+gain.toFixed(1)+' 个百分点';
    const result=t<.31?'曲线起点低，铜杆接近水平。相同时间内城镇人口比重只上升了一点，水平和速度都较低。':
      t>.68?'两针都升到了高处，连接它们的铜杆却变平了。城镇人口比重已经很高，增长速度反而慢了。':
      '中间这段铜杆最陡。虽然比重还没达到最高值，同样长的时间里，比重上升得更快。';
    return {ink:body,readout,result};
  },
  tryIt:['比重从 40% 升至 50%，能说城镇人口增加了 10% 吗？','比重提高了 10 个百分点。还需要两期总人口，才能分别算出城镇人口数，再比较人数的变化。'],
};

// The monthly rainfall totals rotate unchanged. No new rain is introduced.
const rainfall=[20,20,40,55,95,170,240,195,120,65,35,25];
export function seasons(t:number){
  const offset=Math.round(t*6), rain=rainfall.map((_,i)=>rainfall[(12+i-offset)%12]);
  return {offset,rain,summer:rain[5]+rain[6]+rain[7]};
}
const season:Plate={
  page:57,source:'图 3.7',question:'全年雨量相同，水稻就一样好种吗？',
  guide:'外圈是月份，内圈蓝柱表示降水。拖动铜柄，只转动雨季，保持各月气温和全年降水总量不变。数据为假设值。',
  control:'降水季节向后错开的月数',initial:0,
  stops:[['雨热同期',0],['推迟两月',1/3],['推迟四月',2/3],['错开半年',1]],
  draw(t){
    const {offset,rain,summer}=seasons(t);
    const axis=(month:number,r:number):P=>[157+Math.sin(month*Math.PI/6)*r,155-Math.cos(month*Math.PI/6)*r];
    let body=point(157,155,145,'#193d38')+point(157,155,142,'#e5c184')+point(157,155,139,'#214a41')+point(157,155,113,'#fcfaf0');
    for(let i=0;i<12;i++){
      const [x,y]=axis(i,126);
      if(i>=5&&i<=7)body+=point(x,y,12,'#b34d30');
      body+=`<text x="${x}" y="${y+5.5}" font-size="16" text-anchor="middle" fill="#fff8e2">${i+1}</text>`;
      const [a,b]=axis(i+.5,138),[c,d]=axis(i+.5,110);
      body+=line(a,b,c,d,'#d9bc81',1);
    }
    for(const radius of [45,77,108])body+=`<circle cx="157" cy="155" r="${radius}" fill="none" stroke="#acb9af" stroke-width="1" stroke-dasharray="2 3"/>`;
    body+=`<g transform="rotate(${offset*30} 157 155)">`;
    rainfall.forEach((amount,i)=>{
      const [a,b]=axis(i,28),[c,d]=axis(i,28+amount/3);
      body+=line(a,b,c,d,blue,13);
    });
    body+=point(157,155,28,'#aa7432')+point(157,155,25,'#ffedc4')+bar(157,155,157,133,6)+pin(157,155,10)+'</g>';
    body+=text(331,54,'假设 6—8 月适宜生长',red,17,'start')+text(331,85,'同期降水量（毫米）',ink,16,'start');
    for(let i=0;i<3;i++){
      const x=357+i*70,y=225-rain[5+i]*.405;
      body+=line(x,225,x,y,blue,29)+text(x,y-8,String(rain[5+i]),blue,16)+text(x,249,(6+i)+'月',red,16);
    }
    body+=line(327,225,533,225,ink)+text(428,286,'雨季推迟 '+offset+' 个月',ink,17);
    const readout='全年 '+rain.reduce((a,b)=>a+b)+' 毫米，生长期 '+summer+' 毫米';
    const result=offset<2?'高温期恰逢雨季，水稻生长时既有热量，又有较多天然降水。把雨季推迟半年，再看红色月份里的蓝柱。':
      '全年降水没有减少，但高温期得到的雨水少了。若没有灌溉补充，水稻生长期更容易缺水。这就是读图时要把气温和降水按月对齐的原因。';
    return {ink:body,readout,result};
  },
  tryIt:['能只看年降水量，就划出亚洲水稻分布区吗？','还要看热量、降水季节、灌溉条件，并结合第 58 页的地形和人口分布。图中用三个月示意需水期，实际生长季因品种和地区而异。'],
};

// Keep demand fixed so the effect of a delayed yield loss remains visible.
// Each row is a counterfactual example, not a forecast of a particular region.
export function harvest(t:number,protect:boolean) {
  const stage=3*t,area=100+20*(protect?Math.min(1,stage):stage);
  const yieldPerArea=protect?1:1-.23*Math.max(0,stage-1);
  return {area,yieldPerArea,total:area*yieldPerArea};
}
const feedback:Plate={
  page:98,related:16,source:'图 5.4',question:'耕地越开越多，为什么粮食反而更少？',
  guide:'横尺是耕地面积，竖尺是单位面积产量。绿色面积代表总产量。向右拖动，比较开垦初期和水土流失累积后的结果。数值为假设。',
  control:'开垦初期到土地退化后的阶段',initial:1/3,
  stops:[['开垦前',0],['短期增产',1/3],['几年后',2/3],['长期结果',1]],
  alternate:['改用水土保持','恢复持续开垦'],
  draw(t,protect){
    const {area,yieldPerArea,total}=harvest(t,protect);
    const x=49+area*1.8,y=248-yieldPerArea*181;
    const source=49+100*1.8,initial=248-181;
    let body=text(45,27,'单产（吨 / 公顷）',ink,16,'start');
    body+=`<rect x="49" y="${y}" width="${x-49}" height="${248-y}" fill="${green}" opacity=".18"/>`;
    body+=`<rect x="49" y="${initial}" width="${source-49}" height="181" fill="none" stroke="#687f79" stroke-width="1.8" stroke-dasharray="5 4"/>`;
    body+=arrow(49,248,355,248,ink,1.6)+arrow(49,248,49,39,ink,1.6);
    body+=bar(49,y,x,y,7)+bar(x,y,x,248,7)+pin(49,y)+pin(x,y,7)+pin(x,248);
    body+=text(42,y+5,yieldPerArea.toFixed(2),green,15,'end')+text(x,271,area.toFixed(1),green,16);
    body+=text(198,299,'耕地面积（公顷）',ink,16)+text((49+x)/2,(248+y)/2+7,total.toFixed(1)+' 吨',green,21);
    body+=line(374,36,374,273,'#c4c4b3')+text(460,55,'粮食收支',ink,18);
    for(const [i,[name,n]] of ([['总产',total],['需求',110]] as const).entries()){
      const x=429+i*65;
      body+=line(x,232,x,232-n, i?gold:green,32)+text(x,220-n,n.toFixed(1),ink,15)+text(x,256,name,ink,16);
    }
    body+=line(395,232,528,232,ink)+text(459,288,'单位为吨',ink,14);
    const readout=area.toFixed(1)+' 公顷 × '+yieldPerArea.toFixed(2)+' 吨 / 公顷 ≈ '+total.toFixed(1)+' 吨';
    const result=t<1/3?'假设每年需粮 110 吨。起初粮食不够，扩地能暂时补上缺口。虚线框标出原有产量。':
      protect?'停止继续开垦并保持水土。假设单产得以维持，即使耕地更少，长期总产也能高于持续开垦的结果。':
      t<.5?'新地让面积增加，单产暂时没有明显下降。继续向右，看看开垦坡地、植被减少后，横尺变长能否抵消竖尺下降。':
      '水土流失使单产下降，损失超过扩地的收益。缺粮若又引发开垦，就可能陷入恶性循环。这也解释了第 16 页中，环境退化后承载力为什么会下降。';
    return {ink:body,readout,result};
  },
  tryIt:['如果人口回到原来水平，粮食就一定够吃吗？','过度利用已使土地生产力下降，原来能养活的人数可能超过新的承载力。这里仅比较粮食这一项约束，真实承载力还受技术、贸易和人均消费影响。'],
};
export const plates:Record<string,Plate>={...studyPlates,'service-hexagon':hex,'land-rent-dial':rent,'urban-rate':urban,'rain-calendar':season,'land-feedback':feedback};


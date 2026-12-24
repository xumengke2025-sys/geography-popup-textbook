import {design} from './book2-apparatus';
import {folioStamp} from '../../atlas/shared/woodcuts';
import {plates} from '../../atlas/shared/plates';
import {studies,type Study} from './book2-studies';
import {type Plate,green,red,blue,gold,ink,line,text,point,pin,bar,arrow} from './textbook-plotter';

const palette=[blue,red,green];
const number=(x:number)=>String(+x.toFixed(2));
const rect=(x:number,y:number,w:number,h:number,fill:string)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="2" fill="'+fill+'"/>';
const ring=(x:number,y:number,r:number,c:string)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="none" stroke="'+c+'" stroke-width="2.5"/>';
export function studyDrawing(s:Study,p:number){
  const {values:v,headline:readout,summary:result}=s.evaluate(p);
  const f=v.map(n=>n/s.max);
  const ratio=v.map(n=>n/v.reduce((a,b)=>a+b,0));
  const [form]=design(s.id),plate=plates[s.id];
  let svg=text(175,30,s.name,ink,19)+folioStamp(plate.right,421,207,64,54);
  if(s.labels.length>2)svg=text(175,30,s.name,ink,19)+folioStamp(plate.left,436,5,32,29);
  const baseline=()=>line(20,237,330,237,ink,2);
  switch(s.rig){
    case 'sector':{
      let a=-Math.PI/2;
      ratio.forEach((n,i)=>{
        const end=a+Math.PI*2*n;
        if(n>=1)svg+=point(175,147,95,palette[i]);
        else if(n>0)svg+='<path fill="'+palette[i]+'" d="M175 147 L'+(175+95*Math.cos(a))+' '+(147+95*Math.sin(a))+' A95 95 0 '+(n>.5?1:0)+' 1 '+(175+95*Math.cos(end))+' '+(147+95*Math.sin(end))+' Z"/>';
        a=end;
      });
      svg+=ring(175,147,99,gold)+ring(175,147,106,gold)+pin(175,147,10);
      for(let j=0;j<100;j++){
        const t=j*Math.PI/50,c=Math.cos(t),q=Math.sin(t),r=j%5?102:99;
        svg+=line(175+r*c,147+r*q,175+106*c,147+106*q,ink,1);
      }
      break;
    }
    case 'balance':{
      if(form!=='balance'){
        if(form==='glasshouse'){
          svg+='<path d="M34 235V97L175 50L316 97V235Z" stroke="#97663f" stroke-width="3" fill="#e2eddf"/>';
        }
        for(const i of [0,1]){
          const y=86+98*i,x=38+267*f[i];
          if(form==='crossing'){
            svg+=arrow(i?308:38,y,i?308-267*f[i]:x,y,palette[i],9);
            svg+=text(i?304:38,y+32,s.labels[i],palette[i],16,i?'end':'start');
          }else{
            svg+=rect(38,y,267,17,'#e4d6b8')+rect(38,y,267*f[i],17,palette[i])+pin(x,y+8,7);
            svg+=text(38,y-8,s.labels[i],ink,15,'start');
            for(let k=0;k<=20;k++)svg+=line(38+k*13.35,y+20,38+k*13.35,y+(k%5?24:29),gold,1);
          }
        }
        if(form==='crossing')svg+=folioStamp('town',135,99,83,69);
        break;
      }
      const dy=42*(f[1]-f[0]);
      svg+=bar(175,94,175,232,13)+bar(117,234,233,234,10)+bar(72,94-dy,278,94+dy,10)+pin(175,94,10);
      for(const i of [0,1]){
        const x=72+206*i,y=94+(i?dy:-dy);
        svg+=line(x,y,x-43,y+95,gold,2)+line(x,y,x+43,y+95,gold,2)+rect(x-24,y+93-f[i]*50,48,50*f[i],palette[i])+bar(x-43,y+95,x+43,y+95,7)+pin(x,y);
      }
      break;
    }
    case 'radius':{
      svg+=ring(159,146,f[0]*99,blue)+pin(159,146)+line(159,146,159+99*f[1],146,red,4)+point(159+99*f[1],146,7,red);
      svg+=line(159,146,159,146-99*f[0],blue,2,'5 3');break;
    }
    case 'stack':{
      let a=25;
      svg+=bar(a,183,325,183);
      f.forEach((n,i)=>{svg+=rect(a,99,n*300,76,palette[i]);a+=n*300});
      svg+=text(175,218,'合计 '+number(v.reduce((a,b)=>a+b))+' '+s.unit);break;
    }
    case 'road':{
      if(s.id==='turpan'){
        for(let j=0;j<5;j++)svg+=rect(20,52+j*38,310,39,['#987343','#b69559','#d0b57b','#adc295','#91b78d'][j]);
        for(let j=0;j<9;j++){
          const x=33+j*35;
          svg+='<path d="M'+(x-19)+' 81l19 -26 19 26" fill="#395654"/><path d="M'+(x-8)+' 66l8 -11 8 11" fill="#fff9e1"/>';
        }
        const y=100+105*p;
        svg+=line(29,100,321,100,ink,2,'6 4')+text(173,74,'山麓',ink,16);
        svg+=bar(29,100,150,y,7)+bar(150,y,200,y,7)+bar(200,y,321,100,7);
        svg+=line(175,y,175,234,red,4)+pin(175,y,9)+point(175,234,6,red)+text(220,235,'市区',ink);
        svg+=text(175,262,'线形示意 · 虚线为沿山麓方案',ink,14);
        break;
      }
      const x=32+286*p;
      svg+=line(32,106,318,106,gold,6)+pin(32,106)+pin(318,106)+pin(x,106,11);
      if(s.id==='intake')svg+=arrow(30,68,320,68,blue)+text(175,97,'取水口',green);
      svg+=rect(32,152,286*f[0],21,blue)+rect(318-286*f[1],199,286*f[1],21,red);break;
    }
    case 'slope':{
      const hill=s.id==='hill-fields',x=hill?122+180*p:165, h=hill?104:228-f[0]*155,k=hill?197:228-f[1]*155;
      svg+=baseline()+rect(39,h,32,236-h,blue)+rect(x,k,27,236-k,red)+bar(55,h,x+12,k)+pin(55,h)+pin(x+12,k);
      if(s.id==='village-stream')svg+=bar(x+12,k,314,203)+line(55,h,278,h,blue,2,'5 4');
      else svg+=text(181,259,'水平距离 '+number(100+200*p)+' 米');
      break;
    }
    case 'terrace':{
      svg+=folioStamp('wood',27,42,99,76)+folioStamp('hani',224,41,92,75);
      for(const i of [0,1]){
        const x=i?191:21,y=i?188:144;
        svg+=line(168,78,168,126,blue,13)+line(168,126,x+63,y+12,blue,3+14*f[i]);
        for(let j=0;j<4;j++){
          const v=y+j*13;
          svg+='<path d="M'+x+' '+v+' q40 -10 119 0 q19 7 0 14 q-50 8 -119 0 q-18 -7 0 -14Z" fill="#a5b984" stroke="#956424" stroke-width="1.7"/>';
          svg+=line(x+3,v+7,x+116,v+7,'#357b8f',13*f[i]);
        }
        svg+=text(x+56,y+78,'需 '+(i?60:40)+' 份',ink,15);
      }
      const a=-1.03+2.06*p;
      svg+=bar(168,126,168+44*Math.sin(a),126-44*Math.cos(a),9)+pin(168,126,7)+pin(168+44*Math.sin(a),126-44*Math.cos(a),8);break;
    }
    case 'coast':{
      svg+=rect(30,88,290,128,'#d6e4e2');
      for(const [i,n] of [0,12,24,200,220].entries()){
        const x=30+290*n/220;
        svg+=line(x,85,x,230,ink,1.2)+text(x,i%2?253:72,String(n),ink,14);
      }
      const x=30+290*f[0];svg+=bar(x,93,x,211,7)+pin(x,148,9);break;
    }
    case 'thermosiphon':{
      svg+=rect(16,148,316,96,'#e0cfa7')+text(81,78,'空气',red)+text(81,199,'冻土',blue);
      svg+=bar(185,61,185,216,36);
      if(v[1]<v[0])svg+=arrow(178,201,178,72,red,4)+arrow(193,72,193,201,blue,4);
      else svg+=text(185,138,'暂停',red);
      svg+=line(255,61,255,215,gold,4)+point(255,138-v[1]*3.8,9,red)+point(255,138-v[0]*3.8,6,blue);break;
    }
    case 'valve':{
      svg+=rect(24,69,300,158,'#e7dcc4')+rect(24,79,180,34,blue)+rect(24+120*p,131,180,34,red)+rect(24+120*p,183,300*f[2],34,green);
      break;
    }
    case 'network':{
      for(let i=0;i<2;i++){
        const y=95+i*103;
        svg+=bar(27,y,325,y,6)+line(27,y,27+298*f[i],y,palette[i],9)+pin(27+298*f[i],y,9);
      }
      break;
    }
    default:{
      svg+=baseline();
      f.forEach((n,i)=>{
        const x=31+(i+.5)*287/f.length;
        svg+=rect(x-33,57,66,180,'#ebe3d4')+rect(x-32,237-n*180,64,n*180,palette[i])+bar(x-31,237-n*180,x+31,237-n*180,5);
      });
      if(s.rig==='barrel'){
        const y=237-180*Math.min(...f);
        svg+=line(15,y,332,y,ink,2,'6 3')+text(175,259,'上限 '+number(Math.min(...v))+' '+s.unit);
      }
    }
  }
  svg+=line(351,45,351,262,'#bcaa83')+text(452,65,'示例 · '+s.unit,ink,17);
  s.labels.forEach((label,i)=>{
    const y=112+49*i;
    svg+=point(371,y-5,6,palette[i])+text(385,y,label,palette[i],16,'start')+text(540,y,number(v[i]),ink,17,'end');
  });
  svg+='<g data-paper-rule="true"><rect x="8" y="262" width="544" height="48" fill="transparent"/>';
  svg+=line(26,281,534,281,gold,2);
  for(let i=0;i<=50;i++)svg+=line(26+i*10.16,284,26+i*10.16,i%5?289:294,ink,1);
  svg+=pin(26+p*508,281,10)+'</g>';
  return {ink:svg,readout,result};
}

export const studyPlates:Record<string,Plate>=Object.fromEntries(studies.map(s=>[s.id,{
  page:s.page,source:s.ref?'图 '+s.ref:'第 '+s.page+' 页',question:s.question,
  guide:s.rule,control:s.control,initial:0,stops:s.stops,draw:(p:number)=>studyDrawing(s,p),
  tryIt:[s.question,s.rule],
} satisfies Plate]));


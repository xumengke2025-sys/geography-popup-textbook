import {plates} from './textbook-lessons';
import {definitions} from './textbook-plotter';
import type { Figure } from './textbook-catalog';
import {
  evaluateMigrationBalance, evaluateLandRentDial, evaluateIndustrialLocater,
  evaluateTransportHub, evaluateSustainabilityGears, rentLines, rentBreaks, centreTeeth, planetTeeth,
} from './book2-models';

const ink='#213b3d',gold='#b18643',paper='#faf5e8',red='#963e31',green='#2c6a57',blue='#365773';
const tau=Math.PI*2;
const line=(x:number,y:number,x1:number,y1:number,stroke=ink,w=1,dash='')=>
  `<line x1="${x}" y1="${y}" x2="${x1}" y2="${y1}" stroke="${stroke}" stroke-width="${w}" stroke-dasharray="${dash||'none'}"/>`;
const circle=(x:number,y:number,r:number,fill:string,stroke='none',width=1)=>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
const rect=(x:number,y:number,w:number,h:number,fill:string,rx=1)=>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}"/>`;
const label=(x:number,y:number,text:string,fill=ink,size=15)=>
  `<text x="${x}" y="${y}" text-anchor="middle" fill="${fill}" font-size="${size}">${text}</text>`;
const key=(i:number,title:string,content:string)=>
  `<g role="button" tabindex="0" aria-label="${title}" data-model-selection="${i}">${content}</g>`;
const repeat=(length:number,fn:(i:number)=>string)=>Array.from({length},(_,i)=>fn(i)).join('');

function diagram(figure:Figure,p:number,selection:number){
  switch(figure.effect){
    case 'migration-balance':{
      const s=evaluateMigrationBalance(p,selection);
      const x=112*Math.cos(s.beamAngle),y=112*Math.sin(s.beamAngle);
      const pan=(i:number)=>{
        const sign=i?1:-1, px=210+sign*x,py=56+sign*y, color=i?red:blue;
        const tray=line(px,py,px-44,py+63,ink,1.3)+line(px,py,px+44,py+63,ink,1.3)+
          rect(px-46,py+61,92,6,gold,3)+repeat(i?s.pullWeights:s.pushWeights,j=>{
            const dx=px+(j%2?10:-10),h=j<2?1:s.change;
            return rect(dx-8,py+61-17*h-(j<2?0:17),16,17*h,color,2);
          });
        return key(i+1,i?'拉力增强':'推力增强',tray+label(px,py+88,i?'迁入地拉力':'迁出地推力',color,16));
      };
      const axis=rect(206,53,8,103,gold)+rect(183,154,54,6,ink)+line(210-x,56-y,210+x,56+y,gold,6)+circle(210,56,10,paper,ink,2)+circle(210,56,5,gold);
      return axis+pan(0)+pan(1)+line(40,194,380,194,ink,1.5)+line(40,203,380,203,ink,1.5)+
        s.beadPositions.map((u,i)=>circle(40+u*340,198.5,7,i%2?gold:green,ink)).join('')+
        (s.friction?rect(207,178,6,40,red):'')+label(59,240,'原居地')+label(361,240,'目的地')+
        label(210,240,s.friction?'迁移受阻':selection===4?'← 返乡':'迁出 →',red,16);
    }
    case 'land-rent-dial':{
      const s=evaluateLandRentDial(p),colors=[red,green,blue],X=(d:number)=>38+232*d,Y=(v:number)=>204-150*v;
      const axes=line(38,44,38,204)+line(38,204,279,204)+label(69,30,'付租能力')+label(210,250,'距市中心的距离');
      const marks=rentBreaks.map((d,i)=>label(X(d),224,'OABC'[i])+(i===0||i===3?'':line(X(d),Y(rentLines[i].base-rentLines[i].slope*d),X(d),204,ink,1,'3 3'))).join('');
      const plot=rentLines.map((l,i)=>key(i*2,l.label+'区',line(38,Y(l.base),X(l.base/l.slope),204,colors[i],3)+rect(283+i*41,26,34,3,colors[i])+label(300+i*41,48,l.label,colors[i],14))).join('');
      const city=[2,1,0].map(i=>key(i*2,rentLines[i].label+'区',circle(342,125,17+i*18,s.zone===rentLines[i].id?colors[i]:paper,colors[i],1.6))).join('');
      return axes+marks+plot+line(X(p),40,X(p),204,gold,2,'4 3')+circle(X(p),Y(Math.max(...s.rents)),5.5,gold,ink,1.6)+city+label(342,205,s.zoneLabel,ink,14);
    }
    case 'industrial-locater':{
      const s=evaluateIndustrialLocater(p,selection);
      const cx=210+s.carriageX*86,cy=122+s.carriageZ*86;
      let v=circle(210,122,86,'none',gold,1.6)+circle(210,122,51,'none','#d4c6a7');
      v+=repeat(60,i=>{
        const a=i*tau/60,r=i%5?89:94;
        return line(210+86*Math.cos(a),122+86*Math.sin(a),210+r*Math.cos(a),122+r*Math.sin(a),gold);
      });
      v+=s.nodes.map((n,i)=>{
        const x=210+n.x*86,y=122+n.z*86, color=i===selection?red:ink;
        return key(i,n.label,line(x,y,cx,cy,color,i===selection?3:1.25)+circle(x,y,7+n.weight*4,color,gold,2)+
          label(210+n.x*139,128+n.z*105,n.label,color,17));
      }).join('');
      return v+circle(cx,cy,17,paper,gold,2)+rect(cx-11,cy-3,21,12,blue)+rect(cx+4,cy-11,5,8,red)+rect(cx-6,cy,4,5,paper)+label(210,247,s.typeLabel+' · 靠近'+s.dominantFactor,red);
    }
    case 'transport-hub':{
      const s=evaluateTransportHub(p);
      const scales=[s.canalCityScale,s.railCityScale,s.portCityScale];
      return repeat(3,i=>{
        const x=81+129*i, c=[gold,red,green][i],u=[s.bargeT,s.trainT,s.shipT][i];
        const channel=i===1?line(x-39,58,x-39,187,ink,5,'2 3')+line(x-45,162,x+42,162,ink,4,'2 3'):rect(x-51,57,24,130,'#a1c9cc');
        const city=repeat(4,j=>{
          const h=[48,91,68,34][j]*scales[i];
          return rect(x-20+j*16,139-h,14,h,c)+rect(x-20+j*16,135-h,14,3,ink);
        });
        return key(i,figure.controls![i],(s.eraIndex===i?rect(x-60,13,120,234,'#eee1c6',4):'')+
          label(x,39,['运河','铁路','海港'][i],c,17)+channel+city+rect(x-46,65+u*94,14,24,ink,4)+rect(x-43,71+u*94,8,9,paper)+
          label(x,221,['扬州','石家庄','新加坡'][i],ink,17));
      });
    }
    case 'sustainability-gears':{
      const s=evaluateSustainabilityGears(p,selection);
      const wheel=(x:number,y:number,n:number,color:string,title:string,angle:number)=>{
        const r=n*1.72;
        const teeth=repeat(n,j=>`<rect transform="rotate(${j*360/n})" x="-2.5" y="${-r-2.8}" width="5" height="6" rx=".7" fill="${color}"/>`);
        return `<g transform="translate(${x} ${y}) rotate(${angle*360/tau})">${teeth+circle(0,0,r-2,color)+circle(0,0,r-7,'none',paper)+circle(0,7-r,3,paper)}</g>`+label(x,y+5,title,paper,15);
      };
      const y=122,dist=1.72*(centreTeeth+planetTeeth);
      const recycling = circle(46,100,23,paper,green,1.4)+
        '<path d="M57 96a12 12 0 1 0 0 9m0-17v9h-9" fill="none" stroke="#2c6a57" stroke-width="3"/>'+
        label(46,143,'减量回收',green,14);
      return key(2,'减量回收',recycling)+key(0,'协调发展',wheel(185,y,centreTeeth,ink,'调控',s.governorAngle))+[-Math.PI/2,5*Math.PI/6,Math.PI/6].map((a,i)=>
        wheel(185+dist*Math.cos(a),y+dist*Math.sin(a),planetTeeth,[blue,'#936b2f',green][i],['社会','经济','生态'][i],
          s.ecoAngle+(a*(centreTeeth+planetTeeth)+Math.PI)/planetTeeth)).join('')+
        key(1,'高耗高排',rect(335,48,24,148,'#e1d6c0')+rect(335,196-s.wasteAccumulation*148,24,s.wasteAccumulation*148,red)+
        repeat(11,i=>line(360,48+i*14.8,366+(i%5?0:4),48+i*14.8,ink))+label(347,221,'废弃物存量',ink,14))+label(185,241,s.modeLabel,ink,16);
    }
  }
}

export function flatModelSvg(figure:Figure,phase:number,selection:number,_inspection?:string){
  const plate=plates[figure.id];
  if(plate&&figure.id!=='land-rent-dial'){
    return '<svg class="flat-model-svg" viewBox="0 0 560 310" role="img" aria-label="'+plate.question+'">'+definitions+plate.draw(phase,selection===1).ink+'</svg>';
  }
  return `<svg viewBox="0 0 420 266" role="group" aria-label="${figure.title}" class="flat-model-svg" font-family="FieldSans,Microsoft YaHei,sans-serif">
    <rect x="1" y="1" width="418" height="264" fill="${paper}" stroke="#c4ac7d"/>
    ${diagram(figure,Math.min(1,Math.max(0,phase)),selection)}
  </svg>`;
}



export interface Plate {
  page: number;
  related?: number;
  source: string;
  question: string;
  guide: string;
  control: string;
  stops: [string,number][];
  initial: number;
  alternate?:[string,string];
  draw: (position:number,alternate:boolean) => { ink:string; result:string; readout:string };
  tryIt: [string,string];
}
export const green='#146454', red='#b04a37', blue='#366792', ink='#233d38', gold='#986422';
export const clamp=(n:number,lo=0,hi=1)=>Math.min(hi,Math.max(lo,n));
export const point=(x:number,y:number,r=4,fill=green)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
export const line=(a:number,b:number,c:number,d:number,color=ink,w=1,dash='')=>
  `<path d="M${a} ${b} L${c} ${d}" fill="none" stroke="${color}" stroke-width="${w}" ${dash?'stroke-dasharray="'+dash+'"':''}/>`;
export const text=(x:number,y:number,label:string,color=ink,size=16,anchor='middle')=>
  `<text x="${x}" y="${y}" text-anchor="${anchor}" font-size="${size}" fill="${color}" stroke="#fbfaf3" stroke-width="3.5" stroke-linejoin="round" paint-order="stroke">${label}</text>`;
export const pin=(x:number,y:number,r=6)=>`<g transform="translate(${x},${y}) rotate(-38)">${point(0,1,r+1,'#594121')}${point(0,0,r,'url(#pin)')}${line(-r*.6,0,r*.6,0,'#67431d',1.25)}</g>`;
export function bar(a:number,b:number,c:number,d:number,width=9) {
  const angle=Math.atan2(d-b,c-a)*180/Math.PI, len=Math.hypot(c-a,d-b);
  return `<g transform="translate(${a},${b}) rotate(${angle})"><rect x="${-width/2}" y="${1-width/2}" width="${len+width}" height="${width+1}" rx="${width/2}" fill="#4b32164d"/>
  <rect x="${-width/2}" y="${-width/2}" width="${len+width}" height="${width}" rx="${width/2}" fill="url(#brass)" stroke="#745027" stroke-width=".85"/></g>`;
}
export function arrow(a:number,b:number,c:number,d:number,color:string,w=3) {
  const len=Math.hypot(c-a,d-b),angle=Math.atan2(d-b,c-a)*180/Math.PI,tip=Math.min(len*.55,10);
  if(len<1)return '';
  return `<g transform="translate(${a},${b}) rotate(${angle})">${line(0,0,len-tip+1,0,color,w)}
    <path d="M${len} 0 l${-tip} ${tip*.54} v${-tip*1.08} Z" fill="${color}"/></g>`;
}
export const definitions=`<defs>
 <linearGradient id="brass" x2="0" y2="1">
 <stop stop-color="#8f6124"/><stop offset=".16" stop-color="#efd397"/><stop offset=".38" stop-color="#f6e5b2"/>
 <stop offset=".68" stop-color="#cfa058"/><stop offset="1" stop-color="#96662b"/></linearGradient>
 <radialGradient id="pin" cx="33%" cy="21%" r="80%"><stop stop-color="#fff9d6"/><stop offset=".45" stop-color="#e1bf7b"/><stop offset="1" stop-color="#98622d"/></radialGradient>
 <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" stroke="#466f5b" opacity=".12" stroke-width=".75" fill="none"/></pattern>
</defs><rect width="560" height="310" fill="#fcf3dc" stroke="#ac8246" stroke-width="4"/><rect width="560" height="310" fill="url(#grid)"/>`;

// Both books use the same physical scale. A single input drives every moving part and its reading.
export function createStudy(plates:Record<string,Plate>,pageUrl:(pdf:number)=>string,readPage:(pdf:number)=>Promise<void>,onClose:()=>void,original?:((id:string)=>void),reduced=()=>false) {
  const sheet=document.createElement('dialog');
  sheet.id='study-sheet';
  sheet.setAttribute('aria-labelledby','lesson-title');
  document.body.append(sheet);
  let frame=0;
  const stop=()=>{cancelAnimationFrame(frame);frame=0};
  sheet.onclose=()=>{stop();onClose()};
  let currentId='';
  function open(id:string) {
    stop();
    const plate=plates[id];
    currentId=id;
    sheet.innerHTML=`<div class="study-spread">
      <button class="lesson-source" aria-label="放大教材第 ${plate.page} 页"><img src="${pageUrl(plate.page+5)}" alt="教材原页 ${plate.page}"></button>
      <div class="study-leaf">
        <header><button class="lesson-zoom">第 ${plate.page} 页　${plate.source}　↗</button>${plate.related?'<button class="lesson-related">对照 '+plate.related+' 页</button>':''}<button class="lesson-close">返回课本　×</button></header>
        <h1 id="lesson-title" tabindex="-1" autofocus>${plate.question}</h1>
        <p class="lesson-lead">${plate.guide}</p>
        <div class="drafting" role="slider" aria-label="${plate.control}" tabindex="0" aria-valuemin="0" aria-valuemax="1000">
          <svg viewBox="0 0 560 354" aria-hidden="true">${definitions}
          <g class="paper-drawing"></g>
          <g transform="translate(0,310)"><rect width="560" height="44" fill="#214840"/>
          ${Array.from({length:101},(_,i)=>line(26+i*5.08,1,26+i*5.08,i%10===0?13:i%5===0?9:6,'#d5c49f',1)).join('')}
          ${line(25,25,535,25,'#102821',6)}${line(25,28,535,28,'#779280',1)}
          <g class="rule-grip"><rect x="-24" y="12" width="48" height="25" rx="4" fill="url(#brass)" stroke="#624427"/>
          <path d="M-6 12 0 3 6 12Z" fill="#f6dea1"/>${[-7,-3.5,0,3.5,7].map(x=>line(x,18,x,31,'#83602b',1.4)).join('')}</g></g>
          </svg>
        </div>
        <div class="plot-stops" role="group" aria-label="比较条件">${plate.stops.map(([name])=>'<button>'+name+'</button>').join('')}</div>
        <div class="plot-outcome">${plate.alternate?'<button class="plot-switch"></button>':''}<strong></strong><p></p></div>
        <details><summary>${plate.tryIt[0]}</summary><p>${plate.tryIt[1]}</p></details>
        ${original?'<button class="plot-original">查看原立体演示　↗</button>':''}
      </div></div>`;
    const q=<T extends HTMLElement=HTMLElement>(s:string)=>sheet.querySelector<T>(s)!;
    q('.lesson-close').onclick=()=>sheet.close();
    if(plate.related)q('.lesson-related').onclick=()=>readPage(plate.related!+5);
    q('.lesson-zoom').onclick=q('.lesson-source').onclick=()=>readPage(plate.page+5);
    if(original)q('.plot-original').onclick=()=>{sheet.close();original(id)};
    const track=q('.drafting'), layer=track.querySelector('.paper-drawing')!;
    const buttons=[...sheet.querySelectorAll<HTMLButtonElement>('.plot-stops button')];
    let value=plate.initial, alternate=false;
    if(plate.alternate)q('.plot-switch').onclick=()=>{alternate=!alternate;move(value)};
    function move(n:number) {
      value=clamp(n);
      const {ink,result,readout}=plate.draw(value,alternate);
      if(plate.alternate)q('.plot-switch').textContent=plate.alternate[alternate?1:0];
      layer.innerHTML=ink;
      track.querySelector('.rule-grip')!.setAttribute('transform','translate('+(26+508*value)+',0)');
      const current=Math.round(value*1000);
      track.setAttribute('aria-valuenow',String(current));track.setAttribute('aria-valuetext',readout);
      const summary=q('.plot-outcome strong'), explanation=q('.plot-outcome p');
      if(summary.textContent!==readout)summary.textContent=readout;
      if(explanation.textContent!==result)explanation.textContent=result;
      buttons.forEach((button,i)=>button.setAttribute('aria-pressed',String(Math.abs(plate.stops[i][1]-value)<.001)));
    }
    function travel(to:number) {
      stop();
      if(reduced()||Math.abs(value-to)<.05){move(to);return}
      const from=value, start=performance.now(),duration=360+Math.abs(to-from)*680;
      const tick=(time:number)=>{
        const u=clamp((time-start)/duration);
        move(u>=1?to:from+(to-from)*u*u*(3-2*u));
        if(u<1)frame=requestAnimationFrame(tick);
      };
      frame=requestAnimationFrame(tick);
    }
    buttons.forEach((button,i)=>button.onclick=()=>travel(plate.stops[i][1]));
    let drag:number|undefined, start=0, at=0;
    const coord=(e:PointerEvent)=>{
      const b=track.querySelector('svg')!.getBoundingClientRect();
      return ((e.clientX-b.left)*560/b.width-26)/508;
    };
    function slide(n:number) {
      const snap=plate.stops.find(([,p])=>Math.abs(n-p)<.014);
      move(snap?snap[1]:n);
    }
    track.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0)return;
      stop();
      track.setPointerCapture(e.pointerId);drag=e.pointerId;start=coord(e);
      const b=track.getBoundingClientRect();
      if(e.clientY>b.top+b.height*310/354&&Math.abs(start-value)>.055)slide(start);
      at=value;
    };
    track.onpointermove=e=>{if(e.pointerId===drag)slide(at+coord(e)-start)};
    track.onlostpointercapture=()=>{drag=undefined};
    track.onkeydown=e=>{
      stop();
      const key=e.key;
      if(key==='Home')move(0);
      else if(key==='End')move(1);
      else if(['ArrowLeft','ArrowRight','ArrowDown','ArrowUp'].includes(key))
        move(value+(['ArrowLeft','ArrowDown'].includes(key)?-1:1)*(e.shiftKey ? .1 : .01));
      else return;
      e.preventDefault();
    };
    move(value);
    q('.plot-outcome').setAttribute('aria-live','polite');
    sheet.showModal();
    q('.study-leaf').scrollTop=0;
  }
  return { open, close:()=>sheet.close(), get current(){return sheet.open?currentId:null} };
}


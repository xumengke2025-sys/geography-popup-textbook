import { PLANET_NAMES } from './textbook-astronomy-model';

// Marginal portraits are allegories. The actual specimens retain their maps,
// original silhouette and selection bounds.
const copper='#491e17', gold='#e6ab52', light='#ffe6a7', velvet='#94352c', dark='#112d47';
const portraits=[
  ['#849694','翼帽','离太阳最近，公转一周只需约 88 个地球日。'],
  ['#dc9a54','珠冠','浓密的云层遮住地表。金星的平均表面温度比水星更高。'],
  ['#207283','橄榄枝','海洋覆盖约 71% 的地表。找一找地球旁边的月球。'],
  ['#b6482c','红盔','岩石和尘土中的氧化铁，让火星呈现出红色。'],
  ['#ab6542','云冠','太阳系中体积最大的行星。深浅相间的条纹是大气中的云带。'],
  ['#bd8b45','光环','宽阔的光环主要由无数绕土星运行的冰粒和冰块组成。'],
  ['#539fa2','星冠','自转轴与公转轨道面的夹角很小，仿佛侧躺着绕太阳公转。'],
  ['#345692','浪冠','八颗行星中离太阳最远，公转一周约需 165 个地球年。'],
];
const p=(d:string,f='none',s=copper,w=1.25)=>'<path d="'+d+'" fill="'+f+'" stroke="'+s+'" stroke-width="'+w+'"/>';
const dot=(x:number,y:number,r:number,f:string,s='none')=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+f+'" stroke="'+s+'"/>';
const mirror=(art:string)=>art+'<g transform="scale(-1 1)">'+art+'</g>';
function die(i:number){
  const [colour,attribute]=portraits[i];
  const silver=i===0||i===6||i===7;
  const edge=silver?'#ceecdf':light;
  const skin=['#eed7ac','#ffdfaf','#f2cc8e','#ecae71','#e9bd81','#e8c192','#c1ded7','#9dc8c3'][i];
  const curls=i===1||i===2||i===4||i===7;
  const beard=i===4||i===5||i===7;
  const gaze=[3,-2,0,-1,2,0,-3,2][i];
  const hair=beard?(i===4?'#ede2bb':i===5?'#f4d399':'#3a7c82'):i===1?'#c3692c':'#582f24';
  const cap=[
    mirror(p('M9 -18L18 -25Q36 -25 40 -39Q43 -31 35 -25Q39 -26 40 -24Q33 -16 28 -15L33 -14Q28 -8 21 -8Z',edge)+p('M19 -19Q32 -21 37 -30M18 -16Q30 -18 34 -22M19 -13L27 -14')),
    mirror(p('M0 -21L18 -17L20 -34L11 -26L0 -39Z',gold)+dot(18,-33,3,edge,copper)+dot(9,-25,2,edge,copper))+dot(0,-38,4,edge,copper),
    mirror(Array.from({length:5},(_,k)=>'<g transform="rotate('+(15*k+6)+') translate(0 -27)">'+p('M-2 0Q3 -11 14 -7Q11 1 -2 0Z','#357953',edge,.9)+p('M-2 0L10 -6','none',gold,.8)+'</g>').join('')),
    p('M-11 -19Q-22 -44 12 -41Q35 -39 30 -14L21 -26Q5 -38 0 -21Z',velvet)+p('M-7 -22Q-12 -39 8 -38M0 -27Q-1 -36 10 -36M11 -39L10 -33M18 -37L15 -32M24 -33L20 -29','none',gold)+p('M-27 -5Q-23 -36 0 -30Q26 -34 26 -5L0 -17Z',gold),
    mirror(p('M0 -20L16 -20Q30 -24 20 -30Q19 -41 5 -34Q0 -40 -6 -34L0 -27',edge)+p('M2 -28Q9 -34 15 -29T23 -26'))+p('M-3 -34L-8 -25H-2L-4 -18L8 -30H2L4 -34Z',gold),
    '<g transform="rotate(-16)"><ellipse cy="-22" rx="43" ry="8" fill="none" stroke="'+copper+'" stroke-width="6"/><ellipse cy="-22" rx="43" ry="8" fill="none" stroke="'+light+'" stroke-width="4"/><ellipse cy="-22" rx="44" ry="10" fill="none" stroke="'+gold+'" stroke-width="1.3"/></g>',
    mirror(p('M0 -19L18 -14L25 -32L13 -25L12 -37L4 -28L0 -44Z',edge))+p('M0 -40L2 -33L8 -31L2 -29L0 -22L-2 -29L-8 -31L-2 -33Z',gold),
    mirror(p('M0 -21Q11 -43 24 -34Q15 -33 19 -28Q29 -35 31 -22Q27 -26 24 -20L19 -13Z','#4fada8',edge)+p('M5 -22Q13 -34 18 -23Q25 -28 26 -23','none',edge))+p('M-6 -23L-10 -36L-3 -30L0 -43L4 -30L10 -36L6 -23Z',gold)
  ][i];
  const eye=i===1||i===6 ? p('M4 -2Q11 3 19 -4Q12 6 4 -2Z',copper)+p('M15 0L17 2M17 -1L20 0') :
    p('M5 -1Q11 -10 19 -4Q13 3 5 -1Z','#fff5d5')+dot(12,-3,3.25,copper)+dot(11,-4,1,'#fff9e9');
  const torus=Array.from({length:48},(_,j)=>'<g transform="rotate('+(7.5*j)+')">'+(j%6?dot(0,-46.3,1.05,light):p('M0 -49L2 -46L0 -43L-2 -46Z',velvet,light,.55))+'</g>').join('');
  const stars=mirror([[34,10],[37,-5],[28,24]].map(([x,y])=>'<g transform="translate('+x+' '+y+')">'+p('M0 -4L1 -1L4 0L1 1L0 4L-1 1L-4 0L-1 -1Z',edge,'none')+'</g>').join(''));
  return `<svg viewBox="-52 -52 104 104" role="img" aria-label="${PLANET_NAMES[i]}拟人小像，${attribute}" stroke-linejoin="round" stroke-linecap="round">
    ${dot(0,0,50,gold,copper)}${dot(0,0,48,dark)}${dot(0,0,43,colour,light)}${dot(0,0,40,dark,gold)}${torus}${stars}
    <g transform="rotate(${gaze})">
    ${p('M-29 27Q-14 20 -9 18H9Q14 20 29 27Q0 54 -29 27Z',colour,edge)}
    ${mirror(p('M11 22L22 31M11 25L18 34M9 26L13 36','none',edge,1.1))}
    ${mirror(p('M2 -28Q26 -34 28 -5Q26 11 30 17L16 24L4 11Z',hair))}
    ${curls?mirror(Array.from({length:5},(_,j)=>'<g transform="translate('+(23+j*.4)+' '+(-12+j*7)+')">'+dot(0,0,5,hair,copper)+p('M-2 -2Q4 -3 1 1','none',edge,1)+'</g>').join('')):''}
    ${p('M0 -26C28 -26 27 2 17 15Q0 38 -17 15C-27 2 -28 -26 0 -26Z',skin)}
    ${mirror(p(i===3?'M3 -6Q10 -17 20 -10Q14 -12 3 -6Z':'M3 -6Q7 -18 20 -9Q8 -13 3 -6Z',copper)+eye+p('M7 3L15 3M15 6L19 5M14 8L18 7M13 10L17 9','none','#98542f',.72))}
    ${p('M-2 -4Q-2 3 -5 6Q-3 10 3 8M-3 7L-1 8')}
    ${beard?mirror(p('M0 18Q9 20 21 5Q27 21 15 25Q17 32 0 38L0 18Z',hair)+p('M2 12Q14 9 17 15Q10 13 0 17Z',hair)+p('M4 23Q10 25 17 18M4 28L13 24M3 32L10 29','none',copper,.85)):p('M-9 14Q-5 14 0 13Q4 14 9 14Q0 21 -9 14Z',velvet,copper,.9)}
    ${cap}
    ${p('M-24 -12Q0 -31 24 -12L22 -17Q0 -35 -22 -17Z',colour,edge,1.5)}
    ${dot(0,-23,4,velvet,gold)}${dot(-1,-24,1.4,edge)}
    </g></svg>`;
}
export function setPlanetPortrait(host:HTMLElement,selection:number){
  const i=selection-1,show=!!portraits[i];
  let plate=host.querySelector<HTMLElement>('.planet-portrait');
  if(!show){plate?.remove();return}
  if(plate?.dataset.planet===String(i))return;
  if(!plate){
    plate=document.createElement('aside');plate.className='planet-portrait';
    host.append(plate);
  }
  plate.dataset.planet=String(i);
  plate.innerHTML=die(i)+'<div><strong>'+PLANET_NAMES[i]+'<small>距日第'+('一二三四五六七八'[i])+'</small></strong><p>'+portraits[i][2]+'</p></div>';
}

import { solarSeal } from './textbook-celestial';

// Small heraldic vignettes for the observation slips. Palette and hatch widths
// are shared across volumes, independent of the colours used for model data.
const parchment='#f9df9b',indigo='#163754', lake='#207d83',scarlet='#ba432b',gold='#edb551';
const pen=(d:string,fill='none',stroke=parchment,width=1.35)=>
  '<path d="'+d+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+width+'"/>';
const disk=(x:number,y:number,r:number,fill:string)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'"/>';
const turn=(n:number,draw:string)=>Array.from({length:n},(_,i)=>'<g transform="rotate('+360*i/n+')">'+draw+'</g>').join('');
const mirrored=(draw:string)=>draw+'<g transform="scale(-1 1)">'+draw+'</g>';
const sea=pen('M-24 11q6 -4 12 0t12 0t12 0t12 0M-19 17q5 -3 10 0t10 0t10 0t9 0M-12 22q5 -3 10 0t10 0');
const ship=pen('M-21 3L22 1L14 9H-12Z',scarlet)+pen('M0 3V-23l10 3-10 3',gold)+
  pen('M-3 -16Q-18 -9 -18 1L-3 0ZM3 -14L18 -2L3 -2Z',parchment)+pen('M-12 -2L-11 -5M-9 -2L-8 -9M-6 -3V-12', 'none','#9d502b',.95);
const town=mirrored(pen('M7 14V-6L14 -15L21 -6V14Z',gold)+pen('M5 -5L14 -17L23 -5Z',scarlet)+pen('M12 0V6M17 0V6M7 10H21','none',indigo,2))+
  pen('M-7 -9H7V17H-7Z',parchment)+pen('M-10 -8L0 -25L10 -8Z',scarlet)+pen('M-3 17V10Q0 4 3 10V17M-3 -5V1M3 -5V1',indigo,indigo,2);
const peaks=pen('M-25 10L-14 -7L-9 0L3 -20L11 -4L15 -10L25 10Z',lake)+
  pen('M-4 -8L3 -20L10 -6L3 -11L0 -8L-1 -11ZM-18 0L-14 -7L-9 0L-14 -3Z',parchment)+
  pen('M-21 8L-17 4M-16 8L-11 3M-9 8L0 -4M-5 8L2 -1M1 8L6 1M14 8L17 3M19 8L20 6','none',indigo);
const tree=pen('M-2 20V-10H2V20',gold)+pen('M-16 6L-9 -3L-13 -3L-4 -13L-8 -13L0 -25L9 -13H5L13 -3H9L16 6Q0 12 -16 6Z','#21805c')+
  pen('M0 -19V14M0 5L10 1M0 0L-7 -5M0 -7L5 -11M-14 18Q0 14 14 18');
const cloud=pen('M-21 0Q-28 -10 -15 -11Q-15 -20 -6 -17Q3 -28 10 -14Q22 -16 20 -8Q28 0 16 0Z','#acc9cb')+
  pen('M-18 -6Q-13 -11 -8 -7Q-3 -17 4 -10M10 -8Q13 -11 17 -6','none',indigo);
const etched:Record<string,string>={
  '宇宙':solarSeal(0,0,26),
  '大气':cloud+pen('M-19 7H12Q23 7 18 2M-14 12H9Q20 12 15 18Q12 21 10 17M-9 17H3','none',parchment,2.25),
  '水':ship+sea,
  '地貌':peaks+pen('M-21 14Q-7 11 9 13Q24 16 -11 17Q-16 20 10 22'),
  '植被土壤':tree+mirrored(pen('M-9 14Q-21 12 -22 -2Q-11 0 -9 14Z',lake)),
  '灾害':cloud+pen('M2 -10L-10 9H0L-7 24L14 3H4L11 -10Z',gold,indigo)+pen('M-15 3L-20 10M-11 3L-16 11M19 7L14 14'),
  '人口':pen('M0 -19V18M-19 -13L19 -9M-10 19H10','none',gold,3)+
    pen('M-25 4L-18 -13L-10 4M10 6L18 -9L25 6')+pen('M-25 4Q-17 16 -10 4ZM10 6Q18 18 25 6Z',scarlet)+disk(0,-11,4,parchment),
  '城乡':town,
  '产业区位':turn(12,pen('M-3 -18V-24H3V-18',gold,gold))+disk(0,0,20,gold)+disk(0,0,15,indigo)+turn(6,pen('M0 -17V0','none',parchment,3.5))+disk(0,0,7,scarlet)+disk(0,0,3,parchment),
  '交通':turn(8,pen('M0 0L0 -26L5 -5Z',gold)+pen('M0 0L0 -26L-5 -5Z',scarlet))+disk(0,0,5,parchment),
  '环境':tree+sea,
};
export function chapterSeal(chapter:string){
  const inner=etched[chapter]??etched['交通'];
  return `<svg aria-hidden="true" viewBox="-40 -40 80 80" class="chapter-seal" stroke-linecap="round" stroke-linejoin="round">
    ${disk(0,0,39,'#89532d')}${disk(0,0,37,parchment)}${disk(0,0,35,indigo)}
    <circle r="29" fill="none" stroke="#d8b77b" stroke-width="1"/>
    ${turn(24,disk(0,-32,1.55,gold))}${inner}</svg>`;
}

// The little sprig is engraved in the title rule, clear of original page art.
export const winterSprig=`<svg aria-hidden="true" viewBox="0 0 98 40" class="winter-sprig">
  <g transform="translate(49 21)" stroke-linecap="round" stroke-linejoin="round">
    ${mirrored(pen('M1 0Q11 -2 18 -14Q23 -10 31 -13Q32 -9 46 -7Q34 -7 29 0Q22 -4 17 2Q11 -1 1 1Z','#19583f','#d7af6b',1)+
    pen('M2 0Q20 -8 39 -7M13 -4L18 -10M20 -6L27 -3M28 -7L32 -10','none','#f4dca3',1)+
    pen('M6 2Q20 0 24 9Q18 6 16 11Q14 6 6 2Z','#31806c','#e0bd78',1))}
    ${[[-5,-3],[4,-5],[1,4]].map(([x,y])=>disk(x,y,5,'#f2b96c')+disk(x,y,4,'#b83229')+disk(x-1.5,y-1.6,1.2,'#fff2c7')).join('')}
  </g></svg>`;

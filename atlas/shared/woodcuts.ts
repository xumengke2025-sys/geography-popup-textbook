import type {Art} from './atelier';
/** Ink-only miniatures for the vector fallback, no external bitmaps. */
export function folioStamp(id:Art,x:number,y:number,w:number,h:number){
  const repeat=(n:number,fn:(i:number)=>string)=>Array.from({length:n},(_,i)=>fn(i)).join('');
  const line=(d:string,fill='none')=>'<path d="'+d+'" fill="'+fill+'"/>';
  const sea='#24506a',leaf='#347358',ivory='#f7e7bc',gold='#d49d43',red='#963727';
  const wave=line('M5 85q8 -6 15 0t15 0t15 0t15 0t15 0t15 0M13 92q8 -5 15 0t15 0t15 0t15 0t15 0');
  const blades=(n:number,hr:number)=>repeat(n,i=>'<g transform="rotate('+360*i/n+' 50 50)">'+line('M46 32L50 '+hr+'L54 32Z',i%2?red:gold)+'</g>');
  const key=(cx:number,cy:number,r:number,fill:string)=>'<circle cx="'+cx+'" cy="'+cy+'" r="'+r+'" fill="'+fill+'"/>';
  let d='';
  switch(id){
    case 'sol':d=blades(20,1)+key(50,50,25,gold)+key(50,50,20,'#ffdd7c');break;
    case 'wind':
      d=blades(16,2)+key(50,50,27,gold)+line('M30 45Q37 40 44 45M55 45Q62 40 70 45M50 45L47 56L52 56M40 62Q50 67 60 62')+key(38,47,1.5,sea)+key(62,47,1.5,sea);break;
    case 'luna':d=key(50,50,43,sea)+line('M32 15C90 4 103 85 33 88Q89 62 32 15Z',ivory)+line('M15 41H38M27 28V54');break;
    case 'sail':case 'port':d=line('M5 63H92L75 79H24Z',gold)+line('M47 63V6L70 12L47 15',red)+line('M43 19Q21 28 15 57L43 54ZM52 19Q75 24 83 57L52 54Z',ivory)+line('M37 25L28 52M57 24L68 53')+wave;break;
    case 'egret':d=line('M10 58Q20 34 47 39C60 35 42 11 70 6L84 12Q55 13 65 39T10 58Z',ivory)+line('M78 10L97 15L77 14',gold)+line('M30 55L28 85H19M42 55L44 85H36M19 54L44 43')+key(72,10,1,sea);break;
    case 'peak':d=line('M1 83L28 30L38 48L58 7L99 82Z',sea)+line('M58 7L79 45L59 31L48 47L39 42ZM28 30L38 48L27 44L16 56Z',ivory);break;
    case 'wood':case 'willow':case 'holly':
      d=repeat(3,i=>'<g transform="translate('+(i*26-8)+' '+(i%2?0:9)+')">'+line('M30 85L34 23L38 85Z',gold)+line('M8 56Q1 39 15 30Q16 8 33 10Q46 1 51 21Q70 31 59 57L51 44Q45 61 31 52L21 45Z',leaf)+line('M23 32L33 40L45 27M13 43L12 59M56 43L59 67')+'</g>');break;
    case 'rice':d=repeat(3,i=>'<g transform="translate('+i*16+' '+(i*6)+')">'+line('M12 85Q14 1 67 11M14 64L42 40L14 74')+repeat(6,k=>line('M'+(24+7*k)+' '+(29-5*k+k*k*.46)+'q10 0 8 11q-9 -1 -8 -11Z',gold))+'</g>');break;
    case 'rose':d=key(50,50,36,sea)+blades(8,1)+key(50,50,20,gold)+key(50,50,8,red);break;
    default:
     d=line('M12 86V41H84V86Z',ivory)+line('M5 42L46 6L93 42Z',id==='hall'?sea:id==='hani'?gold:red)+line('M38 86V60Q48 40 58 60V86M22 53V67M73 53V67',gold)+line('M6 87H95M25 38L46 16L65 38');
     if(id==='mill')d+=key(78,68,21,gold)+line('M78 47V89M57 68H99M63 53L93 83M63 83L93 53')+wave;
  }
  return '<g transform="translate('+x+' '+y+') scale('+w/100+' '+h/100+')" stroke="#56351c" stroke-width="1.8" stroke-linejoin="round" pointer-events="none">'+d+'</g>';
}

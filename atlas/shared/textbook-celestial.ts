// Adapted from the user's 天穹八相 enamel studies. Coordinates are relative to
// the radius of the enamel, so the die can also be used on miniature dials.
type Ink=CanvasRenderingContext2D;
const full=Math.PI*2, line='#3a190e';

export function paintLuminary(c:Ink,x:number,y:number,r:number,moon=false){
  c.save();c.translate(x,y);c.scale(r/100,r/100);
  c.lineJoin='round';c.lineCap='round';
  const draw=(d:string,fill='',stroke=line,w=1.5)=>{
    const p=new Path2D(d);
    if(fill){c.fillStyle=fill;c.fill(p)}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke(p)}
  };
  const dot=(x:number,y:number,r:number,color:string)=>{
    c.beginPath();c.arc(x,y,r,0,full);c.fillStyle=color;c.fill();
  };
  const field=c.createRadialGradient(-19,-24,5,0,0,104);
  const shades=moon?['#fff9e1','#dae6e7','#90a6c0','#29394d']:['#fff1b2','#f9c766','#db883c','#944416'];
  [0,.67,.86,1].forEach((v,i)=>field.addColorStop(v,shades[i]));
  c.beginPath();c.arc(0,0,100,0,full);c.fillStyle=field;c.fill();
  c.save();
  for(let i=0;i<120;i++){
    c.rotate(full/120);
    draw(i%5?'M0 -89V-97':'M0 -87V-99','',moon?'#2c4761':'#663310',i%5?.62:1.6);
  }
  c.restore();
  for(const r of [84,87,99]){
    c.beginPath();c.arc(0,0,r,0,full);c.strokeStyle=r===87?'#fff2b1':line;c.lineWidth=r===84?1.6:.86;c.stroke()
  }
  if(moon){
    // The inner edge of the crescent is a profile, as on a block-printed almanac.
    draw('M27 -79C-3 -65 -5 -45 -4 -31Q-10 -22 -3 -10L10 6Q12 10 1 11L-3 11Q-6 15 1 18Q3 21 -3 23Q3 27 -4 30L-4 35C-1 46 19 68 42 71A83 83 0 0 0 27 -79Z','#102944','#273853',1.2);
    draw('M-54 -24Q-32 -46 -14 -26Q-35 -34 -54 -24Z',line);
    draw('M-48 -13Q-29 -2 -14 -16Q-26 1 -48 -13Z',line);
    draw('M-52 -16L-44 -10M-48 -9L-42 -8M-46 -2L-39 -6M-6 9Q-13 6 -14 11M-16 20Q-10 23 -3 22M-12 31L-6 31');
    for(const [x,y,r]of [[32,-26,11],[57,5,7],[25,29,5],[51,-41,3]]){
      c.save();c.translate(x,y);c.scale(r,r);draw('M0 -1L.24 -.23L1 0L.24 .23L0 1L-.24 .23L-1 0L-.24 -.23Z','#ffe6a4','');c.restore();
    }
    for(let j=0;j<11;j++)draw('M'+(-54+j*1.35)+' 4l-3 8','','#687f96',.75);
  }else{
    // An engraved limb surrounding a gold sphere, visible at page-margin scale.
    for(let i=0;i<48;i++){
      c.rotate(full/48);
      draw('M0 -80L-2 -60L0 -48L2 -60Z',i%2?'#ffeb9c':'#d06f1c','');
    }
    const sun=c.createRadialGradient(-18,-23,2,0,0,69);
    for(const [stop,tint] of [[0,'#fffadc'],[.56,'#ffda62'],[.89,'#ea9129'],[1,'#a34a1b']] as const)sun.addColorStop(stop,tint);
    c.beginPath();c.arc(0,0,63,0,full);c.fillStyle=sun;c.fill();
    c.strokeStyle='#ffe899';c.lineWidth=2;c.stroke();
    for(let j=0;j<20;j++){
      c.beginPath();c.arc(0,0,60-j*1.45,.01+j*.036,1.42-j*.02);
      c.strokeStyle='#ab591476';c.lineWidth=.94;c.stroke();
    }
  }
  c.restore();
}

export function sunWoodcut(c:Ink,x:number,y:number,w:number,h=w) {
  c.save();c.translate(x,y);c.scale(w/200,h/200);
  for(let j=0;j<32;j++){
    c.rotate(full/32);
    const tip=j%2?85:99;
    c.fillStyle='#eda62e';c.strokeStyle='#925521';c.lineWidth=1.5;
    const ray=new Path2D('M-6 -48L0 -'+tip+'L6 -48Z');
    c.fill(ray);c.stroke(ray);c.fillStyle='#fff2b0';
    c.fill(new Path2D('M-5 -48L0 -'+(tip-5)+'V-48Z'));
  }
  paintLuminary(c,0,0,55);c.restore();
}

export function solarSeal(cx:number,cy:number,r:number){
  return `<g transform="translate(${cx} ${cy}) scale(${r/48})" pointer-events="none" aria-hidden="true">
    <g fill="#efad3f" stroke="#855023" stroke-width="1.2">${Array.from({length:24},(_,i)=>'<path transform="rotate('+i*15+')" d="M-4 -23L0 -'+(i%2?40:48)+'L4 -23Z"/>').join('')}</g>
    <circle r="27" fill="#fbc654" stroke="#784317" stroke-width="2"/>
    <circle r="23" fill="none" stroke="#fff2aa" stroke-width="2"/>
    <circle cx="-4" cy="-5" r="15" fill="#ffda75"/></g>`
}

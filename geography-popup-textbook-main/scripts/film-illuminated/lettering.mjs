// A small illuminated running head, scaled down from a 2x transparent plate.
export async function lettering({key,duration,from}){
 if(key==='close'){window.caption=()=>{};return}
 const solar=['gears','open','orbits'].includes(key), id=solar?'open':key;
 const [page,title,gem]={
   open:[3,'行星公转','#176592'],earth:[22,'地球圈层','#a02b21'],air:[31,'大气分层','#347984'],
   breeze:[38,'海陆风','#146a61'],water:[47,'水循环','#166190'],coast:[59,'潮汐涨落','#284f90'],
   river:[70,'河曲与牛轭湖','#1d705a'],eye:[103,'台风眼','#335982'],quake:[107,'地震波','#992d32']
 }[id];
 const serif='"Noto Serif SC", "STZhongsong", "SimSun", serif';
 await document.fonts.load('700 78px '+serif,title+'第页 0123456789');
 const plate=document.createElement('canvas');plate.width=2160;plate.height=812;
 const c=plate.getContext('2d');c.scale(2,2);c.translate(540,225);c.lineCap='round';c.lineJoin='round';
 const gold='#ecc26e',hi='#ffeda6',blue='#0f2136',brown='#54391f';
 const grad=(y1,y2,stops)=>{const p=c.createLinearGradient(0,y1,0,y2);for(const [t,color] of stops)p.addColorStop(t,color);return p};
 const metal=grad(-40,40,[[0,'#e5af58'],[.22,'#fffbd8'],[.51,'#ffedb2'],[.78,'#e5ad54'],[1,'#ffd984']]);
 const shape=(d,fill,stroke,w=1.8)=>{const p=new Path2D(d);if(fill){c.fillStyle=fill;c.fill(p)}if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke(p)}};
 const line=(d,w=2,col=gold)=>shape(d,0,col,w);
 const circ=(x,y,r,fill,stroke,w=1.8)=>{c.beginPath();c.arc(x,y,r,0,2*Math.PI);if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke()}};
 const star=(x,y,r)=>{c.save();c.translate(x,y);c.scale(r,r);shape('M0 -1L.16 -.25 .64 -.65 .27 -.15 1 0 .27 .15 .64 .65 .16 .25 0 1 -.16 .25 -.64 .65 -.27 .15 -1 0 -.27 -.15 -.64 -.65 -.16 -.25Z',hi);c.restore()};
 const leaf=(x,y,rot,s,col)=>{c.save();c.translate(x,y);c.rotate(rot);c.scale(s,s);shape('M0 0C8 -9 11 -9 15 -18 Q19 -15 18 -12 Q25 -14 30 -23 Q34 -18 32 -14 Q41 -13 47 -22 C47 -7 40 -2 31 -3 Q35 0 32 3 Q28 0 20 0 Q23 3 20 6 C13 0 9 0 0 0Z',col,gold,1.85);line('M1 0Q31 -5 43 -16M13 -4L15 -11 M21 -7L27 -5M27 -9L30 -16',1.45,hi);c.restore()};
 const vine=()=>{
   line('M0 0C22 0 30 -29 60 -29C94 -29 96 13 68 13C45 13 51 -15 68 -9C75 -7 73 0 70 1 M18 -6C44 -8 51 35 88 24C109 17 111 -6 130 -4 M79 -22Q95 -4 107 -11',2.55);
   line('M22 0C40 0 40 24 64 32M26 -16C47 -36 60 -36 69 -32',1.2,hi);
   leaf(12,-4,-.49,.86,gem);
   c.save();c.scale(1,-1);leaf(8,-1,.11,.73,'#a8742f');c.restore();
   leaf(83,-17,-.08,.74,'#bc853b');
   c.save();c.scale(1,-1);leaf(74,-25,.6,.67,gem);c.restore();
   circ(70,1,4.8,'#ab2a26',gold,1.6);circ(69,-.6,1.6,hi);
   star(131,-4,11);circ(151,-4,2.65,gold);
 };
 // A chapter-specific engraved device in the lower rule.
 function seal(){
   c.save();c.translate(0,78);
   circ(0,0,24,blue,gold,2.1);circ(0,0,20,0,'#a97a38',1);
   c.scale(.9,.9);
   if(id==='open'){
     circ(0,0,5.7,hi);c.rotate(-.55);c.beginPath();c.ellipse(0,0,19,9,0,0,Math.PI*2);c.lineWidth=1.85;c.strokeStyle=gold;c.stroke();circ(14,-6,3.6,hi);
   }else if(id==='earth'){
     circ(0,0,16,0,gold,2.3);circ(0,0,10,0,hi,1.8);circ(0,0,4,hi);
     shape('M0 0V-18L18 -11 Z',blue);line('M0 -16V0L14 -8',2);
   }else if(id==='air'){
     line('M-15 9Q0 -1 15 9M-17 2Q0 -10 17 2M-14 -7Q0 -16 14 -7',2.5);
   }else if(id==='breeze'){
     line('M-17 -3H3C13 -3 10 -16 2 -13Q-2 -12 -2 -9 M-13 3H11C21 3 19 -10 13 -7 M-6 9H2C10 9 9 18 1 15',2.4);
   }else if(id==='water'){
     shape('M0 -17C-4 -9 -12 -2 -12 5A12 12 0 0 0 12 5C12 -2 4 -9 0 -17Z',gem,gold,2.25);line('M-7 3Q-8 10 -2 11',2.6,hi);
   }else if(id==='coast'){
     line('M-17 0Q-11 -6 -4 -1T10 -1Q15 -4 17 -2 M-14 7Q-10 4 -4 7T12 7',2.3);shape('M-3 -16Q-9 -6 4 -8Q-11 1 -9 -12Z',hi);
   }else if(id==='river'){
     line('M-15 11C8 16 2 0 -5 -2S-9 -15 5 -14Q10 -14 13 -11 ',3);line('M-14 -7C-19 5 -10 8 -5 4',2.2)
   }else if(id==='eye'){
     circ(0,0,3.5,hi);
     for(let i=0;i<2;i++){shape('M-16 12C-1 15 12 -3 0 -6Q-7 -7 -9 3C-14 -13 12 -16 12 -2C12 9 -3 19 -16 12Z',gold);c.rotate(Math.PI)}
   }else{line('M-18 0H-11L-7 -8L-2 14L4 -15L8 5L12 0H18',2.8,hi)}
   c.restore()
 }
 c.textBaseline='alphabetic';c.textAlign='center';c.fillStyle=gold;
 const size=title.length>5?72:79,spacing=title.length>5?9:13;
 c.font='700 '+size+'px '+serif;
 const w=(size+spacing)*title.length-spacing, half=w/2;
 c.save();c.shadowBlur=9;c.shadowOffsetY=4;c.shadowColor='#080912';
 for(let i=0;i<title.length;i++){
   const x=(i-(title.length-1)/2)*(size+spacing);
   
   c.lineWidth=3.5;c.strokeStyle='#50341e';c.strokeText(title[i],x,29+2);
   c.lineWidth=1.6;c.strokeStyle='#fff3bb';c.strokeText(title[i],x,29-.6);
   c.fillStyle=metal;c.fillText(title[i],x,29);
 }
 c.restore();
 const label='第 '+page+' 页';
 c.font='600 34px '+serif;c.letterSpacing='3px';
 c.fillStyle='#ffdd96';c.fillText(label,0,-65);const numWidth=c.measureText(label).width/2;
 c.letterSpacing='0px';
 for(const sign of [1,-1]){
    c.save();c.scale(sign,1);
    const end=Math.max(half+15,160);
    c.save();c.translate(half+26,0);vine();c.restore();
    c.save();c.translate(numWidth+25,-78);star(0,0,9);shape('M17 0Q61 -1 120 -2Q74 2 17 1Z',gold);c.restore();
    c.save();c.translate(0,78);
    shape('M27 -1L'+(end+40)+' 0L27 1.6Z',gold);
    line('M29 4C56 11 94 4 115 4',1.25,'#c79953');
    shape('M'+(end+36)+' 0l11 -4 7 4 -7 4Z',gold);
    c.restore();c.restore();
 }
 seal();
 const smooth=x=>(x=Math.max(0,Math.min(1,x)),x*x*(3-2*x));
 window.caption=t=>{
   const a=solar?t+from:t,show=solar?1.89:.61,end=solar?6.5:duration;
   const fade=smooth((a-show)/.37)*smooth((end-a)/.33);if(!fade)return;
   const r=g.canvas.width/1080;
   g.save();g.scale(r,r);g.globalAlpha=fade;
   const bg=g.createLinearGradient(0,0,0,525);
   for(const [p,v] of [[0,.93],[.22,.91],[.45,.845],[.57,.715],[.74,.29],[.92,.051],[1,0]]){
      bg.addColorStop(p,'rgba(6,17,32,'+v+')')
   }
   g.fillStyle=bg;g.fillRect(0,0,1080,530);
   g.shadowBlur=r*7;g.shadowColor='#080c13';g.shadowOffsetY=2*r;
   g.drawImage(plate,0,6*(1-fade),1080,406);
   g.restore()
 };
}


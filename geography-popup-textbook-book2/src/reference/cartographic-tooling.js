/* Positive masks are passed to the binding shader twice, as leaf gold and as tooling relief. */
const tau=Math.PI*2;
export const sewingStations=[.082,.255,.593,.755,.915];
function guild(c){
  const stroke=(d,w=.45)=>{c.lineWidth=w;c.stroke(new Path2D(d))};
  const fill=d=>c.fill(new Path2D(d));
  const ring=(r,w=.46)=>{c.beginPath();c.arc(0,0,r,0,tau);c.lineWidth=w;c.stroke()};
  const at=(x,y,s,a,fn)=>{c.save();c.translate(x,y);c.rotate(a);c.scale(s,s);fn();c.restore()};
  function star(x,y,r){
    at(x,y,r,0,()=>fill('M0 -1.25L.18 -.36 .62 -.62 .36 -.18 1 0 .36 .18 .62 .62 .18 .36 0 1.25 -.18 .36 -.62 .62 -.36 .18 -1 0 -.36 -.18 -.62 -.62 -.18 -.36Z'));
  }
  function scroll(){
    stroke('M0 0Q7 -11 14 -2C21 7 25 -2 23 -6S13 -8 15 -4Q16 -2 19 -3M24 0C20 11 10 6 13 3Q14 2 16 3',.67);
    fill('M1 0Q6 -1 8 -4Q9 -2 11 -2Q7 0 6 3L6 1Q2 2 1 0M5 -7Q8 -12 13 -10L11 -9L15 -9Q10 -5 5 -7');
    star(6,6,1.7);
  }
  function compass(r){
    at(0,0,r/12,0,()=>{
      ring(12,.53);ring(10,.3);ring(4,.37);
      for(let i=0;i<8;i++)at(0,0,i%2?.58:1,i*tau/8,()=>{
        fill('M0 -11L-2 -2L0 0Z');stroke('M0 -11L2 -2L0 0',.33);
      });
    });
  }
  c.lineJoin='round';c.lineCap='round';
  return {stroke,fill,ring,at,star,scroll,compass};
}

export function stampCartographicBoard(c,w,h,foil,back=false){
  c.save();
  const {stroke,ring,at,star,scroll,compass}=guild(c);
  const mid=w/2;
  for(const [x,y,sx,sy] of [[13,13,1,1],[w-13,13,-1,1],[13,h-13,1,-1],[w-13,h-13,-1,-1]]){
    c.save();c.translate(x,y);c.scale(sx,sy);
    if(foil){
      stroke('M0 22V0H22 M1 19V1H19',.39);
      stroke('M0 19Q12 19 12 12Q19 12 19 0 M0 21Q13 21 14 14Q21 13 21 0',.58);
      star(6.5,6.5,4.25);
      // Keep the leaves inside the double rules, with clear gaps at the mitres.
      for(const j of [0,1])at(25+j*21,9,.74,0,scroll);
      at(9,32.4,1,0,()=>{ring(4.65);star(0,0,3.2)});
      for(const j of [0,1,2])at(8,41+j*23,.85,Math.PI/2,scroll);
    } else {
      stroke('M0 24Q15 24 16 16Q24 15 24 0 M3 28V27Q19 25 20 20Q26 20 27 3H28',.78);
    }
    c.restore();
  }
  if(foil){
    c.lineWidth=.51;c.strokeRect(8,8,w-16,h-16);
    for(const x of [22,w-22])at(x,h/2,1,0,()=>{ring(6,.34);star(0,0,4.1)});
    at(mid,22,1,0,()=>{star(0,0,6.5);ring(8,.35)});
    if(!back){
      at(mid,h-24,1,0,()=>compass(10.2));
      at(mid,0,1,0,()=>{
        for(const sign of [-1,1]){
          c.save();c.scale(sign,1);
          stroke('M36 49Q53 51 53 38Q60 38 63 33 M39 55Q58 55 58 44Q62 44 65 41',.48);
          star(45,62,3.75);star(53,67,1.53);
          c.restore();
        }
        stroke('M-54 209V106Q-54 95 -43 95H-24Q-11 95 0 87Q11 95 24 95H43Q54 95 54 106V209',.61);
        for(const x of [-59,59])for(const y of [114,155,196])star(x,y,2.2);
        stroke('M-54 209 Q-54 216 -47 216 H-22 Q-8 216 0 221 Q8 216 22 216 H47 Q54 216 54 209',.61);
      });
    }else{
      at(mid,h/2,1,0,()=>{
        compass(40);ring(44);ring(52,.7);
        for(let j=0;j<48;j++)at(0,0,1,j*tau/48,()=>star(0,-48,j%3?1.3:3.2));
        for(const s of [-1,1])at(0,0,1,s===1?0:Math.PI,()=>{
          stroke('M-42 -41Q-20 -41 0 -78Q20 -41 42 -41 M0 -56V-68');
          star(0,-85,4.6);
        });
      });
    }
  }else{
    c.lineWidth=.89;c.strokeRect(6.8,6.8,w-13.6,h-13.6);
    for(const x of [32,w-32])stroke('M'+x+' 51v151',.6);
  }
  c.restore();
}
export function stampSpine(c,w,h,foil,volume=1){
  c.save();c.translate(w/2,0);
  const {star,at,compass,stroke,ring,fill}=guild(c);
  for(const station of sewingStations)at(0,h*station,1,0,()=>{
    if(foil)stroke('M-12 -4.15H12M-12 4.15H12M-12 -5.4H12M-12 5.4H12',.58);
    else stroke('M-13 -3.25H13 M-13 3.25H13',1);
  });
  if(foil){
    // A celestial device at the head, compass in the middle, volume at the foot.
    at(0,h*.168,1,0,()=>{
      if(volume===1){
        ring(3.7,.58);star(0,0,2.5);
        for(let j=0;j<16;j++)at(0,0,1,tau*j/16,()=>fill(j%2?'M-.48 4.5L0 6.1 .48 4.5Z':'M-.74 4.5L0 8 .74 4.5Z'));
      }else{
        fill('M-4 -5.5A6.8 6.8 0 1 1 -4 5.5 Q7 0 -4 -5.5Z');
        star(-3.8,-1.9,2.3);star(-1.6,2.4,1.4);
      }
    });
    at(0,h*.674,1,0,()=>{
      compass(5.35);
      for(let i=0;i<12;i++)at(0,0,1,i*tau/12,()=>{
        stroke('M-2 7Q-2 8.3 0 9Q2 8.3 2 7 M0 6.1V7.3',.32);
        if(i%3===0)fill('M0 8L.53 9L0 10L-.53 9Z');
      });
    });
    at(0,h*.835,1,Math.PI/2,()=>{
      stroke('M-10 0Q-6 -1 -5 -6.5H5Q6 -1 10 0Q6 1 5 6.5H-5Q-6 1 -10 0Z',.54);
      for(const x of volume===1?[0]:[-2,2])at(x,0,1,0,()=>fill('M-1.6 -4.2H1.6V-3.7Q.55 -3.7 .55 -3V3Q.55 3.7 1.6 3.7V4.2H-1.6V3.7Q-.55 3.7 -.55 3V-3Q-.55 -3.7 -1.6 -3.7Z'));
    });
    at(0,h*.424,1,0,()=>{
      for(const sign of [-1,1]){
        at(0,0,1,sign===1?0:Math.PI,()=>{
          stroke('M-6.7 -29V29 Q-6.5 33 -3.1 33 M-8 -27V27',.42);
          star(0,33.5,1.98);
        });
      }
    });
  }
  c.restore();
}


export const edits=[["open","solar",0,4],["gears","solar",4,5],["orbits","solar",5,6.5],["earth","earth",6.5,10.5],["air","atmosphere",10.5,14],["breeze","breeze",14,18],["water","water",18,21.5],["coast","tides",21.5,25],["river","river",25,29],["eye","typhoon",29,32.5],["quake","earthquake",32.5,36.5],["close","earthquake",36.5,39.5]];
export async function install({key,duration}){
 const clamp=t=>Math.max(0,Math.min(1,t)), smooth=t=>(t=clamp(t),t*t*(3-2*t)),mix=(x,y,k)=>x+(y-x)*k;
 const lerp=(a,b,k)=>a.map((v,i)=>mix(v,b[i],k));
 // Monotonic cubic interpolation. Ease the camera through the middle marks.
 function curve(t,keys){
  if(t<=keys[0][0])return keys[0].slice(1);
  const idx=keys.findIndex(k=>k[0]>t);if(idx<0)return keys.at(-1).slice(1);
  const a=keys[idx-1],b=keys[idx],c=keys[idx-2],d=keys[idx+1],h=b[0]-a[0],k=(t-a[0])/h;
  return a.slice(1).map((x,n)=>{
   const i=n+1,vel=(p,q)=>(q[i]-p[i])/(q[0]-p[0]),s=vel(a,b),slope=(v,w)=>v*w>0?2*v*w/(v+w):0;
   const da=c?slope(vel(c,a),s):s,db=d?slope(s,vel(b,d)):s;
   return mix(x,b[i],smooth(k))+h*k*(1-k)*((1-k)*da-k*db);
  })
 }
 const m=b.museum,home=b.museumSeatOrigin.clone(),normal=b.museumSeatNormal.clone(),units=m.unitsPerMetre;
 const above=m.group.userData.paperTopMetres*units;
 m.group.position.copy(home);m.group.scale.setScalar(units);
 const V=()=>home.clone().set(0,0,0);
 const cover=[106,12,0,277,65,-13,24,0,1.08];

 // [previous spread, printed page, topic, centre of the source figure, height of the model]
 const notes={
   open:[0,3,'行星公转',78,38,36],
   earth:[4,22,'地球圈层',-67,-62,35],
   air:[14,31,'大气分层',80,0,40],
   breeze:[18,38,'海陆风',-110,1,36],
   water:[22,47,'水循环',94,43,30],
   coast:[26,59,'潮汐涨落',89,39,25],
   river:[32,70,'河曲与牛轭湖',-92,69,23],
   eye:[38,103,'台风眼',91,-50,29],
   quake:[54,107,'地震波',91,-43,30],
   close:[56,107,'',90,-44,28]
 };
 const info=notes[key], dest=b.book.position;
 const [prev,page,title,x,z,y]=info||[4,3,'',79,38,37];
 const next=dest-prev, isLeaf=info&&key!=='open'&&key!=='close';
 if(info){
  if(dest!==Math.ceil((page+5)/2))throw Error('Page mismatch '+dest);
  const ids=[];
  for(let k=prev||1;k<=dest;k++)ids.push(k);
  if(key==='close'){
    ids.push(1,2,3,4,5,6,53,54,55);
    for(let p=13;p<=104;p++){
      const img=new Image();img.src='/textbook/thumb-'+String(p).padStart(3,'0')+'.webp';
      await img.decode();b.images.set(p,img);b.book.invalidatePage(Math.ceil(p/2),p%2?'left':'right');
    }
  }
  await Promise.all(ids.flatMap(k=>[2*k-1,2*k]).filter(p=>p>=2).map(pdf=>b.load(pdf)));
  for(const j of ids)for(const side of ['left','right'])b.book.invalidatePage(j,side);
  b.book.setPosition(prev);
  b.desk.setExhibitOpen(false,false);b.desk.setExhibitOpen=()=>{};
  b.bookCraft.setExhibitOpen(false);b.bookCraft.setExhibitOpen=()=>{};
  await document.fonts.load('600 55px "SimSun"',title+'第页');
 }
 const turn=async(to,d)=>{b.book.goTo(to,{duration:d});await Promise.resolve();await Promise.resolve()};
 let flip=false;
 const flipDuration=Math.min(1.6,.52+Math.max(0,next-1)*.085);
 window.take=async(t,dt,snap,alpha)=>{
  const u=clamp(t/duration),s=(a,c)=>smooth((t-a)/(c-a)),track=keys=>curve(t,keys);
  let cam,phase=0,choice=0,reveal=1;
  if(isLeaf){
    if(!flip&&!snap&&t>0){flip=true;await turn(dest,.52)}
    if(t<.72)dt*=flipDuration/.625;
    const side=home.x<0?-1:1;
    reveal=clamp((t-.83)/.93);
    const view=({earth:[45,17,-4,276,61,-6],air:[-79,16,-6,222,58,20],breeze:[91,14,5,229,48,-19],water:[-52,21,15,245,73,10],coast:[83,16,27,231,46,-11],river:[86,19,14,270,71,-16],eye:[-56,22,52,206,57,19],quake:[83,27,-27,235,63,-8]})[key];
    const tx=x*.46+home.x*.54, tz=z*.45+home.z*.55;
    const paper=track([[0,...view,14,0,1.02],
       [.31,view[0]*.27,32,view[2]*.48,323,view[4]*.71+9,view[5]*.6,18,0,1.02],
       [.69,tx*.88,13,tz*.89,231,69,side*6,17,0,1.025],
       [.94,tx,8,tz,204,74,side*5,16,0,1.025],
       [1.29,tx*.24+home.x*.76,13,tz*.26+home.z*.74,187,71,side*3,12,0,1.04],
       [1.68,home.x,y-3,home.z,159,51,side*6,26,-1,1.06],
       [1.94,home.x,y,home.z,144,44,side*7,29,-2,1.07]]);
    cam=paper;
  }
  const sceneCam=keys=>{const camera=track(keys);cam=lerp(cam,camera,s(1.32,1.965))};
  switch(key){
  case 'open':
    if(!flip&&t>=.53){flip=true;await turn(4,.92)}
    reveal=clamp((t-1.95)/1.29);
    cam=track([[0,...cover],[.56,103,14,-13,238,65,-6,25,0,1.11],[1.06,52,31,-3,306,56,6,17,0,1.05],
      [1.57,82,10,18,219,71,7,20,0,1.04],[1.98,84,8,25,185,77,4,18,0,1.025],
      [2.36,91,10,14,174,76,2,14,0,1.025],[2.66,96,16,3,167,69,-2,12,0,1.035],
      [3.08,96,33,-3,165,50,-7,29,-4,1.05],[3.56,96,35,-4,144,38,2,39,-7,1.06],[4,96,40,-6,109,26,15,42,-7,1.02]]);
    phase=.028+.06*s(2.49,4.32);break;
  case 'gears':
    cam=lerp([100,30,-8,49,12,-30,31,-6,1.11],[101,31,-6,36,8,-9,35,-6,1.07],u);
    phase=.082+.024*u;break;
  case 'orbits':
    cam=track([[0,94,53,-10,54,30,-12,48,-5,.98],[.71,94,56,-10,66,39,1,46,-7,.99],[1.5,96,40,-5,155,55,13,35,-6,1.04]]);
    phase=.106+.066*u;break;
  case 'earth':
    phase=.04+.85*s(1.4,3.88);choice=t<1.94?0:t<3.1?1:2;
    sceneCam([[1.44,-108,35,-9,148,39,-15,26,-6,1.05],[1.97,-108,37,-11,107,24,-8,33,-8,1.1],[2.45,-95,36,-12,108,22,9,34,-8,1.12],[2.89,-102,36,-11,94,24,18,34,-8,1.13],[3.44,-114,37,-12,73,26,26,36,-8,1.14],[4,-115,36,-12,62,21,36,41,-6,1.13]]);
    break;
  case 'air':
    phase=.04+.83*s(1.38,3.47);
    sceneCam([[1.28,90,42,-14,138,31,19,33,-4,1.06],[1.79,95,40,-12,122,22,9,32,-5,1.06],[2.6,100,48,-13,91,20,0,31,-5,1.05],[3.5,104,56,-12,94,19,-13,33,-3,1.05]]);break;
  case 'breeze':
    phase=.43+.56*s(1.53,3.78);window.twilight=s(2.52,3.57);
    sceneCam([[1.34,-92,33,-18,131,25,-18,33,-3,1.06],[1.9,-96,36,-20,93,20,-10,32,-4,1.06],[2.62,-98,34,-18,83,20,1,30,-4,1.05],[3.45,-100,36,-20,83,21,12,36,-2,1.08],[4,-93,38,-18,91,24,19,35,-3,1.08]]);break;
  case 'water':
    phase=.04+.87*s(1.25,3.55);
    sceneCam([[1.27,100,33,-14,149,31,16,37,-4,1.04],[1.98,104,33,-15,100,21,10,27,-2,1.05],[2.6,88,34,-14,73,21,1,27,-3,1.1],[3.5,99,32,-15,93,27,-17,34,-4,1.09]]);break;
  case 'coast':
    phase=.375+.25*s(1.92,3.46);
    sceneCam([[1.4,104,23,-22,157,39,29,32,-4,1.01],[1.98,93,23,-23,91,39,18,35,-3,1.05],[2.76,80,24,-26,53,51,2,38,-1,1.05],[3.5,83,24,-25,65,64,-15,32,-1,1.05]]);break;
  case 'river':
    phase=.014+.978*s(1.42,3.86);
    sceneCam([[1.24,-90,12,30,161,62,-14,24,-1,1.04],[1.79,-90,15,21,146,62,-11,26,-1,1.07],[2.54,-79,22,-10,90,58,-4,39,-2,1.09],[3.37,-79,22,-15,73,71,5,42,-2,1.11],[4,-78,23,-16,66,82,11,41,-2,1.09]]);break;
  case 'eye':
    phase=.07+.91*s(1.22,3.48);
    sceneCam([[1.28,106,28,-19,124,78,8,25,-2,.87],[1.92,109,34,-19,68,75,4,28,-3,.88],[2.83,110,32,-19,72,32,-16,29,-2,.95],[3.5,109,33,-19,53,21,-11,31,-1,1.0]]);break;
  case 'quake':
    choice=1;phase=.015+.87*s(1.32,4.04);
    sceneCam([[1.22,101,28,-13,149,38,-12,26,-1,1.04],[1.81,81,30,-15,86,54,-6,33,-1,1.08],[2.55,83,30,-14,86,48,10,31,-1,1.11],[3.36,96,31,-15,113,32,14,29,-2,1.07],[4,101,27,-15,151,45,7,32,-2,1.04]]);break;
  case 'close':
    if(!flip&&t>.76){flip=true;await turn(0,.61)}
    if(t>.76&&t<2.22)dt*=1.91;
    reveal=1-clamp((t-.012)/.744);
    choice=1;phase=.885+.105*u;
    cam=track([[0,101,27,-15,151,45,7,32,-2,1.04],[.71,94,9,-22,213,74,4,25,0,1.03],[1.14,14,21,4,327,54,-3,16,0,1.06],[1.63,32,23,-2,326,51,-9,20,0,1.06],[2.01,97,16,0,302,58,-16,22,0,1.06],[2.6,106,12,0,262,65,-12,24,0,1.08],[3,...cover]]);break;
  }
  impression(cam,phase,choice,dt,snap,alpha,reveal,home.x>0?1:-1);
 };
}


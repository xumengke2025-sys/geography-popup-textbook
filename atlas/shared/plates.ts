import {paper,vignette,divisions,type Art} from './atelier';
type Kind='stars'|'strata'|'wind'|'swell'|'ridge'|'sprout'|'survey'|'city'|'channel'|'trade'|'harvest';
type Plate={kind:Kind;id:string;left:Art;right:Art;ink:string;seed:number};
const index:Record<string,Plate>={};
function series(kind:Kind,ink:string,lines:string){
  for(const line of lines.trim().split('\n')){
    const [id,left,right]=line.trim().split(' ');
    if(index[id])throw Error('重复图案 '+id);
    const seed=Array.from(id).reduce((n,s)=>(31*n+s.charCodeAt(0))%10007,7);
    index[id]={kind,id,left:left as Art,right:right as Art,ink,seed};
  }
}
series('stars','#153659',`
cosmic-scale sol luna
solar sol rose
habitable luna wood
solar-distribution sol peak
sun sol hall
solar-activity sol wind
mars-base rose sol
remote luna peak
gnss rose luna`);
series('strata','#6c3724',`
history peak wood
geo-time wood peak
seismic-waves peak rose
earth rose peak
earthquake peak town
slide peak wood
disaster-chain peak town
soil-composition rice wood
soil-texture mill rice
soil-factors peak willow`);
series('wind','#244764',`
air-composition wind wood
atmosphere luna wind
heating sol wind
greenhouse sol luna
thermal wind sol
breeze wind sail
pressure-wind wind rose
wind-forces rose wind
haze town wind
aeolian wind peak
typhoon wind sail
cold-wave peak wind
greenhouse-heat sol wood`);
series('swell','#195064',`
water peak sail
water-renewal willow peak
temperature sol sail
salinity sail sol
density peak sail
waves wind sail
tides luna port
currents rose sail
desalination peak egret
coastal-landform peak port
bay egret sail
maritime rose sail`);
series('ridge','#6a4930',`
karst peak egret
karst-cave peak mill
river-valley peak willow
delta willow sail
slope peak rose
terrain-observation rose peak
karst-livelihood peak wood
altitude-share town peak
oasis wood peak
hill-fields rice peak
frozen-road peak sol
bridge-tunnel peak rose
turpan peak rose`);
series('sprout','#305442',`
external-spheres sol wood
forest wood willow
vegetation wood peak
soil wood rice
soil-care rice mill
drought sol rice
parks willow town
renewal wood rice
land-feedback rice peak
sustainability-gears wood hall
land-screen rose willow`);
series('survey','#283f53',`
mitigation peak hall
gis rose town
quake-response-system peak rose
warehouse hall rose
hu-line peak rose
migration-origin town rose
service-hexagon rose hall
industrial-locater rose port
market-threshold hall rose
rail-speed rose town
emission-scale town wood`);
series('city','#773832',`
city-rain-system town willow
urban-waterlogging hall willow
net-migration town hall
population-change hall town
migration-balance town rose
mixed-use hall town
land-rent-dial hall wood
urban-share town rice
urban-rate town wood
suburbs town willow
urban-weight hall town
commute-peak town hall
dispatch rose hall
housing town wood
terminal hall rose
transfer hall town
transport-hub town rose
queue hall town
bus-lane town wood`);
series('channel','#145551',`
basin-system peak mill
river willow egret
flood willow town
terrace-water wood hani
village-stream willow mill
intake mill willow
canal-shift sail mill
self-cleaning willow egret
waterway port sail`);
series('trade','#613827',`
local-work town mill
cold-chain peak hall
flowers wood hall
factory-load mill hall
power-price mill port
cluster hall mill
steel-port port sail
delivery hall town
shops town hall
port-links port rose
farm-road rice town
reuse hall wood
exchange town hall
packaging rice hall`);
series('harvest','#585629',`
resource-staves mill rice
per-capita rice town
rain-calendar sol rice
rice-water rice egret
food-life rice mill`);
export const plates:Readonly<Record<string,Plate>>=index;

/** Fine hatching and the marginal object belong on the instrument, never on the facsimile. */
export function engrave(c:CanvasRenderingContext2D,w:number,h:number,id:string,dark=false,showArt=true){
  const p=index[id];if(!p)return;
  c.save();paper(c,w,h,p.seed);
  if(dark){c.fillStyle=p.ink;c.fillRect(0,0,w,h)}
  const colour=dark?'#f9d990':p.ink;
  c.strokeStyle=c.fillStyle=colour;c.lineWidth=h*.0023;
  const seed=p.seed,tau=2*Math.PI;
  c.globalAlpha=dark?.49:.43;
  c.save();c.scale(w/150,h/100);c.lineWidth=.21;
  if(p.kind==='stars'||p.kind==='survey'){
    const x=p.kind==='survey'?104:75,y=48;
    for(let i=0;i<8;i++){
      c.beginPath();c.arc(x,y,7+i*5,0,tau);c.stroke();
    }
    divisions(c,x,y,43,120,3,colour);
    for(let i=0;i<24;i++){
      const a=i*tau/24+.005*seed;
      c.beginPath();c.moveTo(x,y);c.lineTo(x+110*Math.cos(a),y+110*Math.sin(a));c.stroke();
    }
  }else if(p.kind==='trade'||p.kind==='city'){
    for(let i=0;i<20;i++){
      const x=i*11-42;c.beginPath();c.moveTo(x+seed%8,0);c.lineTo(x+29,57);c.lineTo(x+50,100);c.stroke();
      for(let j=1;j<9;j++)c.strokeRect(x+5*j+1,11*j-4,7,6);
    }
  }else if(p.kind==='ridge'||p.kind==='sprout'){
    for(let j=0;j<22;j++){
      c.beginPath();
      for(let i=0;i<=120;i++){
        const a=tau*i/120,r=4+j*3.3+4*Math.sin(a*3+j*.2+seed)+2*Math.sin(a*7);
        c.lineTo(48+1.32*r*Math.cos(a),52+r*Math.sin(a));
      }
      c.stroke();
    }
  }else{
    for(let j=-2;j<27;j++){
      c.beginPath();
      for(let i=0;i<=160;i++){
        const y=4*j+Math.sin(i*.11+seed+j*.17)*(p.kind==='swell'?1.1:4.1)+1.7*Math.cos(.24*i);
        c.lineTo(i,y);
      }
      c.stroke();
    }
    if(p.kind==='channel'){
      c.lineWidth=3;c.beginPath();c.moveTo(0,65);c.bezierCurveTo(59,82,60,-28,90,50);c.quadraticCurveTo(105,92,150,73);c.stroke();
    }
  }
  c.restore();c.globalAlpha=1;
  const b=Math.min(h,w);
  c.strokeStyle=colour;
  for(const v of [.017,.031]){c.lineWidth=b*(v===.017?.006:.002);c.strokeRect(v*b,v*b,w-2*v*b,h-2*v*b)}
  if(!showArt){c.restore();return}
  const d=Math.min(w*.19,b*.38);
  vignette(c,p.left,.046*b+d*.5,.075*b+d*.42,d,d*.84);
  vignette(c,p.right,w-.05*b-d*.5,h-.075*b-d*.42,d,d*.84,p.right==='wind');
  c.restore();
}

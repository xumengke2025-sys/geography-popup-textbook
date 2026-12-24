import {scene,browser,save} from './lens.mjs';
import {lettering} from './lettering.mjs';
const jacket=lettering.toString().replace("[3,'行星公转'","[3,'地球现场'").replace("'第 '+page+' 页'","'地理 · 必修一'").replace('700 78px','700 78px').replace('title.length>5?72:79','title.length>5?72:96').replace('c.translate(540,225)','c.translate(540,237)').replace('c.translate(0,78)','c.translate(0,92)').replace('const numWidth','const numWidth').replace('fillText(label,0,-65)','fillText(label,0,-76)').replace('numWidth+25,-78','numWidth+25,-88');
try{
 const p=await scene('solar','master');
 await p.evaluate('('+jacket+')({key:"open",duration:4,from:0})');
 const poses=[
  [96,36,-5,164,49,-9,31,-5,1.06],
  [96,36,-6,154,40,-2,33,-5,1.065],
  [96,37,-6,174,55,8,32,-5,1.065],
  [96,35,-2,173,38,11,32,-5,1.065]
 ];
 for (const [i,cam] of poses.entries()){
  const jpg=await p.evaluate(cam=>{
    b.desk.setExhibitOpen(false,false);b.desk.setExhibitOpen=()=>{};
    b.bookCraft.setExhibitOpen(false);b.bookCraft.setExhibitOpen=()=>{};
    shot(cam,.069,0,.02,true,0);
    for(let n=0;n<=5;n++)shot(cam,.069,0,.02,false,n==5?1:0);
    caption(3);
    return jpeg()
  },cam);
  console.log(save(jpg,'poster/v'+i))
 }
}finally{await browser.close()}

import { TITLE, pageUrl, pdfAt, printedPage, spreadAt, spreadPageLabel } from './textbook-catalog';
import { mountLeaf } from './textbook-leaf';

// The case and side views are photographs of the real binding. The open
// spreads use the live page painter, including the original plates and type.
export function createBindingViewer(openSpread:(spread:number)=>void){
  const sample=spreadAt((TITLE.endsWith('一')?3:41)+5);
  const views=[
    {name:'封面与封底',asset:'case.jpg',alt:TITLE+'的封底、书脊和封面',spread:0},
    {name:'书脊',asset:'spine.jpg',alt:TITLE+'的金印书名与五道凸脊',spread:0},
    {name:'扉页',asset:'',alt:'',spread:1},
    {name:'内页',asset:'',alt:'',spread:sample},
  ];
  const dialog=document.createElement('dialog');
  dialog.id='binding-viewer';
  dialog.setAttribute('aria-label',TITLE+'装帧细览');
  dialog.innerHTML=`
    <header><strong>${TITLE}</strong>
      <div role="group" aria-label="装帧视角">${views.map(v=>'<button>'+v.name+'</button>').join('')}</div>
      <button class="binding-dismiss" aria-label="关闭装帧细览">×</button>
    </header>
    <div class="binding-window" tabindex="0" role="region" aria-label="装帧图"></div>
    <footer><button class="binding-scale">放大</button>
      <button class="binding-read"></button></footer>`;
  document.body.append(dialog);
  const frame=dialog.querySelector<HTMLElement>('.binding-window')!;
  const tabs=[...dialog.querySelectorAll<HTMLButtonElement>('[role=group] button')];
  const scale=dialog.querySelector<HTMLButtonElement>('.binding-scale')!;
  const read=dialog.querySelector<HTMLButtonElement>('.binding-read')!;
  let current=views[0];
  function magnify(zoom:boolean,x=.5,y=.5){
    frame.classList.toggle('magnified',zoom);
    scale.textContent=zoom?'还原':'放大';
    scale.setAttribute('aria-pressed',String(zoom));
    const plate=frame.firstElementChild!;
    frame.scrollTo(zoom?x*plate.clientWidth-frame.clientWidth/2:0,zoom?y*plate.clientHeight-frame.clientHeight/2:0);
  }
  function setView(i:number){
    current=views[i];
    tabs.forEach((button,j)=>button.setAttribute('aria-pressed',String(i===j)));
    read.textContent=current.spread===sample?'翻到 '+spreadPageLabel(sample)+' 页 →':'翻到扉页 →';
    const plate=document.createElement('div');
    plate.className='binding-plate';
    if(current.asset){
      const img=new Image();
      img.alt=current.alt;
      img.src=import.meta.env.BASE_URL+'textbook/museum/'+current.asset;
      plate.style.setProperty('--ratio',String(i===0?1440/940:1392/383));
      plate.append(img);
    }else{
      plate.style.setProperty('--ratio',String(380/250));
      for(const side of ['left','right'] as const){
        const pdf=pdfAt(current.spread,side);
        const leaf=document.createElement('div');
        leaf.className='binding-page';
        if(pdf){
          const img=new Image();
          img.alt='教材原页 '+printedPage(pdf);img.src=pageUrl(pdf);
          leaf.append(img);
        }else{
          leaf.dataset.liner=side;
          leaf.setAttribute('role','img');leaf.setAttribute('aria-label','藏书页');
        }
        mountLeaf(leaf,pdf??0);plate.append(leaf);
      }
    }
    frame.replaceChildren(plate);magnify(false);
  }
  frame.addEventListener('click',event=>{
    const r=frame.firstElementChild!.getBoundingClientRect();
    if(event.clientX>=r.left&&event.clientX<r.right&&event.clientY>=r.top&&event.clientY<r.bottom)
      magnify(!frame.classList.contains('magnified'),(event.clientX-r.left)/r.width,(event.clientY-r.top)/r.height);
  });
  scale.onclick=()=>magnify(!frame.classList.contains('magnified'));
  tabs.forEach((button,i)=>button.onclick=()=>setView(i));
  dialog.querySelector<HTMLButtonElement>('.binding-dismiss')!.onclick=()=>dialog.close();
  dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close()});
  dialog.addEventListener('close',()=>frame.replaceChildren());
  read.onclick=()=>{dialog.close();openSpread(current.spread||1)};
  return {dialog,show(i=0){setView(i);dialog.showModal();tabs[i].focus()}};
}


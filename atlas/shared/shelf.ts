/** Active only when served from the two-volume edition. Standalone previews
 * retain their own origin, localStorage keys and navigation. */
export function mountShelf(header:HTMLElement){
  if(!/\/vol-[12]\/(?:index\.html)?$/.test(location.pathname))return;
  const title=header.querySelector<HTMLElement>('.desk-title')!;
  const link=document.createElement('a');
  link.href='../';link.className='return-to-shelf';
  link.textContent='‹ 换册';link.setAttribute('aria-label','返回双册书桌，换册或搜索');
  link.style.cssText='pointer-events:auto;color:inherit;text-decoration:none;font-size:14px;padding:7px 9px;line-height:1.4;white-space:nowrap;border:1px solid #d6b97788;border-radius:3px;background:#172623bd';
  title.querySelector('svg')?.replaceWith(link);
}

import {el} from './dom.js';

export function createScrollbar({id,controls,label='Terminal scroll'}={}){
  const scrollbar=el('div','terminal-scrollbar'),scrollThumb=el('span','terminal-thumb');
  if(id){scrollbar.id=id;scrollThumb.id=id.replace(/scrollbar$/,'thumb');}
  scrollbar.setAttribute('role','scrollbar');scrollbar.setAttribute('aria-label',label);
  if(controls)scrollbar.setAttribute('aria-controls',controls);
  for(const [name,value] of Object.entries({'aria-orientation':'vertical','aria-valuemin':'0','aria-valuemax':'100','aria-valuenow':'0'}))scrollbar.setAttribute(name,value);
  scrollbar.hidden=true;scrollbar.tabIndex=-1;scrollbar.append(scrollThumb);
  return {scrollbar,scrollThumb};
}

// One controller for shell, native display content and same-origin iframes.
export function attachScrollbar({scrollbar,scrollThumb,onSync=()=>{}}){
  let root=null,unbind=()=>{},dragOffset=null;
  function syncScroll(){
    const maximum=root?.clientHeight>0?Math.max(0,root.scrollHeight-root.clientHeight):0;
    scrollbar.hidden=!maximum;scrollbar.tabIndex=maximum?0:-1;
    if(maximum){
      const height=scrollbar.clientHeight,size=Math.min(height,Math.max(10,height*root.clientHeight/root.scrollHeight));
      scrollThumb.style.height=size+'px';scrollThumb.style.top=(height-size)*Math.max(0,Math.min(1,root.scrollTop/maximum))+'px';
      scrollbar.setAttribute('aria-valuenow',String(Math.round(100*root.scrollTop/maximum)));
    }
    onSync(root);
  }
  function bind(next,{eventTarget=next,observe=[],resizeTarget=null}={}){
    unbind();root=next;dragOffset=null;unbind=()=>{};
    if(root){
      eventTarget?.addEventListener('scroll',syncScroll,{passive:true});
      resizeTarget?.addEventListener('resize',syncScroll);
      const observer=typeof ResizeObserver==='undefined'?null:new ResizeObserver(syncScroll);
      for(const node of new Set([root,...observe].filter(Boolean)))observer?.observe(node);
      unbind=()=>{observer?.disconnect();eventTarget?.removeEventListener('scroll',syncScroll);resizeTarget?.removeEventListener('resize',syncScroll);};
    }
    syncScroll();
  }
  function dragScroll(y){
    if(!root)return;
    const track=scrollbar.getBoundingClientRect(),thumb=scrollThumb.getBoundingClientRect(),travel=track.height-thumb.height;
    if(travel>0){root.scrollTop=Math.max(0,Math.min(1,(y-track.top-dragOffset)/travel))*(root.scrollHeight-root.clientHeight);syncScroll();}
  }
  const listeners=new AbortController(),signal=listeners.signal;
  scrollbar.addEventListener('pointerdown',event=>{
    if(!root)return;const thumb=scrollThumb.getBoundingClientRect();
    dragOffset=event.target===scrollThumb?event.clientY-thumb.top:thumb.height/2;
    scrollbar.setPointerCapture(event.pointerId);dragScroll(event.clientY);event.preventDefault();
  },{signal});
  scrollbar.addEventListener('pointermove',event=>{if(dragOffset!==null)dragScroll(event.clientY);},{signal});
  for(const type of ['pointerup','pointercancel','lostpointercapture'])scrollbar.addEventListener(type,()=>{dragOffset=null;},{signal});
  scrollbar.addEventListener('keydown',event=>{
    if(!root)return;
    const steps={ArrowUp:-32,ArrowDown:32,PageUp:-root.clientHeight,PageDown:root.clientHeight,Home:-root.scrollHeight,End:root.scrollHeight};
    if(event.key in steps){event.preventDefault();event.stopPropagation();root.scrollTop+=steps[event.key];syncScroll();}
  },{signal});
  return {bind,syncScroll,dispose(){unbind();listeners.abort();root=null;}};
}

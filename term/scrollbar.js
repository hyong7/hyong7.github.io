export function attachScrollbar({terminal,scrollbar,scrollThumb,initial,scrollback}) {
  function syncScroll() {
    const maximum=Math.max(0,terminal.scrollHeight-terminal.clientHeight);
    scrollbar.hidden=maximum===0;
    scrollbar.tabIndex=maximum?0:-1;
    if(!maximum)return;
    const height=scrollbar.clientHeight;
    const size=Math.max(10,height*terminal.clientHeight/terminal.scrollHeight);
    scrollThumb.style.height=size+'px';
    scrollThumb.style.top=(height-size)*terminal.scrollTop/maximum+'px';
    scrollbar.setAttribute('aria-valuenow',String(Math.round(100*terminal.scrollTop/maximum)));
  }
  let dragOffset=null;
  function dragScroll(y) { const track=scrollbar.getBoundingClientRect();const thumb=scrollThumb.getBoundingClientRect();const travel=track.height-thumb.height;if(travel>0){const ratio=Math.max(0,Math.min(1,(y-track.top-dragOffset)/travel));terminal.scrollTop=ratio*(terminal.scrollHeight-terminal.clientHeight);syncScroll();} }
  scrollbar.addEventListener('pointerdown',event=>{const thumb=scrollThumb.getBoundingClientRect();dragOffset=event.target===scrollThumb?event.clientY-thumb.top:thumb.height/2;scrollbar.setPointerCapture(event.pointerId);dragScroll(event.clientY);event.preventDefault();});
  scrollbar.addEventListener('pointermove',event=>{if(dragOffset!==null)dragScroll(event.clientY);});
  scrollbar.addEventListener('pointerup',()=>{dragOffset=null;});
  scrollbar.addEventListener('pointercancel',()=>{dragOffset=null;});
  scrollbar.addEventListener('keydown',event=>{const steps={ArrowUp:-32,ArrowDown:32,PageUp:-terminal.clientHeight,PageDown:terminal.clientHeight,Home:-terminal.scrollHeight,End:terminal.scrollHeight};if(event.key in steps){event.preventDefault();terminal.scrollTop+=steps[event.key];}});
  terminal.addEventListener('scroll',syncScroll,{passive:true});
  const scrollObserver=new ResizeObserver(syncScroll);scrollObserver.observe(terminal);scrollObserver.observe(initial);scrollObserver.observe(scrollback);
  
  return {syncScroll,dispose(){scrollObserver.disconnect();terminal.removeEventListener('scroll',syncScroll);}};
}

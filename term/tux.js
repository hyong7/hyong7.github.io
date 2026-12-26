import {renderFrame,toHTML} from '../assets/tux.js';

// Each mounted instance owns exactly one animation loop. Visibility, reduced
// motion and terminal disposal suspend it without coupling terminal panes.
export function mountTux(element){
  const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
  let visible=!('IntersectionObserver' in window),disposed=false,frame=0;
  let last=null,elapsed=0,rendered=0;
  function draw(){element.innerHTML=toHTML(renderFrame(elapsed/1000));}
  function stop(){if(frame)cancelAnimationFrame(frame);frame=0;last=null;}
  function tick(time){
    frame=0;
    if(disposed||!visible||motion.matches||document.hidden||!element.isConnected){last=null;return;}
    if(last!==null)elapsed+=time-last;
    last=time;
    if(elapsed-rendered>=1000/24){draw();rendered=elapsed;}
    frame=requestAnimationFrame(tick);
  }
  function sync(){
    if(disposed||!visible||motion.matches||document.hidden){stop();return;}
    if(!frame)frame=requestAnimationFrame(tick);
  }
  const observer='IntersectionObserver' in window?new IntersectionObserver(entries=>{
    visible=entries.some(entry=>entry.isIntersecting);sync();
  }):null;
  draw();observer?.observe(element);
  motion.addEventListener('change',sync);
  document.addEventListener('visibilitychange',sync);
  sync();
  return ()=>{
    if(disposed)return;
    disposed=true;stop();observer?.disconnect();
    motion.removeEventListener('change',sync);
    document.removeEventListener('visibilitychange',sync);
  };
}

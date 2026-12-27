import {el} from '../term/dom.js';
import {createDisplayFrame} from '../term/display.js';

const keys={h:[-1,0],j:[0,1],k:[0,-1],l:[1,0],ArrowLeft:[-1,0],ArrowDown:[0,1],ArrowUp:[0,-1],ArrowRight:[1,0]};
const physical={KeyH:'h',KeyJ:'j',KeyK:'k',KeyL:'l',KeyQ:'q',Escape:'Escape'};
export const readerHints=['h/← left','j/↓ down','k/↑ up','l/→ right','Esc/q quit'];

export function readerAction(key,code){
  key=key.length===1?key.toLowerCase():key;
  if(!Object.hasOwn(keys,key)&&key!=='q'&&key!=='Escape')key=physical[code]||key;
  if(key==='Escape'||key==='q')return {type:'quit'};
  return Object.hasOwn(keys,key)?{type:'scroll',dx:keys[key][0],dy:keys[key][1]}:null;
}

// Same-origin coursework HTML is part of the published artifact, so its
// entry point must use the same release cache key as the module graph.
export function readerPageUrl(target,base,revision){
  if(!revision)return target;
  const url=new URL(target,base),origin=new URL(base).origin;
  if(url.origin!==origin||!url.pathname.endsWith('.html'))return target;
  url.searchParams.set('v',revision);
  return url.href;
}

export function mountReader(target,quit,onPrefix=()=>false){
  const revision=new URL(import.meta.url).searchParams.get('v');
  const url=readerPageUrl(target.url,window.location.href,revision);
  const frame=createDisplayFrame({className:'reader-pane',label:target.name,hints:readerHints,onClose:quit,externalUrl:url,embedded:true});
  const page=el('iframe','split-page');
  page.title=target.name;
  page.setAttribute('aria-busy','true');

  function onKey(event){
    if(event.defaultPrevented||onPrefix(event)||frame.handleCloseKey(event))return;
    if(event.ctrlKey||event.metaKey||event.altKey||event.isComposing||event.target.closest?.('[role="scrollbar"]'))return;
    const action=readerAction(event.key,event.code);
    if(!action)return;
    const textField=event.target.closest?.('textarea,[contenteditable]:not([contenteditable="false"]),input:not([type="range"]):not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"])');
    if(textField&&event.key!=='Escape')return;
    // Keep native arrow-key control of sliders and selects in interactive HTML.
    if((event.key.startsWith('Arrow')||event.key==='Home'||event.key==='End')&&event.target.closest?.('input,select'))return;
    event.preventDefault();event.stopPropagation();
    if(action.type==='quit'){quit();return;}
    // The embedded page owns its scroll position, not the surrounding terminal.
    try{page.contentWindow.scrollBy(action.dx*48,action.dy*48);}catch{/* Cross-origin documents cannot be controlled. */}
  }

  let unbindDocument=()=>{};
  function bindDocument(){
    // Ignore a bootstrap about:blank document, not the actual assignment.
    // The iframe stays hidden but keeps its layout while resources load.
    if(page.contentDocument?.URL==='about:blank')return;
    unbindDocument();frame.bindScroll(null);unbindDocument=()=>{};
    try{
      const doc=page.contentDocument;
      if(doc?.scrollingElement){
        // Suppress only the document's outer native scrollbar. Internal
        // interactive widgets keep their own scrolling behavior.
        const style=doc.createElement('style');style.textContent='html,body{scrollbar-width:none}html::-webkit-scrollbar,body::-webkit-scrollbar{display:none}';
        doc.head.append(style);
        doc.addEventListener('keydown',onKey,true);
        frame.bindScroll(doc.scrollingElement,{eventTarget:doc,observe:[frame.viewport,doc.documentElement,doc.body],resizeTarget:doc.defaultView});
        unbindDocument=()=>{
          doc.removeEventListener('keydown',onKey,true);
          style.remove();
        };
      }
    }catch{/* Cross-origin documents cannot be controlled; Open in tab remains available. */}
    // A fresh reader reveals only once. Never remove and re-add this class on
    // later iframe loads: that would flash the fully rendered page first.
    page.classList.add('crt-ready');page.setAttribute('aria-busy','false');
  }
  page.addEventListener('load',bindDocument);
  frame.element.addEventListener('keydown',onKey,true);
  page.src=url;
  frame.content.append(page);
  return {element:frame.element,dispose(){
    page.removeEventListener('load',bindDocument);
    unbindDocument();frame.dispose();
    frame.element.removeEventListener('keydown',onKey,true);
  }};
}

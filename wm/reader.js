import {el} from '../term/dom.js';

const keys={h:[-1,0],j:[0,1],k:[0,-1],l:[1,0],ArrowLeft:[-1,0],ArrowDown:[0,1],ArrowUp:[0,-1],ArrowRight:[1,0]};
const physical={KeyH:'h',KeyJ:'j',KeyK:'k',KeyL:'l',KeyQ:'q',Escape:'Escape'};
export const readerHints=['h/← left','j/↓ down','k/↑ up','l/→ right','Esc/q quit'];

export function readerAction(key,code){
  key=key.length===1?key.toLowerCase():key;
  if(!Object.hasOwn(keys,key)&&key!=='q'&&key!=='Escape')key=physical[code]||key;
  if(key==='Escape'||key==='q')return {type:'quit'};
  return Object.hasOwn(keys,key)?{type:'scroll',dx:keys[key][0],dy:keys[key][1]}:null;
}

export function goToBottom(root){
  if(!root)return false;
  root.scrollTop=root.scrollHeight;
  return true;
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

export function mountReader(pane,target,quit,onPrefix=()=>false){
  const revision=new URL(import.meta.url).searchParams.get('v');
  const url=readerPageUrl(target.url,window.location.href,revision);
  const page=el('iframe','split-page');
  page.title=target.name;
  const footer=el('div','coursework-tui-footer reader-footer');
  for(const hint of readerHints)footer.append(el('span','coursework-tui-hint',hint));
  const bottom=el('button','reader-bottom','Go to bottom');
  bottom.type='button';bottom.disabled=true;
  const external=el('a','reader-link','Open in tab');external.href=url;
  external.target='_blank';external.rel='noopener noreferrer';
  const close=el('button','reader-close','Close');close.type='button';
  close.addEventListener('click',quit);
  footer.append(bottom,external,close);
  bottom.addEventListener('click',()=>{
    if(goToBottom(boundDocument?.scrollingElement))pane.focus({preventScroll:true});
  });

  function onKey(event){
    if(event.defaultPrevented||onPrefix(event))return;
    if(event.ctrlKey||event.metaKey||event.altKey||event.defaultPrevented)return;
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

  let boundDocument=null;
  function bindDocument(){
    boundDocument?.removeEventListener('keydown',onKey,true);
    boundDocument=null;
    try{boundDocument=page.contentDocument;boundDocument?.addEventListener('keydown',onKey,true);}catch{/* The browser isolates external origins. */}
    bottom.disabled=!boundDocument?.scrollingElement;
    bottom.title=bottom.disabled?'This page cannot be controlled across origins. Open it in a separate tab.':'';
  }
  page.addEventListener('load',bindDocument);
  pane.addEventListener('keydown',onKey,true);
  page.src=url;
  pane.classList.add('reader-active');
  pane.replaceChildren(page,footer);
  return ()=>{
    page.removeEventListener('load',bindDocument);
    boundDocument?.removeEventListener('keydown',onKey,true);
    pane.removeEventListener('keydown',onKey,true);
    pane.classList.remove('reader-active');
  };
}

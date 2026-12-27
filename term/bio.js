import {el,validUrl} from './dom.js';
import {signature} from '../assets/bio-signature.js';
import {createStatusBar} from './statusbar.js';

// Keep profile.md the source of truth. Only the presentation belongs here.
export function renderBio(container,biography){
  const layout=el('div','bio-layout');
  const info=el('div','bio-info');
  const lines=biography.trim().split(/\r?\n/);
  for(const line of lines){
    if(!line.trim())continue;
    if(line.startsWith('# ')){
      info.append(el('div','bio-name',line.slice(2)));continue;
    }
    const link=line.match(/^([^:]+):\s+(https?:\/\/\S+)$/);
    if(link&&validUrl(link[2])){
      const row=el('div','bio-link');
      const anchor=el('a',null,link[2]);
      anchor.href=link[2];anchor.target='_blank';anchor.rel='noopener noreferrer';
      row.append(document.createTextNode(link[1]+': '),anchor);info.append(row);
    }else info.append(el('p','bio-paragraph',line));
  }
  const drawing=el('pre','bio-signature',signature);
  drawing.setAttribute('role','img');
  drawing.setAttribute('aria-label','Calligraphic signature by Yung');
  layout.append(info,drawing);container.append(layout);
}

// The biography is a foreground terminal program, not scrollback output.
export function showBio({term,biography,signal}){
  if(signal?.aborted)return Promise.resolve();
  return new Promise(resolve=>{
    const screen=el('section','tui-screen bio-screen');screen.tabIndex=-1;
    screen.setAttribute('aria-label','Biography');
    const stage=el('div','bio-stage');renderBio(stage,biography);
    screen.append(stage,createStatusBar(['Esc quit']));
    let finished=false,release;
    function finish(){
      if(finished)return;finished=true;
      signal?.removeEventListener('abort',finish);
      release();resolve();
    }
    screen.addEventListener('keydown',event=>{
      if(event.defaultPrevented||event.isComposing||event.key!=='Escape'||event.ctrlKey||event.altKey||event.metaKey)return;
      event.preventDefault();event.stopPropagation();finish();
    });
    screen.addEventListener('click',event=>{
      if(!event.target.closest('a,button')&&!window.getSelection()?.toString())screen.focus({preventScroll:true});
    });
    release=term.takeOver(screen);
    signal?.addEventListener('abort',finish,{once:true});
  });
}

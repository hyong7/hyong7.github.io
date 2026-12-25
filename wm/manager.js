import {el} from '../term/dom.js';
import {mountReader} from './reader.js?v=reader-1';

export function createWorkspace(root,term) {
  const {frame:terminalFrame,focus,showPrompt,syncScroll}=term;
  const workspace=el('div','workspace');workspace.id='workspace';
  const splitPane=el('section','split-pane');splitPane.id='split-pane';
  splitPane.setAttribute('aria-hidden','true');splitPane.tabIndex=-1;
  workspace.append(terminalFrame,splitPane);root.append(workspace);
  let activeWindow='terminal',unmountReader=null;
  function focusWindow(name=activeWindow) {
    activeWindow=name==='side'&&workspace.classList.contains('split')?'side':'terminal';
    if(activeWindow==='side')splitPane.focus({preventScroll:true});
    else focus();
  }
  splitPane.addEventListener('click',()=>focusWindow('side'));
  document.addEventListener('pointerdown',event=>{
    if(terminalFrame.contains(event.target))activeWindow='terminal';
    else if(workspace.classList.contains('split')&&splitPane.contains(event.target))activeWindow='side';
  },true);
  document.addEventListener('focusin',event=>{
    if(terminalFrame.contains(event.target))activeWindow='terminal';
    else if(workspace.classList.contains('split')&&splitPane.contains(event.target))activeWindow='side';
    else focusWindow();
  });
  document.addEventListener('focusout',()=>queueMicrotask(()=>{
    if(document.hasFocus()&&(document.activeElement===document.body||document.activeElement===document.documentElement))focusWindow();
  }));
  document.addEventListener('click',event=>{if(!workspace.contains(event.target))focusWindow();});
  window.addEventListener('blur',()=>{
    if(splitPane.contains(document.activeElement))activeWindow='side';
  });
  window.addEventListener('focus',()=>{
    if(splitPane.contains(document.activeElement)){activeWindow='side';return;}
    focusWindow();
  });
  
  function close(){
    unmountReader?.();unmountReader=null;
    workspace.classList.remove('split');
    splitPane.setAttribute('aria-hidden','true');splitPane.replaceChildren();
    focusWindow('terminal');setTimeout(showPrompt,320);
  }
  function open(target) {
    if(!target&&workspace.classList.contains('split')){close();return;}
    unmountReader?.();unmountReader=null;
    workspace.classList.add('split');
    splitPane.setAttribute('aria-hidden','false');
    if(target){
      unmountReader=mountReader(splitPane,target,close);
      focusWindow('side');
    }else splitPane.replaceChildren(el('div','line','test'));
    setTimeout(showPrompt,320);
  }
  function reveal(){
    if(workspace.classList.contains('ready'))return;
    workspace.classList.add('ready');syncScroll();focusWindow('terminal');
  }
  return {focusWindow,open,reveal};
}

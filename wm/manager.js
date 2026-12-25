import {el} from '../term/dom.js';
import {mountReader} from './reader.js?v=radio-1';
import {createPrefix,shouldExitOnEscape} from './tmux.js?v=tmux-esc-1';

export function createWorkspace(root,term) {
  const {frame:terminalFrame,focus,showPrompt,syncScroll}=term;
  const workspace=el('div','workspace');workspace.id='workspace';
  const splitPane=el('section','split-pane');splitPane.id='split-pane';
  splitPane.setAttribute('aria-hidden','true');
  workspace.append(terminalFrame,splitPane);root.append(workspace);
  const prefix=createPrefix();
  let activeWindow='terminal',session=null;

  function focusWindow(name=activeWindow) {
    activeWindow=name==='side'&&session?'side':'terminal';
    if(activeWindow==='side'){
      if(session.reader)session.reader.pane.focus({preventScroll:true});
      else session.term.focus();
    }else focus();
  }
  function onPrefix(event){
    if(!session||event.defaultPrevented)return false;
    const action=prefix.key(event);
    if(!action)return false;
    event.preventDefault();event.stopPropagation();
    if(action==='close')close();
    else if(action==='switch')focusWindow(activeWindow==='side'?'terminal':'side');
    else if(action==='left')focusWindow('terminal');
    else if(action==='right')focusWindow('side');
    return true;
  }
  document.addEventListener('keydown',event=>{
    if(onPrefix(event)||!session)return;
    const hasUpperProgram=activeWindow==='side'?(!!session.reader||session.term.isTakenOver()):term.isTakenOver();
    if(shouldExitOnEscape(event,hasUpperProgram)){
      event.preventDefault();event.stopPropagation();close();
    }
  },true);
  document.addEventListener('pointerdown',event=>{
    if(terminalFrame.contains(event.target))activeWindow='terminal';
    else if(session&&splitPane.contains(event.target))activeWindow='side';
  },true);
  document.addEventListener('focusin',event=>{
    if(terminalFrame.contains(event.target))activeWindow='terminal';
    else if(session&&splitPane.contains(event.target))activeWindow='side';
    else focusWindow();
  });
  document.addEventListener('focusout',()=>queueMicrotask(()=>{
    if(document.hasFocus()&&(document.activeElement===document.body||document.activeElement===document.documentElement))focusWindow();
  }));
  document.addEventListener('click',event=>{if(!workspace.contains(event.target))focusWindow();});
  window.addEventListener('blur',()=>{
    if(session&&splitPane.contains(document.activeElement))activeWindow='side';
  });
  window.addEventListener('focus',()=>{
    if(session&&splitPane.contains(document.activeElement)){activeWindow='side';return;}
    focusWindow();
  });

  function isCurrent(token){return session===token;}
  function hasPane(){return session!==null;}
  function close(token=session){
    if(!token||!isCurrent(token))return;
    session=null;prefix.reset();
    token.reader?.finish();
    token.onClose?.();token.term.dispose();
    workspace.classList.remove('split');
    splitPane.setAttribute('aria-hidden','true');
    splitPane.replaceChildren();
    focusWindow('terminal');setTimeout(showPrompt,320);
  }
  function split(sideTerm,onClose){
    close();
    const token={term:sideTerm,onClose,reader:null};
    session=token;
    splitPane.replaceChildren(sideTerm.frame);
    splitPane.setAttribute('aria-hidden','false');
    workspace.classList.add('split');
    focusWindow('side');
    setTimeout(()=>{if(isCurrent(token)){sideTerm.syncScroll();syncScroll();}},320);
    return token;
  }
  function read(token,target){
    if(!isCurrent(token))return Promise.resolve('');
    token.reader?.finish();
    return new Promise(resolve=>{
      const pane=el('section','reader-pane');pane.tabIndex=-1;
      token.term.frame.hidden=true;splitPane.append(pane);
      let unmount,finished=false;
      function finish(){
        if(finished)return;finished=true;
        unmount?.();pane.remove();token.reader=null;token.term.frame.hidden=false;
        if(isCurrent(token))focusWindow('side');
        resolve('');
      }
      token.reader={pane,finish};
      unmount=mountReader(pane,target,finish,onPrefix);
      pane.addEventListener('click',event=>{if(event.target===pane||event.target.closest('.reader-footer'))focusWindow('side');});
      focusWindow('side');
    });
  }
  function reveal(){
    if(workspace.classList.contains('ready'))return;
    workspace.classList.add('ready');syncScroll();focusWindow('terminal');
  }
  return {focusWindow,split,read,close,hasPane,isCurrent,reveal};
}

import {el} from '../term/dom.js';
import {mountReader} from './reader.js?v=core-2';
import {createPrefix,shouldExitOnEscape} from './tmux.js?v=tmux-esc-1';

export function createWorkspace(root,term) {
  const {frame:terminalFrame,focus,showPrompt,syncScroll}=term;
  const workspace=el('div','workspace');workspace.id='workspace';
  const splitPane=el('section','split-pane');splitPane.id='split-pane';
  splitPane.setAttribute('aria-hidden','true');
  workspace.append(terminalFrame,splitPane);root.append(workspace);
  const prefix=createPrefix();
  const lifetime=new AbortController();
  const signal=lifetime.signal;
  let activeWindow='terminal',session=null,promptTimer=0,disposed=false;

  function focusWindow(name=activeWindow) {
    if(disposed)return;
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
  },{capture:true,signal});
  document.addEventListener('pointerdown',event=>{
    if(terminalFrame.contains(event.target))activeWindow='terminal';
    else if(session&&splitPane.contains(event.target))activeWindow='side';
  },{capture:true,signal});
  document.addEventListener('focusin',event=>{
    if(terminalFrame.contains(event.target))activeWindow='terminal';
    else if(session&&splitPane.contains(event.target))activeWindow='side';
    else focusWindow();
  },{signal});
  document.addEventListener('focusout',()=>queueMicrotask(()=>{
    if(!disposed&&document.hasFocus()&&(document.activeElement===document.body||document.activeElement===document.documentElement))focusWindow();
  }),{signal});
  document.addEventListener('click',event=>{if(!workspace.contains(event.target))focusWindow();},{signal});
  window.addEventListener('blur',()=>{
    if(session&&splitPane.contains(document.activeElement))activeWindow='side';
  },{signal});
  window.addEventListener('focus',()=>{
    if(session&&splitPane.contains(document.activeElement)){activeWindow='side';return;}
    focusWindow();
  },{signal});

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
    if(!disposed){
      focusWindow('terminal');
      clearTimeout(promptTimer);promptTimer=setTimeout(()=>{if(!session&&!disposed)showPrompt();},320);
    }
  }
  function split(sideTerm,onClose){
    close();clearTimeout(promptTimer);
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
    if(disposed||workspace.classList.contains('ready'))return;
    workspace.classList.add('ready');syncScroll();focusWindow('terminal');
  }
  function dispose(){
    if(disposed)return;
    disposed=true;lifetime.abort();clearTimeout(promptTimer);close();
    term.dispose();workspace.remove();
  }
  return {focusWindow,split,read,close,hasPane,isCurrent,reveal,dispose};
}

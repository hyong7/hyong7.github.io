import {el} from '../term/dom.js';
import {mountReader} from './reader.js';
import {createPrefix,shouldExitOnEscape} from './tmux.js';
import {createPaneLayout} from './layout.js';

export function createWorkspace(root,term) {
  const workspace=el('div','workspace');workspace.id='workspace';
  const columns=[el('div','mux-column'),el('div','mux-column')];
  workspace.append(...columns);root.append(workspace);
  const prefix=createPrefix(),lifetime=new AbortController(),signal=lifetime.signal;
  let disposed=false,serial=0,zoomed=null;
  function makePane(paneTerm){
    const element=el('section','mux-pane'),controller=new AbortController();
    const token={id:serial++,term:paneTerm,element,controller,signal:controller.signal,reader:null};
    element.dataset.pane=String(token.id);
    element.setAttribute('aria-label',(paneTerm?'Terminal':'Reader')+' pane '+(token.id+1));
    if(paneTerm)element.append(paneTerm.frame);
    return token;
  }
  const initial=makePane(term),layout=createPaneLayout(initial);
  let active=initial;
  columns[0].append(initial.element);
  function isCurrent(token){return !disposed&&layout.contains(token);}
  function isVisible(token){return isCurrent(token)&&!!layout.locate(token);}
  function isActive(token){return isVisible(token)&&active===token;}
  function bindFocus(token){
    token.term?.setFocusGuard(()=>isActive(token)&&!token.reader);
  }
  bindFocus(initial);
  function syncLayout(){
    const slots=layout.snapshot(),leaves=layout.leaves();
    workspace.classList.toggle('split',slots.every(column=>column.length>0));
    workspace.classList.toggle('zoomed',!!zoomed);
    workspace.style.setProperty('--pane-count',String(leaves.length));
    workspace.style.setProperty('--column-count',String(slots.filter(column=>column.length).length));
    for(const token of layout.all()){
      token.element.hidden=!leaves.includes(token)||!!(zoomed&&zoomed!==token);
      token.element.classList.toggle('pane-active',token===active&&!token.element.hidden);
    }
    slots.forEach((panes,column)=>{
      const element=columns[column];
      element.hidden=!panes.length||!!(zoomed&&!panes.includes(zoomed));
      element.style.setProperty('--row-count',String(Math.max(1,panes.length)));
      element.classList.toggle('column-split',panes.length===2);
    });
  }
  function setActive(token){
    if(!isVisible(token))return false;
    if(active!==token){prefix.reset();active=token;}
    if(zoomed&&zoomed!==token)zoomed=null;
    syncLayout();return true;
  }
  function focusWindow(token=active){
    if(!setActive(token))return false;
    if(token.reader)token.reader.pane.focus({preventScroll:true});
    else token.term?.focus();
    return true;
  }
  function tokenAt(node){return layout.leaves().find(token=>token.element.contains(node));}
  function toggleZoom(token=active){
    if(!isVisible(token)||layout.leaves().length<2)return;
    zoomed=zoomed===token?null:token;setActive(token);focusWindow(token);
  }
  function onPrefix(event,token=active){
    if(event.defaultPrevented||event.isComposing||!isVisible(token))return false;
    if(token!==active)setActive(token);
    const action=prefix.key(event);
    if(!action)return false;
    event.preventDefault();event.stopPropagation();
    if(action==='close')close(token);
    else if(action==='zoom')toggleZoom(token);
    else if(action==='split-horizontal'||action==='split-vertical'){
      const axis=action==='split-horizontal'?'horizontal':'vertical';
      if(canSplit(token,axis))token.onSplit?.(axis);
    }else if(action!=='prefix'){
      const next=layout.neighbor(token,action);
      if(next)focusWindow(next);
    }
    return true;
  }
  document.addEventListener('keydown',event=>{
    if(onPrefix(event)||!isCurrent(active))return;
    // Esc exits a foreground TUI/reader first; a shell pane can close only itself.
    if(active!==initial&&layout.leaves().length>1&&shouldExitOnEscape(event,!!active.reader||!!active.term?.isTakenOver())){
      event.preventDefault();event.stopPropagation();close(active);
    }
  },{capture:true,signal});
  document.addEventListener('pointerdown',event=>{const token=tokenAt(event.target);if(token)setActive(token);},{capture:true,signal});
  document.addEventListener('focusin',event=>{const token=tokenAt(event.target);if(token)setActive(token);},{signal});
  window.addEventListener('blur',()=>{const token=tokenAt(document.activeElement);if(token)setActive(token);},{signal});
  window.addEventListener('focus',()=>{
    const token=tokenAt(document.activeElement);
    if(token)setActive(token);else focusWindow();
  },{signal});

  function canSplit(token,axis){return isVisible(token)&&!!layout.planSplit(token,axis);}
  function split(origin,sideTerm,{axis,focus=true}={}){
    if(!canSplit(origin,axis))throw Error('split limit reached (two levels)');
    const token=makePane(sideTerm),placement=layout.split(origin,token,axis);
    bindFocus(token);columns[placement.column].append(token.element);
    if(focus)focusWindow(token);else syncLayout();
    return token;
  }
  function close(token=active){
    if(!isCurrent(token))return false;
    const removed=layout.remove(token);
    if(!removed)return false;
    const wasActive=active===token;
    if(zoomed===token)zoomed=null;
    // Remove identity before any asynchronous reader/program completion can run.
    if(wasActive)active=isVisible(token.returnTo)?token.returnTo:removed.next;
    prefix.reset();destroyPane(token);
    syncLayout();if(wasActive)focusWindow(active);
    return true;
  }
  function destroyPane(token){
    token.reader?.finish();token.controller.abort();token.term?.dispose();token.element.remove();
  }
  // A reader gets its own identity, but no unnecessary shell. Its removal
  // exposes the same still-mounted opposite column, not a recreated layout.
  function openBeside(origin,target){
    if(!isVisible(origin)||!origin.term)return Promise.reject(Error('open: source pane unavailable'));
    const token=makePane(null);token.returnTo=origin;
    const {column,previous}=layout.replaceOpposite(origin,token);
    zoomed=null;active=token;prefix.reset();
    if(previous)destroyPane(previous);
    columns[column].append(token.element);syncLayout();
    return read(token,target).finally(()=>{if(isCurrent(token))close(token);});
  }
  function read(token,target){
    if(!isVisible(token))return Promise.resolve('');
    token.reader?.finish();
    return new Promise((resolve,reject)=>{
        const reader={pane:null,finish};let unmount,finished=false;
      function finish(){
          if(finished)return;finished=true;unmount?.();reader.pane?.remove();
        if(token.reader===reader){token.reader=null;if(token.term)token.term.frame.hidden=false;}
        if(isActive(token))focusWindow(token);
        resolve('');
      }
        token.reader=reader;
      try{
          const view=mountReader(target,finish,event=>onPrefix(event,token));
          reader.pane=view.element;unmount=view.dispose;
          if(token.term)token.term.frame.hidden=true;token.element.append(reader.pane);
        focusWindow(token);
        }catch(error){finished=true;unmount?.();reader.pane?.remove();token.reader=null;if(token.term)token.term.frame.hidden=false;if(isActive(token))focusWindow(token);reject(error);}
    });
  }
  function reveal(){
    if(disposed||workspace.classList.contains('ready'))return;
    workspace.classList.add('ready');
    for(const token of layout.all())token.term?.syncScroll();
    focusWindow(initial);
  }
  function dispose(){
    if(disposed)return;
    disposed=true;lifetime.abort();prefix.reset();
    for(const token of layout.all())destroyPane(token);
    workspace.remove();
  }
  syncLayout();
  return {initial,isCurrent,isActive,canSplit,focusWindow,split,openBeside,read,close,reveal,dispose};
}

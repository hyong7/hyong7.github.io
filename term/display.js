import {el} from './dom.js';
import {createStatusBar} from './statusbar.js';
import {attachScrollbar,createScrollbar} from './scrollbar.js';

export function canJumpToBottom(root,tolerance=2){
  return !!root&&root.clientHeight>0&&root.scrollHeight-root.clientHeight-root.scrollTop>tolerance;
}
export function goToBottom(root){
  if(!root)return false;
  root.scrollTop=root.scrollHeight;return true;
}

let serial=0;
// The coursework layout is the single display template. Content may be a DOM
// view or an embedded document; the frame owns all viewport chrome.
export function createDisplayFrame({className='',title,label,hints=[],onClose,externalUrl,embedded=false}={}){
  const element=el('section','display-frame'+(className?' '+className:''));element.tabIndex=0;
  if(label)element.setAttribute('aria-label',label);
  if(embedded)element.classList.add('display-embedded');
  const header=title===undefined?null:el('div','display-header',title);
  const body=el('div','display-body'),viewport=el('div','display-viewport'),content=el('div','display-content');
  viewport.id='display-viewport-'+(++serial);viewport.append(content);
  const jump=el('button','display-jump','↓ jump to bottom');jump.type='button';jump.hidden=true;
  const {scrollbar,scrollThumb}=createScrollbar({controls:viewport.id,label:'Display scroll'});
  const actions=[];
  if(externalUrl){
    const link=el('a','display-link','Open in tab');link.href=externalUrl;link.target='_blank';link.rel='noopener noreferrer';actions.push(link);
  }
  if(onClose){
    const close=el('button','display-close','Close');close.type='button';close.addEventListener('click',onClose);actions.push(close);
  }
  const footer=createStatusBar(hints,actions);
  const notice=el('div','display-notification');notice.setAttribute('role','status');notice.setAttribute('aria-live','polite');notice.setAttribute('aria-atomic','true');
  if(header)element.append(header);
  body.append(viewport,scrollbar,jump);element.append(body,footer,notice);
  let root=null,focusTarget=element,noticeTimer,disposed=false;
  function notify(message,{error=false,duration=2400}={}){
    if(disposed)return;
    clearTimeout(noticeTimer);notice.classList.toggle('display-notification-error',error);
    notice.textContent=message;
    noticeTimer=setTimeout(()=>{notice.textContent='';},duration);
  }
  function dispose(){disposed=true;clearTimeout(noticeTimer);notice.textContent='';controller.dispose();}
  const controller=attachScrollbar({scrollbar,scrollThumb,onSync:target=>{root=target;jump.hidden=!canJumpToBottom(target);}});
  function focus(){focusTarget.focus({preventScroll:true});}
  function setFocusTarget(target){focusTarget=target||element;}
  function handleCloseKey(event){
    if(!onClose||event.defaultPrevented||event.isComposing||event.key!=='Escape'||event.ctrlKey||event.altKey||event.metaKey)return false;
    event.preventDefault();event.stopPropagation();onClose();return true;
  }
  jump.addEventListener('click',()=>{if(goToBottom(root)){controller.syncScroll();focus();}});
  if(!embedded)controller.bind(viewport,{observe:[content]});
  return {element,header,body,viewport,content,footer,jump,scrollbar,focus,setFocusTarget,handleCloseKey,
    bindScroll:controller.bind,syncScroll:controller.syncScroll,notify,dispose};
}

// Every shell display has the same alternate-screen lifetime and Escape/Close
// semantics. A command supplies contents, keyboard actions and resource cleanup.
export function showDisplay({term,signal,...options},setup){
  if(signal?.aborted)return Promise.resolve();
  return new Promise((resolve,reject)=>{
    let frame,release=()=>{},cleanup=()=>{},finished=false;
    function settle(error){
      if(finished)return;finished=true;signal?.removeEventListener('abort',finish);
      try{cleanup();}catch(failure){error??=failure;}
      finally{frame?.dispose();release();}
      if(error)reject(error);else resolve();
    }
    function finish(){settle();}
    try{
      frame=createDisplayFrame({...options,onClose:finish});
      const hooks=setup(frame,finish)||{};cleanup=hooks.dispose||cleanup;
      frame.setFocusTarget(hooks.focusTarget);
      frame.element.addEventListener('keydown',event=>{if(!frame.handleCloseKey(event))hooks.onKey?.(event);});
      release=term.takeOver(frame.element,hooks.focusTarget||frame.element);
      signal?.addEventListener('abort',finish,{once:true});
      hooks.onMount?.();frame.syncScroll();
    }catch(error){settle(error);}
  });
}

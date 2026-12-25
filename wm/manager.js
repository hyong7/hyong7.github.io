import {el} from '../term/dom.js';

export function createWorkspace(root,term) {
  const {frame:terminalFrame,focus,showPrompt,syncScroll}=term;
  const workspace=el('div','workspace');workspace.id='workspace';
  const splitPane=el('section','split-pane');splitPane.id='split-pane';
  splitPane.setAttribute('aria-hidden','true');splitPane.tabIndex=-1;
  workspace.append(terminalFrame,splitPane);root.append(workspace);
  let activeWindow='terminal';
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
  window.addEventListener('focus',()=>focusWindow());
  
  function open(target) {
    const opened=target||!workspace.classList.contains('split');
    workspace.classList.toggle('split',Boolean(opened));
    splitPane.setAttribute('aria-hidden',String(!opened));
    if(target){
      const page=el('iframe','split-page');
      page.title=target.name;page.src=target.url;
      splitPane.replaceChildren(page);
    }else if(opened)splitPane.replaceChildren(el('div','line','test'));
    else {splitPane.replaceChildren();focusWindow('terminal');}
    setTimeout(showPrompt,320);
  }
  function reveal(){
    if(workspace.classList.contains('ready'))return;
    workspace.classList.add('ready');syncScroll();focusWindow('terminal');
  }
  return {focusWindow,open,reveal};
}

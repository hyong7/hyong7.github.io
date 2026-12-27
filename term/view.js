import {el} from './dom.js';
import {attachScrollbar} from './scrollbar.js';

export function createTerminal(shell,suffix='') {
  const template=document.createElement('template');
  template.innerHTML=`<div class="terminal-frame">
  <main id="terminal" class="terminal">
    <div id="initial"></div>
    <div id="scrollback" role="log" aria-live="polite"></div>
    <form id="shell-form" class="prompt" autocomplete="off">
      <label for="shell-input" class="prompt-prefix"><span class="prompt-user"></span><span class="prompt-path" id="cwd">~</span><span class="dim">$</span></label>
      <span class="input-wrap"><input id="shell-input" class="shell-input" aria-label="Terminal command" placeholder=" " autocomplete="off" autocapitalize="off" spellcheck="false"><span class="cursor" aria-hidden="true"></span></span>
    </form>
  </main>
  <div id="terminal-scrollbar" class="terminal-scrollbar" role="scrollbar" aria-label="Terminal scroll" aria-controls="terminal" aria-orientation="vertical" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" tabindex="-1" hidden><span id="terminal-thumb" class="terminal-thumb"></span></div>
  </div>`;
  const frame=template.content.firstElementChild;
  const terminal=frame.querySelector('#terminal');
  const initial=frame.querySelector('#initial');
  const scrollback=frame.querySelector('#scrollback');
  const input=frame.querySelector('#shell-input');
  const cwdLabel=frame.querySelector('#cwd');
  terminal.setAttribute('aria-label',shell.terminalLabel);
  terminal.tabIndex=-1;
  frame.querySelector('.prompt-user').textContent=shell.user+':';
  const form=frame.querySelector('#shell-form');
  const scrollbar=frame.querySelector('#terminal-scrollbar'),scrollThumb=frame.querySelector('#terminal-thumb');
  const {syncScroll,dispose:disposeScrollbar}=attachScrollbar({terminal,initial,scrollback,scrollbar,scrollThumb});
  if(suffix){
    for(const node of frame.querySelectorAll('[id]'))node.id+=suffix;
    form.querySelector('label').htmlFor=input.id;
    scrollbar.setAttribute('aria-controls',terminal.id);
    terminal.setAttribute('aria-label','tmux shell pane');
  }
  const showPrompt=()=>{if(!alternate&&!form.hidden)terminal.scrollTop=terminal.scrollHeight;syncScroll();};
  function print(s='',cls='output'){if(s!=='')scrollback.append(el('div',cls,String(s).replace(/\n$/,'')));}
  function blank(){scrollback.append(el('div','half-gap'));}
  // Resources created by scrollback content belong to this terminal.
  const resources=new Set();
  let disposed=false;
  function own(cleanup){if(disposed)cleanup();else resources.add(cleanup);}
  function clearResources(){for(const cleanup of resources)cleanup();resources.clear();}
  function clear(){clearResources();initial.hidden=true;scrollback.replaceChildren();}
  function dispose(){
    if(disposed)return;
    disposed=true;clearResources();disposeScrollbar();
  }
  function echoPrompt(raw,path){
    const row=el('div','prompt echo');
    const prefix=el('span','prompt-prefix');
    prefix.append(el('span','prompt-user',shell.user+':'),el('span','prompt-path',path),el('span','dim','$'));
    row.append(prefix,el('span','echo-command',raw));
    scrollback.append(row);
  }
  // Commit a prompt in-place as one equal-height transcript row. There is no
  // extra empty prompt or spacer while the command is still running.
  function beginCommand(raw,path){
    const wasFocused=document.activeElement===input;
    form.hidden=true;input.value='';echoPrompt(raw,path);
    if(wasFocused)terminal.focus({preventScroll:true});
  }
  function endCommand({top=false}={}){
    if(disposed)return;
    form.hidden=false;
    if(top){terminal.scrollTop=0;syncScroll();}else showPrompt();
  }
  let alternate=null,canFocus=()=>true;
  function setFocusGuard(guard){canFocus=guard;}
  function focus(){if(!disposed&&canFocus())(alternate?.target||(form.hidden?terminal:input)).focus({preventScroll:true});}
  function isTakenOver(){return alternate!==null;}
  function takeOver(screen,target=screen){
    if(alternate)throw Error('terminal is already in use');
    const previousScroll=terminal.scrollTop;
    alternate={screen,target};
    terminal.classList.add('tui-active');terminal.append(screen);terminal.scrollTop=0;
    syncScroll();focus();
    return ()=>{
      if(alternate?.screen!==screen)return;
      alternate=null;screen.remove();terminal.classList.remove('tui-active');
      terminal.scrollTop=previousScroll;syncScroll();focus();
    };
  }
  return {focus,setFocusGuard,isTakenOver,takeOver,own,frame,terminal,initial,scrollback,input,form,cwdLabel,syncScroll,showPrompt,print,blank,clear,echoPrompt,beginCommand,endCommand,dispose};
}

// A two-keystroke tmux prefix, active only while a pane exists.
export function shouldExitOnEscape(event,hasUpperProgram){
  return event.key==='Escape'&&!hasUpperProgram&&!event.defaultPrevented&&!event.isComposing&&!event.ctrlKey&&!event.metaKey&&!event.altKey&&!event.shiftKey;
}

export function createPrefix(){
  let pending=false;
  return {
    reset(){pending=false;},
    key({key,code,ctrlKey=false,altKey=false,metaKey=false,shiftKey=false}){
      if(['Control','Shift','Alt','Meta'].includes(key))return null;
      if(ctrlKey&&!altKey&&!metaKey&&!shiftKey&&(key.toLowerCase()==='b'||code==='KeyB')){
        pending=true;return 'prefix';
      }
      if(!pending)return null;
      pending=false;
      if(altKey||metaKey||ctrlKey)return 'prefix';
      if(key.toLowerCase()==='x'||code==='KeyX')return 'close';
      if(key.toLowerCase()==='o'||code==='KeyO')return 'switch';
      if(key==='ArrowLeft')return 'left';
      if(key==='ArrowRight')return 'right';
      return 'prefix';
    }
  };
}

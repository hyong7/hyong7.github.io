// A two-keystroke tmux prefix shared by all panes and same-origin readers.
export function shouldExitOnEscape(event,hasUpperProgram){
  return event.key==='Escape'&&!hasUpperProgram&&!event.defaultPrevented&&!event.isComposing&&!event.ctrlKey&&!event.metaKey&&!event.altKey&&!event.shiftKey;
}

export function createPrefix(now=()=>Date.now()){
  let deadline=0;
  return {
    reset(){deadline=0;},
    key({key,code,ctrlKey=false,altKey=false,metaKey=false,shiftKey=false}){
      if(['Control','Shift','Alt','Meta'].includes(key))return null;
      if(ctrlKey&&!altKey&&!metaKey&&!shiftKey&&(key.toLowerCase()==='b'||code==='KeyB')){
        deadline=now()+2000;return 'prefix';
      }
      if(!deadline||now()>=deadline){deadline=0;return null;}
      deadline=0;
      if(altKey||metaKey||ctrlKey)return 'prefix';
      if(key.toLowerCase()==='x'||code==='KeyX')return 'close';
      if(key.toLowerCase()==='o'||code==='KeyO')return 'switch';
      if(key.toLowerCase()==='z'||code==='KeyZ')return 'zoom';
      if(key==='%')return 'split-horizontal';
      if(key==='"')return 'split-vertical';
      const arrows={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down'};
      return arrows[key]||'prefix';
    }
  };
}

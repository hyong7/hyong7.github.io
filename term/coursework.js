import {el,validUrl} from './dom.js';

// Navigation is independent of the DOM so keyboard semantics can be tested.
export function pickerAction(key,index,length,ctrlKey=false) {
  if(key==='Escape'||key==='q'||key==='h'||key==='ArrowLeft'||(ctrlKey&&key.toLowerCase()==='c'))return {type:'exit'};
  if(key==='Enter'||key==='l'||key==='ArrowRight')return {type:'open',index};
  if(key==='j'||key==='ArrowDown')return {type:'select',index:Math.min(Math.max(0,length-1),index+1)};
  if(key==='k'||key==='ArrowUp')return {type:'select',index:Math.max(0,index-1)};
  if(key==='Home')return {type:'select',index:0};
  if(key==='End')return {type:'select',index:Math.max(0,length-1)};
  return null;
}

export function browseCoursework({term,assignments,path,open}) {
  return new Promise(resolve=>{
    const screen=el('section','tui-screen coursework-tui');
    const header=el('div','coursework-tui-header',path);
    const list=el('div','coursework-tui-list');
    list.setAttribute('role','listbox');list.setAttribute('aria-label','Coursework');list.tabIndex=0;
    const footer=el('div','coursework-tui-footer');
    const mode=el('span','coursework-tui-mode','NORMAL');
    const keys=el('div','coursework-tui-keys');
    for(const [key,action] of [['j/k ↑/↓','move'],['l/→/Enter','open'],['h/← q/Esc','back']]){
      const hint=el('span','coursework-tui-hint');
      hint.append(el('span','accent',key),document.createTextNode(' '+action));
      keys.append(hint);
    }
    const counter=el('span','dim coursework-tui-counter');
    footer.append(mode,keys,counter);
    screen.append(header,list,footer);
    let index=0,release;
    const rows=assignments.map((item,i)=>{
      const row=el('div','coursework-tui-row');
      row.id='coursework-option-'+i;row.setAttribute('role','option');
      row.append(el('span','coursework-tui-name',item.name));
      if(validUrl(item.url))row.append(el('span','coursework-tui-marker','↗'));
      else row.append(el('span','dim coursework-tui-marker','[not published]'));
      row.addEventListener('click',()=>{
        if(index===i)openSelected();
        else select(i);
        list.focus({preventScroll:true});
      });
      list.append(row);
      return row;
    });
    function render(){
      rows.forEach((row,i)=>row.setAttribute('aria-selected',String(i===index)));
      if(rows.length)list.setAttribute('aria-activedescendant',rows[index].id);
      else list.removeAttribute('aria-activedescendant');
      counter.textContent=(rows.length?index+1:0)+'/'+rows.length;
    }
    function select(i){
      index=i;render();
      rows[index]?.scrollIntoView({block:'nearest',inline:'nearest'});
    }
    function openSelected(){
      const item=assignments[index];
      if(item&&validUrl(item.url))open(item);
    }
    function finish(){
      release();resolve();
    }
    screen.addEventListener('keydown',event=>{
      const action=pickerAction(event.key,index,rows.length,event.ctrlKey);
      if(event.key==='Tab'){event.preventDefault();list.focus({preventScroll:true});return;}
      if(!action)return;
      event.preventDefault();event.stopPropagation();
      if(action.type==='exit')finish();
      else if(action.type==='open')openSelected();
      else select(action.index);
    });
    screen.addEventListener('click',()=>list.focus({preventScroll:true}));
    // Let the terminal own focus while the TUI is active, not the shell prompt.
    render();
    release=term.takeOver(screen,list);
  });
}

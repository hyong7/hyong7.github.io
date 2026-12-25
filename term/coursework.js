import {el,validUrl} from './dom.js';
import {isOpenAccess,courseStatus} from '../shell/coursework.js?v=courses-1';

// Normalize text keys and physical key codes (including IME key events).
export function normalizePickerKey(key,code) {
  const normalized=key.length===1?key.toLowerCase():key;
  if(['h','j','k','l','q','c','Enter','Escape','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End','Tab'].includes(normalized))return normalized;
  const physical={KeyH:'h',KeyJ:'j',KeyK:'k',KeyL:'l',KeyQ:'q',KeyC:'c'};
  return physical[code]||normalized;
}

// Navigation is independent of the DOM so keyboard semantics can be tested.
export function pickerAction(key,index,length,ctrlKey=false,inCourse=false) {
  if(key==='Escape'||key==='q'||(ctrlKey&&key.toLowerCase()==='c'))return {type:'exit'};
  if(key==='h'||key==='ArrowLeft')return {type:inCourse?'back':'exit'};
  if(key==='Enter'||key==='l'||key==='ArrowRight')return {type:'open',index};
  if(key==='j'||key==='ArrowDown')return {type:'select',index:Math.min(Math.max(0,length-1),index+1)};
  if(key==='k'||key==='ArrowUp')return {type:'select',index:Math.max(0,index-1)};
  if(key==='Home')return {type:'select',index:0};
  if(key==='End')return {type:'select',index:Math.max(0,length-1)};
  return null;
}

export function browseCoursework({term,courses,path,open,initialCourse,signal}) {
  return new Promise(resolve=>{
    const screen=el('section','tui-screen coursework-tui');
    const header=el('div','coursework-tui-header',path);
    const list=el('div','coursework-tui-list');
    list.setAttribute('role','listbox');list.setAttribute('aria-label','Coursework');list.tabIndex=0;
    const footer=el('div','coursework-tui-footer');
    for(const hint of ['h/← back','j/↓ down','k/↑ up','l/→/Enter open','Esc/q quit'])footer.append(el('span','coursework-tui-hint',hint));
    screen.append(header,list,footer);
    let course=initialCourse&&isOpenAccess(initialCourse)?initialCourse:null;
    let courseIndex=course?courses.indexOf(course):0,index=0,release,rows=[],finished=false;
    function draw(){
      header.textContent=path+(course?'/'+course.id:'');
      list.replaceChildren();
      rows=(course?course.assignments:courses).map((item,i)=>{
      const row=el('div','coursework-tui-row');
      row.id=term.terminal.id+'-coursework-option-'+i;row.setAttribute('role','option');
      row.append(el('span','coursework-tui-name',item.name));
      if(!course)row.append(el('span',(isOpenAccess(item)?'':'dim ')+'coursework-tui-marker','['+courseStatus(item)+']'));
      else if(validUrl(item.url))row.append(el('span','coursework-tui-marker','↗'));
      else row.append(el('span','dim coursework-tui-marker','[not published]'));
      row.addEventListener('click',()=>{
        if(index===i){if(!openSelected())list.focus({preventScroll:true});}
        else {select(i);list.focus({preventScroll:true});}
      });
      list.append(row);
      return row;
    });
      render();
    }
    function render(){
      rows.forEach((row,i)=>row.setAttribute('aria-selected',String(i===index)));
      if(rows.length)list.setAttribute('aria-activedescendant',rows[index].id);
      else list.removeAttribute('aria-activedescendant');
    }
    function select(i){
      index=i;render();
      rows[index]?.scrollIntoView({block:'nearest',inline:'nearest'});
    }
    function openSelected(){
      if(!course){
        const selected=courses[index];
        if(!selected||!isOpenAccess(selected))return false;
        courseIndex=index;course=selected;index=0;draw();list.focus({preventScroll:true});return true;
      }
      const item=course.assignments[index];
      if(item&&validUrl(item.url)){open(item);return true;}
      return false;
    }
    function finish(){
      if(finished)return;finished=true;
      document.removeEventListener('keydown',onKey,true);
      signal?.removeEventListener('abort',finish);
      release();resolve();
    }
    function onKey(event){
      const active=document.activeElement;
      // Do not intercept a different active split window.
      if(event.defaultPrevented||!term.frame.contains(active))return;
      if(event.metaKey||event.altKey)return;
      const key=normalizePickerKey(event.key,event.code);
      if(event.ctrlKey&&key!=='c')return;
      const action=pickerAction(key,index,rows.length,event.ctrlKey,!!course);
      if(key==='Tab'){event.preventDefault();list.focus({preventScroll:true});return;}
      if(!action)return;
      event.preventDefault();event.stopPropagation();
      if(action.type==='exit')finish();
      else if(action.type==='back'){course=null;index=courseIndex;draw();list.focus({preventScroll:true});}
      else if(action.type==='open')openSelected();
      else select(action.index);
    }
    screen.addEventListener('click',event=>{if(!event.target.closest('.coursework-tui-row'))list.focus({preventScroll:true});});
    // Let the terminal own focus while the TUI is active, not the shell prompt.
    draw();
    release=term.takeOver(screen,list);
    document.addEventListener('keydown',onKey,true);
    signal?.addEventListener('abort',finish,{once:true});
  });
}

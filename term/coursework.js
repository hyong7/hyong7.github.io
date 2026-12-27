import {el,validUrl} from './dom.js';
import {showDisplay} from './display.js';
import {isOpenAccess,courseStatus} from '../shell/coursework.js';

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
  return showDisplay({term,signal,className:'coursework-tui',title:path,label:'Coursework',hints:['h/← back','j/↓ down','k/↑ up','l/→/Enter open','Esc/q quit']},(frame,finish)=>{
    const {header,content:list}=frame;list.classList.add('coursework-tui-list');
    list.setAttribute('role','listbox');list.setAttribute('aria-label','Coursework');list.tabIndex=0;
    let course=initialCourse&&isOpenAccess(initialCourse)?initialCourse:null;
    let courseIndex=course?courses.indexOf(course):0,index=0,rows=[];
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
      render();frame.syncScroll();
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
    function onKey(event){
      if(event.defaultPrevented||event.isComposing||event.metaKey||event.altKey)return;
      const key=normalizePickerKey(event.key,event.code);
      if(event.ctrlKey&&key!=='c')return;
      if(event.target.closest?.('button,a,[role="scrollbar"]')&&key!=='q'&&!(event.ctrlKey&&key==='c'))return;
      const action=pickerAction(key,index,rows.length,event.ctrlKey,!!course);
      if(!action)return;
      event.preventDefault();event.stopPropagation();
      if(action.type==='exit')finish();
      else if(action.type==='back'){course=null;index=courseIndex;draw();list.focus({preventScroll:true});}
      else if(action.type==='open')openSelected();
      else select(action.index);
    }
    list.addEventListener('click',event=>{if(!event.target.closest('.coursework-tui-row'))list.focus({preventScroll:true});});
    draw();
    return {focusTarget:list,onKey};
  });
}

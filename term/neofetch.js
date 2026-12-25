import {el,cmd,validUrl} from './dom.js';
import '../assets/tux.js';

const icons=new URL('../assets/icons/',import.meta.url);

function tail(label,icon) {
  const span=el('span','fetch-tail',label);
  const image=el('img','fetch-logo');
  image.src=new URL(icon,icons).href;
  image.alt='';
  span.append(image);
  return span;
}

export function renderAssignments(container,assignments) {
  container.replaceChildren();
  for(const item of assignments) {
    const row=el('div','line entry');
    row.append(document.createTextNode('  '));
    if(validUrl(item.url)) {
      const link=el('a','',item.name);link.href=item.url;link.target='_blank';link.rel='noopener noreferrer';
      row.append(link,document.createTextNode(' ↗'));
    } else row.append(cmd(item.name,'open '+item.name),document.createTextNode('  '),el('span','dim','[not published]'));
    container.append(row);
  }
}

function renderEntry(entry) {
  const row=el('div','line');
  row.append(el('span','fetch-key',entry.label+':'),document.createTextNode(' '));
  if(entry.command)row.append(cmd(entry.value,entry.command));
  else if(entry.href&&validUrl(entry.href)) {
    const link=el('a');link.href=entry.href;link.target='_blank';link.rel='noopener noreferrer';
    link.append(entry.icon?tail(entry.value,entry.icon):document.createTextNode(entry.value),document.createTextNode(' ↗'));
    row.append(link);
  } else if(entry.icon) {
    const index=entry.value.lastIndexOf(' ');
    if(index>=0)row.append(document.createTextNode(entry.value.slice(0,index+1)));
    row.append(tail(entry.value.slice(index+1),entry.icon));
  } else row.append(document.createTextNode(entry.value));
  return row;
}

export function renderNeofetch(container,config,theme,assignments) {
  const layout=el('div','fetch-layout');
  const penguin=el('pre','tux-art');
  penguin.setAttribute('role','img');
  penguin.setAttribute('aria-label','Rotating Linux Tux');
  penguin.setAttribute('aria-live','off');
  const info=el('div','fetch-info');
  const heading=el('div','line fetch-name',config.name);
  heading.append(el('span','dim','@'+config.host));
  info.append(heading,el('div','line fetch-separator','------------'));
  for(const entry of config.entries)info.append(renderEntry(entry));
  const work=el('div','fetch-coursework'),label=el('div','line');
  const button=cmd(config.coursework.label,config.coursework.command);
  button.classList.add('fetch-key');label.append(button,el('span','fetch-key',':'));
  const list=el('div');list.dataset.assignmentList='';
  renderAssignments(list,assignments);work.append(label,list);info.append(work);
  const shell=el('div','line');shell.append(el('span','fetch-key',config.shell.label+':'),document.createTextNode(' '));
  config.shell.commands.forEach((command,i)=>{
    if(i)shell.append(document.createTextNode(', '));shell.append(cmd(command,command));
  });
  info.append(shell);
  const palette=el('div','fetch-colors');
  palette.setAttribute('role','img');palette.setAttribute('aria-label','ANSI color palette');
  for(const colors of theme.ansi){
    const row=el('div','ansi-row');
    for(const color of colors){const cell=el('span');cell.style.setProperty('--ansi',color);row.append(cell);}
    palette.append(row);
  }
  info.append(palette);layout.append(penguin,info);container.append(layout);
  globalThis.TuxAscii.mount(penguin);
}

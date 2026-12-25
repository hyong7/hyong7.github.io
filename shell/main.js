import {FileSystem, HOME, PATH} from './fs.js';
import {commands, commandList, dispatch} from './registry.js';
import {parse} from './parser.js';

const assignments = [];
const terminal = document.querySelector('#terminal');
const workspace = document.querySelector('#workspace');
const splitPane = document.querySelector('#split-pane');
const scrollbar = document.querySelector('#terminal-scrollbar');
const scrollThumb = document.querySelector('#terminal-thumb');
const initial = document.querySelector('#initial');
const scrollback = document.querySelector('#scrollback');
const input = document.querySelector('#shell-input');
const terminalFrame = terminal.closest('.terminal-frame');
let activeWindow = 'terminal';
const cwdLabel = document.querySelector('#cwd');
const neofetchTemplate = document.querySelector('#neofetch-template');
let historyIndex=0, lastStatus=0;
const history=[];
const base=new URL('./',document.baseURI);
async function readText(path){
  const url=new URL(path.split('/').map(encodeURIComponent).join('/'),base);
  const response=await fetch(url,{cache:'no-cache'});
  if(!response.ok)throw Error(path+': HTTP '+response.status);
  return response.text();
}
const fs=new FileSystem(readText,commandList);
async function loadContent(){
  for(const [relative,text] of await fs.loadDocuments()){
    const match=relative.match(/^coursework\/(assignment-[^/]+)\.md$/);
    if(match)assignments.push({name:match[1],url:text.split(/\r?\n/).map(x=>x.trim()).find(validUrl)||''});
  }
  assignments.sort((a,b)=>a.name.localeCompare(b.name));
}
function el(tag, cls, text) { const node = document.createElement(tag); if (cls) node.className = cls; if (text !== undefined) node.textContent = text; return node; }
function cmd(label, command) { const b = el('button','cmd',label); b.type = 'button'; b.dataset.cmd = command; return b; }
function validUrl(s) { try { const u = new URL(s); return /^(https?):$/.test(u.protocol); } catch { return false; } }
function renderAssignments(container) {
  container.replaceChildren();
  for (const item of assignments) {
    const row = el('div','line entry');
    row.append(document.createTextNode('  '));
    if (validUrl(item.url)) { const link = el('a','',item.name); link.href = item.url; link.target = '_blank'; link.rel = 'noopener noreferrer'; row.append(link,document.createTextNode(' ↗')); }
    else row.append(cmd(item.name,`open ${item.name}`),document.createTextNode('  '),el('span','dim','[not published]'));
    container.append(row);
  }
}
function renderNeofetch(container) {
  const fragment=neofetchTemplate.content.cloneNode(true);
  const penguin=fragment.querySelector('.tux-art');
  renderAssignments(fragment.querySelector('[data-assignment-list]'));
  container.append(fragment);
  TuxAscii.mount(penguin);
}
function showAssignments() { const box = el('div','output'); renderAssignments(box); scrollback.append(box); }
function print(s='', cls='output') { if(s !== '') scrollback.append(el('div',cls,String(s).replace(/\n$/, ''))); }
function blank() { scrollback.append(el('div','half-gap')); }
function pathLabel() { return fs.cwd===HOME||fs.cwd.startsWith(HOME+'/') ? '~'+fs.cwd.slice(HOME.length) : fs.cwd; }
function updatePrompt() { cwdLabel.textContent = pathLabel(); }
function syncScroll() {
  const maximum=Math.max(0,terminal.scrollHeight-terminal.clientHeight);
  scrollbar.hidden=maximum===0;
  scrollbar.tabIndex=maximum?0:-1;
  if(!maximum)return;
  const height=scrollbar.clientHeight;
  const size=Math.max(10,height*terminal.clientHeight/terminal.scrollHeight);
  scrollThumb.style.height=size+'px';
  scrollThumb.style.top=(height-size)*terminal.scrollTop/maximum+'px';
  scrollbar.setAttribute('aria-valuenow',String(Math.round(100*terminal.scrollTop/maximum)));
}
let dragOffset=null;
function dragScroll(y) { const track=scrollbar.getBoundingClientRect();const thumb=scrollThumb.getBoundingClientRect();const travel=track.height-thumb.height;if(travel>0){const ratio=Math.max(0,Math.min(1,(y-track.top-dragOffset)/travel));terminal.scrollTop=ratio*(terminal.scrollHeight-terminal.clientHeight);syncScroll();} }
scrollbar.addEventListener('pointerdown',event=>{const thumb=scrollThumb.getBoundingClientRect();dragOffset=event.target===scrollThumb?event.clientY-thumb.top:thumb.height/2;scrollbar.setPointerCapture(event.pointerId);dragScroll(event.clientY);event.preventDefault();});
scrollbar.addEventListener('pointermove',event=>{if(dragOffset!==null)dragScroll(event.clientY);});
scrollbar.addEventListener('pointerup',()=>{dragOffset=null;});
scrollbar.addEventListener('pointercancel',()=>{dragOffset=null;});
scrollbar.addEventListener('keydown',event=>{const steps={ArrowUp:-32,ArrowDown:32,PageUp:-terminal.clientHeight,PageDown:terminal.clientHeight,Home:-terminal.scrollHeight,End:terminal.scrollHeight};if(event.key in steps){event.preventDefault();terminal.scrollTop+=steps[event.key];}});
terminal.addEventListener('scroll',syncScroll,{passive:true});
const scrollObserver=new ResizeObserver(syncScroll);scrollObserver.observe(terminal);scrollObserver.observe(initial);scrollObserver.observe(scrollback);
function focusWindow(name=activeWindow) {
  activeWindow=name==='side'&&workspace.classList.contains('split')?'side':'terminal';
  (activeWindow==='side'?splitPane:input).focus({preventScroll:true});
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
function showPrompt() { terminal.scrollTop = terminal.scrollHeight;syncScroll(); }
function clear() { initial.hidden = true; scrollback.replaceChildren(); }
function home() { clear(); echoPrompt('neofetch'); renderNeofetch(scrollback); terminal.scrollTop = 0; }
function echoPrompt(raw) { const row=el('div','line echo'); row.append(el('span','prompt-user','yung:'),el('span','prompt-path',pathLabel()),el('span','dim','$ '),document.createTextNode(raw));scrollback.append(row); }
const ui={
  clear, home, showAssignments, updatePrompt,
  neofetch:()=>renderNeofetch(scrollback),
  toggleSplit(){const opened=workspace.classList.toggle('split');splitPane.setAttribute('aria-hidden',String(!opened));if(!opened)focusWindow('terminal');setTimeout(showPrompt,320);},
  openAssignment(item){const a=el('a','','Open '+item.name+' \u2197');a.href=item.url;a.target='_blank';a.rel='noopener noreferrer';scrollback.append(a);window.open(item.url,'_blank','noopener,noreferrer');}
};
let running=false;
const pending=[];
async function run(raw){
  raw=raw.trim();if(!raw)return;
  if(running){pending.push(raw);return;}
  running=true;history.push(raw);historyIndex=history.length;echoPrompt(raw);
  try{
    const pipeline=parse(raw,{HOME,PATH,USER:'yung',SHELL:'yung-sh',PWD:fs.cwd,OLDPWD:fs.previous,'?':lastStatus});
    let stdout='';
    for(const argv of pipeline){
      const output=await dispatch(argv,{fs,home:HOME,user:'yung',history,assignments,ui,stdin:stdout,direct:pipeline.length===1});
      if(output.stderr)print(output.stderr,'output dim');
      stdout=output.stdout;lastStatus=output.code;
    }
    if(stdout)print(stdout);
  }catch(error){lastStatus=error.code||2;print(error.message,'output dim');}
  if(raw!=='clear'&&raw!=='home')blank();showPrompt();
  running=false;if(pending.length)run(pending.shift());
}
function completionCandidates(words){
  const prefix=words.at(-1);
  if(words.length===1&&!prefix.includes('/'))return [...commands.keys()].sort();
  if(words[0]==='open'&&!prefix.includes('/'))return assignments.map(a=>a.name);
  const slash=prefix.lastIndexOf('/'),dir=slash<0?'.':prefix.slice(0,slash+1),stem=slash<0?'':prefix.slice(0,slash+1);
  if(!fs.isDirectory(dir))return [];
  return fs.list(dir).map(a=>stem+a.name+(a.dir?'/':''));
}
document.querySelector('#shell-form').addEventListener('submit',event=>{event.preventDefault();run(input.value);input.value='';focusWindow('terminal');});
terminal.addEventListener('click',event=>{ const button=event.target.closest('[data-cmd]');if(button){run(button.dataset.cmd);focusWindow('terminal');return;}if(!event.target.closest('a,button,input')&&!window.getSelection()?.toString())focusWindow('terminal');});
input.addEventListener('keydown',event=>{
  if(event.key==='ArrowUp'){event.preventDefault();historyIndex=Math.max(0,historyIndex-1);input.value=history[historyIndex]||'';}
  if(event.key==='ArrowDown'){event.preventDefault();historyIndex=Math.min(history.length,historyIndex+1);input.value=history[historyIndex]||'';}
  if(event.key==='Tab'){event.preventDefault();if(input.value){const words=input.value.split(/\s+/);const prefix=words.at(-1);const candidates=completionCandidates(words);const matches=candidates.filter(a=>a.startsWith(prefix));if(matches.length===1){words[words.length-1]=matches[0];input.value=words.join(' ')+(matches[0].endsWith('/')?'':' ');}else if(matches.length>1){echoPrompt(input.value);print(matches.join('  '));showPrompt();}}}
  if(event.ctrlKey&&event.key.toLowerCase()==='l'){event.preventDefault();clear();}
  if(event.ctrlKey&&event.key.toLowerCase()==='c'&&!window.getSelection()?.toString()){event.preventDefault();echoPrompt(input.value+'^C');lastStatus=130;input.value='';blank();showPrompt();}
});
function reveal(){if(workspace.classList.contains('ready'))return;workspace.classList.add('ready');syncScroll();focusWindow('terminal');}
async function start() {
  try { await loadContent(); } catch (error) { console.error(error); }
  await run('neofetch');
  terminal.scrollTop=0;
  setTimeout(reveal,1500);
  if(document.fonts?.ready)document.fonts.ready.then(reveal);else reveal();
}
start();

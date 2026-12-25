import {FileSystem,PATH} from './fs.js';
import {commands,commandList,dispatch} from './registry.js';
import {parse} from './parser.js';
import {el,validUrl} from '../term/dom.js';
import {renderNeofetch} from '../term/neofetch.js';
import {browseCoursework} from '../term/coursework.js?v=coursework-status-2';

export async function startShell({config,readText,term,wm}) {
  const {shell,theme}=config,HOME=shell.home;
  const {terminal,scrollback,input,cwdLabel,form,showPrompt,clear,blank,print}=term;
  const {focusWindow,toggleSplit,reveal}=wm;
  const fs=new FileSystem(readText,commandList,shell.home);
  for(const [path,text] of config.documents)fs.add('/'+path,text);
  const history=[],assignments=[];
  let historyIndex=0,lastStatus=0;
  async function loadContent(){
    for(const [relative,text] of await fs.loadDocuments()){
      const match=relative.match(/^coursework\/(assignment-[^/]+)\.md$/);
      if(match)assignments.push({name:match[1],url:text.split(/\r?\n/).map(x=>x.trim()).find(validUrl)||''});
    }
    assignments.sort((a,b)=>a.name.localeCompare(b.name));
  }
  function pathLabel(){return fs.cwd===HOME||fs.cwd.startsWith(HOME+'/')?'~'+fs.cwd.slice(HOME.length):fs.cwd;}
  function updatePrompt(){cwdLabel.textContent=pathLabel();}
  function echoPrompt(raw){term.echoPrompt(raw,pathLabel());}
  function neofetch(){renderNeofetch(scrollback,config.neofetch,theme,assignments);}
  function showAssignments(){return browseCoursework({term,assignments,path:'~/coursework',open:item=>window.open(item.url,'_blank','noopener,noreferrer')});}
  function home(){clear();echoPrompt('neofetch');neofetch();terminal.scrollTop=0;}
  const ui={clear,home,showAssignments,updatePrompt,neofetch,toggleSplit,
    openAssignment(item){const a=el('a','','Open '+item.name+' ↗');a.href=item.url;a.target='_blank';a.rel='noopener noreferrer';scrollback.append(a);window.open(item.url,'_blank','noopener,noreferrer');}
  };
  let running=false;
  const pending=[];
  async function run(raw){
    raw=raw.trim();if(!raw)return;
    if(running){pending.push(raw);return;}
    running=true;history.push(raw);historyIndex=history.length;echoPrompt(raw);
    try{
      const pipeline=parse(raw,{HOME,PATH,USER:shell.user,SHELL:shell.name,PWD:fs.cwd,OLDPWD:fs.previous,'?':lastStatus});
      let stdout='';
      for(const argv of pipeline){
        const output=await dispatch(argv,{fs,home:HOME,user:shell.user,shellName:shell.name,neofetch:config.neofetch,history,assignments,ui,stdin:stdout,direct:pipeline.length===1});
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
  form.addEventListener('submit',event=>{event.preventDefault();run(input.value);input.value='';focusWindow('terminal');});
  terminal.addEventListener('click',event=>{ if(term.isTakenOver())return;const button=event.target.closest('[data-cmd]');if(button){run(button.dataset.cmd);focusWindow('terminal');return;}if(!event.target.closest('a,button,input')&&!window.getSelection()?.toString())focusWindow('terminal');});
  input.addEventListener('keydown',event=>{
    if(event.key==='ArrowUp'){event.preventDefault();historyIndex=Math.max(0,historyIndex-1);input.value=history[historyIndex]||'';}
    if(event.key==='ArrowDown'){event.preventDefault();historyIndex=Math.min(history.length,historyIndex+1);input.value=history[historyIndex]||'';}
    if(event.key==='Tab'){event.preventDefault();if(input.value){const words=input.value.split(/\s+/);const prefix=words.at(-1);const candidates=completionCandidates(words);const matches=candidates.filter(a=>a.startsWith(prefix));if(matches.length===1){words[words.length-1]=matches[0];input.value=words.join(' ')+(matches[0].endsWith('/')?'':' ');}else if(matches.length>1){echoPrompt(input.value);print(matches.join('  '));showPrompt();}}}
    if(event.ctrlKey&&event.key.toLowerCase()==='l'){event.preventDefault();clear();}
    if(event.ctrlKey&&event.key.toLowerCase()==='c'&&!window.getSelection()?.toString()){event.preventDefault();echoPrompt(input.value+'^C');lastStatus=130;input.value='';blank();showPrompt();}
  });
  
  try {await loadContent();}catch(error){console.error(error);}
  await run(shell.startup);
  terminal.scrollTop=0;
  setTimeout(reveal,1500);
  if(document.fonts?.ready)document.fonts.ready.then(reveal);else reveal();
}

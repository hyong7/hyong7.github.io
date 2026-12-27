import {FileSystem,PATH} from './fs.js';
import {commands,commandList,dispatch} from './registry.js';
import {parse} from './parser.js';
import {result} from './args.js';
import {buildCourses,isOpenAccess} from './coursework.js';
import {renderNeofetch} from '../term/neofetch.js';
import {renderBio} from '../term/bio.js';
import {browseCoursework} from '../term/coursework.js';
import {createTerminal} from '../term/view.js';
import {showMusic} from '../term/music.js';

export async function runStartup(startup,run){
  const list=Array.isArray(startup)?startup:[startup];
  for(const command of list)if(typeof command==='string'&&command.trim())await run(command);
}

// Allocate stable startup panes first. A long-running foreground program
// (music) must never block the creation or reveal of the other panes.
export async function runStartupLayout(shell,main,spawn,onError=()=>{}){
  await runStartup(shell.startup,command=>main.run(command,{initial:true}));
  const sessions=[main],entries=shell.startupPanes||[];
  for(const entry of entries){
    const parent=sessions[entry.from];
    if(!parent||typeof entry.command!=='string'||!entry.command.trim())throw Error('Invalid startup pane');
    sessions.push(spawn(parent));
  }
  entries.forEach((entry,i)=>{
    const session=sessions[i+1];
    void session.run(entry.command,{initial:true}).catch(error=>onError(session,error));
  });
  return sessions;
}

export async function startShell({config,readText,term,wm}) {
  const {shell,theme}=config,HOME=shell.home,fs=new FileSystem(readText,commandList,HOME,shell.cwd);
  for(const [path,text] of config.documents)fs.add('/'+path,text);
  let documents=[];
  const documentErrors=[];
  try{documents=await fs.loadDocuments((path,error)=>documentErrors.push(path+': '+error.message));}
  catch(error){documentErrors.push(error.message);}
  const courses=buildCourses(config.coursework,documents),assignments=courses.flatMap(course=>course.assignments);
  const musicFiles=new Map();
  let serial=0;

  // Each leaf owns its filesystem cursor, history, queue and cancellation.
  function createSession(term,fs,token,{commandPane=false}={}){
    const {terminal,scrollback,input,cwdLabel,form,showPrompt,clear,print}=term,signal=token.signal;
    const history=[];
    let historyIndex=0,lastStatus=0,queue=Promise.resolve();
    const alive=()=>wm.isCurrent(token)&&!signal.aborted;
    function pathLabel(){return fs.cwd===HOME||fs.cwd.startsWith(HOME+'/')?'~'+fs.cwd.slice(HOME.length):fs.cwd;}
    function updatePrompt(){cwdLabel.textContent=pathLabel();}
    function echoPrompt(raw){term.echoPrompt(raw,pathLabel());}
    function neofetch(){term.own(renderNeofetch(scrollback,config.neofetch,theme,courses));}
    function home(){clear();echoPrompt('neofetch');neofetch();}
    function spawn({axis,focus=true,commandPane=false}={}){
      if(!wm.canSplit(token,axis))throw Error('split limit reached (two levels)');
      const childTerm=createTerminal(shell,'-pane-'+(++serial));
      let childToken;
      try{childToken=wm.split(token,childTerm,{axis,focus});}
      catch(error){childTerm.dispose();throw error;}
      return createSession(childTerm,fs.fork(),childToken,{commandPane});
    }
    function startTmux(command,axis){
      const child=spawn({axis,commandPane:command!==undefined});
      if(command!==undefined){
        // A transient command owns only its own leaf, not its parent or siblings.
        void child.run(command).then(output=>{
          if(!wm.isCurrent(child.token))return;
          wm.close(child.token);
          if(!alive())return;
          if(output.stderr)print(output.stderr,'output dim');
          if(output.stdout)print(output.stdout);
          if(!term.isTakenOver())showPrompt();
        }).catch(error=>{
          if(wm.isCurrent(child.token))wm.close(child.token);
          if(alive())print(error.message,'output dim');
        });
      }
      return '';
    }
    function context(direct=true,stdin=''){
      return {fs,home:HOME,user:shell.user,shellName:shell.name,neofetch:config.neofetch,music:config.music,history,assignments,courses,ui,stdin,direct};
    }
    async function open(target){
      if(!target)return startTmux();
      // Explicit command panes and max-depth leaves reuse only their own viewport.
      // An in-place reader restores the same shell/picker when it exits.
      if(commandPane||!wm.canSplit(token))return wm.read(token,target);
      const child=spawn({commandPane:true});
      // Pass the actual assignment object, not its possibly non-unique name.
      void wm.read(child.token,target).catch(error=>{
        if(alive())print(error.message,'output dim');
      }).finally(()=>{
        if(wm.isCurrent(child.token))wm.close(child.token);
      });
      return '';
    }
    function showAssignments(course){
      return browseCoursework({term,courses,path:'~/coursework',initialCourse:course,signal,
        open:item=>{void open(item).catch(error=>{if(alive())print(error.message,'output dim');});}});
    }
    const ui={clear,home,showAssignments,updatePrompt,neofetch,bio:biography=>renderBio(scrollback,biography),open,tmux:startTmux,music:()=>showMusic({term,config:config.music,files:musicFiles,signal})};
    async function execute(raw,{initial=false}={}){
      raw=raw.trim();if(!raw||!alive())return result();
      history.push(raw);historyIndex=history.length;
      term.beginCommand(raw,pathLabel());
      let stdout='',stderr='';
      try{
        const pipeline=parse(raw,{HOME,PATH,USER:shell.user,SHELL:shell.name,PWD:fs.cwd,OLDPWD:fs.previous,'?':lastStatus});
        for(const argv of pipeline){
          const output=await dispatch(argv,context(pipeline.length===1,stdout));
          if(!alive())return result('',130);
          if(output.stderr){stderr+=output.stderr;print(output.stderr,'output dim');}
          stdout=output.stdout;lastStatus=output.code;
        }
        if(stdout)print(stdout);
      }catch(error){lastStatus=error.code||2;stderr=error.message+'\n';if(alive())print(stderr,'output dim');}
      finally{
        if(alive()){
          term.endCommand({top:initial||raw==='home'});
          if(wm.isActive(token))wm.focusWindow(token);
        }
      }
      return result(stdout,lastStatus,stderr);
    }
    function run(raw,options){
      const task=queue.then(()=>execute(raw,options));queue=task.catch(()=>{});return task;
    }
    // Prefix splits are immediate, even when a foreground process owns the prompt.
    token.onSplit=axis=>{if(alive()&&wm.canSplit(token,axis))startTmux(undefined,axis);};
    function completionCandidates(words){
      const prefix=words.at(-1);
      if(words.length===1&&!prefix.includes('/'))return [...commands.keys()].sort();
      if(words[0]==='open'&&!prefix.includes('/'))return assignments.map(a=>a.name);
      if(words[0]==='coursework'&&!prefix.includes('/'))return courses.filter(isOpenAccess).map(course=>course.id);
      const slash=prefix.lastIndexOf('/'),dir=slash<0?'.':prefix.slice(0,slash+1),stem=slash<0?'':prefix.slice(0,slash+1);
      if(!fs.isDirectory(dir))return [];
      return fs.list(dir).map(a=>stem+a.name+(a.dir?'/':''));
    }
    form.addEventListener('submit',event=>{
      event.preventDefault();const raw=input.value;
      if(!raw.trim()){input.value='';return;}
      wm.focusWindow(token);void run(raw);
    });
    terminal.addEventListener('click',event=>{
      if(term.isTakenOver())return;
      const button=event.target.closest('[data-cmd]');
      if(button){wm.focusWindow(token);void run(button.dataset.cmd);return;}
      if(!event.target.closest('a,button,input')&&!window.getSelection()?.toString())wm.focusWindow(token);
    });
    input.addEventListener('keydown',event=>{
      if(event.defaultPrevented)return;
      if(event.key==='ArrowUp'){event.preventDefault();historyIndex=Math.max(0,historyIndex-1);input.value=history[historyIndex]||'';}
      if(event.key==='ArrowDown'){event.preventDefault();historyIndex=Math.min(history.length,historyIndex+1);input.value=history[historyIndex]||'';}
      if(event.key==='Tab'){event.preventDefault();if(input.value){const words=input.value.split(/\s+/);const prefix=words.at(-1);const candidates=completionCandidates(words);const matches=candidates.filter(a=>a.startsWith(prefix));if(matches.length===1){words[words.length-1]=matches[0];input.value=words.join(' ')+(matches[0].endsWith('/')?'':' ');}else if(matches.length>1){echoPrompt(input.value);print(matches.join('  '));showPrompt();}}}
      if(event.ctrlKey&&event.key.toLowerCase()==='l'){event.preventDefault();clear();showPrompt();}
      if(event.ctrlKey&&event.key.toLowerCase()==='c'&&!window.getSelection()?.toString()){event.preventDefault();term.beginCommand(input.value+'^C',pathLabel());lastStatus=130;term.endCommand();term.focus();}
    });
    updatePrompt();
    return {run,spawn,token,term};
  }

  const main=createSession(term,fs,wm.initial);
  await runStartupLayout(shell,main,parent=>parent.spawn({focus:false}),(session,error)=>{
    if(wm.isCurrent(session.token))session.term.print(error.message,'output dim');
  });
  if(documentErrors.length)term.print('Some coursework content is unavailable:\n'+documentErrors.join('\n'),'output dim');
  term.terminal.scrollTop=0;
  setTimeout(wm.reveal,650);
  if(document.fonts?.ready)document.fonts.ready.then(wm.reveal);else wm.reveal();
}

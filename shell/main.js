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

const quote=value=>"'"+String(value).replace(/'/g,"'\\''")+"'";

// Run startup commands through the normal shell queue, keeping legacy string
// configuration compatible. A command-driven tmux pane returns immediately
// while its foreground music process remains active in that pane.
export async function runStartup(startup,run){
  const commands=Array.isArray(startup)?startup:[startup];
  for(const command of commands){
    if(typeof command==='string'&&command.trim())await run(command);
  }
}

export async function startShell({config,readText,term,wm}) {
  const {shell,theme}=config,HOME=shell.home;
  const fs=new FileSystem(readText,commandList,HOME,shell.cwd);
  for(const [path,text] of config.documents)fs.add('/'+path,text);
  let documents=[];
  const documentErrors=[];
  try{documents=await fs.loadDocuments((path,error)=>documentErrors.push(path+': '+error.message));}
  catch(error){documentErrors.push(error.message);}
  const courses=buildCourses(config.coursework,documents);
  const assignments=courses.flatMap(course=>course.assignments);
  const musicFiles=new Map();

  // Each pane has its own cwd, history, input and foreground command queue.
  function createSession(term,fs,token=null,signal){
    const {terminal,scrollback,input,cwdLabel,form,showPrompt,clear,blank,print}=term;
    const history=[];
    let historyIndex=0,lastStatus=0,queue=Promise.resolve();
    const pane=token?'side':'terminal';
    const alive=()=>!signal?.aborted;
    function pathLabel(){return fs.cwd===HOME||fs.cwd.startsWith(HOME+'/')?'~'+fs.cwd.slice(HOME.length):fs.cwd;}
    function updatePrompt(){cwdLabel.textContent=pathLabel();}
    function echoPrompt(raw){term.echoPrompt(raw,pathLabel());}
    function neofetch(){term.own(renderNeofetch(scrollback,config.neofetch,theme,courses));}
    function home(){clear();echoPrompt('neofetch');neofetch();terminal.scrollTop=0;}
    function openCommand(target){return 'open '+quote(target.name);}
    function startTmux(command){
      if(token)throw Error('already inside tmux');
      const childTerm=createTerminal(shell,'-tmux');
      const childFs=fs.fork();
      const controller=new AbortController();
      const childToken=wm.split(childTerm,()=>controller.abort());
      const child=createSession(childTerm,childFs,childToken,controller.signal);
      // A command-driven pane owns the child process lifetime. A bare tmux
      // stays interactive until its pane is killed with the tmux prefix.
      if(command!==undefined){
        void child.run(command).then(output=>{
          if(!wm.isCurrent(childToken))return;
          wm.close(childToken);
          // Preserve ordinary command output after short-lived panes exit.
          if(output.stderr)print(output.stderr,'output dim');
          if(output.stdout)print(output.stdout);
          showPrompt();
        });
      }
      return '';
    }
    function context(direct=true,stdin=''){
      return {fs,home:HOME,user:shell.user,shellName:shell.name,neofetch:config.neofetch,music:config.music,history,assignments,courses,ui,stdin,direct};
    }
    async function open(target){
      if(token){
        if(!target){wm.close(token);return '';}
        return wm.read(token,target);
      }
      if(!target){if(wm.hasPane())wm.close();else startTmux();return '';}
      return dispatch(['tmux','-c',openCommand(target)],context());
    }
    function showAssignments(course){
      return browseCoursework({term,courses,path:'~/coursework',initialCourse:course,signal,
        open:item=>token?open(item):dispatch(['tmux','-c',openCommand(item)],context())});
    }
    const ui={clear,home,showAssignments,updatePrompt,neofetch,bio:biography=>renderBio(scrollback,biography),open,tmux:startTmux,music:()=>showMusic({term,config:config.music,files:musicFiles,signal})};
    async function execute(raw){
      raw=raw.trim();if(!raw||!alive())return result();
      history.push(raw);historyIndex=history.length;echoPrompt(raw);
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
      }catch(error){lastStatus=error.code||2;stderr=error.message+'\\n';if(alive())print(error.message,'output dim');}
      if(alive()){if(raw!=='clear'&&raw!=='home')blank();showPrompt();}
      return result(stdout,lastStatus,stderr);
    }
    function run(raw){
      const task=queue.then(()=>execute(raw));queue=task.catch(()=>{});return task;
    }
    function completionCandidates(words){
      const prefix=words.at(-1);
      if(words.length===1&&!prefix.includes('/'))return [...commands.keys()].sort();
      if(words[0]==='open'&&!prefix.includes('/'))return assignments.map(a=>a.name);
      if(words[0]==='coursework'&&!prefix.includes('/'))return courses.filter(isOpenAccess).map(course=>course.id);
      const slash=prefix.lastIndexOf('/'),dir=slash<0?'.':prefix.slice(0,slash+1),stem=slash<0?'':prefix.slice(0,slash+1);
      if(!fs.isDirectory(dir))return [];
      return fs.list(dir).map(a=>stem+a.name+(a.dir?'/':''));
    }
    form.addEventListener('submit',event=>{event.preventDefault();const raw=input.value;input.value='';wm.focusWindow(pane);run(raw);});
    terminal.addEventListener('click',event=>{
      if(term.isTakenOver())return;
      const button=event.target.closest('[data-cmd]');
      if(button){wm.focusWindow(pane);run(button.dataset.cmd);return;}
      if(!event.target.closest('a,button,input')&&!window.getSelection()?.toString())wm.focusWindow(pane);
    });
    input.addEventListener('keydown',event=>{
      if(event.defaultPrevented)return;
      if(event.key==='ArrowUp'){event.preventDefault();historyIndex=Math.max(0,historyIndex-1);input.value=history[historyIndex]||'';}
      if(event.key==='ArrowDown'){event.preventDefault();historyIndex=Math.min(history.length,historyIndex+1);input.value=history[historyIndex]||'';}
      if(event.key==='Tab'){event.preventDefault();if(input.value){const words=input.value.split(/\\s+/);const prefix=words.at(-1);const candidates=completionCandidates(words);const matches=candidates.filter(a=>a.startsWith(prefix));if(matches.length===1){words[words.length-1]=matches[0];input.value=words.join(' ')+(matches[0].endsWith('/')?'':' ');}else if(matches.length>1){echoPrompt(input.value);print(matches.join('  '));showPrompt();}}}
      if(event.ctrlKey&&event.key.toLowerCase()==='l'){event.preventDefault();clear();}
      if(event.ctrlKey&&event.key.toLowerCase()==='c'&&!window.getSelection()?.toString()){event.preventDefault();echoPrompt(input.value+'^C');lastStatus=130;input.value='';blank();showPrompt();}
    });
    updatePrompt();
    return {run};
  }

  const main=createSession(term,fs);
  await runStartup(shell.startup,main.run);
  if(documentErrors.length){
    term.print('Some coursework content is unavailable:\n'+documentErrors.join('\n'),'output dim');term.blank();
  }
  term.terminal.scrollTop=0;
  setTimeout(wm.reveal,1500);
  if(document.fonts?.ready)document.fonts.ready.then(wm.reveal);else wm.reveal();
}

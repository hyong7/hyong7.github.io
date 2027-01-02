import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {signature} from '../assets/bio-signature.js';
import {FileSystem, PATH} from '../shell/fs.js';
import {commands,commandList,dispatch} from '../shell/registry.js';
import {parse} from '../shell/parser.js';
import {loadConfig} from '../shell/config.js';
import {runStartup,runStartupLayout} from '../shell/main.js';
import {buildCourses,isOpenAccess} from '../shell/coursework.js';
import {pickerAction,normalizePickerKey} from '../term/coursework.js';
import {readerAction,readerHints,readerPageUrl} from '../wm/reader.js';
import {canJumpToBottom,goToBottom} from '../term/display.js';
import {createPrefix,shouldExitOnEscape} from '../wm/tmux.js';
import {createRadioQueue,createRadioStation,flattenMusic,radioTracks,formatTime,musicAction} from '../shell/music.js';

const config=await loadConfig(path=>readFile(new URL('../'+path,import.meta.url),'utf8'));
const HOME=config.shell.home;

async function context(cwd=HOME){
  const fs=new FileSystem(path=>readFile(new URL('../'+path,import.meta.url),'utf8'),commandList,HOME,cwd);
  for(const [path,text] of config.documents)fs.add('/'+path,text);
  const courses=buildCourses(config.coursework,await fs.loadDocuments());
  const assignments=courses.flatMap(course=>course.assignments);
  const calls=[];
  return {fs,home:HOME,user:config.shell.user,shellName:config.shell.name,neofetch:config.neofetch,music:config.music,history:['neofetch'],assignments,courses,direct:true,stdin:'',ui:{updatePrompt(){},open(target){calls.push(target||'split');},tmux(command,axis){calls.push(['tmux',command,axis]);return '';},home(){calls.push('home');},clear(){calls.push('clear');},neofetch(){calls.push('neofetch');},bio(document){calls.push(['bio',document]);},music(){calls.push('music');},showAssignments(course){calls.push(course?.id||'coursework');}},calls};
}
test('each command has an independent module; builtins are not fake executables',async()=>{
  const c=await context();
  assert.equal(commands.size,23);
  assert(c.fs.exists('/bin/music'));
  assert(c.fs.exists('/etc/music.json'));
  assert(c.fs.exists('/bin/tmux'));
  assert(c.fs.exists('/bin/ls'));
  assert(c.fs.exists('/etc/neofetch.json'));
  assert(c.fs.exists('/bin/pwd'));
  assert(!c.fs.exists('/bin/cd'));
  assert(!c.fs.exists('/bin/history'));
  assert(!c.fs.exists('/bin/exit'));
  assert((await c.fs.read('/bin/ls')).includes("name:'ls'"));
  assert.equal((await dispatch(['/bin/whoami'],c)).stdout,'yung\n');
  assert.equal((await dispatch(['missing'],c)).code,127);
  assert.equal((await dispatch(['/home/yung/profile.md'],c)).code,126);
});
test('files, cwd, PATH and shell expansion',async()=>{
  const c=await context();
  assert((await dispatch(['tree','~'],c)).stdout.includes('assignment-03.md'));
  assert((await dispatch(['tree','/bin'],c)).stdout.includes('ls'));
  assert.equal((await dispatch(['cd','/bin'],c)).code,0);
  assert.equal((await dispatch(['./pwd'],c)).stdout,'/bin\n');
  assert.equal((await dispatch(['cd','-'],c)).stdout,HOME+'\n');
  assert.deepEqual(parse("echo \"$HOME\" '$PATH' $? | wc -w",{HOME,PATH,'?':1}),[['echo',HOME,'$PATH','1'],['wc','-w']]);
});
test('homepage starts at the filesystem root and retains a real HOME',async()=>{
  const c=await context(config.shell.cwd);
  assert.equal((await dispatch(['pwd'],c)).stdout,'/\n');
  assert.equal((await dispatch(['ls'],c)).stdout,'bin  etc  home\n');
  const tree=(await dispatch(['tree','-L','2'],c)).stdout;
  assert.match(tree,/bin\//);assert.match(tree,/etc\//);assert.match(tree,/yung\//);
  assert.equal((await dispatch(['cat','~/profile.md'],c)).stdout,await c.fs.read(HOME+'/profile.md'));
  assert.equal((await dispatch(['cd'],c)).code,0);
  assert.equal((await dispatch(['pwd'],c)).stdout,HOME+'\n');
  assert.equal((await dispatch(['cd','-'],c)).stdout,'/\n');
  assert.equal((await dispatch(['cd','/bin'],c)).code,0);
  assert.equal((await dispatch(['./whoami'],c)).stdout,'yung\n');
});
test('bio replaces the profile command and remains accessible from root',async()=>{
  const c=await context(config.shell.cwd);
  assert(c.fs.exists('/bin/bio'));
  assert(!c.fs.exists('/bin/profile'));
  const doc=await c.fs.read(HOME+'/profile.md');
  assert.equal(doc.split('\n')[0],'# Bio');
  assert(!config.neofetch.entries.some(entry=>entry.label==='Class'));
  assert.equal((await dispatch(['bio'],c)).stdout,'');
  assert.equal((await dispatch(['/bin/bio'],c)).stdout,'');
  assert.deepEqual(c.calls,[['bio',doc],['bio',doc]]);
  assert.equal((await dispatch(['bio','--stdout'],c)).stdout,doc);
  assert.equal((await dispatch(['bio'],{...c,direct:false})).stdout,doc);
  assert.equal(c.calls.length,2);
  assert.equal((await dispatch(['bio','--invalid'],c)).code,2);
  assert.equal((await dispatch(['profile'],c)).code,127);
  assert.deepEqual(config.neofetch.shell.commands,['coursework','help','bio']);
  assert(config.neofetch.entries.some(entry=>entry.command==='bio'&&entry.value==='bio'));
});
test('signature is a rectangular, local Braille character drawing',()=>{
  const rows=signature.split('\n');
  assert.equal(rows.length,36);
  assert(rows.every(row=>row.length===20&&/^[\u2800-\u28ff]+$/u.test(row)));
  assert([...signature].filter(c=>c>'\u2800'&&c<='\u28ff').length>100);
});
test('bio waits for its foreground screen to exit, while stdout remains immediate',async()=>{
  const c=await context();let finish,started;
  const entered=new Promise(resolve=>{started=resolve;});
  c.ui.bio=()=>new Promise(resolve=>{finish=resolve;started();});
  let done=false;
  const pending=dispatch(['bio'],c).then(result=>{done=true;return result;});
  await entered;assert.equal(done,false);
  assert.match((await dispatch(['bio','--stdout'],c)).stdout,/# /);
  finish();assert.equal((await pending).code,0);
});
test('GNU-style option parsing and pipeline output',async()=>{
  const c=await context();
  const a=await dispatch(['cat','-n','profile.md'],c);
  assert.match(a.stdout,/^\s+1\t# /);
  const raw=await dispatch(['cat','profile.md'],c);
  assert.equal(raw.stdout,await c.fs.read('profile.md'));
  const count=await dispatch(['wc','-lw'],{...c,stdin:raw.stdout,direct:false});
  assert.equal(count.stdout,(raw.stdout.match(/\n/g)||[]).length+' '+raw.stdout.trim().split(/\s+/).length+'\n');
  const matches=raw.stdout.split('\n').map((line,index)=>({line,index})).filter(({line})=>/soochow/i.test(line));
  assert(matches.length>0);
  assert.equal((await dispatch(['grep','-in','soochow','profile.md'],c)).stdout,matches.map(({line,index})=>(index+1)+':'+line+'\n').join(''));
  assert.equal((await dispatch(['grep','-F','not here','profile.md'],c)).code,1);
  assert.equal((await dispatch(['head','--lines=1','profile.md'],c)).stdout,raw.stdout.split('\n')[0]+'\n');
  assert.equal((await dispatch(['tail','-n1','profile.md'],c)).stdout,raw.stdout.trimEnd().split('\n').at(-1)+'\n');
  assert.match(raw.stdout,/Mail1: h\.yongqi@outlook\.com/);
  assert.match(raw.stdout,/Mail2: yqhe@stu\.suda\.edu\.cn/);
  assert.equal((await dispatch(['head','-n','-1'],{...c,stdin:'x\ny\nz\n'})).stdout,'x\ny\n');
  assert.equal((await dispatch(['cat','--','-'],{...c,stdin:'ok\n'})).stdout,'ok\n');
  assert.equal((await dispatch(['ls','--invalid'],c)).code,2);
  assert((await dispatch(['ls','--help'],c)).stdout.includes('Usage: ls'));
});
test('homepage commands retain their UI behavior and conditional test status',async()=>{
  const c=await context();
  await dispatch(['test'],c);
  await dispatch(['neofetch'],c);
  await dispatch(['coursework'],c);
  assert.deepEqual(c.calls,['split','neofetch','coursework']);
  assert.equal((await dispatch(['test','-f','profile.md'],c)).code,0);
  assert.equal((await dispatch(['test','1','-eq','2'],c)).code,1);
});

test('open and bare test use the same split window method',async()=>{
  const c=await context();
  const item=c.assignments.find(x=>x.name==='assignment-02');
  assert.equal((await dispatch(['open'],c)).code,0);
  assert.equal((await dispatch(['test'],c)).code,0);
  assert.equal((await dispatch(['open','assignment-02'],c)).code,0);
  assert.equal((await dispatch(['open',item.url],c)).code,0);
  const third=c.assignments.find(x=>x.name==='assignment-03');
  assert.equal(third.url,'https://hyong7.github.io/content/coursework/assignment-03.html');
  assert.equal((await dispatch(['open','assignment-03'],c)).code,0);
  const draft={...c,assignments:[{name:'draft',url:''}]};
  assert.equal((await dispatch(['open','draft'],draft)).code,1);
  assert.equal((await dispatch(['test'],{...c,direct:false})).code,1);
  assert.deepEqual(c.calls,['split','split',item,{name:item.url,url:item.url},third]);
});

test('neofetch plain text uses the same configured profile as the terminal',async()=>{
  const c=await context();
  const output=await dispatch(['neofetch','--stdout'],c);
  assert.equal(output.code,0);
  assert(output.stdout.includes(config.neofetch.name+'@'+config.neofetch.host));
  for(const {label,value} of config.neofetch.entries)assert(output.stdout.includes(label+': '+value));
  assert(!output.stdout.includes('Time-series'));
  for(const course of c.courses)assert(output.stdout.includes('  '+course.name+'\n'));
  assert(!/assignment-\d|archived|open access/.test(output.stdout));
  assert.equal((await dispatch(['neofetch'],{...c,direct:false})).stdout,output.stdout);
});

test('coursework picker supports hjkl, arrows, Enter and exit',()=>{
  for(const key of ['j','ArrowDown'])assert.deepEqual(pickerAction(key,0,3),{type:'select',index:1});
  for(const key of ['k','ArrowUp'])assert.deepEqual(pickerAction(key,2,3),{type:'select',index:1});
  for(const key of ['h','ArrowLeft','q','Escape'])assert.deepEqual(pickerAction(key,1,3),{type:'exit'});
  for(const key of ['h','ArrowLeft'])assert.deepEqual(pickerAction(key,1,3,false,true),{type:'back'});
  for(const key of ['q','Escape'])assert.deepEqual(pickerAction(key,1,3,false,true),{type:'exit'});
  for(const key of ['l','ArrowRight','Enter'])assert.deepEqual(pickerAction(key,1,3),{type:'open',index:1});
  assert.deepEqual(pickerAction('j',2,3),{type:'select',index:2});
  assert.deepEqual(pickerAction('k',0,3),{type:'select',index:0});
  assert.deepEqual(pickerAction('c',0,3,true),{type:'exit'});
});
test('coursework awaits the TUI and preserves plain pipeline output',async()=>{
  const c=await context();let finish;
  c.ui.showAssignments=()=>new Promise(resolve=>{finish=resolve});
  let ended=false;const command=dispatch(['coursework'],c).then(result=>{ended=true;return result});
  await Promise.resolve();assert.equal(ended,false);
  finish();assert.equal((await command).code,0);
  const result=await dispatch(['coursework'],{...c,direct:false});
  assert.equal(result.stdout,c.courses.map(course=>course.name+'  ['+(isOpenAccess(course)?'open access':'archived')+']').join('\n')+'\n');
});

test('course catalog exposes only Introduction to AI and nests its assignments',async()=>{
  const c=await context();
  assert.deepEqual(c.courses.map(course=>course.name),['人工智能导论','计算机网络','计算机视觉','机器学习算法设计与分析','综合智能项目实践','数据结构']);
  const accessible=c.courses.filter(isOpenAccess);
  assert.equal(accessible.length,1);
  assert.equal(accessible[0].id,'intro-ai');
  assert.deepEqual(accessible[0].assignments.map(x=>x.name),['assignment-01','assignment-02','assignment-03']);
  assert(c.fs.exists('~/coursework/intro-ai/assignment-01.md'));
  assert(c.fs.exists('/etc/coursework.json'));
  assert.equal((await dispatch(['coursework','intro-ai'],c)).code,0);
  assert.deepEqual(c.calls,['intro-ai']);
  const plain=await dispatch(['coursework','intro-ai'],{...c,direct:false});
  assert.match(plain.stdout,/assignment-01  https:\/\//);
  assert(plain.stdout.includes('assignment-03  https://hyong7.github.io/content/coursework/assignment-03.html'));
  for(const course of c.courses.filter(course=>!isOpenAccess(course))){
    assert.deepEqual(course.assignments,[]);
    assert.equal((await dispatch(['coursework',course.id],c)).code,1);
    assert.equal((await dispatch(['coursework',course.id],{...c,direct:false})).stdout,'');
  }
});

test('coursework normalizes hjkl across Caps Lock and IME key events',()=>{
  for(const key of ['h','j','k','l','q']){
    assert.equal(normalizePickerKey(key.toUpperCase(),'Key'+key.toUpperCase()),key);
    assert.equal(normalizePickerKey('Process','Key'+key.toUpperCase()),key);
    assert.equal(normalizePickerKey('Unidentified','Key'+key.toUpperCase()),key);
  }
  assert.equal(normalizePickerKey('ArrowRight','ArrowRight'),'ArrowRight');
});

test('reader supports hjkl, arrows, exit, uppercase and IME keys',()=>{
  for(const [letter,arrow,dx,dy] of [['h','ArrowLeft',-1,0],['j','ArrowDown',0,1],['k','ArrowUp',0,-1],['l','ArrowRight',1,0]]){
    const expected={type:'scroll',dx,dy};
    for(const key of [letter,letter.toUpperCase(),arrow])assert.deepEqual(readerAction(key),expected);
    assert.deepEqual(readerAction('Process','Key'+letter.toUpperCase()),expected);
  }
  for(const key of ['q','Q','Escape'])assert.deepEqual(readerAction(key),{type:'quit'});
  assert.deepEqual(readerAction('Unidentified','KeyQ'),{type:'quit'});
  assert.equal(readerAction('Enter'),null);
});

test('reader bottom button scrolls the document; g/G are no longer intercepted',()=>{
  for(const key of ['g','G','Home','End'])assert.equal(readerAction(key),null);
  assert.equal(readerAction('Process','KeyG'),null);
  assert(!readerHints.some(hint=>hint.includes('g/G')));
  const root={scrollTop:0,scrollHeight:900};
  assert(goToBottom(root));assert.equal(root.scrollTop,900);
  assert.equal(goToBottom(null),false);
});

test('music contains the requested tracks and only bundles the enabled song',async()=>{
  const c=await context(),tracks=flattenMusic(config.music);
  assert.deepEqual(tracks.map(x=>x.title),['Xtal','Pulsewidth','Ptolemy','长征','恋曲1939','詩歌舞街','Sabina之淚','Platinum Disco','杭州','Avril 14th','Amaze Amaze Amaze (Fist My Bump) [from "Project Hail Mary"]','Amaze Amaze Amaze (Life on Erid) [from "Project Hail Mary"]','snooze (intermission)']);
  assert.ok(!tracks.some(track=>track.id==='gesheng-yu-weixiao'));
  assert.equal(new Set(tracks.map(track=>track.id)).size,tracks.length);
  const mla=tracks.filter(track=>track.artist==='My Little Airport');
  assert.equal(mla.length,2);
  assert.equal(mla[0].album,'Sabina之淚');
  assert.equal(mla[0].cover,mla[1].cover);
  assert.equal(tracks.find(track=>track.id==='platinum-disco').album,'Nisemonogatari Gekihanongakushu (Original Soundtrack)');
  assert.equal(tracks.find(track=>track.id==='hangzhou').album,'F');
  const covers=[...new Set(tracks.map(track=>track.cover))];
  assert.equal(covers.length,9);
  const localCovers=covers.filter(path=>path.startsWith('assets/'));
  assert.equal(localCovers.length,6);
  for(const url of covers.filter(path=>!localCovers.includes(path)))assert.match(url,/^https:\/\/is1-ssl\.mzstatic\.com\/image\/thumb\/.+\/480x480bb\.jpg$/);
  assert.equal(tracks.find(track=>track.id==='avril-14th').album,'Drukqs');
  assert.equal(tracks.filter(track=>track.artist==='Daniel Pemberton').length,2);
  assert.equal(tracks.find(track=>track.id==='snooze-intermission').artist,'chuuisinsane & nicopatty');
  let coverBytes=0;
  for(const path of localCovers){
    assert.match(path,/^assets\/music\/covers\/[a-z-]+\.webp$/);
    const bytes=await readFile(new URL('../'+path,import.meta.url));
    assert.equal(bytes.subarray(0,4).toString(),'RIFF');
    assert.equal(bytes.subarray(8,12).toString(),'WEBP');
    coverBytes+=bytes.length;
  }
  assert.ok(coverBytes<300*1024,'album artwork should fit within its transfer budget');
  const linked=tracks.filter(track=>track.src);
  assert.deepEqual(linked.map(({id,src})=>({id,src})),[{id:'shi-ge-wu-jie',src:'assets/music/shi-ge-wu-jie.m4a'}]);
  const audio=await readFile(new URL('../'+linked[0].src,import.meta.url));
  assert.equal(audio.subarray(4,8).toString(),'ftyp');
  assert.ok(audio.length>0);
  assert.equal((await dispatch(['music'],c)).code,0);
  assert.deepEqual(c.calls,['music']);
  assert.match((await dispatch(['music'],{...c,direct:false})).stdout,/Aphex Twin - Xtal/);
  assert.equal((await dispatch(['music','x'],c)).code,2);
});

test('temporary radio rotation keeps the complete catalog and only selects enabled tracks',()=>{
  const all=flattenMusic(config.music),selected=radioTracks(config.music);
  assert.equal(all.length,13);assert.deepEqual(selected.map(x=>x.id),['shi-ge-wu-jie']);
  const station=createRadioStation(selected,()=>true,()=>.99);
  assert.equal(station.next(-1,{automatic:true}),0);
  for(let i=0;i<10;i++){assert.equal(station.next(0),0);assert.equal(station.next(0,{automatic:true}),0);}
  assert.deepEqual(radioTracks({...config.music,rotation:null}),all);
  assert.deepEqual(radioTracks({...config.music,rotation:[]}),[]);
});

test('music terminal key mappings and time formatting',()=>{
  assert.equal(musicAction('j'),'quieter');assert.equal(musicAction('ArrowDown'),'quieter');
  assert.equal(musicAction('k'),'louder');assert.equal(musicAction('ArrowUp'),'louder');
  assert.equal(musicAction('h'),'rewind');assert.equal(musicAction('l'),'forward');
  assert.equal(musicAction('Enter'),'toggle');assert.equal(musicAction(' '),'toggle');
  assert.equal(musicAction('n'),'next');assert.equal(musicAction('p'),null);
  assert.equal(musicAction('f'),'file');assert.equal(musicAction('Escape'),'quit');
  assert.equal(formatTime(63.2),'01:03');assert.equal(formatTime(NaN),'--:--');
});

test('radio rotates every eligible track once and avoids a repeat across cycles',()=>{
  const next=createRadioQueue(()=>.99),all=[0,1,2,3];let current;
  const first=all.map(()=>current=next(all,current));
  assert.equal(new Set(first).size,all.length);
  const second=next(all,current);assert.notEqual(second,current);
  assert.equal(next([6],second),6);
  assert.equal(next([],6),undefined);
});

test('default startup runs neofetch without opening additional panes',async()=>{
  const calls=[];
  const main={async run(raw,options){calls.push([raw,options.initial]);}};
  const actual=await runStartupLayout(config.shell,main,()=>assert.fail('Unexpected startup pane'));
  assert.deepEqual(actual,[main]);
  assert.deepEqual(calls,[['neofetch',true]]);
});

test('startup allocates left neofetch, right-top bio and right-bottom music without waiting for music to exit',async()=>{
  const calls=[],sessions=[];
  const makeSession=id=>({id,async run(raw,options){calls.push([id,raw,options.initial]);if(raw==='music')await new Promise(()=>{});}});
  const main=makeSession(0);sessions.push(main);
  const actual=await runStartupLayout({...config.shell,startupPanes:[{from:0,command:'bio'},{from:1,command:'music'}]},main,parent=>{
    calls.push(['split',parent.id]);
    const child=makeSession(sessions.length);sessions.push(child);return child;
  });
  assert.deepEqual(actual,sessions);
  assert.deepEqual(calls,[[0,'neofetch',true],['split',0],['split',1],[1,'bio',true],[2,'music',true]]);
  const legacy=[];
  await runStartup('neofetch',async raw=>legacy.push(raw));
  assert.deepEqual(legacy,['neofetch']);
  await runStartup([],async raw=>legacy.push(raw));
  assert.deepEqual(legacy,['neofetch']);
});

test('tmux dispatches a quoted command, or starts an interactive shell',async()=>{
  const c=await context();
  assert.equal((await dispatch(['tmux'],c)).code,0);
  const [[...argv]]=parse('tmux -c "open assignment-01"');
  assert.equal((await dispatch(argv,c)).code,0);
  assert.equal((await dispatch(['tmux','-h'],c)).code,0);
  assert.equal((await dispatch(['tmux','-v','-c','bio'],c)).code,0);
  assert.deepEqual(c.calls,[['tmux',undefined,undefined],['tmux','open assignment-01',undefined],['tmux',undefined,'horizontal'],['tmux','bio','vertical']]);
  assert.equal((await dispatch(['tmux','-h','-v'],c)).code,2);
  assert.equal((await dispatch(['tmux','-c'],c)).code,2);
  assert.equal((await dispatch(['tmux','-c',''],c)).code,2);
  assert.equal((await dispatch(['tmux','foo'],c)).code,2);
  assert.equal((await dispatch(['tmux'],{...c,direct:false})).code,2);
});

test('exit closes only its current shell and rejects pipelines or closing the last shell',async()=>{
  const c=await context();let calls=0,canClose=true;
  c.ui.exit=()=>{calls++;return canClose;};
  assert.equal((await dispatch(['exit','--help'],c)).code,0);
  assert.equal((await dispatch(['exit','extra'],c)).code,2);
  assert.equal((await dispatch(['exit'],{...c,direct:false})).code,2);
  assert.equal(calls,0);
  assert.equal((await dispatch(['exit'],c)).code,0);assert.equal(calls,1);
  canClose=false;const last=await dispatch(['exit'],c);
  assert.equal(last.code,1);assert.match(last.stderr,/last shell pane/);assert.equal(calls,2);
});

test('open waits for its reader process to finish',async()=>{
  const c=await context();let finish;
  c.ui.open=()=>new Promise(resolve=>{finish=resolve;});
  let exited=false;
  const command=dispatch(['open','assignment-01'],c).then(output=>{exited=true;return output;});
  await Promise.resolve();assert.equal(exited,false);
  finish();assert.equal((await command).code,0);
});

test('tmux prefix closes or switches panes without stealing ordinary keys',()=>{
  const prefix=createPrefix();
  assert.equal(prefix.key({key:'x'}),null);
  assert.equal(prefix.key({key:'b',ctrlKey:true}),'prefix');
  assert.equal(prefix.key({key:'x'}),'close');
  assert.equal(prefix.key({key:'o'}),null);
  assert.equal(prefix.key({key:'b',ctrlKey:true}),'prefix');
  assert.equal(prefix.key({key:'o'}),'switch');
  assert.equal(prefix.key({key:'b',ctrlKey:true}),'prefix');
  assert.equal(prefix.key({key:'ArrowLeft'}),'left');
  assert.equal(prefix.key({key:'b',ctrlKey:true}),'prefix');
  prefix.reset();assert.equal(prefix.key({key:'x'}),null);
  for(const [key,action] of [['ArrowUp','up'],['ArrowDown','down'],['z','zoom'],['%','split-horizontal'],['"','split-vertical']]){
    assert.equal(prefix.key({key:'b',ctrlKey:true}),'prefix');
    assert.equal(prefix.key({key}),action);
  }
  let now=100;const timed=createPrefix(()=>now);
  timed.key({key:'b',ctrlKey:true});now+=2100;
  assert.equal(timed.key({key:'x'}),null);
});

test('tmux Esc falls back to pane exit only at shell level',()=>{
  assert.equal(shouldExitOnEscape({key:'Escape'},false),true);
  assert.equal(shouldExitOnEscape({key:'Escape'},true),false);
  assert.equal(shouldExitOnEscape({key:'Escape',defaultPrevented:true},false),false);
  assert.equal(shouldExitOnEscape({key:'Escape',isComposing:true},false),false);
  assert.equal(shouldExitOnEscape({key:'q'},false),false);
});

test('fork inherits mounted paths and OLDPWD without sharing the directory cursor',async()=>{
  const {fs}=await context('/');
  for(const directory of ['/etc','/home/yung/coursework/intro-ai']){
    fs.cd(directory);
    const before=fs.previous,child=fs.fork();
    assert.equal(child.cwd,directory);
    assert.equal(child.previous,before);
    assert.deepEqual(child.list('.'),fs.list('.'));
    assert.equal(await child.read('/etc/shell.json'),await fs.read('/etc/shell.json'));
    child.cd('-');
    assert.equal(child.cwd,before);
    assert.equal(fs.cwd,directory);
    child.add('/tmp/child.txt','content');
    assert(!fs.exists('/tmp/child.txt'));
  }
});

test('document mounting keeps successful documents when one fails',async()=>{
  const read=async path=>{
    if(path==='content/manifest.json')return JSON.stringify(['ok.md','bad.md']);
    if(path==='content/ok.md')return 'ok';
    throw Error('404');
  };
  const fs=new FileSystem(read,commandList,HOME,'/');
  const errors=[];
  assert.deepEqual(await fs.loadDocuments((path,error)=>errors.push([path,error.message])),[['ok.md','ok']]);
  assert.deepEqual(errors,[['bad.md','404']]);
  assert.equal(await fs.read(HOME+'/ok.md'),'ok');
  assert(!fs.exists(HOME+'/bad.md'));
});

test('manual radio discovery can reach unlinked tracks while autoplay stays playable',()=>{
  const tracks=[{id:'one'},{id:'two'},{id:'three'}],linked=new Set(['one']);
  const station=createRadioStation(tracks,t=>linked.has(t.id),()=>0);
  assert.equal(station.next(-1,{automatic:true}),0);
  assert.equal(station.next(0,{automatic:true}),0);
  const discovered=station.next(0);
  assert.notEqual(discovered,0);
  linked.add(tracks[discovered].id);
  const other=station.next(discovered);
  assert.notEqual(other,discovered);
  assert.equal(new Set([0,discovered,other]).size,3);
  const automatic=station.next(other,{automatic:true});
  assert(linked.has(tracks[automatic].id));
  assert.notEqual(station.next(automatic,{automatic:true}),automatic);
});

test('reader version-stamps same-origin HTML, preserving external and local links',()=>{
  const base='https://hyong7.github.io/',revision='abcdef123';
  const target='https://hyong7.github.io/content/coursework/assignment-02.html?probe=1#network';
  assert.equal(readerPageUrl(target,base,revision),'https://hyong7.github.io/content/coursework/assignment-02.html?probe=1&v=abcdef123#network');
  assert.equal(readerPageUrl('https://example.org/report.html',base,revision),'https://example.org/report.html');
  assert.equal(readerPageUrl('https://hyong7.github.io/',base,revision),'https://hyong7.github.io/');
  assert.equal(readerPageUrl(target,base,null),target);
});


test('reader jump is visible only when the document has more content below',()=>{
  assert.equal(canJumpToBottom(null),false);
  assert.equal(canJumpToBottom({scrollHeight:300,clientHeight:300,scrollTop:0}),false);
  assert.equal(canJumpToBottom({scrollHeight:900,clientHeight:300,scrollTop:0}),true);
  assert.equal(canJumpToBottom({scrollHeight:900,clientHeight:300,scrollTop:598}),false);
  assert.equal(canJumpToBottom({scrollHeight:900,clientHeight:300,scrollTop:600}),false);
  assert.equal(canJumpToBottom({scrollHeight:900,clientHeight:300,scrollTop:350}),true);
});

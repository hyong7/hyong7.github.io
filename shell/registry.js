import cat from '../bin/cat.js';
import wc from '../bin/wc.js';
import ls from '../bin/ls.js';
import grep from '../bin/grep.js';
import head from '../bin/head.js';
import tail from '../bin/tail.js';
import tree from '../bin/tree.js';
import cd from '../bin/cd.js';
import pwd from '../bin/pwd.js';
import echo from '../bin/echo.js';
import whoami from '../bin/whoami.js';
import help from '../bin/help.js';
import history from '../bin/history.js';
import bio from '../bin/bio.js';
import coursework from '../bin/coursework.js?v=courses-1';
import home from '../bin/home.js';
import neofetch from '../bin/neofetch.js?v=courses-1';
import clear from '../bin/clear.js';
import open from '../bin/open.js?v=tmux-1';
import test from '../bin/test.js?v=tmux-1';
import tmux from '../bin/tmux.js?v=tmux-esc-1';
import music from '../bin/music.js?v=radio-1';
import {result} from './args.js';
export const commands = new Map([cat,wc,ls,grep,head,tail,tree,cd,pwd,echo,whoami,help,history,bio,coursework,home,neofetch,clear,open,test,tmux,music].map(c=>[c.name,c]));
export const commandList=[...commands.values()];
export const usage=cmd=>'Usage: '+cmd.usage+'\n'+cmd.summary+'\n';
export function lookup(name,fs){
  if(!name.includes('/'))return commands.get(name);
  const path=fs.resolve(name);
  if(!path.startsWith('/bin/')||path.slice(5).includes('/')||!fs.exists(path))return undefined;
  return commands.get(path.slice(5));
}
export async function dispatch(argv,ctx){
  const [name,...args]=argv;
  const cmd=lookup(name,ctx.fs);
  if(!cmd){
    const path=name.includes('/')?ctx.fs.resolve(name):null;
    return result('',path&&ctx.fs.exists(path)?126:127,name+': '+(path&&ctx.fs.exists(path)?'Permission denied':'command not found')+'\n');
  }
  try{
    if(args.length===1&&args[0]==='--help')return result(usage(cmd));
    if(args.length===1&&args[0]==='--version')return result(cmd.name+' ('+ctx.shellName+') 1.0.0\n');
    const out=await cmd.run({...ctx,commands,usage},args);
    return typeof out==='object'&&out!==null?out:result(out??'');
  }catch(error){return result('',error.code||1,cmd.name+': '+error.message+'\n');}
}

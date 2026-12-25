import {options,UsageError} from '../shell/args.js';
export default {name:'cd',builtin:true,usage:'cd [-LP] [DIRECTORY]',summary:'Change the shell working directory.',run(ctx,argv){
  if(!ctx.direct)throw new UsageError('not supported in a pipeline');
  const {operands}=options(argv,{'-L':'logical','-P':'physical'});if(operands.length>1)throw new UsageError('too many arguments');
  const path=operands[0]||ctx.home; const p=ctx.fs.cd(path);ctx.ui.updatePrompt();return path==='-'?p+'\n':'';
}};

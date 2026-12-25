import {options,UsageError} from '../shell/args.js';
export default {name:'pwd',builtin:true,external:true,usage:'pwd [-LP]',summary:'Print the current working directory.',run(ctx,argv){
  const {operands}=options(argv,{'-L':'logical','--logical':'logical','-P':'physical','--physical':'physical'});if(operands.length)throw new UsageError('extra operand');return ctx.fs.cwd+'\n';
}};

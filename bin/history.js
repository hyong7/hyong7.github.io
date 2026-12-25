import {options,numeric,UsageError} from '../shell/args.js';
export default {name:'history',builtin:true,usage:'history [N]',summary:'Display shell command history.',run(ctx,argv){
  const {operands}=options(argv);if(operands.length>1)throw new UsageError('too many arguments');const n=operands.length?numeric(operands[0]):ctx.history.length;
  return ctx.history.map((x,i)=>String(i+1).padStart(5)+'  '+x).slice(Math.max(0,ctx.history.length-n)).join('\n')+'\n';
}};

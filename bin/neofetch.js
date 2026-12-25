import {options,UsageError} from '../shell/args.js';
import {formatNeofetch} from '../shell/neofetch.js?v=courses-1';
export default {name:'neofetch',usage:'neofetch [--stdout]',summary:'Show environment information.',async run(ctx,argv){
  const {flags,operands}=options(argv,{'--stdout':'stdout'});if(operands.length)throw new UsageError('extra operand');
  if(ctx.direct&&!flags.has('stdout')){ctx.ui.neofetch();return '';}
  return formatNeofetch(ctx.neofetch,ctx.courses);
}};

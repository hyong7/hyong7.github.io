import {options,UsageError,result} from '../shell/args.js';
export default {name:'open',usage:'open ASSIGNMENT',summary:'Open a coursework link.',run(ctx,argv){
  if(!ctx.direct)throw new UsageError('not supported in a pipeline');
  const {operands}=options(argv);if(operands.length!==1)throw new UsageError('expected one assignment');
  const name=operands[0].split('/').pop().replace(/\.md$/,'');
  const item=ctx.assignments.find(x=>x.name===name);if(!item)throw Error(name+': No such assignment');
  if(!item.url)return result(item.name+': not published yet.\n',1);
  ctx.ui.openAssignment(item);return '';
}};

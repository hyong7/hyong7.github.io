import {options,UsageError,result} from '../shell/args.js';
import {validUrl} from '../term/dom.js';
export default {name:'open',usage:'open [ASSIGNMENT|URL]',summary:'Open a page across the opposite column; restore covered panes on exit. Bare open creates a shell pane.',async run(ctx,argv){
  if(!ctx.direct)throw new UsageError('not supported in a pipeline');
  const {operands}=options(argv);if(operands.length>1)throw new UsageError('expected at most one assignment or URL');
  if(!operands.length){return await ctx.ui.open()||'';}
  if(validUrl(operands[0])){return await ctx.ui.open({name:operands[0],url:operands[0]})||'';}
  const name=operands[0].split('/').pop().replace(/\.md$/,'');
  const item=ctx.assignments.find(x=>x.name===name);if(!item)throw Error(name+': No such assignment');
  if(!item.url)return result(item.name+': not published yet.\n',1);
  return await ctx.ui.open(item)||'';
}};

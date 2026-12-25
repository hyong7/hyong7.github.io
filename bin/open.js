import {options,UsageError,result} from '../shell/args.js';
import {validUrl} from '../term/dom.js';
export default {name:'open',usage:'open [ASSIGNMENT|URL]',summary:'Open a page in the split window; toggle the window without an operand.',run(ctx,argv){
  if(!ctx.direct)throw new UsageError('not supported in a pipeline');
  const {operands}=options(argv);if(operands.length>1)throw new UsageError('expected at most one assignment or URL');
  if(!operands.length){ctx.ui.open();return '';}
  if(validUrl(operands[0])){ctx.ui.open({name:operands[0],url:operands[0]});return '';}
  const name=operands[0].split('/').pop().replace(/\.md$/,'');
  const item=ctx.assignments.find(x=>x.name===name);if(!item)throw Error(name+': No such assignment');
  if(!item.url)return result(item.name+': not published yet.\n',1);
  ctx.ui.open(item);return '';
}};

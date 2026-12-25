import {options,UsageError} from '../shell/args.js';
export default {name:'neofetch',usage:'neofetch [--stdout]',summary:'Show environment information.',async run(ctx,argv){
  const {flags,operands}=options(argv,{'--stdout':'stdout'});if(operands.length)throw new UsageError('extra operand');
  if(ctx.direct&&!flags.has('stdout')){ctx.ui.neofetch();return '';}
  return (await ctx.fs.read(ctx.home+'/profile.md'))+'\nCoursework\n'+ctx.assignments.map(x=>x.name+'  '+(x.url||'[not published]')).join('\n')+'\n';
}};

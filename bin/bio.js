import {options,UsageError} from '../shell/args.js';

export default {
  name:'bio',usage:'bio [--stdout]',summary:'Open the biography TUI (Esc to quit).',
  async run(ctx,argv){
    const {flags,operands}=options(argv,{'--stdout':'stdout'});
    if(operands.length)throw new UsageError('extra operand');
    const biography=await ctx.fs.read(ctx.home+'/profile.md');
    if(ctx.direct&&!flags.has('stdout')){await ctx.ui.bio(biography);return '';}
    return biography;
  }
};

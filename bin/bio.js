import {options,UsageError} from '../shell/args.js';

export default {
  name:'bio',usage:'bio [--stdout]',summary:'Display the personal biography.',
  async run(ctx,argv){
    const {flags,operands}=options(argv,{'--stdout':'stdout'});
    if(operands.length)throw new UsageError('extra operand');
    const biography=await ctx.fs.read(ctx.home+'/profile.md');
    if(ctx.direct&&!flags.has('stdout')){ctx.ui.bio(biography);return '';}
    return biography;
  }
};

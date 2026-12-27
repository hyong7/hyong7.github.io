import {options,UsageError} from '../shell/args.js';

export default {name:'tmux',usage:'tmux [-h|-v] [-c SHELL-COMMAND]',summary:'Split the current pane, up to two levels. Ctrl-b o or arrows switch panes; Ctrl-b x closes; Ctrl-b z zooms.',async run(ctx,argv){
  if(!ctx.direct)throw new UsageError('not supported in a pipeline');
  const {flags,operands}=options(argv,{'-c':['command',true],'-h':'horizontal','-v':'vertical'});
  if(operands.length)throw new UsageError('unexpected operand');
  if(flags.has('horizontal')&&flags.has('vertical'))throw new UsageError('choose one split direction');
  const command=flags.get('command'),axis=flags.has('horizontal')?'horizontal':flags.has('vertical')?'vertical':undefined;
  if(command!==undefined&&!command.trim())throw new UsageError('empty command');
  return await ctx.ui.tmux(command,axis);
}};

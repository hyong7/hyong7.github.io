import {options,UsageError} from '../shell/args.js';

export default {name:'tmux',usage:'tmux [-c SHELL-COMMAND]',summary:'Split the terminal. Esc or Ctrl-b x closes a shell pane; Ctrl-b o switches panes.',async run(ctx,argv){
  if(!ctx.direct)throw new UsageError('not supported in a pipeline');
  const {flags,operands}=options(argv,{'-c':['command',true]});
  if(operands.length)throw new UsageError('unexpected operand');
  const command=flags.get('command');
  if(command!==undefined&&!command.trim())throw new UsageError('empty command');
  return await ctx.ui.tmux(command);
}};

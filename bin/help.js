import {options,UsageError} from '../shell/args.js';
export default {name:'help',builtin:true,usage:'help [COMMAND]',summary:'Display shell command help.',async run(ctx,argv){
  const {operands}=options(argv);if(operands.length>1)throw new UsageError('too many arguments');
  if(operands.length){const cmd=ctx.commands.get(operands[0]);if(!cmd)throw Error(operands[0]+': command not found');return ctx.usage(cmd);}
  return ctx.fs.read(ctx.home+'/help.txt');
}};

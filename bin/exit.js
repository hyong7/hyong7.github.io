import {noOperands,UsageError} from '../shell/args.js';

export default {name:'exit',builtin:true,usage:'exit',summary:'Close this shell pane; keep the last shell alive.',run(ctx,argv){
  if(!ctx.direct)throw new UsageError('not supported in a pipeline');
  noOperands(argv);
  if(!ctx.ui.exit())throw Error('cannot close the last shell pane');
  return '';
}};

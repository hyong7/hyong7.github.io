import {noOperands} from '../shell/args.js';
export default {name:'clear',usage:'clear',summary:'Clear the terminal.',run(ctx,argv){noOperands(argv);if(ctx.direct)ctx.ui.clear();return '';}};

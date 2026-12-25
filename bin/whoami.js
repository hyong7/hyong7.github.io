import {noOperands} from '../shell/args.js';
export default {name:'whoami',usage:'whoami',summary:'Print the current user name.',run(ctx,argv){noOperands(argv);return ctx.user+'\n';}};

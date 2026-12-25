import {noOperands} from '../shell/args.js';
export default {name:'profile',usage:'profile',summary:'Read the personal profile.',async run(ctx,argv){noOperands(argv);return ctx.fs.read(ctx.home+'/profile.md');}};

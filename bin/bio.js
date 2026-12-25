import {noOperands} from '../shell/args.js';
export default {name:'bio',usage:'bio',summary:'Read the personal biography.',async run(ctx,argv){noOperands(argv);return ctx.fs.read(ctx.home+'/profile.md');}};

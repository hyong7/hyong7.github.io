import {noOperands} from '../shell/args.js';
export default {name:'home',usage:'home',summary:'Show the homepage.',async run(ctx,argv){noOperands(argv);if(ctx.direct){ctx.ui.home();return '';}return ctx.fs.read(ctx.home+'/profile.md');}};

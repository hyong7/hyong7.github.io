import {noOperands} from '../shell/args.js';
export default {name:'coursework',usage:'coursework',summary:'List coursework documents.',run(ctx,argv){noOperands(argv);if(ctx.direct){ctx.ui.showAssignments();return '';}return ctx.assignments.map(x=>x.name+'  '+(x.url||'[not published]')).join('\n')+'\n';}};

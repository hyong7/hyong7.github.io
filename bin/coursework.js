import {options,UsageError,result} from '../shell/args.js';
import {findCourse,isOpenAccess,courseStatus} from '../shell/coursework.js?v=courses-1';

export default {name:'coursework',usage:'coursework [COURSE]',summary:'Browse courses and assignments.',async run(ctx,argv){
  const {operands}=options(argv);
  if(operands.length>1)throw new UsageError(`extra operand '${operands[1]}'`);
  const course=operands.length?findCourse(ctx.courses,operands[0]):undefined;
  if(operands.length&&!course)return result('',1,`coursework: ${operands[0]}: course not found\n`);
  if(course&&!isOpenAccess(course))return result('',1,`coursework: ${course.name}: archived\n`);
  if(ctx.direct){await ctx.ui.showAssignments(course);return '';}
  const rows=course?course.assignments.map(x=>x.name+'  '+(x.url||'[not published]')):ctx.courses.map(x=>x.name+'  ['+courseStatus(x)+']');
  return rows.length?rows.join('\n')+'\n':'';
}};

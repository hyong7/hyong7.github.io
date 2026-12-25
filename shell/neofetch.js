// Plain output and rich rendering share the same data, independent of the DOM.
export function formatNeofetch(config,courses) {
  const title=config.name+'@'+config.host;
  const rows=config.entries.map(({label,value,href})=>label+': '+value+(href?' ('+href+')':''));
  const coursework=courses.map(course=>'  '+course.name);
  return [title,'-'.repeat(12),...rows,config.coursework.label+':',...coursework,
    config.shell.label+': '+config.shell.commands.join(', ')].join('\n')+'\n';
}

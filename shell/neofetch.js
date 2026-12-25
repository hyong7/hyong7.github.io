// Plain output and rich rendering share the same data, independent of the DOM.
export function formatNeofetch(config,assignments) {
  const title=config.name+'@'+config.host;
  const rows=config.entries.map(({label,value,href})=>label+': '+value+(href?' ('+href+')':''));
  const coursework=assignments.map(x=>'  '+x.name+'  '+(x.url||'[not published]'));
  return [title,'-'.repeat(12),...rows,config.coursework.label+':',...coursework,
    config.shell.label+': '+config.shell.commands.join(', ')].join('\n')+'\n';
}

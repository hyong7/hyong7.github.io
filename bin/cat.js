import {options,lines} from '../shell/args.js';
export default {name:'cat',usage:'cat [-nbsET] [FILE...]',summary:'Concatenate files to standard output.',async run(ctx,argv){
  const {flags,operands}=options(argv,{'-n':'number','--number':'number','-b':'nonblank','--number-nonblank':'nonblank','-s':'squeeze','--squeeze-blank':'squeeze','-E':'ends','--show-ends':'ends','-T':'tabs','--show-tabs':'tabs'});
  const text=await ctx.fs.source(operands,ctx.stdin);
  let n=1, previousBlank=false;
  return lines(text).map(line=>{
    const ended=line.endsWith('\n'); let value=ended?line.slice(0,-1):line;
    const blank=value===''; if(flags.has('squeeze')&&blank&&previousBlank)return '';previousBlank=blank;
    if(flags.has('tabs'))value=value.replace(/\t/g,'^I');
    if(flags.has('ends')&&ended)value+='$';
    const number=flags.has('nonblank')?!blank:flags.has('number');
    return (number?String(n++).padStart(6)+'\t':'')+value+(ended?'\n':'');
  }).join('');
}};

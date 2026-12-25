import {options} from '../shell/args.js';
const spec={'-a':'all','--all':'all','-A':'almost','--almost-all':'almost','-l':'long','-1':'one','-F':'classify','--classify':'classify','-d':'directory','--directory':'directory','-h':'human','--human-readable':'human'};
const size=(n,h)=>!h||n<1024?String(n):(n<1048576?(n/1024).toFixed(1)+'K':(n/1048576).toFixed(1)+'M');
export default {name:'ls',usage:'ls [-aAld1Fh] [FILE...]',summary:'List directory contents.',async run(ctx,argv){
  const {flags,operands}=options(argv,spec), paths=operands.length?operands:['.'];
  async function format(items){
    if(flags.has('long')){
      const rows=await Promise.all(items.map(async x=>{const s=await ctx.fs.stat(x.path);const mode=s.dir?'dr-xr-xr-x':s.executable?'-r-xr-xr-x':'-r--r--r--';return mode+'  1 '+ctx.user+' '+ctx.user+' '+size(s.size,flags.has('human')).padStart(6)+' '+label(x);}));
      return rows.join('\n');
    }
    return items.map(label).join(flags.has('one')?'\n':'  ');
  }
  function label(x){return x.name+(flags.has('classify')?(x.dir?'/':x.executable?'*':''):'');}
  const output=[];
  for(const path of paths){
    const p=ctx.fs.resolve(path);if(!ctx.fs.exists(p))throw Error(path+': No such file or directory');
    if(!ctx.fs.isDirectory(p)||flags.has('directory')){
      const stat=await ctx.fs.stat(p);output.push(await format([{name:path,path:p,dir:stat.dir,executable:stat.executable}]));
    } else {
      let items=ctx.fs.list(p).filter(x=>flags.has('all')||flags.has('almost')||!x.name.startsWith('.'));
      if(flags.has('all'))items=[{name:'.',path:p,dir:true},{name:'..',path:p+'/..',dir:true},...items];
      output.push((paths.length>1?path+':\n':'')+await format(items));
    }
  }
  return output.join('\n\n')+'\n';
}};

import {options,bytes} from '../shell/args.js';
const spec={'-l':'lines','--lines':'lines','-w':'words','--words':'words','-c':'bytes','--bytes':'bytes','-m':'chars','--chars':'chars','-L':'max','--max-line-length':'max'};
function count(text){return {lines:(text.match(/\n/g)||[]).length,words:text.trim()?text.trim().split(/\s+/).length:0,chars:[...text].length,bytes:bytes(text),max:Math.max(0,...text.split('\n').map(s=>[...s].length))};}
export default {name:'wc',usage:'wc [-lwmcL] [FILE...]',summary:'Print newline, word and byte counts.',async run(ctx,argv){
  const {flags,operands}=options(argv,spec);
  const fields=['lines','words','chars','bytes','max'].filter(x=>flags.size?flags.has(x):['lines','words','bytes'].includes(x));
  const items=await ctx.fs.sources(operands,ctx.stdin);
  const counts=items.map(x=>({name:x.name,count:count(x.text)}));
  const format=(o,label)=>fields.map(x=>String(o[x])).join(' ')+(label?' '+label:'')+'\n';
  let out=counts.map(x=>format(x.count,operands.length?x.name:'')).join('');
  if(counts.length>1){const total={};for(const f of fields)total[f]=f==='max'?Math.max(...counts.map(x=>x.count[f])):counts.reduce((n,x)=>n+x.count[f],0);out+=format(total,'total');}
  return out;
}};

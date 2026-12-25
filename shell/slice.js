import {options,lines,numeric} from './args.js';
export async function sliceInput(ctx,argv,tail=false){
  let literal=false, value=false;
  const normalized=argv.map(x=>{
    if(literal)return x;
    if(value){value=false;return x;}
    if(x==='--'){literal=true;return x;}
    if(['-n','--lines','-c','--bytes'].includes(x)){value=true;return x;}
    return /^-\d+$/.test(x)?'-n'+x.slice(1):x;
  });
  const {flags,operands}=options(normalized,{'-n':['lines',true],'--lines':['lines',true],'-c':['bytes',true],'--bytes':['bytes',true]});
  let mode='lines',raw='10';for(const [k,v] of flags){mode=k;raw=v;}
  const fromStart=tail&&String(raw).startsWith('+'), exceptEnd=!tail&&String(raw).startsWith('-');
  const n=numeric(String(raw).replace(/^[+-]/,''),'count');
  const items=await ctx.fs.sources(operands,ctx.stdin), out=[];
  for(const {name,text} of items){
    const units=mode==='bytes'?new TextEncoder().encode(text):lines(text);
    let chosen;
    if(fromStart)chosen=units.slice(Math.max(0,n-1));
    else if(exceptEnd)chosen=units.slice(0,Math.max(0,units.length-n));
    else chosen=tail?(n?units.slice(-n):units.slice(0,0)):units.slice(0,n);
    const value=mode==='bytes'?new TextDecoder().decode(chosen):chosen.join('');
    out.push((items.length>1?'==> '+(name==='-'?'standard input':name)+' <==\n':'')+value);
  }return out.join(items.length>1?'\n':'');
}

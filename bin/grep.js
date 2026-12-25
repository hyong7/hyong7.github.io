import {options,lines,result,UsageError} from '../shell/args.js';
const spec={'-i':'ignore','--ignore-case':'ignore','-n':'number','--line-number':'number','-v':'invert','--invert-match':'invert','-c':'count','--count':'count','-F':'fixed','--fixed-strings':'fixed','-E':'extended','--extended-regexp':'extended','-x':'whole','--line-regexp':'whole','-w':'word','--word-regexp':'word','-H':'filename','--with-filename':'filename','-h':'noFilename','--no-filename':'noFilename','-q':'quiet','--quiet':'quiet','-e':['pattern',true],'--regexp':['pattern',true]};
function bre(pattern){let out='',inClass=false;for(let i=0;i<pattern.length;i++){const c=pattern[i];if(c==='\\'&&i+1<pattern.length){const n=pattern[++i];out+=!inClass&&'+?(){}|'.includes(n)?n:'\\'+n;}else if(c==='['){inClass=true;out+=c;}else if(c===']'){inClass=false;out+=c;}else out+=!inClass&&'+?(){}|'.includes(c)?'\\'+c:c;}return out;}
export default {name:'grep',usage:'grep [-invcFExwHhq] [-e PATTERN] [PATTERN] [FILE...]',summary:'Search input for matching lines.',async run(ctx,argv){
  const {flags,operands}=options(argv,spec);
  const pattern=flags.has('pattern')?flags.get('pattern'):operands.shift();if(pattern===undefined)throw new UsageError('missing pattern');
  let expression=flags.has('fixed')?pattern.replace(/[.*+?^\${}()|[\]\\]/g,'\\$&'):flags.has('extended')?pattern:bre(pattern);
  if(flags.has('word'))expression='\\b(?:'+expression+')\\b';
  if(flags.has('whole'))expression='^(?:'+expression+')$';
  let re;try{re=new RegExp(expression,flags.has('ignore')?'i':'');}catch(e){throw new UsageError('invalid regular expression');}
  const items=await ctx.fs.sources(operands,ctx.stdin), withFilename=flags.has('filename')||(!flags.has('noFilename')&&items.length>1);
  let found=false,out='';
  for(const {name,text} of items){
    const matches=lines(text).map((s,i)=>({s:s.replace(/\n$/,''),i:i+1})).filter(x=>re.test(x.s)!==flags.has('invert'));
    // flags.has('invert') is boolean; select matching or inverted lines.
    if(matches.length)found=true;
    if(flags.has('quiet')&&matches.length)return result('',0);
    const prefix=withFilename?(name==='-'?'(standard input)':name)+':':'';
    if(flags.has('count'))out+=prefix+matches.length+'\n';
    else if(!flags.has('quiet'))for(const x of matches)out+=prefix+(flags.has('number')?x.i+':':'')+x.s+'\n';
  }
  return result(out,found?0:1);
}};

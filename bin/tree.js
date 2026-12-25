import {options,numeric,UsageError} from '../shell/args.js';
export default {name:'tree',usage:'tree [-ad] [-L LEVEL] [DIRECTORY]',summary:'List directory contents as a tree.',run(ctx,argv){
  const {flags,operands}=options(argv,{'-a':'all','-d':'dirs','-L':['depth',true]});if(operands.length>1)throw new UsageError('extra operand');
  const path=operands[0]||'.', start=ctx.fs.resolve(path), depth=flags.has('depth')?numeric(flags.get('depth'),'level'):Infinity;
  if(!ctx.fs.isDirectory(start))throw Error(path+': Not a directory');
  const out=[path];function walk(p,prefix='',level=0){if(level>=depth)return;const kids=ctx.fs.list(p).filter(x=>(flags.has('all')||!x.name.startsWith('.'))&&(!flags.has('dirs')||x.dir));kids.forEach((kid,i)=>{const last=i===kids.length-1;out.push(prefix+(last?'└── ':'├── ')+kid.name+(kid.dir?'/':''));if(kid.dir)walk(kid.path,prefix+(last?'    ':'│   '),level+1);});}walk(start);return out.join('\n')+'\n';
}};

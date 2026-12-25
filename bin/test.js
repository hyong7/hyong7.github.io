import {result,UsageError} from '../shell/args.js';
import open from './open.js?v=split-open-1';
export default {name:'test',builtin:true,external:true,usage:'test [EXPRESSION]',summary:'Evaluate an expression.',async run(ctx,argv){
  if(!argv.length){if(ctx.direct)return open.run(ctx,[]);return result('',1);}
  const a=[...argv];if(a[0]==='--')a.shift();
  let negate=false;if(a[0]==='!'){negate=true;a.shift();}
  let yes=false;
  if(a.length===0)yes=false;
  else if(a.length===1)yes=!!a[0];
  else if(a.length===2){const [op,x]=a;switch(op){case '-e':yes=ctx.fs.exists(x);break;case '-d':yes=ctx.fs.isDirectory(x);break;case '-f':yes=ctx.fs.exists(x)&&!ctx.fs.isDirectory(x);break;case '-r':yes=ctx.fs.exists(x);break;case '-w':yes=false;break;case '-x':yes=ctx.fs.exists(x)&&(await ctx.fs.stat(x)).executable;break;case '-z':yes=!x.length;break;case '-n':yes=!!x.length;break;default:throw new UsageError('unknown unary operator');}}
  else if(a.length===3){const [x,op,y]=a;if(op==='='||op==='==')yes=x===y;else if(op==='!=')yes=x!==y;else if(['-eq','-ne','-lt','-le','-gt','-ge'].includes(op)){if(!/^-?\d+$/.test(x)||!/^-?\d+$/.test(y))throw new UsageError('integer expression expected');const n=BigInt(x),m=BigInt(y);yes=({'-eq':n===m,'-ne':n!==m,'-lt':n<m,'-le':n<=m,'-gt':n>m,'-ge':n>=m})[op];}else throw new UsageError('unknown binary operator');}
  else throw new UsageError('too many arguments');
  return result('',(negate?!yes:yes)?0:1);
}};

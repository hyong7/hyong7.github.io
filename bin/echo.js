export default {name:'echo',builtin:true,external:true,usage:'echo [-neE] [STRING...]',summary:'Display a line of text.',run(ctx,argv){
  const args=[...argv];let newline=true,escape=false;
  while(args.length&&/^-[neE]+$/.test(args[0])){for(const c of args.shift().slice(1)){if(c==='n')newline=false;if(c==='e')escape=true;if(c==='E')escape=false;}}
  let text=args.join(' ');if(escape)text=text.replace(/\\(c|[abefnrtv\\]|x[0-9a-fA-F]{1,2}|0[0-7]{1,3})/g,(m,k,offset)=>{const map={a:'\x07',b:'\b',e:'\x1b',f:'\f',n:'\n',r:'\r',t:'\t',v:'\v','\\':'\\'};if(k[0]==='x')return String.fromCharCode(parseInt(k.slice(1),16));if(k[0]==='0')return String.fromCharCode(parseInt(k,8));return map[k]??m;});
  if(escape){const cut=text.indexOf('\\c');if(cut>=0){text=text.slice(0,cut);newline=false;}}
  return text+(newline?'\n':'');
}};

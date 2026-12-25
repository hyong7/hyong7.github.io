import { UsageError } from './args.js';

// A deliberately small POSIX-style shell tokenizer: quotes, escapes,
// whitespace, pipes, and parameter expansion. No JavaScript evaluation.
export function parse(raw, env={}) {
  const pipeline=[[]];
  let word='', quote='', active=false;
  function flush() { if(active){pipeline.at(-1).push(word);word='';active=false;} }
  for(let i=0; i<raw.length; i++) {
    const ch=raw[i];
    if(ch==='\\'&&quote!=="'") {
      if(i+1===raw.length) throw new UsageError('unfinished escape');
      const next=raw[++i];
      word+=quote==='"'&&!['"', '\\', '$'].includes(next)?'\\'+next:next; active=true; continue;
    }
    if(ch==='$'&&quote!=="'") {
      const match=raw.slice(i+1).match(/^(?:\{([A-Za-z_][A-Za-z_0-9]*|\?)\}|([A-Za-z_][A-Za-z_0-9]*|\?))/);
      if(match){word+=String(env[match[1]||match[2]]??'');i+=match[0].length;active=true;continue;}
    }
    if(quote) { if(ch===quote)quote='';else word+=ch; continue; }
    if(ch==='"'||ch==="'"){quote=ch;active=true;continue;}
    if(ch==='|'){flush();pipeline.push([]);continue;}
    if(/\s/.test(ch)){flush();continue;}
    word+=ch;active=true;
  }
  if(quote)throw new UsageError('unclosed quote');
  flush();
  if(pipeline.some(part=>!part.length))throw new UsageError('empty command');
  return pipeline;
}

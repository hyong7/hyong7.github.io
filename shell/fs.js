import {bytes} from './args.js';
export const PATH='/bin';

export class FileSystem {
  constructor(readText, commandList, home, cwd=home) {
    this.readText=readText;
    this.home=home;
    this.cwd=home;
    this.previous=home;
    this.files=new Map();
    this.directories=new Set(['/', '/bin']);
    for(let p=home;p;p=p.slice(0,p.lastIndexOf('/')))this.directories.add(p);
    for(const cmd of commandList) {
      if(!cmd.builtin || cmd.external) this.files.set('/bin/'+cmd.name,{source:'bin/'+cmd.name+'.js',executable:true});
    }
    this.cd(cwd);
    this.previous=this.cwd;
  }
  // The child gets an independent directory cursor and the already-mounted,
  // read-only filesystem rather than rebuilding it before its cwd exists.
  fork() {
    const child=new FileSystem(this.readText,[],this.home);
    child.files=new Map(this.files);
    child.directories=new Set(this.directories);
    child.cwd=this.cwd;
    child.previous=this.previous;
    return child;
  }
  resolve(path='') {
    if(path==='~')path=this.home;
    else if(path.startsWith('~/'))path=this.home+path.slice(1);
    const parts=(path.startsWith('/')?path:this.cwd+'/'+path).split('/');
    const out=[];
    for(const p of parts){if(!p||p==='.')continue;if(p==='..')out.pop();else out.push(p);}
    return '/'+out.join('/');
  }
  add(path,text) {
    path=this.resolve(path);
    this.files.set(path,{text,executable:false});
    for(let p=path.slice(0,path.lastIndexOf('/'));p;p=p.slice(0,p.lastIndexOf('/')))this.directories.add(p);
  }
  isDirectory(path){return this.directories.has(this.resolve(path));}
  exists(path){const p=this.resolve(path);return this.directories.has(p)||this.files.has(p);}
  async read(path){
    const p=this.resolve(path);
    if(this.directories.has(p))throw Error(`${path}: Is a directory`);
    const entry=this.files.get(p);
    if(!entry)throw Error(`${path}: No such file or directory`);
    if(entry.text===undefined)entry.text=await this.readText(entry.source);
    return entry.text;
  }
  list(path='.') {
    const p=this.resolve(path), prefix=p==='/'?'/':p+'/';
    if(!this.directories.has(p))throw Error(`${path}: Not a directory`);
    return [...this.directories,...this.files.keys()].filter(x=>x!==p&&x.startsWith(prefix)&&!x.slice(prefix.length).includes('/')).sort().map(x=>({name:x.slice(prefix.length),path:x,dir:this.directories.has(x),executable:!!this.files.get(x)?.executable}));
  }
  async stat(path){
    const p=this.resolve(path);
    if(this.directories.has(p))return {dir:true,executable:true,size:0};
    const e=this.files.get(p); if(!e)throw Error(`${path}: No such file or directory`);
    return {dir:false,executable:e.executable,size:bytes(await this.read(p))};
  }
  cd(path=this.home){
    const p=path==='-'?this.previous:this.resolve(path);
    if(!this.directories.has(p))throw Error(`${path}: ${this.files.has(p)?'Not a directory':'No such file or directory'}`);
    this.previous=this.cwd;this.cwd=p;return p;
  }
  async sources(paths, stdin='') {
    if(!paths.length)return [{name:'-',text:stdin}];
    return Promise.all(paths.map(async name=>({name,text:name==='-'?stdin:await this.read(name)})));
  }
  async source(paths, stdin='') {return (await this.sources(paths,stdin)).map(x=>x.text).join('');}
  async loadDocuments(onError) {
    const manifest=JSON.parse(await this.readText('content/manifest.json'));
    if(!Array.isArray(manifest)||manifest.some(path=>typeof path!=='string'))throw Error('Invalid content manifest');
    const entries=[];
    const results=await Promise.allSettled(manifest.map(async path=>[path,await this.readText('content/'+path)]));
    for(const [index,outcome] of results.entries()){
      if(outcome.status==='fulfilled')entries.push(outcome.value);
      else if(onError)onError(manifest[index],outcome.reason);
      else throw outcome.reason;
    }
    for(const [path,text] of entries)this.add(this.home+'/'+path,text);
    return entries;
  }
}

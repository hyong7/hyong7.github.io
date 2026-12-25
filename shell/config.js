const base = new URL('../', import.meta.url);
export async function readText(path) {
  const url=new URL(path.split('/').map(encodeURIComponent).join('/'),base);
  const response=await fetch(url,{cache:'no-cache'});
  if(!response.ok)throw Error(path+': HTTP '+response.status);
  return response.text();
}

export async function loadConfig(read=readText) {
  const names=['shell','neofetch','theme','coursework','music'];
  const config={};
  const documents=await Promise.all(names.map(async name=>{
    const path='etc/'+name+'.json';
    const text=await read(path);
    config[name]=JSON.parse(text);
    return [path,text];
  }));
  return {...config,documents};
}

export function applyTheme(theme,root) {
  for(const [key,value] of Object.entries(theme.colors))root.style.setProperty('--'+key,value);
  root.style.setProperty('--mono',theme.fontFamily);
}

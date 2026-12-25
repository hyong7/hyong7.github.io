export function flattenMusic(config){
  return config.groups.flatMap(({artist,album,tracks},group)=>tracks.map(track=>({...track,artist,album,group})));
}

export function formatTime(seconds){
  if(!Number.isFinite(seconds)||seconds<0)return '--:--';
  const s=Math.floor(seconds);
  return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');
}

export function musicAction(key,code){
  const value=key.length===1?key.toLowerCase():key;
  const keys={j:'down',ArrowDown:'down',k:'up',ArrowUp:'up',h:'rewind',ArrowLeft:'rewind',l:'forward',ArrowRight:'forward',Enter:'select',' ':'toggle',p:'previous',n:'next',f:'file',q:'quit',Escape:'quit',Home:'first',End:'last'};
  const physical={KeyJ:'down',KeyK:'up',KeyH:'rewind',KeyL:'forward',KeyP:'previous',KeyN:'next',KeyF:'file',KeyQ:'quit',Space:'toggle'};
  return keys[value]||physical[code]||null;
}

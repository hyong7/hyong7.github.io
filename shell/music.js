export function flattenMusic(config){
  return config.groups.flatMap(({artist,album,cover,tracks},group)=>tracks.map(track=>({...track,artist,album,cover,group})));
}

// Keep the entire catalog independent of the temporary radio selection.
export function radioTracks(config){
  const tracks=flattenMusic(config);
  if(!Array.isArray(config.rotation))return tracks;
  const ids=new Set(config.rotation);
  return tracks.filter(track=>ids.has(track.id));
}

// Shuffle without repeats within a cycle, and avoid repeating its boundary.
export function createRadioQueue(random=Math.random){
  const played=new Set();
  return (eligible,current)=>{
    if(!eligible.length)return undefined;
    // A track selected by another queue still counts as heard in this cycle.
    if(eligible.includes(current))played.add(current);
    let pool=eligible.filter(index=>!played.has(index));
    if(!pool.length){played.clear();pool=[...eligible];}
    if(pool.length>1)pool=pool.filter(index=>index!==current);
    const next=pool[Math.floor(random()*pool.length)];
    played.add(next);
    return next;
  };
}

// Manual discovery can reach every configured track, while automatic radio
// rotation remains limited to sources that have actually been linked.
export function createRadioStation(tracks,hasSource,random=Math.random){
  const discover=createRadioQueue(random),play=createRadioQueue(random);
  const all=tracks.map((_,i)=>i);
  return {
    next(current,{automatic=false}={}){
      const linked=all.filter(i=>hasSource(tracks[i]));
      return automatic&&linked.length?play(linked,current):discover(all,current);
    }
  };
}

export function formatTime(seconds){
  if(!Number.isFinite(seconds)||seconds<0)return '--:--';
  const s=Math.floor(seconds);
  return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');
}

export function musicAction(key,code){
  const value=key.length===1?key.toLowerCase():key;
  const keys={j:'quieter',ArrowDown:'quieter',k:'louder',ArrowUp:'louder',h:'rewind',ArrowLeft:'rewind',l:'forward',ArrowRight:'forward',Enter:'toggle',' ':'toggle',n:'next',f:'file',q:'quit',Escape:'quit'};
  const physical={KeyJ:'quieter',KeyK:'louder',KeyH:'rewind',KeyL:'forward',KeyN:'next',KeyF:'file',KeyQ:'quit',Space:'toggle'};
  return keys[value]||physical[code]||null;
}

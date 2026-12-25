import {el} from './dom.js';
import {flattenMusic,formatTime,musicAction} from '../shell/music.js?v=music-1';

// Only explicitly attached files or same-site, configured audio assets.
function configuredSource(track){
  const src=track.src;
  if(typeof src!=='string'||!src.startsWith('assets/music/'))return '';
  const base=new URL('../assets/music/',import.meta.url),url=new URL('../'+src,import.meta.url);
  return url.href.startsWith(base.href)?url.href:'';
}

export function showMusic({term,config,files,signal}){
  return new Promise(resolve=>{
    const tracks=flattenMusic(config);
    const screen=el('section','tui-screen music-tui');
    const header=el('div','coursework-tui-header','music');
    const player=el('section','music-player');
    const title=el('div','music-track-title');
    const artist=el('div','dim music-track-artist');
    const timeline=el('div','music-timeline');
    const time=el('span','music-time');
    const bar=el('button','music-bar');bar.type='button';bar.setAttribute('aria-label','Seek');
    const state=el('span','music-state');
    timeline.append(time,bar,state);
    const controls=el('div','music-controls');
    const previous=control('[ << ]','Previous track',()=>moveTrack(-1));
    const play=control('[ > ]','Play or pause',toggle);
    const next=control('[ >> ]','Next track',()=>moveTrack(1));
    const fileButton=control('[ f: load ]','Attach local audio to selected track',chooseFile);
    const fileInput=el('input');fileInput.type='file';fileInput.accept='audio/*,.flac,.m4a,.mp3,.wav,.ogg,.opus,.aac';fileInput.hidden=true;
    controls.append(previous,play,next,fileButton,fileInput);
    const audio=el('audio');audio.preload='metadata';audio.hidden=true;
    player.append(title,artist,timeline,controls,audio);

    const list=el('div','music-list');list.setAttribute('role','listbox');list.setAttribute('aria-label','Music playlist');list.tabIndex=0;
    let group=-1;
    const rows=tracks.map((track,i)=>{
      if(group!==track.group){
        group=track.group;
        list.append(el('div','music-group',track.artist+(track.album?' — '+track.album:'')));
      }
      const row=el('div','coursework-tui-row music-row');row.id=term.terminal.id+'-music-track-'+i;row.setAttribute('role','option');
      const label=el('span','music-row-label',track.title),marker=el('span','coursework-tui-marker');
      row.append(label,marker);list.append(row);
      row.addEventListener('click',()=>{if(index===i)setTrack(i,true);else select(i);list.focus({preventScroll:true});});
      return {row,label,marker};
    });
    const footer=el('div','coursework-tui-footer');
    for(const hint of ['j/↓ k/↑ select','Enter play','Space toggle','h/← l/→ seek','p/n prev/next','f load','Esc/q quit'])footer.append(el('span','coursework-tui-hint',hint));
    screen.append(header,player,list,footer);

    let index=0,current=0,objectUrl='',attachedIndex=0,playingError=false,finished=false,release;
    function control(text,label,action){
      const button=el('button','music-key',text);button.type='button';button.setAttribute('aria-label',label);
      button.addEventListener('click',()=>{action();list.focus({preventScroll:true});});return button;
    }
    function hasSource(track){return !!track&&(files.has(track.id)||!!configuredSource(track));}
    function render(){
      const track=tracks[current];
      title.textContent=track?.title||'';
      artist.textContent=track?track.artist+(track.album?' — '+track.album:''):'';
      const linked=hasSource(track),duration=Number.isFinite(audio.duration)?audio.duration:NaN;
      const fraction=duration>0?Math.min(1,Math.max(0,audio.currentTime/duration)):0;
      const filled=Math.round(fraction*28);
      time.textContent=formatTime(audio.currentTime)+' / '+formatTime(duration);
      bar.textContent='['+'='.repeat(filled)+(filled<28?'>':'')+'-'.repeat(Math.max(0,27-filled))+']';
      bar.setAttribute('aria-valuetext',Math.round(fraction*100)+'%');
      state.textContent=linked?(playingError||audio.error?'[error]':audio.paused?'[paused]':'[playing]'):'[unlinked]';
      play.textContent=audio.paused?'[ > ]':'[ || ]';
      rows.forEach(({row,label,marker},i)=>{
        row.setAttribute('aria-selected',String(i===index));
        label.textContent=(i===current?(audio.paused?'* ':'> '):'  ')+tracks[i].title;
        marker.textContent=hasSource(tracks[i])?'[linked]':'';
      });
      if(rows.length)list.setAttribute('aria-activedescendant',rows[index].row.id);
    }
    function select(i){
      if(!tracks.length)return;
      index=Math.max(0,Math.min(tracks.length-1,i));render();rows[index].row.scrollIntoView({block:'nearest',inline:'nearest'});
    }
    function unload(){
      audio.pause();audio.removeAttribute('src');audio.load();
      if(objectUrl){URL.revokeObjectURL(objectUrl);objectUrl='';}
    }
    function setTrack(i,autoplay=false){
      if(!tracks[i])return;
      unload();current=i;index=i;playingError=false;
      const track=tracks[i],file=files.get(track.id);
      if(file){objectUrl=URL.createObjectURL(file);audio.src=objectUrl;}
      else if(configuredSource(track))audio.src=configuredSource(track);
      render();
      if(autoplay)playCurrent();
    }
    function playCurrent(){
      if(!audio.getAttribute('src')){render();return;}
      playingError=false;
      const source=audio.src;
      void audio.play().catch(error=>{if(!finished&&audio.src===source&&error.name!=='AbortError'){playingError=true;render();}});
    }
    function toggle(){if(audio.paused)playCurrent();else audio.pause();}
    function seek(seconds){if(Number.isFinite(audio.duration))audio.currentTime=Math.max(0,Math.min(audio.duration,audio.currentTime+seconds));render();}
    function moveTrack(delta){setTrack(Math.max(0,Math.min(tracks.length-1,current+delta)),true);}
    function chooseFile(){if(!tracks[index])return;attachedIndex=index;fileInput.value='';fileInput.click();}
    fileInput.addEventListener('change',()=>{
      const file=fileInput.files?.[0];
      if(file&&tracks[attachedIndex]){files.set(tracks[attachedIndex].id,file);setTrack(attachedIndex);}
      list.focus({preventScroll:true});
    });
    bar.addEventListener('click',event=>{
      if(Number.isFinite(audio.duration)&&event.detail){const bounds=bar.getBoundingClientRect();audio.currentTime=audio.duration*Math.min(1,Math.max(0,(event.clientX-bounds.left)/bounds.width));render();}
      list.focus({preventScroll:true});
    });
    for(const type of ['loadedmetadata','durationchange','timeupdate','pause','play','error'])audio.addEventListener(type,render);
    audio.addEventListener('ended',()=>{if(current+1<tracks.length&&hasSource(tracks[current+1]))setTrack(current+1,true);else render();});
    function finish(){
      if(finished)return;finished=true;
      document.removeEventListener('keydown',onKey,true);signal?.removeEventListener('abort',finish);
      unload();release();resolve();
    }
    function onKey(event){
      if(event.defaultPrevented||event.metaKey||event.altKey||event.isComposing||!term.frame.contains(document.activeElement))return;
      const action=event.ctrlKey?(event.key.toLowerCase()==='c'?'quit':null):musicAction(event.key,event.code);
      if(!action)return;
      if((action==='select'||action==='toggle')&&event.target.closest?.('button'))return;
      event.preventDefault();event.stopPropagation();
      if(action==='quit')finish();
      else if(action==='up')select(index-1);
      else if(action==='down')select(index+1);
      else if(action==='first')select(0);
      else if(action==='last')select(tracks.length-1);
      else if(action==='select')setTrack(index,true);
      else if(action==='toggle')toggle();
      else if(action==='rewind')seek(-5);
      else if(action==='forward')seek(5);
      else if(action==='previous')moveTrack(-1);
      else if(action==='next')moveTrack(1);
      else if(action==='file')chooseFile();
    }
    release=term.takeOver(screen,list);
    setTrack(0);
    document.addEventListener('keydown',onKey,true);signal?.addEventListener('abort',finish,{once:true});
  });
}

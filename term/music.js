import {el} from './dom.js';
import {showDisplay} from './display.js';
import {createRadioStation,radioTracks,formatTime,musicAction} from '../shell/music.js';

function configuredSource(track){
  const src=track.src;
  if(typeof src!=='string'||!src.startsWith('assets/music/'))return '';
  const base=new URL('../assets/music/',import.meta.url),url=new URL('../'+src,import.meta.url);
  return url.href.startsWith(base.href)?url.href:'';
}
function coverSource(track){
  if(!track?.cover)return '';
  return new URL(track.cover.startsWith('https://')?track.cover:'../'+track.cover,import.meta.url).href;
}

export function showMusic({term,config,files,signal}){
  return showDisplay({term,signal,className:'music-tui',title:'music / radio',label:'Music radio',hints:['Space play/pause','n discover','h/← l/→ seek','j/↓ k/↑ volume','f load','Esc/q quit']},(frame,finish)=>{
    const tracks=radioTracks(config),station=createRadioStation(tracks,hasSource);
    const stage=frame.content,player=el('section','music-player');stage.classList.add('music-stage');
    const artwork=el('div','music-artwork');
    const cover=el('img','music-cover');cover.hidden=true;cover.alt='';
    cover.decoding='async';cover.fetchPriority='high';cover.referrerPolicy='no-referrer';
    const noCover=el('pre','music-no-cover','    ╭─────╮\n  ╭─┤     ├─╮\n  │ │  ●  │ │\n  ╰─┤     ├─╯\n    ╰─────╯');
    artwork.append(cover,noCover);
    cover.addEventListener('load',()=>{cover.hidden=false;noCover.hidden=true;});
    cover.addEventListener('error',()=>{cover.hidden=true;noCover.hidden=false;});

    const details=el('div','music-details');
    const status=el('div','music-state');status.setAttribute('role','status');
    const title=el('div','music-track-title');
    const artist=el('div','music-track-artist');
    const album=el('div','music-track-album');
    const timeline=el('div','music-timeline');
    const bar=el('input','music-bar');bar.type='range';bar.min='0';bar.max='1000';bar.step='1';bar.value='0';bar.setAttribute('aria-label','Playback position');
    const times=el('div','music-times');
    const elapsed=el('span','music-time'),duration=el('span','music-time');
    times.append(elapsed,duration);timeline.append(bar,times);
    const controls=el('div','music-controls');
    const play=control('[> play]','Play',toggle);play.classList.add('music-play');
    const next=control('[>> next]','Discover another random track',()=>nextTrack(true));
    const fileButton=control('[f load]','Attach local audio to current track',chooseFile);
    const volume=el('span','music-volume');
    const volumeControls=el('div','music-volume-controls');
    const quieter=control('[−]','Decrease volume',()=>changeVolume(-.05));
    const louder=control('[+]','Increase volume',()=>changeVolume(.05));
    volumeControls.append(quieter,volume,louder);
    const fileInput=el('input');fileInput.type='file';fileInput.accept='audio/*,.flac,.m4a,.mp3,.wav,.ogg,.opus,.aac';fileInput.hidden=true;
    controls.append(play,next,fileButton,volumeControls,fileInput);
    const audio=el('audio');audio.preload='metadata';audio.hidden=true;
    details.append(status,title,artist,album,timeline,controls,audio);
    player.append(artwork,details);stage.append(player);
    let current=-1,objectUrl='',attachedIndex=-1,playingError=false,finished=false,preloadTimer;
    const preloadedCovers=new Map();
    function preloadCovers(){
      // Warm the browser cache once per distinct album, not once per track.
      // Start the visible image first; other artwork is low priority.
      const local=new URL('../assets/music/covers/',import.meta.url).href;
      for(const src of new Set(tracks.map(coverSource).filter(Boolean))){
        if(finished||!src.startsWith(local)||src===cover.getAttribute('src')||preloadedCovers.has(src))continue;
        const image=new Image();image.decoding='async';image.fetchPriority='low';
        preloadedCovers.set(src,image);image.src=src;
      }
    }
    function focus(){frame.focus();}
    function control(text,label,action){
      const button=el('button','music-key',text);button.type='button';button.setAttribute('aria-label',label);button.title=label;
      button.addEventListener('click',()=>{action();focus();});return button;
    }
    function hasSource(track){return !!track&&(files.has(track.id)||!!configuredSource(track));}
    function render(){
      const track=tracks[current],linked=hasSource(track),length=Number.isFinite(audio.duration)?audio.duration:NaN;
      const fraction=length>0?Math.min(1,Math.max(0,audio.currentTime/length)):0;
      elapsed.textContent=formatTime(audio.currentTime);duration.textContent=formatTime(length);
      bar.value=String(Math.round(fraction*1000));bar.style.setProperty('--progress',fraction*100+'%');
      bar.disabled=!linked||!(length>0);
      bar.setAttribute('aria-valuetext',formatTime(audio.currentTime)+' / '+formatTime(length));
      const state=!linked?'unlinked':playingError||audio.error?'error':audio.paused?'paused':'playing';
      const stateLabels={unlinked:'○ NO AUDIO',error:'! ERROR',paused:'Ⅱ PAUSED',playing:'● PLAYING'};
      if(status.dataset.state!==state){status.dataset.state=state;status.textContent=stateLabels[state];}
      play.disabled=!linked;
      play.textContent=audio.paused?'[> play]':'[|| pause]';
      play.setAttribute('aria-label',audio.paused?'Play':'Pause');
      play.title=audio.paused?'Play (Space)':'Pause (Space)';
      fileButton.classList.toggle('music-load-needed',!linked);
      volume.textContent='VOL '+Math.round(audio.volume*100)+'%';
      quieter.disabled=audio.volume<=0;louder.disabled=audio.volume>=1;
    }
    function unload(){
      audio.pause();audio.removeAttribute('src');audio.load();
      if(objectUrl){URL.revokeObjectURL(objectUrl);objectUrl='';}
    }
    function setTrack(i,autoplay=false){
      if(!tracks[i])return;
      unload();current=i;playingError=false;
      const track=tracks[i],file=files.get(track.id),src=coverSource(track);
      title.textContent=track.title;artist.textContent=track.artist;album.textContent=track.album||'';
      if(cover.getAttribute('src')!==src){
        cover.hidden=true;noCover.hidden=false;
        if(src){cover.alt=track.album||track.title;cover.src=src;}else cover.removeAttribute('src');
      }
      if(file){objectUrl=URL.createObjectURL(file);audio.src=objectUrl;}
      else if(configuredSource(track))audio.src=configuredSource(track);
      render();if(autoplay)playCurrent();
    }
    function nextTrack(autoplay,automatic=false){
      const next=station.next(current,{automatic});
      if(next!==undefined)setTrack(next,autoplay);
    }
    function playCurrent(){
      if(!audio.getAttribute('src')){render();return;}
      playingError=false;const source=audio.src;
      void audio.play().catch(error=>{if(!finished&&audio.src===source&&error.name!=='AbortError'){playingError=error.name!=='NotAllowedError';render();}});
    }
    function toggle(){if(audio.paused)playCurrent();else audio.pause();}
    function seek(seconds){if(Number.isFinite(audio.duration))audio.currentTime=Math.max(0,Math.min(audio.duration,audio.currentTime+seconds));render();}
    function changeVolume(delta){audio.volume=Math.max(0,Math.min(1,audio.volume+delta));render();}
    function chooseFile(){if(!tracks[current])return;attachedIndex=current;fileInput.value='';fileInput.click();}
    fileInput.addEventListener('change',()=>{
      const file=fileInput.files?.[0];
      if(file&&tracks[attachedIndex]){files.set(tracks[attachedIndex].id,file);setTrack(attachedIndex,true);}
      focus();
    });
    bar.addEventListener('input',()=>{
      if(Number.isFinite(audio.duration)){audio.currentTime=audio.duration*Number(bar.value)/1000;render();}
    });
    for(const type of ['loadedmetadata','durationchange','timeupdate','pause','play','error','volumechange'])audio.addEventListener(type,render);
    audio.addEventListener('ended',()=>nextTrack(true,true));
    function dispose(){
      finished=true;clearTimeout(preloadTimer);unload();preloadedCovers.clear();
    }
    function onKey(event){
      if(event.defaultPrevented||event.metaKey||event.altKey||event.isComposing||event.target.closest?.('[role="scrollbar"]'))return;
      if(event.target===bar&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End','PageUp','PageDown'].includes(event.key))return;
      const action=event.ctrlKey?(event.key.toLowerCase()==='c'?'quit':null):musicAction(event.key,event.code);
      if(!action)return;
      if(action==='toggle'&&event.target.closest?.('button'))return;
      event.preventDefault();event.stopPropagation();
      if(action==='quit')finish();
      else if(action==='toggle')toggle();
      else if(action==='rewind')seek(-5);
      else if(action==='forward')seek(5);
      else if(action==='quieter')changeVolume(-.05);
      else if(action==='louder')changeVolume(.05);
      else if(action==='next')nextTrack(true);
      else if(action==='file')chooseFile();
    }
    return {onKey,dispose,onMount(){
      if(tracks.length){nextTrack(true,true);preloadTimer=setTimeout(preloadCovers,900);}
      else{title.textContent='No tracks';next.disabled=true;fileButton.disabled=true;render();}
    }};
  });
}


import {el,validUrl} from './dom.js';
import {signature} from '../assets/bio-signature.js';
import {showDisplay} from './display.js';
import {copyText} from './clipboard.js';
import {createSakuraField} from './sakura.js';

// Keep profile.md the source of truth. Only the presentation belongs here.
export function renderBio(container,biography,notify=()=>{}){
  const layout=el('div','bio-layout');
  const info=el('div','bio-info');
  const lines=biography.trim().split(/\r?\n/);
  for(const line of lines){
    if(!line.trim())continue;
    if(line.startsWith('# ')){
      info.append(el('div','bio-name','#'+line.slice(2)));continue;
    }
    const link=line.match(/^([^:]+):\s+(\S+)$/);
    if(link){
      const [,label,value]=link;
      const email=/^[\w.!#$%&'*+/=?^`{|}~-]+@[a-z\d-]+(?:\.[a-z\d-]+)+$/i.test(value);
      if(email||validUrl(value)){
        const row=el('div','bio-link');
        const anchor=el('a',null,value);
        if(email){
          anchor.href='mailto:'+value;
          anchor.title='Copy email address';
          anchor.setAttribute('aria-label','Copy '+value);
          anchor.addEventListener('click',async event=>{
            event.preventDefault();
            const copied=await copyText(value);
            notify(copied?'✓ Copied to clipboard':'Copy failed — select and copy manually',{error:!copied});
          });
        }else{
          anchor.href=value;anchor.target='_blank';anchor.rel='noopener noreferrer';
        }
        row.append(document.createTextNode(label+': '),anchor);info.append(row);
        continue;
      }
    }
    info.append(el('p','bio-paragraph',line));
  }
  const drawing=el('pre','bio-signature',signature);
  drawing.setAttribute('role','img');
  drawing.setAttribute('aria-label','Calligraphic signature by Yung');
  layout.append(info,drawing);container.append(layout);
}

// The biography is a foreground terminal program, not scrollback output.
export function showBio({term,biography,signal}){
  return showDisplay({term,signal,className:'bio-screen',label:'Biography',hints:['Esc quit']},frame=>{
    frame.body.append(createSakuraField());
    renderBio(frame.content,biography,frame.notify);
    frame.content.addEventListener('click',event=>{
      if(!event.target.closest('a,button')&&!window.getSelection()?.toString())frame.focus();
    });
  });
}

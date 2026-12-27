import {el} from './dom.js';

// Decorative only: CSS animates a small, deterministic set of petals.
// There are no frame loops, remote images, timers, or layout mutations.
export function createSakuraField(count=16){
  const field=el('div','bio-sakura');field.setAttribute('aria-hidden','true');
  for(let i=0;i<count;i++){
    const petal=el('span','bio-petal');
    const duration=10+(i*7%9);
    petal.style.setProperty('--x',(3+i*37%94)+'%');
    petal.style.setProperty('--size',(7+i*5%8)+'px');
    petal.style.setProperty('--duration',duration+'s');
    petal.style.setProperty('--delay',-(i*3.71%duration)+'s');
    petal.style.setProperty('--sway',((i%2?-1:1)*(20+i*11%45))+'px');
    petal.style.setProperty('--alpha',(.22+(i%4)*.065).toFixed(2));
    field.append(petal);
  }
  return field;
}

import {el} from './dom.js';

// Five-petal Braille outline and monochrome terminal glyphs. Every element
// moves independently using CSS; no image requests, canvas or frame loop.
const blossom='⠀⠀⢠⠒⡄⠀⠀\n⢠⡒⠊⣀⠑⢒⡄\n⠀⢨⠂⣉⠐⡅⠀\n⠀⠈⠊⠀⠑⠁⠀';
const forms=[
  {glyph:'❀',size:19},
  {glyph:'⠈⠂',size:12},
  {glyph:blossom,size:7},
  {glyph:'✿',size:14},
  {glyph:'❀',size:15},
  {glyph:'⠂',size:10}
];

export function createSakuraField(count=16){
  const field=el('div','bio-sakura');field.setAttribute('aria-hidden','true');
  for(let i=0;i<count;i++){
    const {glyph,size}=forms[i%forms.length];
    const petal=el('span','bio-petal',glyph);
    const duration=11+(i*7%9);
    petal.style.setProperty('--x',(3+i*37%94)+'%');
    petal.style.setProperty('--size',(size+(i%3))+'px');
    petal.style.setProperty('--duration',duration+'s');
    petal.style.setProperty('--delay',-(i*3.71%duration)+'s');
    petal.style.setProperty('--sway',((i%2?-1:1)*(24+i*13%64))+'px');
    petal.style.setProperty('--alpha',(.34+(i%4)*.075).toFixed(2));
    field.append(petal);
  }
  return field;
}

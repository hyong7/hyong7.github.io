import {el} from './dom.js';

// Three resolutions of the same natural notched sakura petal, sampled
// into Braille cells from its silhouette and light/dark texture. Every particle
// is text; there are no raster assets, remote requests or frame loops.
const forms=[
  {
    "glyph": "⠀⢀⢴⣤⠄\n⢀⣽⢿⢽⠟\n⠐⢿⠿⠝⠁",
    "size": 6
  },
  {
    "glyph": "⠀⠀⢀⢴⢄⢄⠀\n⠀⢴⢿⣽⢿⣽⠇\n⠀⣽⢿⢽⢿⣽⠇\n⠀⠽⠿⠽⠟⠁⠀",
    "size": 6.4
  },
  {
    "glyph": "⠀⠀⠀⢀⢤⠄⢀⠀⠀\n⠀⠀⢴⢽⢿⣽⢿⢵⠄\n⠀⢴⢿⣽⢿⣽⢿⢽⠇\n⠀⢽⢿⣽⢿⢽⢿⣽⠅\n⠀⢽⢿⣽⢿⣽⠿⠅⠀\n⠀⠸⠟⠟⠟⠉⠁⠀⠀",
    "size": 5.8
  }
];
const distribution=[0,1,2,0,1];

export function createSakuraField(count=16){
  const field=el('div','bio-sakura');field.setAttribute('aria-hidden','true');
  for(let i=0;i<count;i++){
    const {glyph,size}=forms[distribution[i%distribution.length]];
    const petal=el('span','bio-petal',glyph);
    const duration=11+(i*7%9);
    petal.style.setProperty('--x',(3+i*37%94)+'%');
    petal.style.setProperty('--size',(size+(i%3)*.5)+'px');
    petal.style.setProperty('--duration',duration+'s');
    petal.style.setProperty('--delay',-(i*3.71%duration)+'s');
    petal.style.setProperty('--sway',((i%2?-1:1)*(24+i*13%64))+'px');
    petal.style.setProperty('--alpha',(.62+(i%4)*.085).toFixed(2));
    field.append(petal);
  }
  return field;
}

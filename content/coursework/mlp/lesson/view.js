import {linearNeuron,xorAccuracy,activationAt,xorForward,bceAt,gradientStep} from './math.js';
import {drawLinear,drawActivation,drawXor,drawGradient} from './plots.js';

const $=id=>document.getElementById(id);
const n=id=>Number($(id).value);
const out=(id,value)=>{$(id).value=String(value);};
const fmt=v=>v.toFixed(3);
const clamp=v=>Math.max(-1,Math.min(1,v));
let probe={x:.35,y:-.4},linearBounds=null,w=-2,steps=0,pending=0;

function renderLinear(){
  const params={w1:n('linear-w1'),w2:n('linear-w2'),b:n('linear-b')},r=linearNeuron(params,probe);
  for(const id of ['linear-w1','linear-w2','linear-b'])out(id+'-out',n(id).toFixed(2));
  out('linear-z',fmt(r.z));out('linear-p',fmt(r.p));
  out('linear-accuracy',(xorAccuracy(params)*100).toFixed(0)+'%');
  out('linear-point','('+probe.x.toFixed(2)+', '+probe.y.toFixed(2)+')');
  linearBounds=drawLinear($('linear-plot'),params,probe);
}
function renderActivation(){
  const name=$('lesson-phi').value,z=n('activation-z'),{value,slope}=activationAt(name,z);
  out('activation-z-out',z.toFixed(2));out('activation-value',fmt(value));out('activation-slope',fmt(slope));
  drawActivation($('activation-plot'),name,z);
}
function renderXor(){
  const x1=Number($('xor-x1').checked),x2=Number($('xor-x2').checked),r=xorForward(x1,x2);
  out('xor-x1-out',x1);out('xor-x2-out',x2);out('xor-h1',r.h1);out('xor-h2',r.h2);out('xor-result',r.output);
  for(const row of document.querySelectorAll('[data-xor]')){
    const active=row.dataset.xor===String(x1)+String(x2);
    row.classList.toggle('current',active);if(active)row.setAttribute('aria-current','true');else row.removeAttribute('aria-current');
  }
  drawXor($('xor-plot'),x1,x2,r);
}
function renderGradient(){
  const target=n('gradient-target'),lr=n('gradient-lr'),r=bceAt(w,target);
  out('gradient-lr-out',lr.toFixed(2));out('gradient-w',fmt(w));out('gradient-loss',fmt(r.loss));
  out('gradient-value',fmt(r.gradient));out('gradient-count',steps);
  drawGradient($('gradient-plot'),w,target,lr);
}
function renderAll(){pending=0;renderLinear();renderActivation();renderXor();renderGradient();}
function schedule(){if(!pending)pending=requestAnimationFrame(renderAll);}
const bind=(ids,type,callback)=>ids.forEach(id=>$(id).addEventListener(type,callback));
bind(['linear-w1','linear-w2','linear-b'],'input',renderLinear);
$('linear-reset').addEventListener('click',()=>{
  $('linear-w1').value=1;$('linear-w2').value=1;$('linear-b').value=0;probe={x:.35,y:-.4};renderLinear();
});
$('linear-plot').addEventListener('pointerup',event=>{
  if(!linearBounds)return;
  const rect=event.currentTarget.getBoundingClientRect(),{left,top,size}=linearBounds,x=event.clientX-rect.left,y=event.clientY-rect.top;
  if(x>=left&&x<=left+size&&y>=top&&y<=top+size){probe={x:clamp(2*(x-left)/size-1),y:clamp(1-2*(y-top)/size)};renderLinear();}
});
$('linear-plot').addEventListener('keydown',event=>{
  const d={ArrowLeft:[-.05,0],ArrowRight:[.05,0],ArrowUp:[0,.05],ArrowDown:[0,-.05]}[event.key];
  if(!d)return;event.preventDefault();probe={x:clamp(probe.x+d[0]),y:clamp(probe.y+d[1])};renderLinear();
});
$('lesson-phi').addEventListener('change',renderActivation);
$('activation-z').addEventListener('input',renderActivation);
bind(['xor-x1','xor-x2'],'change',renderXor);
function resetGradient(){w=n('gradient-target')===1?-2:2;steps=0;renderGradient();}
$('gradient-target').addEventListener('change',resetGradient);
$('gradient-lr').addEventListener('input',renderGradient);
$('gradient-step').addEventListener('click',()=>{w=gradientStep(w,n('gradient-target'),n('gradient-lr'));steps++;renderGradient();});
$('gradient-reset').addEventListener('click',resetGradient);
const resize=new ResizeObserver(schedule);
for(const id of ['linear-plot','activation-plot','xor-plot','gradient-plot'])resize.observe($(id));
schedule();document.fonts?.ready.then(schedule);

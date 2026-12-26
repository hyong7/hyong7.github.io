import {linearNeuron,xorSamples,activationAt,bceAt} from './math.js';

const C={fg:'#d5d8d6',muted:'#a4afbb',grid:'#404957',zero:'#ce708f',one:'#70c1b2',
  derivative:'#d7a0e4',cursor:'#f0c674',surface:'#181a1f'};
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
function surface(canvas){
  const width=canvas.clientWidth,height=canvas.clientHeight;
  if(!width||!height)return null;
  const dpr=Math.min(devicePixelRatio||1,2),w=Math.round(width*dpr),h=Math.round(height*dpr);
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
  const ctx=canvas.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.clearRect(0,0,width,height);
  ctx.lineCap='round';ctx.lineJoin='round';
  return {ctx,width,height};
}
function text(ctx,value,x,y,{color=C.muted,align='center',size=12}={}){
  ctx.fillStyle=color;ctx.font=size+"px 'IBM Plex Mono', Consolas, monospace";
  ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillText(String(value),x,y);
}
function line(ctx,x1,y1,x2,y2,color=C.grid,width=1,dash=[]){
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.setLineDash(dash);ctx.beginPath();
  ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();ctx.setLineDash([]);
}
function dot(ctx,x,y,color,r=4,outline=C.surface){
  ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();
  ctx.strokeStyle=outline;ctx.lineWidth=1.2;ctx.stroke();
}
function axes(s,xmin,xmax,ymin,ymax,xlabel,ylabel,yticks=null){
  const {ctx,width,height}=s,left=45,right=width-14,top=19,bottom=height-32;
  const x=v=>left+(v-xmin)/(xmax-xmin)*(right-left),y=v=>bottom-(v-ymin)/(ymax-ymin)*(bottom-top);
  const fmt=v=>Number(v.toFixed(2)).toString();
  for(let i=0;i<=4;i++){
    const xv=xmin+(xmax-xmin)*i/4;
    line(ctx,x(xv),top,x(xv),bottom);
    text(ctx,fmt(xv),x(xv),bottom+12,{size:10});
  }
  for(const yv of yticks??Array.from({length:5},(_,i)=>ymin+(ymax-ymin)*i/4)){
    line(ctx,left,y(yv),right,y(yv));text(ctx,fmt(yv),left-7,y(yv),{align:'right',size:10});
  }
  if(xmin<0&&xmax>0)line(ctx,x(0),top,x(0),bottom,C.muted);
  if(ymin<0&&ymax>0)line(ctx,left,y(0),right,y(0),C.muted);
  text(ctx,xlabel,(left+right)/2,height-7,{size:11});
  text(ctx,ylabel,left,top-10,{align:'left',size:11});
  return {x,y,left,right,top,bottom};
}
function curve(ctx,axes,xmin,xmax,fn,color,dash=[]){
  ctx.save();ctx.beginPath();ctx.rect(axes.left,axes.top,axes.right-axes.left,axes.bottom-axes.top);ctx.clip();
  ctx.strokeStyle=color;ctx.lineWidth=2;ctx.setLineDash(dash);ctx.beginPath();
  for(let i=0;i<=160;i++){const v=xmin+(xmax-xmin)*i/160,px=axes.x(v),py=axes.y(fn(v));i?ctx.lineTo(px,py):ctx.moveTo(px,py);}
  ctx.stroke();ctx.restore();
}
let fieldCanvas;
export function drawLinear(canvas,params,probe){
  const s=surface(canvas);if(!s)return null;
  const {ctx,width,height}=s,size=Math.max(1,Math.min(width-52,height-40)),left=(width-size)/2,top=(height-size)/2-3;
  const x=v=>left+(v+1)*size/2,y=v=>top+(1-v)*size/2;
  const res=64;
  if(!fieldCanvas){fieldCanvas=document.createElement('canvas');fieldCanvas.width=res;fieldCanvas.height=res;}
  const fc=fieldCanvas.getContext('2d'),image=fc.createImageData(res,res);
  const neg=[206,112,143],pos=[112,193,178],neutral=[36,43,55];
  for(let j=0;j<res;j++)for(let i=0;i<res;i++){
    const {p}=linearNeuron(params,{x:2*(i+.5)/res-1,y:1-2*(j+.5)/res});
    const a=2*p-1,target=a<0?neg:pos,index=(j*res+i)*4,t=Math.abs(a);
    for(let k=0;k<3;k++)image.data[index+k]=Math.round(neutral[k]+(target[k]-neutral[k])*t);
    image.data[index+3]=255;
  }
  fc.putImageData(image,0,0);ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(fieldCanvas,left,top,size,size);
  ctx.strokeStyle=C.grid;ctx.strokeRect(left,top,size,size);
  line(ctx,x(0),top,x(0),top+size,'#71808a',1,[3,4]);line(ctx,left,y(0),left+size,y(0),'#71808a',1,[3,4]);
  const {w1,w2,b}=params,points=[];
  if(Math.abs(w2)>1e-9)for(const a of [-1,1]){const q=-(w1*a+b)/w2;if(q>=-1&&q<=1)points.push({x:a,y:q});}
  if(Math.abs(w1)>1e-9)for(const a of [-1,1]){const q=-(w2*a+b)/w1;if(q>=-1&&q<=1)points.push({x:q,y:a});}
  const unique=points.filter((p,i)=>points.findIndex(q=>Math.hypot(p.x-q.x,p.y-q.y)<1e-8)===i);
  if(unique.length>=2)line(ctx,x(unique[0].x),y(unique[0].y),x(unique[1].x),y(unique[1].y),C.fg,2);
  for(const sample of xorSamples){dot(ctx,x(sample.x),y(sample.y),sample.label?C.one:C.zero,6);text(ctx,sample.label,x(sample.x),y(sample.y)-13,{color:C.fg,size:11});}
  const px=x(probe.x),py=y(probe.y);line(ctx,px-9,py,px+9,py,C.cursor,1.5);line(ctx,px,py-9,px,py+9,C.cursor,1.5);
  text(ctx,'-1',left,top+size+13,{align:'left'});text(ctx,'+1',left+size,top+size+13,{align:'right'});text(ctx,'x₁',left+size/2,top+size+13);
  text(ctx,'+1',left-6,top+4,{align:'right'});text(ctx,'-1',left-6,top+size-4,{align:'right'});text(ctx,'x₂',left-6,top+size/2,{align:'right'});
  return {left,top,size};
}
export function drawActivation(canvas,name,z){
  const s=surface(canvas);if(!s)return;
  const {ctx}=s,xmin=-4,xmax=4,ymin=name==='linear'?-4:name==='tanh'?-1.2:-.25,ymax=name==='relu'||name==='linear'?4.2:1.2;
  const ticks={linear:[-4,-2,0,2,4],relu:[0,1,2,3,4],tanh:[-1,-.5,0,.5,1],sigmoid:[0,.25,.5,.75,1]};
  const a=axes(s,xmin,xmax,ymin,ymax,'z','φ / φ′',ticks[name]);
  curve(ctx,a,xmin,xmax,v=>activationAt(name,v).value,C.one);
  // ReLU derivative is discontinuous at zero; don't interpolate across the jump.
  if(name==='relu'){
    curve(ctx,a,xmin,0,()=>0,C.derivative,[5,4]);curve(ctx,a,0,xmax,()=>1,C.derivative,[5,4]);
  }else curve(ctx,a,xmin,xmax,v=>activationAt(name,v).slope,C.derivative,[5,4]);
  const {value,slope}=activationAt(name,z);
  line(ctx,a.x(z),a.top,a.x(z),a.bottom,C.cursor,1,[3,3]);
  dot(ctx,a.x(z),a.y(value),C.one,5);dot(ctx,a.x(z),a.y(slope),C.derivative,5);
}
export function drawXor(canvas,x1,x2,result){
  const s=surface(canvas);if(!s)return;
  const {ctx,width,height}=s;
  const xx=[width*.15,width*.5,width*.85],ys=[height*.32,height*.68],mid=height*.5;
  const nodes=[{x:xx[0],y:ys[0],name:'x₁',value:x1},{x:xx[0],y:ys[1],name:'x₂',value:x2},
    {x:xx[1],y:ys[0],name:'h₁',value:result.h1},{x:xx[1],y:ys[1],name:'h₂',value:result.h2},
    {x:xx[2],y:mid,name:'out',value:result.output}];
  const radius=Math.min(24,width*.075,height*.12);
  const edges=[[0,2,1],[1,2,1],[0,3,1],[1,3,1],[2,4,1],[3,4,-2]];
  for(const [i,j,w] of edges){
    const a=nodes[i],b=nodes[j],color=w<0?C.zero:C.one;
    line(ctx,a.x+radius,a.y,b.x-radius,b.y,color,Math.abs(w)*1.4);
  }
  text(ctx,'INPUT',xx[0],18);text(ctx,'ReLU',xx[1],18);text(ctx,'OUTPUT',xx[2],18);
  for(const n of nodes){
    ctx.beginPath();ctx.arc(n.x,n.y,radius,0,Math.PI*2);ctx.fillStyle=n.value?'#31564e':'#343844';ctx.fill();ctx.strokeStyle=n.value?C.one:C.grid;ctx.lineWidth=1.5;ctx.stroke();
    text(ctx,n.value,n.x,n.y,{color:C.fg,size:17});text(ctx,n.name,n.x,n.y+radius+10,{color:C.fg,size:12});
  }
  text(ctx,'b = -1',nodes[3].x,nodes[3].y-radius-11,{color:C.muted,size:11});
  text(ctx,'-2',(nodes[3].x+nodes[4].x)/2,(nodes[3].y+nodes[4].y)/2+13,{color:C.zero,size:11});
}
export function drawGradient(canvas,w,target,learningRate){
  const s=surface(canvas);if(!s)return;
  const {ctx}=s,xmin=Math.min(-5,w-1),xmax=Math.max(5,w+1),ymax=Math.max(bceAt(xmin,target).loss,bceAt(xmax,target).loss,1)*1.08;
  const topTick=Math.ceil(ymax),tickStep=topTick<=2?.5:Math.ceil(topTick/5);
  const ticks=Array.from({length:Math.floor(topTick/tickStep)+1},(_,i)=>i*tickStep);
  const a=axes(s,xmin,xmax,0,topTick,'w','BCE',ticks);
  const {loss,gradient}=bceAt(w,target),next=w-learningRate*gradient;
  curve(ctx,a,xmin,xmax,v=>bceAt(v,target).loss,C.one);
  const lo=Math.max(xmin,w-1),hi=Math.min(xmax,w+1);
  ctx.save();ctx.beginPath();ctx.rect(a.left,a.top,a.right-a.left,a.bottom-a.top);ctx.clip();
  line(ctx,a.x(lo),a.y(loss+gradient*(lo-w)),a.x(hi),a.y(loss+gradient*(hi-w)),C.derivative,1.5,[5,4]);
  const nx=clamp(next,xmin,xmax);
  line(ctx,a.x(w),a.y(loss),a.x(nx),a.y(loss),C.cursor,2);
  dot(ctx,a.x(w),a.y(loss),C.cursor,5);
  dot(ctx,a.x(nx),a.y(bceAt(nx,target).loss),C.one,4);
  ctx.restore();
}

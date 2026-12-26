import {features} from './data.js';

const PALETTE={
  negative:[206,112,143],neutral:[36,43,55],positive:[112,193,178],
  text:'#e5e9ef',muted:'#a4afbb',grid:'#404957',surface:'#242a34',
  selected:'#f2d28b',train:'#86c9bc',test:'#d7a0e4'
};
const featureLabels=new Map(features.map(f=>[f.id,f.label]));
const saturate=value=>Math.max(-1,Math.min(1,value));
export function neuronName(state,layer,index){
  if(layer===0)return featureLabels.get(state.config.featureIds[index]);
  if(layer===state.network.topology.length-1)return 'ŷ';
  return 'h'+layer+'.'+(index+1);
}
function normalized(state,layer,value){
  if(layer===state.network.topology.length-1)return value*2-1;
  if(layer===0)return saturate(value);
  if(state.network.activation==='sigmoid')return value*2-1;
  if(state.network.activation==='tanh')return value;
  return value/(1+Math.abs(value));
}
function color(value){
  if(!Number.isFinite(value))return PALETTE.neutral;
  const t=Math.min(1,Math.abs(value)),target=value<0?PALETTE.negative:PALETTE.positive;
  return PALETTE.neutral.map((base,i)=>Math.round(base+(target[i]-base)*t));
}
const css=rgb=>'rgb('+rgb.join(',')+')';
function setup(canvas){
  const width=canvas.clientWidth,height=canvas.clientHeight;
  if(!width||!height)return null;
  const dpr=Math.min(window.devicePixelRatio||1,2);
  const w=Math.round(width*dpr),h=Math.round(height*dpr);
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
  const ctx=canvas.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,width,height);
  return {ctx,width,height};
}
let scratch;
function paintField(ctx,state,layer,values,resolution,x,y,width,height,discrete=false){
  if(!scratch)scratch=document.createElement('canvas');
  if(scratch.width!==resolution||scratch.height!==resolution){scratch.width=resolution;scratch.height=resolution;}
  const off=scratch.getContext('2d'),image=off.createImageData(resolution,resolution);
  for(let i=0;i<values.length;i++){
    const value=normalized(state,layer,values[i]),[r,g,b]=color(discrete?(value>=0?1:-1):value);
    image.data[4*i]=r;image.data[4*i+1]=g;image.data[4*i+2]=b;image.data[4*i+3]=255;
  }
  off.putImageData(image,0,0);
  ctx.imageSmoothingEnabled=!discrete;ctx.imageSmoothingQuality='high';ctx.drawImage(scratch,x,y,width,height);
}
function text(ctx,value,x,y,{size=11,color=PALETTE.muted,align='center'}={}){
  ctx.fillStyle=color;ctx.font=size+'px IBM Plex Mono, ui-monospace, monospace';
  ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillText(value,x,y);
}

export function drawNetwork(canvas,state,field,values,selected){
  const topology=state.network.topology;
  const maximum=Math.max(...topology);
  const desiredHeight=Math.max(242,maximum*67+54)+'px';
  if(canvas.style.height!==desiredHeight)canvas.style.height=desiredHeight;
  const surface=setup(canvas);if(!surface)return [];
  const {ctx,width,height}=surface,layers=topology.length;
  const margin=Math.max(25,Math.min(44,width*.055));
  const dx=(width-2*margin)/Math.max(1,layers-1);
  const size=Math.max(20,Math.min(52,dx-16,(height-54)/maximum-18));
  const rowGap=Math.min(size+20,(height-54)/maximum),centerY=(height+28)/2;
  const positions=topology.map((count,layer)=>Array.from({length:count},(_,index)=>({
    layer,index,x:margin+layer*dx,y:centerY+(index-(count-1)/2)*rowGap,size
  })));
  ctx.lineCap='round';
  // Draw signed weighted connections behind the response maps.
  state.network.layers.forEach(({weights},layer)=>{
    weights.forEach((row,j)=>row.forEach((weight,k)=>{
      const a=positions[layer][k],b=positions[layer+1][j],magnitude=Math.min(1,Math.abs(weight)/2);
      const highlight=(selected.layer===a.layer&&selected.index===a.index)||(selected.layer===b.layer&&selected.index===b.index);
      ctx.strokeStyle=css(weight>=0?PALETTE.positive:PALETTE.negative);
      ctx.lineWidth=.5+2.5*magnitude;
      ctx.globalAlpha=highlight ? .85 : .2+.45*magnitude;
      ctx.beginPath();ctx.moveTo(a.x+size/2,a.y);
      ctx.bezierCurveTo(a.x+dx*.52,a.y,b.x-dx*.52,b.y,b.x-size/2,b.y);ctx.stroke();
    }));
  });
  ctx.globalAlpha=1;
  positions.forEach((layer,i)=>{
    const title=i===0?'INPUT':i===layers-1?'OUTPUT':'H'+i;
    text(ctx,title,margin+i*dx,13,{size:Math.min(11,Math.max(9,dx/5))});
    layer.forEach(node=>{
      const {x,y,index}=node,isSelected=selected.layer===i&&selected.index===index;
      paintField(ctx,state,i,field.fields[i][index],field.resolution,x-size/2,y-size/2,size,size);
      ctx.strokeStyle=isSelected?PALETTE.selected:PALETTE.grid;ctx.lineWidth=isSelected?2:1;
      ctx.strokeRect(x-size/2+.5,y-size/2+.5,size-1,size-1);
      const name=neuronName(state,i,index);
      const label=width>=540?name+' '+values[i][index].toFixed(2):name;
      text(ctx,label,x,y+size/2+8,{size:width<500?9:11,color:isSelected?PALETTE.selected:PALETTE.muted});
    });
  });
  return positions.flat();
}

export function drawDecision(canvas,state,field,probe,{showTest=true,discrete=false}={}){
  const surface=setup(canvas);if(!surface)return null;
  const {ctx,width,height}=surface,size=Math.max(1,Math.min(width-40,height-36));
  const left=(width-size)/2,top=(height-size)/2-3,layer=field.fields.length-1;
  paintField(ctx,state,layer,field.fields[layer][0],field.resolution,left,top,size,size,discrete);
  ctx.strokeStyle=PALETTE.grid;ctx.lineWidth=1;ctx.strokeRect(left+.5,top+.5,size-1,size-1);
  const px=x=>left+(x+1)*size/2,py=y=>top+(1-y)*size/2;
  function points(samples,test){
    for(const point of samples){
      const fill=css(point.label?PALETTE.positive:PALETTE.negative);
      ctx.beginPath();ctx.arc(px(point.x),py(point.y),test?3.2:2.6,0,Math.PI*2);
      if(!test){ctx.fillStyle=fill;ctx.fill();ctx.strokeStyle='#1a2029';ctx.lineWidth=.8;ctx.stroke();}
      else{ctx.strokeStyle=fill;ctx.lineWidth=1.6;ctx.stroke();}
    }
  }
  points(state.data.train,false);if(showTest)points(state.data.test,true);
  const x=px(probe.x),y=py(probe.y);
  ctx.strokeStyle=PALETTE.selected;ctx.lineWidth=1.5;
  ctx.beginPath();ctx.moveTo(x-7,y);ctx.lineTo(x+7,y);ctx.moveTo(x,y-7);ctx.lineTo(x,y+7);ctx.stroke();
  ctx.beginPath();ctx.arc(x,y,4,0,Math.PI*2);ctx.stroke();
  text(ctx,'−1',left,top+size+13,{align:'left'});text(ctx,'+1',left+size,top+size+13,{align:'right'});
  text(ctx,'x₁',left+size/2,top+size+13);
  text(ctx,'+1',left-5,top+4,{align:'right'});text(ctx,'−1',left-5,top+size-4,{align:'right'});
  text(ctx,'x₂',left-5,top+size/2,{align:'right'});
  return {left,top,size};
}

export function drawInspector(canvas,state,field,selected){
  const surface=setup(canvas);if(!surface)return;
  const {ctx,width,height}=surface,size=Math.min(width,height);
  paintField(ctx,state,selected.layer,field.fields[selected.layer][selected.index],field.resolution,(width-size)/2,(height-size)/2,size,size);
}

export function drawLoss(canvas,history){
  const surface=setup(canvas);if(!surface)return;
  const {ctx,width,height}=surface,left=39,right=width-13,top=12,bottom=height-25;
  const highest=Math.max(.2,...history.flatMap(point=>[point.train,point.test]));
  const ceiling=Math.ceil(highest*10)/10;
  const first=history[0].epoch,last=history.at(-1).epoch;
  const px=epoch=>left+(right-left)*(epoch-first)/Math.max(1,last-first);
  const py=loss=>bottom-(bottom-top)*Math.min(1,loss/ceiling);
  ctx.lineWidth=1;ctx.strokeStyle=PALETTE.grid;
  for(let i=0;i<=4;i++){
    const loss=ceiling*i/4,y=py(loss);
    ctx.beginPath();ctx.moveTo(left,y);ctx.lineTo(right,y);ctx.stroke();
    text(ctx,loss.toFixed(2),left-6,y,{align:'right',size:10});
  }
  text(ctx,String(first),left,height-10,{align:'left',size:10});
  text(ctx,String(last),right,height-10,{align:'right',size:10});
  text(ctx,'epoch',(left+right)/2,height-10,{size:10});
  for(const [key,stroke] of [['train',PALETTE.train],['test',PALETTE.test]]){
    ctx.strokeStyle=stroke;ctx.lineWidth=2;ctx.beginPath();
    history.forEach((item,i)=>{const x=px(item.epoch),y=py(item[key]);if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y);});
    ctx.stroke();const item=history.at(-1);ctx.fillStyle=stroke;ctx.beginPath();ctx.arc(px(item.epoch),py(item[key]),3,0,Math.PI*2);ctx.fill();
  }
}

import {features} from './data.js';
import {CellGrid,unitToCell,fieldAt} from './cell-grid.js';

const C={fg:'#d5d8d6',dim:'#777f83',rule:'#58616a',bg:'#181a1f',
  positive:'#70c0b1',negative:'#cc6666',select:'#f0c674',train:'#b5bd68',test:'#81a2be'};
const featureLabels=new Map(features.map(f=>[f.id,f.label]));
const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
export function neuronName(state,layer,index){
  if(layer===0)return featureLabels.get(state.config.featureIds[index]);
  if(layer===state.network.topology.length-1)return 'ŷ';
  return 'h'+layer+'.'+(index+1);
}
function normalized(state,layer,value){
  if(layer===state.network.topology.length-1)return value*2-1;
  if(layer===0||state.network.activation==='tanh')return clamp(value,-1,1);
  if(state.network.activation==='sigmoid')return value*2-1;
  return value/(1+Math.abs(value));
}
const FONT="13px 'IBM Plex Mono', 'Cascadia Mono', Consolas, monospace";
const CELL_H=15;
function surface(canvas){
  const width=canvas.clientWidth,height=canvas.clientHeight;
  if(!width||!height)return null;
  const dpr=Math.min(window.devicePixelRatio||1,2),w=Math.round(width*dpr),h=Math.round(height*dpr);
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
  const ctx=canvas.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,width,height);
  ctx.font=FONT;ctx.textAlign='center';ctx.textBaseline='middle';
  const cellW=Math.ceil(ctx.measureText('M').width);
  const cols=Math.max(1,Math.floor(width/cellW)),rows=Math.max(1,Math.floor(height/CELL_H));
  return {ctx,grid:new CellGrid(cols,rows),cellW,cellH:CELL_H,ox:(width-cols*cellW)/2,oy:(height-rows*CELL_H)/2};
}
function present(s){
  const {ctx,grid,cellW,cellH,ox,oy}=s;
  for(let y=0;y<grid.rows;y++)for(let x=0;x<grid.cols;x++){
    const cell=grid.get(x,y);if(!cell)continue;
    const px=ox+x*cellW,py=oy+y*cellH;
    if(cell.bg){ctx.fillStyle=cell.bg;ctx.fillRect(px,py,cellW,cellH)}
    if(cell.ch!==' '){ctx.fillStyle=cell.fg;ctx.fillText(cell.ch,px+cellW/2,py+cellH/2)}
  }
}
function cellCenter(s,x,y){return {x:s.ox+(x+.5)*s.cellW,y:s.oy+(y+.5)*s.cellH};}
function fieldGlyph(value,discrete=false){
  if(!Number.isFinite(value))return {ch:'?',fg:C.dim,bg:C.bg};
  const a=discrete?1:Math.abs(value);
  const ch=a<.1?'·':a<.34?'░':a<.67?'▒':a<.9?'▓':'█';
  return {ch,fg:value>=0?C.positive:C.negative,bg:value>=0?'#20302e':'#302426'};
}
function paintField(grid,state,layer,values,resolution,x,y,w,h,discrete=false){
  for(let row=0;row<h;row++)for(let col=0;col<w;col++){
    const v=normalized(state,layer,fieldAt(values,resolution,col,row,w,h));
    const {ch,fg,bg}=fieldGlyph(v,discrete);grid.put(x+col,y+row,ch,fg,bg);
  }
}
function centerText(grid,x,y,value,color,bg=null){
  const chars=Array.from(value);
  grid.text(Math.round(x-(chars.length-1)/2),y,chars.join(''),color,bg);
}
export function drawNetwork(canvas,state,field,values,selected){
  const topology=state.network.topology,maximum=Math.max(...topology);
  const desiredHeight=(maximum*4+5)*CELL_H+'px';
  if(canvas.style.height!==desiredHeight)canvas.style.height=desiredHeight;
  const s=surface(canvas);if(!s)return [];
  const {grid,cellW,cellH}=s,layers=topology.length;
  if(grid.cols<18||grid.rows<8)return [];
  const margin=Math.min(5,Math.max(2,Math.floor(grid.cols/(layers*3))));
  const dx=(grid.cols-1-2*margin)/(layers-1);
  const nodeW=Math.max(3,Math.min(7,2*Math.floor((dx-2)/2)+1,2*margin+1));
  const half=(nodeW-1)/2,mid=(grid.rows+1)/2;
  const positions=topology.map((count,layer)=>Array.from({length:count},(_,index)=>({
    layer,index,cx:Math.round(margin+layer*dx),cy:Math.round(mid+(index-(count-1)/2)*4)-1
  })));
  // Weak connections first, then selected connections, so inspection remains legible.
  const edges=[];
  state.network.layers.forEach(({weights},layer)=>weights.forEach((row,j)=>row.forEach((weight,k)=>{
    const a=positions[layer][k],b=positions[layer+1][j];
    edges.push({a,b,weight,highlight:(selected.layer===a.layer&&selected.index===a.index)||(selected.layer===b.layer&&selected.index===b.index)});
  })));
  edges.sort((a,b)=>Number(a.highlight)-Number(b.highlight)||Math.abs(a.weight)-Math.abs(b.weight));
  for(const {a,b,weight,highlight} of edges){
    const strength=clamp(Math.abs(weight)/2,0,1);
    const fg=weight>=0?(highlight?C.positive:'#42605c'):(highlight?C.negative:'#63474a');
    grid.line(a.cx+half+1,a.cy,b.cx-half-1,b.cy,fg,{thick:strength>.55,merge:!highlight});
  }
  positions.forEach((layer,i)=>{
    centerText(grid,layer[0].cx,0,i===0?'IN':i===layers-1?'OUT':'H'+i,C.dim);
    layer.forEach(node=>{
      const {cx,cy,index}=node,isSelected=selected.layer===i&&selected.index===index;
      paintField(grid,state,i,field.fields[i][index],field.resolution,cx-half,cy-1,nodeW,2);
      let name=neuronName(state,i,index);
      if(Array.from(name).length>Math.max(3,Math.floor(dx)-1))name=i===0?state.config.featureIds[index]:name;
      centerText(grid,cx,cy+1,name,isSelected?C.bg:C.fg,isSelected?C.select:null);
      if(grid.cols>=58)centerText(grid,cx,cy+2,values[i][index].toFixed(2),isSelected?C.select:C.dim);
      const pos=cellCenter(s,cx,cy);Object.assign(node,pos,{size:nodeW*cellW,hitWidth:nodeW*cellW,hitHeight:3*cellH});
    });
  });
  present(s);return positions.flat();
}
export function drawDecision(canvas,state,field,probe,{showTest=true,discrete=false}={}){
  const s=surface(canvas);if(!s)return null;
  const {grid,cellW,cellH}=s;
  const size=Math.min((grid.cols-8)*cellW,(grid.rows-4)*cellH);
  const w=Math.floor(size/cellW),h=Math.floor(size/cellH);
  if(w<4||h<4)return null;
  const left=Math.floor((grid.cols-w)/2),top=Math.floor((grid.rows-h)/2)-1,layer=field.fields.length-1;
  paintField(grid,state,layer,field.fields[layer][0],field.resolution,left,top,w,h,discrete);
  grid.box(left-1,top-1,w+2,h+2,C.rule);
  const px=x=>left+unitToCell(x,w),py=y=>top+unitToCell(-y,h);
  const points=(samples,test)=>{for(const point of samples){
    const x=px(point.x),y=py(point.y),old=grid.get(x,y);
    grid.put(x,y,test?'○':'●',point.label?'#b3f4df':'#ff9c9c',old?.bg??C.bg);
  }};
  // Test first: training points retain priority where samples share a cell.
  if(showTest)points(state.data.test,true);points(state.data.train,false);
  grid.put(px(probe.x),py(probe.y),'╋',C.bg,C.select);
  grid.text(left-4,top,'+1',C.dim);grid.text(left-4,top+h-1,'-1',C.dim);
  grid.text(left,top+h+1,'-1',C.dim);grid.text(left+w-2,top+h+1,'+1',C.dim);
  centerText(grid,left+(w-1)/2,top+h+1,'x₁',C.dim);
  grid.text(left-4,top+Math.floor(h/2),'x₂',C.dim);
  present(s);
  return {left:s.ox+left*cellW,top:s.oy+top*cellH,width:w*cellW,height:h*cellH};
}
export function drawInspector(canvas,state,field,selected){
  const s=surface(canvas);if(!s)return;
  paintField(s.grid,state,selected.layer,field.fields[selected.layer][selected.index],field.resolution,0,0,s.grid.cols,s.grid.rows);
  present(s);
}
export function drawLoss(canvas,history){
  const s=surface(canvas);if(!s||!history.length)return;
  const {grid}=s,left=6,right=grid.cols-2,top=1,bottom=grid.rows-2;
  if(right<=left||bottom<=top)return;
  const highest=Math.max(.2,...history.flatMap(p=>[p.train,p.test]).filter(Number.isFinite));
  const ceiling=Math.ceil(highest*10)/10,first=history[0].epoch,last=history.at(-1).epoch;
  const px=epoch=>left+Math.round((right-left)*(epoch-first)/Math.max(1,last-first));
  const py=loss=>bottom-Math.round((bottom-top)*clamp(loss/ceiling,0,1));
  for(let i=0;i<=2;i++){
    const y=py(ceiling*i/2);grid.text(0,y,(ceiling*i/2).toFixed(2),C.dim);
    grid.text(left,y,'·'.repeat(right-left+1),C.rule);
  }
  grid.text(left,bottom+1,String(first),C.dim);
  grid.text(right-String(last).length+1,bottom+1,String(last),C.dim);
  centerText(grid,(left+right)/2,bottom+1,'epoch',C.dim);
  for(const [key,color] of [['train',C.train],['test',C.test]]){
    let prev=null;
    for(const item of history){
      if(!Number.isFinite(item[key])){prev=null;continue;}
      const x=px(item.epoch),y=py(item[key]);
      if(prev)grid.line(prev.x,prev.y,x,y,color);
      else grid.put(x,y,'●',color);
      prev={x,y};
    }
    if(prev)grid.put(prev.x,prev.y,'●',color);
  }
  present(s);
}

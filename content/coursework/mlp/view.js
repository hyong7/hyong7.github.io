import {layers,forward} from './model.js';

const canvas=document.querySelector('#network'),ctx=canvas.getContext('2d');
const x1=document.querySelector('#x1'),x2=document.querySelector('#x2'),activation=document.querySelector('#activation');
const labels=['输入层','隐藏层 1','隐藏层 2','输出层'];
const names=[['x₁','x₂'],['h₁','h₂','h₃','h₄'],['h′₁','h′₂','h′₃'],['ŷ']];
const minus=n=>Object.is(n,-0)?0:n;
const fmt=n=>minus(n).toFixed(2);

function draw(values){
  const width=canvas.clientWidth,height=canvas.clientHeight;
  if(!width||!height)return;
  const dpr=Math.min(window.devicePixelRatio||1,2);
  canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
  ctx.setTransform(dpr,0,0,dpr,0,0);
  const small=width<560,r=small?15:22;
  const padding=small?27:55,step=(width-2*padding)/3;
  const yTop=small?65:77,yBottom=height-(small?29:42);
  const positions=values.map((layer,i)=>layer.map((_,j)=>{
    const count=layer.length;
    const baseSpacing=(yBottom-yTop)/3;
    return {x:padding+i*step,y:(yTop+yBottom)/2+(j-(count-1)/2)*baseSpacing};
  }));
  ctx.lineCap='round';
  layers.forEach(({weights},l)=>{
    weights.forEach((row,j)=>row.forEach((weight,k)=>{
      const a=positions[l][k],b=positions[l+1][j];
      const influence=Math.min(1,Math.abs(values[l][k]*weight));
      ctx.globalAlpha=.30+.6*influence;
      ctx.strokeStyle=weight>=0?'#81a2be':'#cc6666';
      ctx.lineWidth=.65+Math.abs(weight)*2;
      ctx.beginPath();ctx.moveTo(a.x+r,a.y);ctx.lineTo(b.x-r,b.y);ctx.stroke();
    }));
  });
  ctx.globalAlpha=1;
  ctx.textAlign='center';
  ctx.textBaseline='middle';
  ctx.font=(small?'11px':'13px')+' IBM Plex Mono, Microsoft YaHei, PingFang SC, sans-serif';
  ctx.fillStyle='#b9bdc5';
  labels.forEach((label,i)=>ctx.fillText(label,padding+i*step,18));
  positions.forEach((layer,i)=>layer.forEach((point,j)=>{
    const value=values[i][j],active=Math.min(1,Math.abs(value));
    const {x,y}=point;
    ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);
    ctx.fillStyle=i===3?'#343b29':value<0?'#402d34':'#2d3947';ctx.fill();
    ctx.strokeStyle=i===3?'#b5bd68':value<0?'#cc6666':'#81a2be';
    ctx.lineWidth=1.2+active*1.1;ctx.stroke();
    ctx.font=(small?'10px':'13px')+' IBM Plex Mono, monospace';
    ctx.fillStyle='#eef0f4';ctx.fillText(fmt(value),x,y);
    ctx.font=(small?'10px':'12px')+' IBM Plex Mono, monospace';
    ctx.fillStyle='#b9bdc5';ctx.fillText(names[i][j],x,y-r-10);
  }));
}
function update(){
  const input=[Number(x1.value),Number(x2.value)];
  const values=forward(input,activation.value);
  document.querySelector('#x1-value').value=input[0].toFixed(1);
  document.querySelector('#x2-value').value=input[1].toFixed(1);
  document.querySelector('#prediction').value=values.at(-1)[0].toFixed(3);
  canvas.setAttribute('aria-label','MLP 前向传播：'+values.map((layer,i)=>labels[i]+' '+layer.map(fmt).join(', ')).join('；'));
  draw(values);
}
[x1,x2,activation].forEach(el=>el.addEventListener('input',update));
new ResizeObserver(update).observe(canvas);
document.fonts.ready.then(update);
update();

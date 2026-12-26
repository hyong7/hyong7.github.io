import {randomSource,shuffle} from './random.js';

export const datasets={
  xor:{name:'异或 / XOR'},
  circle:{name:'圆环 / Circle'},
  clusters:{name:'双簇 / Gaussian'},
  spiral:{name:'双螺旋 / Spiral'}
};
export const features=[
  {id:'x',label:'x₁',apply:({x})=>x},
  {id:'y',label:'x₂',apply:({y})=>y},
  {id:'xy',label:'x₁·x₂',apply:({x,y})=>x*y},
  {id:'x2',label:'x₁²',apply:({x})=>x*x},
  {id:'y2',label:'x₂²',apply:({y})=>y*y},
  {id:'sinx',label:'sin(πx₁)',apply:({x})=>Math.sin(Math.PI*x)},
  {id:'siny',label:'sin(πx₂)',apply:({y})=>Math.sin(Math.PI*y)}
];
const featureById=new Map(features.map(feature=>[feature.id,feature]));
export function featureVector(point,ids){
  return ids.map(id=>{
    const f=featureById.get(id);
    if(!f)throw Error('Unknown feature: '+id);
    return f.apply(point);
  });
}
const clamp=value=>Math.max(-1,Math.min(1,value));
function gaussian(random){
  return Math.sqrt(-2*Math.log(Math.max(Number.EPSILON,random())))*Math.cos(2*Math.PI*random());
}
function example(type,label,random){
  const angle=2*Math.PI*random(),sign=label?1:-1;
  if(type==='xor'){
    const x=(.06+.88*random())*(random()<.5?-1:1);
    return {x,y:sign*Math.sign(x)*(.06+.88*random())};
  }
  if(type==='circle'){
    const r=label ? .55+.4*Math.sqrt(random()) : .43*Math.sqrt(random());
    return {x:r*Math.cos(angle),y:r*Math.sin(angle)};
  }
  if(type==='clusters'){
    return {x:sign*.52+.18*gaussian(random),y:sign*.35+.18*gaussian(random)};
  }
  // Two interleaved spiral arms, with equal class sizes.
  const r=.06+.9*random(),theta=r*2.6*Math.PI+label*Math.PI;
  return {x:r*Math.cos(theta),y:r*Math.sin(theta)};
}
export function generateDataset({type='xor',count=360,noise=.05,trainRatio=.7,seed=23}={}){
  if(!Object.hasOwn(datasets,type))throw Error('Unknown dataset: '+type);
  if(!Number.isInteger(count)||count<2||!(trainRatio>0&&trainRatio<1)||noise<0)throw Error('Invalid dataset configuration');
  const random=randomSource(seed);
  const points=Array.from({length:count},(_,i)=>{
    const label=i%2,{x,y}=example(type,label,random);
    return {x:clamp(x+noise*gaussian(random)),y:clamp(y+noise*gaussian(random)),label};
  });
  const shuffled=shuffle(points,random),split=Math.min(count-1,Math.max(1,Math.round(count*trainRatio)));
  return {train:shuffled.slice(0,split),test:shuffled.slice(split)};
}

import {randomSource} from './random.js';

const sigmoid=x=>x>=0?1/(1+Math.exp(-x)):Math.exp(x)/(1+Math.exp(x));
export const activations={
  relu:x=>Math.max(0,x),
  tanh:Math.tanh,
  sigmoid,
  linear:x=>x
};
export const activationDerivatives={
  relu:y=>y>0?1:0,
  tanh:y=>1-y*y,
  sigmoid:y=>y*(1-y),
  linear:()=>1
};

export function createNetwork(inputSize,hidden=[4,3],activation='tanh',seed=7){
  const topology=[inputSize,...hidden,1],random=randomSource(seed);
  if(!topology.every(size=>Number.isInteger(size)&&size>0)||!Object.hasOwn(activations,activation))throw Error('Invalid architecture');
  const layers=topology.slice(1).map((size,i)=>{
    const previous=topology[i];
    // Xavier for bounded activations, He-style variance for ReLU.
    const range=activation==='relu'&&i<hidden.length?Math.sqrt(6/previous):Math.sqrt(6/(previous+size));
    return {
      weights:Array.from({length:size},()=>Array.from({length:previous},()=>range*(2*random()-1))),
      bias:Array(size).fill(0)
    };
  });
  return {topology,activation,layers};
}

export function forward(network,input){
  if(input.length!==network.topology[0])throw Error('Input dimension does not match network');
  const values=[[...input]];
  for(const [i,layer] of network.layers.entries()){
    const previous=values.at(-1),phi=i===network.layers.length-1?sigmoid:activations[network.activation];
    values.push(layer.weights.map((row,j)=>phi(row.reduce((sum,w,k)=>sum+w*previous[k],layer.bias[j]))));
  }
  return values;
}
export function predict(network,input){return forward(network,input).at(-1)[0];}
export function binaryLoss(predicted,label){
  const p=Math.max(1e-12,Math.min(1-1e-12,predicted));
  return -(label*Math.log(p)+(1-label)*Math.log(1-p));
}
export function evaluate(network,samples){
  let loss=0,correct=0;
  for(const {input,label} of samples){
    const p=predict(network,input);
    loss+=binaryLoss(p,label);correct+=+(Number(p>=.5)===label);
  }
  return {loss:loss/Math.max(1,samples.length),accuracy:correct/Math.max(1,samples.length)};
}

// Binary cross entropy + sigmoid output gives delta = prediction - target.
// Gradients are accumulated across a mini-batch before any parameter is changed.
export function gradients(network,samples){
  if(!samples.length)throw Error('Empty batch');
  const gradient=network.layers.map(({weights,bias})=>({weights:weights.map(row=>row.map(()=>0)),bias:bias.map(()=>0)}));
  for(const {input,label} of samples){
    const values=forward(network,input);
    let delta=[values.at(-1)[0]-label];
    for(let l=network.layers.length-1;l>=0;l--){
      const layer=network.layers[l],g=gradient[l],previous=values[l];
      for(let j=0;j<delta.length;j++){
        g.bias[j]+=delta[j];
        for(let k=0;k<previous.length;k++)g.weights[j][k]+=delta[j]*previous[k];
      }
      if(l>0){
        const d=activationDerivatives[network.activation];
        delta=previous.map((value,k)=>layer.weights.reduce((sum,row,j)=>sum+row[k]*delta[j],0)*d(value));
      }
    }
  }
  const scale=1/samples.length;
  for(const g of gradient){
    for(let j=0;j<g.bias.length;j++){
      g.bias[j]*=scale;
      for(let k=0;k<g.weights[j].length;k++)g.weights[j][k]*=scale;
    }
  }
  return gradient;
}

export function trainBatch(network,samples,{learningRate=.1,l2=0}={}){
  const gradient=gradients(network,samples);
  for(const [i,layer] of network.layers.entries()){
    const g=gradient[i];
    for(let j=0;j<layer.bias.length;j++){
      layer.bias[j]-=learningRate*g.bias[j];
      for(let k=0;k<layer.weights[j].length;k++){
        layer.weights[j][k]-=learningRate*(g.weights[j][k]+l2*layer.weights[j][k]);
      }
    }
  }
}

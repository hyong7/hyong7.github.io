import {activations,activationDerivatives,binaryLoss} from '../model.js';

export const xorSamples=Object.freeze([
  {x:-.72,y:-.72,label:0},{x:-.72,y:.72,label:1},
  {x:.72,y:-.72,label:1},{x:.72,y:.72,label:0}
]);
export function linearNeuron({w1,w2,b},point){
  const z=w1*point.x+w2*point.y+b,p=activations.sigmoid(z);
  return {z,p,prediction:Number(p>=.5)};
}
export function xorAccuracy(params){
  return xorSamples.reduce((n,p)=>n+Number(linearNeuron(params,p).prediction===p.label),0)/xorSamples.length;
}
export function activationAt(name,z){
  const value=activations[name](z);
  return {value,slope:activationDerivatives[name](value)};
}
export function xorForward(x1,x2){
  const h1=activations.relu(x1+x2),h2=activations.relu(x1+x2-1);
  return {h1,h2,output:h1-2*h2};
}
export function bceAt(w,target){
  const p=activations.sigmoid(w);
  return {p,loss:binaryLoss(p,target),gradient:p-target};
}
export function gradientStep(w,target,learningRate){
  return w-learningRate*bceAt(w,target).gradient;
}

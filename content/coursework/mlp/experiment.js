import {generateDataset,featureVector} from './data.js';
import {createNetwork,evaluate,forward,trainBatch} from './model.js';
import {randomSource,shuffle} from './random.js';

export const defaults=Object.freeze({
  type:'xor',noise:.05,trainRatio:.7,count:360,seed:23,weightSeed:7,
  featureIds:['x','y'],hidden:[4,3],activation:'tanh',
  learningRate:.1,batchSize:24,l2:0
});
const prepare=(points,featureIds)=>points.map(point=>({input:featureVector(point,featureIds),label:point.label}));

export function createExperiment(options={}){
  const config={...defaults,...options};
  config.featureIds=[...config.featureIds];config.hidden=[...config.hidden];
  const data=generateDataset(config),network=createNetwork(config.featureIds.length,config.hidden,config.activation,config.weightSeed);
  const state={
    config,data,network,epoch:0,history:[],
    prepared:{train:prepare(data.train,config.featureIds),test:prepare(data.test,config.featureIds)},
    random:randomSource(config.seed^config.weightSeed)
  };
  measure(state);
  return state;
}
function measure(state){
  const {network,prepared,epoch}=state;
  state.metrics={train:evaluate(network,prepared.train),test:evaluate(network,prepared.test)};
  state.history.push({epoch,train:state.metrics.train.loss,test:state.metrics.test.loss});
  if(state.history.length>240)state.history.shift();
}
export function trainEpoch(state,options={}){
  const config={...state.config,...options};
  const train=shuffle(state.prepared.train,state.random),size=Math.max(1,Math.floor(config.batchSize));
  for(let i=0;i<train.length;i+=size)trainBatch(state.network,train.slice(i,i+size),config);
  state.epoch++;measure(state);
  return state.metrics;
}
export function inferPoint(state,point){return forward(state.network,featureVector(point,state.config.featureIds));}

// Evaluate the same input grid once, retaining every neuron's response.
// The network view, inspected neuron and decision map share this field.
export function sampleFields(state,resolution=40){
  const fields=state.network.topology.map(size=>Array.from({length:size},()=>new Float32Array(resolution*resolution)));
  for(let row=0;row<resolution;row++){
    for(let col=0;col<resolution;col++){
      const point={x:2*(col+.5)/resolution-1,y:1-2*(row+.5)/resolution};
      const output=inferPoint(state,point),index=row*resolution+col;
      output.forEach((layer,i)=>layer.forEach((value,j)=>{fields[i][j][index]=value;}));
    }
  }
  return {resolution,fields};
}

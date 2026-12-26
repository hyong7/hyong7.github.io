import test from 'node:test';
import assert from 'node:assert/strict';
import {activations,createNetwork,forward,binaryLoss,gradients,trainBatch} from '../content/coursework/mlp/model.js';
import {generateDataset,featureVector} from '../content/coursework/mlp/data.js';
import {createExperiment,trainEpoch,sampleFields,inferPoint} from '../content/coursework/mlp/experiment.js';

test('default MLP is 2-4-3-1, with configurable input dimensions and sigmoid output',()=>{
  const network=createNetwork(2);
  const values=forward(network,[.8,-.5]);
  assert.deepEqual(values.map(layer=>layer.length),[2,4,3,1]);
  assert(values[1].every(v=>v>=-1&&v<=1));
  assert(values.at(-1)[0]>0&&values.at(-1)[0]<1);
  assert.deepEqual(forward(createNetwork(3,[5,2,4],'relu'),[.1,.2,.3]).map(layer=>layer.length),[3,5,2,4,1]);
  assert.deepEqual(forward(createNetwork(2,[]),[.1,.2]).map(layer=>layer.length),[2,1]);
  assert.equal(activations.sigmoid(0),.5);
});

test('datasets and network seeds are reproducible; samples are disjoint and bounded',()=>{
  for(const type of ['xor','circle','clusters','spiral']){
    const config={type,seed:42,count:200,trainRatio:.7,noise:.1};
    const data=generateDataset(config);
    assert.deepEqual(data,generateDataset(config));
    assert.notDeepEqual(data,generateDataset({...config,seed:43}));
    assert.equal(data.train.length,140);assert.equal(data.test.length,60);
    assert.equal(new Set([...data.train,...data.test]).size,200);
    assert([...data.train,...data.test].every(p=>Math.abs(p.x)<=1&&Math.abs(p.y)<=1&&(p.label===0||p.label===1)));
  }
  assert.deepEqual(createNetwork(2,[4,3],'tanh',7),createNetwork(2,[4,3],'tanh',7));
  assert.deepEqual(featureVector({x:.5,y:-.5},['x','y','xy','x2','y2']),[.5,-.5,-.25,.25,.25]);
});

test('backprop matches numerical gradients for every weight and bias',()=>{
  const model=createNetwork(2,[3,2],'tanh',9);
  const batch=[{input:[.35,-.4],label:1},{input:[-.6,.25],label:0}];
  const loss=()=>batch.reduce((sum,{input,label})=>sum+binaryLoss(forward(model,input).at(-1)[0],label),0)/batch.length;
  const analytic=gradients(model,batch),eps=1e-5;
  function compare(array,index,expected){
    const original=array[index];array[index]=original+eps;const plus=loss();
    array[index]=original-eps;const minus=loss();array[index]=original;
    assert(Math.abs((plus-minus)/(2*eps)-expected)<1e-6);
  }
  model.layers.forEach((layer,l)=>layer.weights.forEach((row,j)=>{
    compare(layer.bias,j,analytic[l].bias[j]);
    row.forEach((_,k)=>compare(row,k,analytic[l].weights[j][k]));
  }));
});

test('mini-batch SGD learns a nonlinear XOR boundary',()=>{
  const state=createExperiment({type:'xor',noise:.02,seed:23,learningRate:.1});
  const before=state.metrics.train.loss;
  for(let i=0;i<200;i++)trainEpoch(state);
  assert.equal(state.epoch,200);
  assert(state.metrics.train.loss<before*.5,'loss: '+state.metrics.train.loss);
  assert(state.metrics.test.accuracy>.92,'test accuracy: '+state.metrics.test.accuracy);
  assert.equal(state.history[0].epoch,0);
});

test('derived radial features make circle classification learnable without hidden layers',()=>{
  const state=createExperiment({type:'circle',hidden:[],featureIds:['x2','y2'],noise:0,learningRate:.3});
  for(let i=0;i<180;i++)trainEpoch(state);
  assert(state.metrics.test.accuracy>.9,'test accuracy: '+state.metrics.test.accuracy);
});

test('L2 regularizes weights but not biases',()=>{
  const model=createNetwork(2,[],'linear',1);
  model.layers[0].weights[0]=[2,-1];
  model.layers[0].bias[0]=0;
  trainBatch(model,[{input:[0,0],label:1}],{learningRate:.5,l2:.1});
  assert.deepEqual(model.layers[0].weights[0],[1.9,-.95]);
  assert.equal(model.layers[0].bias[0],.25);
});

test('response grids contain the activation of every neuron and share probe semantics',()=>{
  const state=createExperiment();
  const {fields,resolution}=sampleFields(state,8);
  assert.equal(resolution,8);
  assert.deepEqual(fields.map(layer=>layer.length),[2,4,3,1]);
  assert(fields.flat().every(map=>map.length===64&&map.every(Number.isFinite)));
  const probe=inferPoint(state,{x:2*.5/8-1,y:1-2*.5/8});
  for(let l=0;l<fields.length;l++)for(let j=0;j<fields[l].length;j++)assert(Math.abs(fields[l][j][0]-probe[l][j])<1e-6);
});

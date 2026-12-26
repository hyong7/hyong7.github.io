import test from 'node:test';
import assert from 'node:assert/strict';
import {linearNeuron,xorAccuracy,activationAt,xorForward,bceAt,gradientStep} from '../content/coursework/mlp/lesson/math.js';

test('linear neuron probability and threshold match the model',()=>{
  const r=linearNeuron({w1:2,w2:-1,b:.5},{x:1,y:.5});
  assert.equal(r.z,2);
  assert.ok(Math.abs(r.p-1/(1+Math.exp(-2)))<1e-12);
  assert.equal(r.prediction,1);
  for(let a=-3;a<=3;a++)for(let b=-3;b<=3;b++)for(let c=-3;c<=3;c++){
    assert.ok(xorAccuracy({w1:a,w2:b,b:c})<=.75);
  }
});
test('lesson slope is the derivative used by backpropagation',()=>{
  for(const name of ['relu','tanh','sigmoid','linear'])for(const x of [-2,-.1,.2,3]){
    const d=(activationAt(name,x+1e-5).value-activationAt(name,x-1e-5).value)/2e-5;
    assert.ok(Math.abs(d-activationAt(name,x).slope)<1e-8);
  }
});
test('two ReLU units implement the full XOR truth table',()=>{
  for(const x of [0,1])for(const y of [0,1])assert.equal(xorForward(x,y).output,x^y);
});
test('gradient descent actually reduces BCE for both targets',()=>{
  for(const target of [0,1]){
    let w=target===1?-2:2,loss=bceAt(w,target).loss;
    for(let i=0;i<12;i++){
      const grad=(bceAt(w+1e-5,target).loss-bceAt(w-1e-5,target).loss)/2e-5;
      assert.ok(Math.abs(grad-bceAt(w,target).gradient)<1e-8);
      w=gradientStep(w,target,.5);const next=bceAt(w,target).loss;
      assert.ok(next<loss);loss=next;
    }
  }
});

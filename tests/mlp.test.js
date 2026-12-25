import test from 'node:test';
import assert from 'node:assert/strict';
import {forward,activations} from '../content/coursework/mlp/model.js';

test('MLP has 2-4-3-1 layers and a sigmoid output',()=>{
  const values=forward([.8,-.5]);
  assert.deepEqual(values.map(layer=>layer.length),[2,4,3,1]);
  assert(values[1].every(v=>v>=0));
  assert(values.at(-1)[0]>0&&values.at(-1)[0]<1);
  assert(Math.abs(values[1][0]-1.17)<1e-9);
});
test('forward propagation responds to input and activation',()=>{
  assert.notEqual(forward([.8,-.5]).at(-1)[0],forward([-2,2]).at(-1)[0]);
  assert.notEqual(forward([.8,-.5],'relu').at(-1)[0],forward([.8,-.5],'tanh').at(-1)[0]);
  assert.equal(activations.sigmoid(0),.5);
});

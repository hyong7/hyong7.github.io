import test from 'node:test';
import assert from 'node:assert/strict';
import {terminalCommand} from '../content/coursework/mlp/keys.js';
import {createExperiment,inferPoint,sampleFields,trainEpoch} from '../content/coursework/mlp/experiment.js';
import {drawNetwork,drawDecision,drawInspector,drawLoss} from '../content/coursework/mlp/render.js';

test('terminal key routing does not interfere with form input or browser modifiers',()=>{
  assert.equal(terminalCommand({key:' '}),'run');
  assert.equal(terminalCommand({key:'+'}),'add-layer');
  assert.equal(terminalCommand({key:'ArrowUp',repeat:true}),'ArrowUp');
  assert.equal(terminalCommand({key:'r',repeat:true}),null);
  assert.equal(terminalCommand({key:'r',ctrlKey:true}),null);
  assert.equal(terminalCommand({key:'r',target:{closest:()=>true}}),null);
});
function fakeCanvas(width,height){
  const calls=[];
  const context=new Proxy({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)})},{
    get(target,name){
      if(name in target)return target[name];
      return (...args)=>{calls.push({name,args});};
    }
  });
  return {clientWidth:width,clientHeight:height,width:0,height:0,style:{},getContext:()=>context,calls};
}
test('graphical figures use high-resolution images, smooth connections and preserve hit geometry',()=>{
  globalThis.window={devicePixelRatio:2};
  globalThis.document={createElement:()=>fakeCanvas(40,40)};
  try{
    const state=createExperiment({featureIds:['x','y','xy','x2','y2','sinx','siny'],hidden:[8,8,8]});
    const field=sampleFields(state,16),values=inferPoint(state,{x:0,y:0});
    const network=fakeCanvas(340,600),positions=drawNetwork(network,state,field,values,{layer:1,index:0});
    assert.equal(positions.length,32);
    assert.equal(network.width,680);
    assert.ok(positions.every(p=>p.x>0&&p.x<340&&p.y>0&&p.y<600&&p.size>0));
    assert.ok(network.calls.some(p=>p.name==='drawImage'));
    assert.ok(network.calls.some(p=>p.name==='bezierCurveTo'));
    const decision=fakeCanvas(340,340),bounds=drawDecision(decision,state,field,{x:0,y:0});
    assert.ok(bounds.size>0&&bounds.left>=0&&bounds.top>=0);
    assert.ok(decision.calls.some(p=>p.name==='drawImage'));
    assert.ok(decision.calls.some(p=>p.name==='arc'));
    const inspector=fakeCanvas(80,75);drawInspector(inspector,state,field,{layer:1,index:0});
    assert.ok(inspector.calls.some(p=>p.name==='drawImage'));
    trainEpoch(state);
    const loss=fakeCanvas(340,180);drawLoss(loss,state.history);
    assert.ok(loss.calls.some(p=>p.name==='lineTo'));
    assert.ok(loss.calls.some(p=>p.name==='arc'));
  }finally{delete globalThis.window;delete globalThis.document;}
});

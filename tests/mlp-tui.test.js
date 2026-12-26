import test from 'node:test';
import assert from 'node:assert/strict';
import {CellGrid,fieldAt,unitToCell} from '../content/coursework/mlp/cell-grid.js';
import {terminalCommand} from '../content/coursework/mlp/keys.js';
import {createExperiment,inferPoint,sampleFields} from '../content/coursework/mlp/experiment.js';
import {drawNetwork,drawDecision,drawLoss} from '../content/coursework/mlp/render.js';

test('terminal cells clip safely and draw boxes and bounded lines',()=>{
  const g=new CellGrid(12,8);
  g.box(0,0,12,8,'white');
  assert.equal(g.get(0,0).ch,'┌');
  assert.equal(g.get(11,7).ch,'┘');
  g.line(1,1,10,6,'cyan');
  assert.ok(g.get(10,6));
  g.line(3,6,3,1,'red',{thick:true});
  assert.equal(g.get(3,3).ch,'┃');
  g.put(-1,7,'x','white');
  assert.equal(g.get(-1,7),null);
});
test('field and unit projections clamp both endpoints',()=>{
  assert.equal(unitToCell(-1,7),0);
  assert.equal(unitToCell(1,7),6);
  assert.equal(fieldAt([1,2,3,4],2,0,0,2,2),1);
  assert.equal(fieldAt([1,2,3,4],2,1,1,2,2),4);
});
test('terminal key routing does not interfere with form input or browser modifiers',()=>{
  assert.equal(terminalCommand({key:' '}),'run');
  assert.equal(terminalCommand({key:'+'}),'add-layer');
  assert.equal(terminalCommand({key:'ArrowUp',repeat:true}),'ArrowUp');
  assert.equal(terminalCommand({key:'r',repeat:true}),null);
  assert.equal(terminalCommand({key:'r',ctrlKey:true}),null);
  assert.equal(terminalCommand({key:'r',target:{closest:()=>true}}),null);
});
function fakeCanvas(width,height){
  const glyphs=[];
  const context={setTransform(){},clearRect(){},measureText(){return {width:8}},fillRect(){},fillText(ch,x,y){glyphs.push({ch,x,y})}};
  return {clientWidth:width,clientHeight:height,width:0,height:0,style:{},getContext:()=>context,glyphs};
}
test('character renderer handles maximal topology and returns neuron hit targets',()=>{
  globalThis.window={devicePixelRatio:1};
  const state=createExperiment({featureIds:['x','y','xy','x2','y2','sinx','siny'],hidden:[8,8,8]});
  const field=sampleFields(state,16),values=inferPoint(state,{x:0,y:0});
  const network=fakeCanvas(340,555),positions=drawNetwork(network,state,field,values,{layer:1,index:0});
  assert.equal(positions.length,32);
  assert.ok(positions.every(p=>p.x>0&&p.x<340&&p.y>0&&p.y<555&&p.hitWidth>0));
  assert.ok(network.glyphs.some(p=>/[░▒▓█]/u.test(p.ch)));
  const decision=fakeCanvas(340,340),bounds=drawDecision(decision,state,field,{x:0,y:0});
  assert.ok(bounds.width>0&&bounds.height>0);
  assert.ok(decision.glyphs.some(p=>p.ch==='╋'));
  const loss=fakeCanvas(340,150);drawLoss(loss,state.history);
  assert.ok(loss.glyphs.some(p=>p.ch==='●'));
  delete globalThis.window;
});

import {features} from './data.js';
import {defaults,createExperiment,trainEpoch,inferPoint,sampleFields} from './experiment.js';
import {drawNetwork,drawDecision,drawInspector,drawLoss,neuronName} from './render.js';
import {terminalCommand} from './keys.js';

const $=id=>document.getElementById(id);
const config={...defaults,featureIds:[...defaults.featureIds],hidden:[...defaults.hidden]};
const canvases={network:$('network'),decision:$('decision'),inspector:$('neuron-map'),loss:$('loss-chart')};
let state=createExperiment(config);
let selected={layer:1,index:0},probe={x:.35,y:-.4},positions=[],decisionBounds=null;
let running=false,pendingFrame=0,dirty=true,lastDraw=0;
const fmt=value=>Number.isFinite(value)?value.toFixed(3):'—';

function button(caption,label,action,disabled=false){
  const element=document.createElement('button');
  element.type='button';element.textContent=caption;element.setAttribute('aria-label',label);
  element.disabled=disabled;element.addEventListener('click',action);
  return element;
}
function syncRun(){
  $('run').textContent=running?'pause':'run';
  $('run').setAttribute('aria-pressed',String(running));$('step').disabled=running;
  $('status').textContent=running?'RUNNING':'PAUSED';
  $('status').dataset.running=String(running);
}
function setRunning(value){
  running=value;syncRun();requestDraw();
}
function requestDraw(){
  dirty=true;
  if(!pendingFrame)pendingFrame=requestAnimationFrame(tick);
}
function tick(time){
  pendingFrame=0;
  if(running){
    trainEpoch(state,config);dirty=true;
    if(!Number.isFinite(state.metrics.train.loss)){
      running=false;syncRun();$('status').textContent='DIVERGED: lower lr / reset';
    }
  }
  if(dirty&&(!running||time-lastDraw>=100)){
    dirty=false;lastDraw=time;render();
  }
  if(running||dirty)pendingFrame=requestAnimationFrame(tick);
}
function rebuild(){
  running=false;syncRun();state=createExperiment(config);
  selected={layer:Math.min(1,state.network.topology.length-1),index:0};
  syncArchitecture();syncNeurons();syncData();requestDraw();
}
function syncData(){
  $('sample-count').textContent=state.data.train.length+' train / '+state.data.test.length+' test';
  $('noise-value').value=Math.round(config.noise*100)+'%';
  $('ratio-value').value=Math.round(config.trainRatio*100)+'%';
}
function syncFeatureControls(){
  $('features').replaceChildren(...features.map(feature=>{
    const label=document.createElement('label'),input=document.createElement('input');
    input.type='checkbox';input.checked=config.featureIds.includes(feature.id);
    input.addEventListener('change',()=>{
      if(!input.checked&&config.featureIds.length===1){input.checked=true;return;}
      config.featureIds=features.filter(f=>f.id===feature.id?input.checked:config.featureIds.includes(f.id)).map(f=>f.id);
      rebuild();
    });
    label.append(input,document.createTextNode(feature.label));return label;
  }));
}
function syncArchitecture(){
  $('topology').value=state.network.topology.join(' → ');
  $('add-layer').disabled=config.hidden.length>=3;$('remove-layer').disabled=config.hidden.length===0;
  $('layer-controls').replaceChildren(...config.hidden.map((size,index)=>{
    const row=document.createElement('div');row.className='layer-control';
    const label=document.createElement('span');label.textContent='H'+(index+1);
    const value=document.createElement('output');value.value=String(size);
    const change=delta=>{config.hidden[index]+=delta;rebuild();};
    row.append(label,button('−','Decrease hidden layer '+(index+1)+' width',()=>change(-1),size<=1),value,
      button('+','Increase hidden layer '+(index+1)+' width',()=>change(1),size>=8));
    return row;
  }));
}
function syncNeurons(){
  const options=state.network.topology.flatMap((count,layer)=>Array.from({length:count},(_,index)=>{
    const option=document.createElement('option');option.value=layer+':'+index;
    option.textContent=neuronName(state,layer,index);
    return option;
  }));
  $('neuron').replaceChildren(...options);$('neuron').value=selected.layer+':'+selected.index;
}
function selectNeuron(layer,index){
  selected={layer,index};$('neuron').value=layer+':'+index;requestDraw();
}
function updateMetrics(){
  const {metrics,epoch}=state;
  $('epoch').value=String(epoch);$('train-loss').value=fmt(metrics.train.loss);$('test-loss').value=fmt(metrics.test.loss);
  $('accuracy').value=(metrics.test.accuracy*100).toFixed(1)+'%';
}
function updateProbe(values){
  $('prediction').value=fmt(values.at(-1)[0]);
  $('neuron-value').value=fmt(values[selected.layer][selected.index]);
  if(selected.layer===0){
    $('neuron-parameters').textContent='input';
  }else{
    const {weights,bias}=state.network.layers[selected.layer-1],row=weights[selected.index];
    const z=row.reduce((sum,weight,k)=>sum+weight*values[selected.layer-1][k],bias[selected.index]);
    $('neuron-parameters').textContent='z='+fmt(z)+' · b='+fmt(bias[selected.index])+' · w=['+row.map(fmt).join(', ')+']';
  }
}
function render(){
  updateMetrics();
  const values=inferPoint(state,probe),field=sampleFields(state,40);
  positions=drawNetwork(canvases.network,state,field,values,selected);
  decisionBounds=drawDecision(canvases.decision,state,field,probe,{showTest:$('show-test').checked,discrete:$('discrete').checked});
  drawInspector(canvases.inspector,state,field,selected);
  drawLoss(canvases.loss,state.history);
  updateProbe(values);
  canvases.network.setAttribute('aria-label','Network topology '+state.network.topology.join(' → ')+'. Select a neuron or use arrow keys to inspect its response and parameters.');
}
function changeExperiment(id,key,convert=value=>value){
  $(id).addEventListener('change',event=>{config[key]=convert(event.target.value);rebuild();});
}
function changeOptimizer(id,key){$(id).addEventListener('change',event=>{config[key]=Number(event.target.value);});}
function pointer(canvas,event){
  const rect=canvas.getBoundingClientRect();return {x:event.clientX-rect.left,y:event.clientY-rect.top};
}
function setProbe(x,y){
  probe={x:Math.max(-1,Math.min(1,x)),y:Math.max(-1,Math.min(1,y))};
  $('probe-x').value=probe.x.toFixed(2);$('probe-y').value=probe.y.toFixed(2);requestDraw();
}
$('run').addEventListener('click',()=>setRunning(!running));
$('step').addEventListener('click',()=>{if(!running){trainEpoch(state,config);requestDraw();}});
$('reset').addEventListener('click',rebuild);
$('regenerate').addEventListener('click',()=>{config.seed++;rebuild();});
$('add-layer').addEventListener('click',()=>{if(config.hidden.length<3){config.hidden.push(3);rebuild();}});
$('remove-layer').addEventListener('click',()=>{if(config.hidden.length){config.hidden.pop();rebuild();}});
changeExperiment('dataset','type');
changeExperiment('activation','activation');
changeExperiment('noise','noise',Number);
changeExperiment('ratio','trainRatio',Number);
for(const [id,output] of [['noise','noise-value'],['ratio','ratio-value']]){
  $(id).addEventListener('input',event=>{$(output).value=Math.round(Number(event.target.value)*100)+'%';});
}
changeOptimizer('learning-rate','learningRate');changeOptimizer('batch','batchSize');changeOptimizer('regularization','l2');
for(const id of ['show-test','discrete'])$(id).addEventListener('change',requestDraw);
$('neuron').addEventListener('change',event=>selectNeuron(...event.target.value.split(':').map(Number)));
canvases.network.addEventListener('pointerup',event=>{
  const p=pointer(canvases.network,event);
  const found=positions.find(node=>Math.abs(p.x-node.x)<=node.size/2&&Math.abs(p.y-node.y)<=node.size/2);
  if(found)selectNeuron(found.layer,found.index);
});
canvases.decision.addEventListener('pointerup',event=>{
  if(!decisionBounds)return;
  const p=pointer(canvases.decision,event),{left,top,size}=decisionBounds;
  if(p.x>=left&&p.x<=left+size&&p.y>=top&&p.y<=top+size){
    setProbe(2*(p.x-left)/size-1,1-2*(p.y-top)/size);
  }
});
for(const id of ['probe-x','probe-y'])$(id).addEventListener('change',()=>{
  const x=Number($('probe-x').value),y=Number($('probe-y').value);
  if(Number.isFinite(x)&&Number.isFinite(y))setProbe(x,y);
});
// Keyboard controls share the same event handlers as their visible controls.
document.addEventListener('keydown',event=>{
  if(!$('playground').contains(event.target))return;
  const command=terminalCommand(event);if(!command)return;
  if(command==='pause'){event.preventDefault();setRunning(false);return;}
  if(command.startsWith('Arrow')){
    const dx=command==='ArrowRight'?1:command==='ArrowLeft'?-1:0;
    const dy=command==='ArrowDown'?1:command==='ArrowUp'?-1:0;
    if(event.target===canvases.decision){event.preventDefault();setProbe(probe.x+dx*.05,probe.y-dy*.05);}
    else if(event.target===canvases.network){
      event.preventDefault();
      const layer=Math.max(0,Math.min(state.network.topology.length-1,selected.layer+dx));
      const index=Math.max(0,Math.min(state.network.topology[layer]-1,selected.index+dy));
      selectNeuron(layer,index);
    }
    return;
  }
  event.preventDefault();$(command).click();
});
if(matchMedia('(max-width:980px)').matches)$('settings').open=false;
const resize=new ResizeObserver(requestDraw);
Object.values(canvases).forEach(canvas=>resize.observe(canvas));
document.addEventListener('visibilitychange',()=>{if(document.hidden&&running)setRunning(false);});
syncFeatureControls();syncArchitecture();syncNeurons();syncData();syncRun();
requestDraw();document.fonts?.ready.then(requestDraw);

import test from 'node:test';
import assert from 'node:assert/strict';
import {createPaneLayout} from '../wm/layout.js';
import {createWorkspace} from '../wm/manager.js';
import {createDisplayFrame,showDisplay} from '../term/display.js';
import {mountReader} from '../wm/reader.js';
import {createSakuraField} from '../term/sakura.js';

test('two-level layout is horizontal first and vertical per column, maximum four panes',()=>{
  const layout=createPaneLayout('neofetch');
  assert.deepEqual(layout.planSplit('neofetch'),{column:1,row:0,axis:'horizontal'});
  assert.equal(layout.planSplit('neofetch','vertical'),null);
  layout.split('neofetch','bio','horizontal');
  layout.split('bio','music','vertical');
  assert.deepEqual(layout.snapshot(),[['neofetch'],['bio','music']]);
  assert.equal(layout.planSplit('bio'),null);
  layout.split('neofetch','reader');
  assert.deepEqual(layout.snapshot(),[['neofetch','reader'],['bio','music']]);
  assert.equal(layout.leaves().every(pane=>layout.planSplit(pane)===null),true);
  assert.throws(()=>layout.split('reader','fifth'),/split limit/);
  assert.throws(()=>layout.split('reader','bio'),/already exists/);
  assert.equal(layout.neighbor('reader','right'),'music');
  assert.equal(layout.neighbor('music','up'),'bio');
  assert.equal(layout.neighbor('bio','left'),'neofetch');
  assert.equal(layout.neighbor('music','switch'),'neofetch');
});

test('closing leaves collapses space without moving surviving columns; missing column may be recreated',()=>{
  const layout=createPaneLayout('a');layout.split('a','b');layout.split('b','c');layout.split('a','d');
  assert.deepEqual(layout.remove('a'),{column:0,next:'d'});
  assert.deepEqual(layout.remove('d'),{column:0,next:'b'});
  assert.deepEqual(layout.snapshot(),[[],['b','c']]);
  assert.deepEqual(layout.planSplit('c'),{column:0,row:0,axis:'horizontal'});
  layout.split('c','e');
  assert.deepEqual(layout.snapshot(),[['e'],['b','c']]);
  assert.equal(layout.remove('a'),null);
  layout.remove('b');layout.remove('c');
  assert.equal(layout.remove('e'),null);
  assert.deepEqual(layout.leaves(),['e']);
});

test('open replaces the opposite column; replacing a reader never stacks overlays',()=>{
  const layout=createPaneLayout('one');layout.split('one','two');layout.split('two','three');
  assert.deepEqual(layout.replaceOpposite('one','four'),{column:1,previous:null});
  assert.deepEqual(layout.snapshot(),[['one'],['four']]);
  assert.equal(layout.locate('two'),null);assert.equal(layout.contains('two'),true);
  assert.equal(layout.neighbor('one','right'),'four');assert.equal(layout.planSplit('four'),null);
  assert.deepEqual(layout.replaceOpposite('one','five'),{column:1,previous:'four'});
  assert.equal(layout.contains('four'),false);assert.deepEqual(layout.snapshot(),[['one'],['five']]);
  assert.equal(layout.remove('five').next,'two');assert.deepEqual(layout.snapshot(),[['one'],['two','three']]);
  layout.split('one','six');
  assert.deepEqual(layout.replaceOpposite('three','seven'),{column:0,previous:null});
  assert.deepEqual(layout.snapshot(),[['seven'],['two','three']]);
  assert.equal(layout.remove('seven').next,'one');assert.deepEqual(layout.snapshot(),[['one','six'],['two','three']]);
});

test('a transient covered shell may exit, but a reader cannot strand the workspace',()=>{
  const layout=createPaneLayout('one');layout.split('one','two');layout.split('two','three');
  layout.replaceOpposite('one','reader');layout.remove('two');
  assert.deepEqual(layout.snapshot(),[['one'],['reader']]);assert.equal(layout.contains('two'),false);
  layout.remove('three');assert.equal(layout.remove('one'),null);
  layout.remove('reader');assert.deepEqual(layout.snapshot(),[['one'],[]]);
  layout.replaceOpposite('one','new-reader');assert.deepEqual(layout.snapshot(),[['one'],['new-reader']]);
  assert.equal(layout.remove('new-reader').next,'one');
});

// Lightweight DOM fixture: exercise the manager's real identity, reader and
// lifecycle code without taking a dependency on a browser or DOM framework.
class Node {
  constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.hidden=false;this.style={setProperty(){}};this.attributes={};this.listeners=new Map();
    const classes=new Set();this.classList={add:(...v)=>v.forEach(x=>classes.add(x)),remove:(...v)=>v.forEach(x=>classes.delete(x)),contains:x=>classes.has(x),toggle:(x,on)=>{if(on)classes.add(x);else classes.delete(x);}};}
  append(...children){for(const node of children){node.remove?.();this.children.push(node);node.parent=this;}}
  replaceChildren(...children){for(const child of this.children)child.parent=null;this.children=[];this.append(...children);}
  remove(){if(this.parent){const p=this.parent;p.children.splice(p.children.indexOf(this),1);this.parent=null;}}
  contains(node){return this===node||this.children.some(child=>child.contains?.(node));}
  setAttribute(k,v){this.attributes[k]=v;}
  addEventListener(type,fn){if(!this.listeners.has(type))this.listeners.set(type,new Set());this.listeners.get(type).add(fn);}
  removeEventListener(type,fn){this.listeners.get(type)?.delete(fn);}
  emit(type,event={}){for(const fn of [...(this.listeners.get(type)||[])])fn({preventDefault(){},stopPropagation(){},...event});}
  focus(){document.activeElement=this;}
}

test('display template owns the same controls with a rebindable scrollbar and conditional jump',()=>{
  const oldDocument=globalThis.document;globalThis.document={createElement:tag=>new Node(tag),activeElement:null};
  try{
    let closed=0;const frame=createDisplayFrame({title:'coursework',hints:['Esc quit'],onClose:()=>closed++,externalUrl:'https://example.test/',embedded:true});
    const notice=frame.element.children[3];
    assert.deepEqual(frame.element.children,[frame.header,frame.body,frame.footer,notice]);
    assert.equal(notice.className,'display-notification');assert.equal(notice.attributes.role,'status');
    assert.deepEqual(frame.body.children,[frame.viewport,frame.scrollbar,frame.jump]);
    const actions=frame.footer.children.at(-1).children;assert.equal(actions.length,2);assert.equal(actions[0].href,'https://example.test/');
    const a=new Node('article'),b=new Node('article');Object.assign(a,{scrollTop:0,scrollHeight:900,clientHeight:300});Object.assign(b,{scrollTop:0,scrollHeight:300,clientHeight:300});
    frame.scrollbar.clientHeight=100;frame.bindScroll(a);assert.equal(frame.jump.hidden,false);assert.equal(frame.scrollbar.hidden,false);
    frame.jump.emit('click');assert.equal(a.scrollTop,900);assert.equal(frame.jump.hidden,true);
    frame.bindScroll(b);assert.equal(a.listeners.get('scroll').size,0);assert.equal(frame.jump.hidden,true);assert.equal(frame.scrollbar.hidden,true);
    frame.notify('Copied');assert.equal(notice.textContent,'Copied');
    actions[1].emit('click');assert.equal(closed,1);frame.dispose();assert.equal(b.listeners.get('scroll').size,0);
    assert.equal(notice.textContent,'');frame.notify('Stale');assert.equal(notice.textContent,'');
  }finally{globalThis.document=oldDocument;}
});

test('display notifications clear automatically and replace prior notices',async()=>{
  const oldDocument=globalThis.document;globalThis.document={createElement:tag=>new Node(tag),activeElement:null};
  let frame;
  try{
    frame=createDisplayFrame({embedded:true});const notice=frame.element.children.at(-1);
    frame.notify('First',{duration:1000});frame.notify('Second',{error:true,duration:5});
    assert.equal(notice.textContent,'Second');assert.equal(notice.classList.contains('display-notification-error'),true);
    await new Promise(resolve=>setTimeout(resolve,25));assert.equal(notice.textContent,'');
  }finally{frame?.dispose();globalThis.document=oldDocument;}
});

test('reader waits for the target document before revealing and does not restart on later loads',()=>{
  const oldDocument=globalThis.document,oldWindow=globalThis.window;
  globalThis.document={createElement:tag=>new Node(tag),activeElement:null};
  globalThis.window={location:{href:'https://example.test/'}};
  let reader;
  try{
    reader=mountReader({name:'assignment',url:'https://example.test/assignment.html'},()=>{});
    const page=reader.element.children[0].children[0].children[0].children[0];
    assert.equal(page.tag,'iframe');assert.equal(page.attributes['aria-busy'],'true');
    assert.equal(page.classList.contains('crt-ready'),false);
    page.contentDocument={URL:'about:blank'};page.emit('load');
    assert.equal(page.classList.contains('crt-ready'),false);
    page.contentDocument={URL:'https://example.test/assignment.html'};page.emit('load');
    assert.equal(page.classList.contains('crt-ready'),true);assert.equal(page.attributes['aria-busy'],'false');
    let removed=false;const remove=page.classList.remove;page.classList.remove=(...args)=>{if(args.includes('crt-ready'))removed=true;return remove(...args);};
    page.emit('load');assert.equal(removed,false);assert.equal(page.classList.contains('crt-ready'),true);
  }finally{reader?.dispose();globalThis.document=oldDocument;globalThis.window=oldWindow;}
});

test('sakura is a decorative, self-contained field without interactive controls',()=>{
  const oldDocument=globalThis.document;globalThis.document={createElement:tag=>new Node(tag),activeElement:null};
  try{
    const field=createSakuraField();assert.equal(field.className,'bio-sakura');
    assert.equal(field.attributes['aria-hidden'],'true');assert.equal(field.children.length,16);
    for(const petal of field.children){assert.equal(petal.className,'bio-petal');assert.equal(petal.tag,'span');assert(petal.textContent.length>0);}
    assert(field.children.every(petal=>/^[\u2800-\u28ff\n]+$/u.test(petal.textContent)));
    assert(field.children.some(petal=>petal.textContent.includes('\n')&&/[\u2800-\u28ff]/u.test(petal.textContent)));
    assert.equal(createSakuraField(3).children.length,3);
  }finally{globalThis.document=oldDocument;}
});

test('foreground template unmounts once via Escape, Close or abort',async()=>{
  const oldDocument=globalThis.document;globalThis.document={createElement:tag=>new Node(tag),activeElement:null};
  try{
    for(const mode of ['escape','close','abort']){
      const controller=new AbortController();let released=0,disposed=0,frame;
      const term={takeOver(){return ()=>released++;}};
      const done=showDisplay({term,signal:controller.signal,hints:['Esc quit']},display=>{frame=display;return {dispose(){disposed++;}};});
      if(mode==='escape')frame.element.emit('keydown',{key:'Escape'});
      if(mode==='close')frame.footer.children.at(-1).children.at(-1).emit('click');
      if(mode==='abort')controller.abort();
      await done;controller.abort();assert.equal(released,1);assert.equal(disposed,1);
    }
  }finally{globalThis.document=oldDocument;}
});
function fakeTerm(){
  let guard=()=>true,disposed=0;
  const frame=new Node('frame'),terminal=new Node('terminal');frame.append(terminal);
  return {frame,terminal,setFocusGuard(fn){guard=fn;},focus(){if(guard())terminal.focus();},isTakenOver(){return false;},syncScroll(){},dispose(){disposed++;},get disposed(){return disposed;}};
}
test('manager keeps siblings mounted, restores in-place reader and aborts only the closed leaf',async()=>{
  const oldDocument=globalThis.document,oldWindow=globalThis.window;
  globalThis.document={createElement:tag=>new Node(tag),addEventListener(){},activeElement:null};
  globalThis.window={location:{href:'https://example.test/'},addEventListener(){}};
  let wm;
  try{
    const root=new Node('root'),a=fakeTerm(),b=fakeTerm(),c=fakeTerm(),d=fakeTerm();
    wm=createWorkspace(root,a);
    const one=wm.initial,two=wm.split(one,b),three=wm.split(two,c),four=wm.split(one,d);
    const parents=[one,two,three,four].map(x=>x.element.parent);
    const target={name:'assignment',url:'https://example.test/assignment.html'};
    assert.equal(wm.canSplit(two),false);
    const pending=wm.read(two,target);
    assert.equal(two.term.frame.hidden,true);
    assert.equal(two.reader.pane.parent,two.element);
    assert.equal(wm.isActive(two),true);
    assert.equal(wm.close(four),true);
    assert.equal(four.signal.aborted,true);
    assert.equal(two.signal.aborted,false);
    assert.equal(three.term.disposed,0);
    assert.equal(two.element.parent,parents[1]);
    assert.equal(three.element.parent,parents[2]);
    assert.equal(wm.isActive(two),true);
    two.reader.finish();await pending;
    assert.equal(two.reader,null);assert.equal(two.term.frame.hidden,false);
    const pending2=wm.read(three,target);
    assert.equal(wm.close(three),true);await pending2;
    assert.equal(three.signal.aborted,true);
    assert.equal(wm.isCurrent(three),false);
    assert.equal(wm.close(three),false);
    assert.equal(wm.isCurrent(two),true);
    assert.equal(wm.close(two),true);
    assert.equal(wm.close(one),false);
    assert.equal(a.disposed,0);
    wm.dispose();assert.equal(a.disposed,1);assert.equal(b.disposed,1);assert.equal(c.disposed,1);assert.equal(d.disposed,1);
  }finally{wm?.dispose();globalThis.document=oldDocument;globalThis.window=oldWindow;}
});

test('manager covers and restores the opposite column without disposing its sessions',async()=>{
  const oldDocument=globalThis.document,oldWindow=globalThis.window;
  globalThis.document={createElement:tag=>new Node(tag),addEventListener(){},activeElement:null};
  globalThis.window={location:{href:'https://example.test/'},addEventListener(){}};
  let wm;
  try{
    const root=new Node('root'),a=fakeTerm(),b=fakeTerm(),c=fakeTerm(),d=fakeTerm();
    wm=createWorkspace(root,a);const one=wm.initial,two=wm.split(one,b),three=wm.split(two,c);
    const right=two.element.parent,left=one.element.parent;
    const target={name:'assignment',url:'https://example.test/assignment.html'};
    const first=wm.openBeside(one,target),reader=right.children.at(-1);
    assert.equal(two.element.hidden,true);assert.equal(three.element.hidden,true);assert.equal(one.element.hidden,false);
    assert.equal(wm.isCurrent(two),true);assert.equal(wm.focusWindow(two),false);assert.equal(wm.canSplit(two),false);
    assert.equal(b.disposed,0);assert.equal(c.disposed,0);assert.equal(two.signal.aborted,false);
    assert.equal(reader.children[0].className,'display-frame reader-pane');
    // Opening again replaces only the old reader. Its completion cannot close the new one.
    const second=wm.openBeside(one,target);await first;
    assert.equal(reader.parent,null);assert.equal(right.children.length,3);assert.equal(two.element.hidden,true);
    wm.close();await second;
    assert.equal(right.children.length,2);assert.equal(two.element.parent,right);assert.equal(three.element.parent,right);
    assert.equal(two.element.hidden,false);assert.equal(three.element.hidden,false);assert.equal(wm.isActive(one),true);
    assert.equal(b.disposed,0);assert.equal(c.disposed,0);
    const four=wm.split(one,d),reverse=wm.openBeside(two,target);
    assert.equal(one.element.hidden,true);assert.equal(four.element.hidden,true);assert.equal(three.element.hidden,false);
    assert.equal(wm.isCurrent(one),true);assert.equal(left.children.length,3);
    wm.close();await reverse;
    assert.equal(left.children.length,2);assert.equal(one.element.hidden,false);assert.equal(four.element.hidden,false);assert.equal(wm.isActive(two),true);
    // Disposal must still release covered shells as well as the active reader.
    const pending=wm.openBeside(two,target);wm.dispose();await pending;
    assert.equal(a.disposed,1);assert.equal(b.disposed,1);assert.equal(c.disposed,1);assert.equal(d.disposed,1);
  }finally{wm?.dispose();globalThis.document=oldDocument;globalThis.window=oldWindow;}
});

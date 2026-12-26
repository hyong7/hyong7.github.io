import test from 'node:test';
import assert from 'node:assert/strict';
import {renderFrame,toHTML} from '../assets/tux.js';
import {mountTux} from '../term/tux.js';

test('Tux renderer is a deterministic 72 by 40 character grid',()=>{
  const frame=renderFrame(0);
  assert.equal(frame.length,40);
  assert(frame.every(row=>row.length===72));
  assert.equal(toHTML(frame),toHTML(renderFrame(0)));
  assert.notEqual(toHTML(frame),toHTML(renderFrame(1)));
});

test('each Tux mount owns its loop, supports reduced motion and disposes independently',()=>{
  const saved=new Map(),callbacks=new Map(),observers=[];
  const motion=Object.assign(new EventTarget(),{matches:false});
  const doc=Object.assign(new EventTarget(),{hidden:false});
  let id=0;
  class Observer{
    constructor(callback){this.callback=callback;observers.push(this);}
    observe(){}
    disconnect(){this.disconnected=true;}
    set(visible){this.callback([{isIntersecting:visible}]);}
  }
  function global(name,value){
    saved.set(name,Object.getOwnPropertyDescriptor(globalThis,name));
    Object.defineProperty(globalThis,name,{configurable:true,writable:true,value});
  }
  global('window',{matchMedia:()=>motion,IntersectionObserver:Observer});
  global('document',doc);
  global('IntersectionObserver',Observer);
  global('requestAnimationFrame',callback=>{const key=++id;callbacks.set(key,callback);return key;});
  global('cancelAnimationFrame',key=>callbacks.delete(key));
  let stopA,stopB;
  try{
    const a={isConnected:true,innerHTML:''},b={isConnected:true,innerHTML:''};
    stopA=mountTux(a);stopB=mountTux(b);
    assert(a.innerHTML.length>0&&b.innerHTML.length>0);
    assert.equal(callbacks.size,0);
    observers.forEach(observer=>observer.set(true));
    assert.equal(callbacks.size,2);
    function tick(time){for(const [key,callback] of [...callbacks]){callbacks.delete(key);callback(time);}}
    const initial=a.innerHTML;tick(20);tick(70);
    assert.notEqual(a.innerHTML,initial);
    stopA();assert.equal(callbacks.size,1);
    assert(observers[0].disconnected);
    motion.matches=true;motion.dispatchEvent(new Event('change'));
    assert.equal(callbacks.size,0);
    motion.matches=false;motion.dispatchEvent(new Event('change'));
    assert.equal(callbacks.size,1);
    observers[1].set(false);assert.equal(callbacks.size,0);
    observers[1].set(true);assert.equal(callbacks.size,1);
    doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));
    assert.equal(callbacks.size,0);
    doc.hidden=false;doc.dispatchEvent(new Event('visibilitychange'));
    assert.equal(callbacks.size,1);
    stopB();assert.equal(callbacks.size,0);assert(observers[1].disconnected);
  }finally{
    stopA?.();stopB?.();
    for(const [name,descriptor] of saved){
      if(descriptor)Object.defineProperty(globalThis,name,descriptor);
      else delete globalThis[name];
    }
  }
});

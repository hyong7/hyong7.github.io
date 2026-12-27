import test from 'node:test';
import assert from 'node:assert/strict';
import {copyText} from '../term/clipboard.js';

test('clipboard API copies the exact address',async()=>{
  const values=[];
  assert.equal(await copyText('me@example.com',{clipboard:{writeText:async value=>values.push(value)}}),true);
  assert.deepEqual(values,['me@example.com']);
});

test('failed clipboard access falls back to a temporary selection and restores focus',async()=>{
  const calls=[];
  const field={style:{},setAttribute(){},focus(){calls.push('focus');},select(){calls.push('select');},setSelectionRange(a,b){calls.push([a,b]);},remove(){calls.push('remove');}};
  const document={activeElement:{focus(){calls.push('restore');}},body:{append(node){assert.equal(node,field);calls.push('append');}},createElement(tag){assert.equal(tag,'textarea');return field;},execCommand(command){assert.equal(command,'copy');assert.equal(field.value,'me@example.com');return true;}};
  assert.equal(await copyText('me@example.com',{clipboard:{writeText:async()=>{throw Error('denied');}},document}),true);
  assert.deepEqual(calls,['append','focus','select',[0,14],'remove','restore']);
});

test('clipboard denial without a fallback is reported as failure',async()=>{
  assert.equal(await copyText('me@example.com',{clipboard:{writeText:async()=>{throw Error('denied');}},document:null}),false);
});

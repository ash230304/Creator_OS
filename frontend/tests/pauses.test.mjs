import test from 'node:test';
import assert from 'node:assert/strict';
import {detectPauses,outputTime,retime} from '../lib/pauses.ts';
test('leaves room around speech and ignores short gaps and all-silent tracks',()=>{
  const quiet=Array(100).fill(-80);
  assert.deepEqual(detectPauses(quiet,-40,70),[]);
  assert.deepEqual(detectPauses([-18,...quiet,-12,...quiet.slice(0,40)],-40,70),[{from:16,to:86}]);
});
test('relative cuts shorten spanning captions and omit fully removed cues',()=>{
  const cuts=[{from:100,to:200},{from:400,to:500}];
  assert.equal(outputTime(6,cuts),4);
  assert.deepEqual(retime([{start:10,end:13,text:'A'},{start:11,end:12,text:'B'},{start:15,end:20,text:'C'}],10,16,cuts),
    [{start:0,end:2,text:'A'},{start:3,end:4,text:'C'}]);
});

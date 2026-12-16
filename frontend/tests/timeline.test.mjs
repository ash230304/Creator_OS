import test from 'node:test';
import assert from 'node:assert/strict';
import {splitPart,movePart,locate,total,sourceAt,sequenceLines} from '../lib/timeline.ts';
test('split and reorder without mutating the initial timeline',()=>{
  const parts=[{from:0,to:6}];
  const split=splitPart(parts,0,2);
  const next=movePart(split,1,0);
  assert.deepEqual(next,[{from:2,to:6},{from:0,to:2}]);
  assert.equal(parts.length,1);
  assert.equal(total(next),6);
  assert.deepEqual(locate(next,4),{index:1,at:0});
  assert.equal(splitPart(parts,0,.2),parts);
});
test('maps edited time to source around two cuts',()=>{
  assert.equal(sourceAt(1.5,[{from:50,to:100},{from:200,to:250}]),2.5);
});
test('subtitle export follows trims and order',()=>{
  const lines=[{start:0,end:1,text:'first'},{start:2,end:4,text:'second'}];
  assert.deepEqual(sequenceLines(lines,[{from:2.5,to:4},{from:0,to:1}]),
    [{start:0,end:1.5,text:'second'},{start:1.5,end:2.5,text:'first'}]);
});

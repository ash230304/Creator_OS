import test from 'node:test';
import assert from 'node:assert/strict';
import {findMoments,shorten} from '../lib/moments.ts';
test('offline suggestions split on silence and never overlap',()=>{
  const lines=[{start:0,end:5,text:'How does this work?'},{start:5,end:10,text:'Like this.'},
    {start:20,end:25,text:'Next example.'}];
  const result=findMoments(lines,15);
  assert.deepEqual(result.map(m=>[m.start,m.end]),[[0,10],[20,25]]);
  assert.equal(findMoments([],30).length,0);
});
test('caption splitting preserves all words and timing boundaries',()=>{
  const line={start:1,end:8,text:'This is a longer sentence to split into two parts'};
  const result=shorten([line]);
  assert.equal(result.length,2);
  assert.equal(result.map(x=>x.text).join(' '),line.text);
  assert.equal(result[0].start,1);
  assert.equal(result[1].end,8);
  assert.equal(result[0].end,result[1].start);
});

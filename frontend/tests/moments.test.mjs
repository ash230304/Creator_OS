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
test('ranks Hindi questions and rewards a steady pace over rushed delivery',()=>{
  const clips=findMoments([
    {start:0,end:5,text:'We went to the store for some fruit this morning.'},
    {start:10,end:15,text:'कैसे बनाएं एक अच्छा वीडियो अपने फोन से घर पर?'},
    {start:20,end:25,text:'How '+ 'fast '.repeat(30)+'is this?'}
  ],15);
  assert.equal(clips[0].start,10);
  assert.ok(clips[0].reasons.includes('Question opener'));
  assert.ok(clips[0].reasons.includes('Steady pace'));
  assert.equal(clips[0].wpm,120);
  assert.ok(clips.every(c=>c.score<=100 && c.score>=0));
});
test('prefers sentence boundaries and respects the limit on long recordings',()=>{
  const clips=findMoments([{start:0,end:14,text:'Why does this work?'},
    {start:14,end:15,text:'and'},{start:15,end:25,text:'then'}],15);
  assert.equal(clips[0].end,14);
  const many=findMoments(Array.from({length:3600},(_,i)=>({start:i,end:i+1,text:'A good example.'})),30);
  assert.equal(many.length,5);
  assert.ok(many.every(c=>c.end-c.start<=30));
});

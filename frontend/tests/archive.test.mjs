import test from 'node:test';
import assert from 'node:assert/strict';
import {unzipSync} from 'fflate';
import {highlightArchive} from '../lib/highlightArchive.ts';
const clip={start:2,end:8,title:'कैसे?',score:84,wpm:130,reasons:['Question opener']};
test('ZIP preserves binary data, ordered names and UTF-8 notes',async()=>{
  const file=await highlightArchive([clip,clip],async(_,i)=>new Blob([new Uint8Array(100000).fill(i)]),()=>false);
  const files=unzipSync(new Uint8Array(await file.arrayBuffer()));
  assert.deepEqual(Object.keys(files),['highlight-01.mp4','highlight-02.mp4','highlights.txt']);
  assert.equal(files['highlight-02.mp4'][99999],1);
  assert.match(new TextDecoder().decode(files['highlights.txt']),/कैसे/);
});
test('cancelling during render skips the rest and produces no partial download',async()=>{
  let count=0;
  const file=await highlightArchive([clip,clip],async()=>{count++;return new Blob(['abc']);},()=>count>0);
  assert.equal(count,1);
  assert.equal(file,null);
});

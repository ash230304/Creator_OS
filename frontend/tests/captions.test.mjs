import test from 'node:test';
import assert from 'node:assert/strict';
import {compile,presets} from '../lib/captions.ts';
import {outputTime} from '../lib/pauses.ts';
const line={start:4,end:7,text:'A new idea',wordStarts:[4,4.2,6]};
test('uses word timestamps and highlights only the current word',()=>{
 const cues=compile([line],presets[0],4,7,t=>t-4);
 assert.deepEqual(cues.map(c=>c.word),['A','NEW','IDEA']);
 assert.equal(cues[1].before,'A');assert.equal(cues[1].after,'IDEA');
 assert.equal(cues[2].start,2);
});
test('cuts remove words and shift later animation',()=>{
 const cues=compile([line],presets[1],4,7,t=>outputTime(t-4,[{from:20,to:200}]));
 assert.deepEqual(cues.map(c=>c.word),['A','IDEA']);
 assert.ok(Math.abs(cues[1].start-.2)<.001);
});
test('edited and imported text get bounded fallback timings',()=>{
 for(const p of presets){
  const cues=compile([{...line,text:'Hello दुनिया'}],p,4,7,t=>t);
  assert.equal(cues[0].start,4);assert.equal(cues.at(-1).end,7);
  assert.ok(cues.every(c=>c.start<c.end));
 }
});

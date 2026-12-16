import test from 'node:test';
import assert from 'node:assert/strict';
import {repurpose,pack} from '../lib/repurpose.ts';
const cues=[{start:0,end:4,text:'How do you frame a portrait?'},
  {start:12,end:16,text:'Use soft lighting.'},{start:25,end:30,text:'Keep lighting consistent.'}];
test('six formats use selected text, custom CTA and relative timestamps',()=>{
  const kit=repurpose(cues,'Lighting tips','Follow for more');
  assert.equal(kit.length,6);
  assert.match(kit[0].body,/Follow for more/);
  assert.match(kit[3].body,/0:12 Use soft lighting/);
  assert.match(kit[4].body,/Slide 1\nLighting tips/);
  assert.match(kit[5].body,/^#lighting\b/);
  kit[1].body='Edited post';
  assert.match(pack(kit),/Edited post/);
});
test('empty cues and multilingual text',()=>{
  assert.deepEqual(repurpose([]),[]);
  const kit=repurpose([{start:0,end:5,text:'कैमरा कैसे चुनें? कैमरा सही रखें।'}]);
  assert.match(kit[5].body,/#कैमरा/);
  assert.ok(kit.every(v=>v.body.length>0));
});
test('limits lengthy drafts and numbers thread posts',()=>{
  const kit=repurpose([{start:0,end:90,text:'long text '.repeat(1500)+'🎨'.repeat(200)}]);
  const posts=kit[2].body.split('\n\n');
  assert.ok(posts.every((p,i)=>p.length<=250&&p.startsWith((i+1)+'/'+posts.length)));
  assert.ok(kit.every(v=>v.title.length<=90&&v.body.length<12000));
});
import {selectedSpeech} from '../lib/captions.ts';
test('boundary cues exclude words outside the selection',()=>{
  const source=[{start:0,end:3,text:'Before middle after',wordStarts:[0,1,2]}];
  assert.deepEqual(selectedSpeech(source,1,2),[{start:1,end:2,text:'middle'}]);
});

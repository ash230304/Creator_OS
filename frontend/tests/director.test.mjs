import test from 'node:test';
import assert from 'node:assert/strict';
import {review,report,spokenScript} from '../lib/director.ts';

const cue=(text,start=0)=>({text,start,end:start+1});
test('uses spoken script fields only',()=>{
  assert.equal(spokenScript({hook:'Hello',sections:[{dialogue:'One\nidea',visual:'Cut'}],cta:'Follow'}),'Hello\nOne idea\nFollow');
});
test('matches across cues and handles mixed Hindi and English',()=>{
  const r=review('आज कुछ नया TRY करो!\nSubscribe now',[cue('try करो',1),cue('आज कुछ नया')]);
  assert.deepEqual(r.matches.map(m=>m.status),['Matched','Missing']);
  assert.equal(r.matches[0].end,2);
  assert.match(report(r),/Missing — Subscribe now/);
});
test('does not credit a single take twice and flags reordered lines',()=>{
  const r=review('Tell your story\nFind your voice\nFind your voice',[cue('Find your voice. Tell your story')]);
  assert.equal(r.matches[1].reordered,true);
  assert.equal(r.matches[2].status,'Missing');
});
test('shows partial evidence and caption-based metrics',()=>{
  const r=review('Create your own videos',[cue('Um, create your videos'),cue('today today',5)]);
  assert.equal(r.matches[0].status,'Partial');
  assert.deepEqual([r.fillers,r.repeats,r.gaps,r.wpm],[1,1,1,60]);
});
test('avoids joining distant cues or claiming missing points without captions',()=>{
  assert.equal(review('hello world',[cue('hello'),cue('world',10)]).matches[0].status,'Missing');
  assert.equal(review('hello',[]).matches.length,0);
  assert.ok(review('test\n'.repeat(101),[]).error);
});

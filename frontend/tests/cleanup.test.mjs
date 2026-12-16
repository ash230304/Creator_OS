import test from 'node:test';
import assert from 'node:assert/strict';
import {speechSuggestions,cleanSpeech,compile,presets} from '../lib/captions.ts';
import {combineCuts,outputTime,retime} from '../lib/pauses.ts';

test('timed filler leaves synchronized words in SRT and animated captions',()=>{
  const lines=[{text:'Hello Umm, world',start:10,end:12,wordStarts:[10,10.4,11]}];
  const options=speechSuggestions(lines,10,12,[]);
  assert.equal(options[0].estimated,false);
  const cuts=combineCuts([],options);
  assert.deepEqual(cuts,[{from:40,to:100}]);
  const cleaned=cleanSpeech(lines,10,cuts);
  assert.deepEqual(retime(cleaned,10,12,cuts).map(l=>l.text),['Hello','world']);
  const rendered=compile(cleaned,presets[0],10,12,t=>outputTime(t-10,cuts));
  assert.deepEqual(rendered.map(c=>c.word),['HELLO','WORLD']);
  assert.ok(Math.abs(rendered[1].start-.4)<.001);
  assert.equal(lines[0].text,'Hello Umm, world');
  assert.equal(speechSuggestions(lines,10,12,cuts).length,0);
});
test('keeps the second adjacent take across cue boundaries',()=>{
  const lines=[{start:0,end:1,text:'आज शुरू करें!'},{start:1.5,end:3,text:'आज शुरू करें'}];
  const options=speechSuggestions(lines,0,3,[]);
  assert.equal(options.length,1);
  assert.equal(options[0].estimated,true);
  assert.equal(options[0].from,1);
  assert.equal(options[0].to,100);
  assert.equal(cleanSpeech(lines,0,options)[0].start,1.5);
  assert.deepEqual(speechSuggestions(lines,.1,3,[]),[]);
});
test('skips ambiguous, partial and long-separated takes',()=>{
  const line={start:0,end:1,text:'Um'};
  assert.deepEqual(speechSuggestions([line],0,1,[]),[]);
  assert.deepEqual(speechSuggestions([line,{start:.5,end:2,text:'speech'}],0,3,[]),[]);
  assert.deepEqual(speechSuggestions([{start:1,end:2,text:'Try this'},{start:9,end:10,text:'try this'}],0,11,[]),[]);
  assert.deepEqual(speechSuggestions([{start:0,end:2,text:'like like uh huh'}],0,1,[]),[]);
});
test('merges touching cuts without double counting or modifying pause selections',()=>{
  const pauses=[{from:10,to:60},{from:85,to:100}];
  const cuts=combineCuts(pauses,[{from:40,to:85}]);
  assert.deepEqual(cuts,[{from:10,to:100}]);
  assert.equal(pauses[0].to,60);
  assert.equal(outputTime(2,cuts),1.1);
});

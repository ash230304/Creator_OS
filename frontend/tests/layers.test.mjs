import test from 'node:test';
import assert from 'node:assert/strict';
import {newLayer,arrange,adjust,original,renderMix} from '../lib/layers.ts';
test('silent B-roll, background music and no additional pass by default',()=>{
  assert.equal(renderMix(original),undefined);
  const video=newLayer(10,'camera',{kind:'video',id:'v',duration:15});
  assert.equal(video.volume,0);
  assert.equal(video.duration,10);
  const song=newLayer(10,'song',{kind:'music',id:'a',duration:8});
  assert.equal(song.volume,20);
  assert.equal(adjust(song,{offset:6},10).duration,2);
  assert.equal(adjust(song,{start:9},10).duration,1);
});
test('reordering keeps the undo snapshot intact and excludes filenames from render requests',()=>{
  const title=newLayer(10,'Title');
  const music=newLayer(10,'Private filename',{kind:'music',duration:6,id:'a'});
  const mix={...original,layers:[music,title]};
  const next=arrange(mix,1,-1);
  assert.equal(next.layers[0],title);
  assert.equal(mix.layers[0],music);
  assert.equal(JSON.stringify(renderMix(next)).includes('Private filename'),false);
});
test('titles and images keep a zero media offset after edits',()=>{
  for(const layer of [newLayer(4,'Title'),newLayer(4,'Image',{id:'i',kind:'image',duration:0})]){
    assert.equal(adjust(layer,{width:20},4).offset,0);
  }
});

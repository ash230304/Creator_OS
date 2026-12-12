import test from 'node:test';
import assert from 'node:assert/strict';
import {atTime,correct,cropFocus} from '../lib/reframe.ts';
test('portrait crops respect frame edges and centre',()=>{
  assert.equal(cropFocus(.5,16/9),50);
  assert.equal(cropFocus(.1,16/9),0);
  assert.equal(cropFocus(.92,16/9),100);
  assert.equal(cropFocus(.2,9/16),50);
});
test('correction is local, smooth and preserves the original track',()=>{
  const track=Array(48).fill(20);
  const edited=correct(track,3,80);
  assert.equal(atTime(edited,3),80);
  assert.equal(atTime(edited,2),50);
  assert.equal(atTime(edited,1),20);
  assert.equal(atTime(track,3),20);
  assert.equal(atTime([10,50],.0625),30);
});

import {parseEdit} from '../lib/commands.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
test('parses suggested editing commands',()=>{
  assert.deepEqual(parseEdit('Make this a 30-second Reel.'),{seconds:30,portrait:true});
  assert.deepEqual(parseEdit('Remove silence and switch to vertical.'),{silence:true,portrait:true});
  assert.deepEqual(parseEdit('Apply bold yellow animated captions.'),{captions:true,bold:true,accent:'#ffdf00',animated:true});
  assert.deepEqual(parseEdit('Remove all filler words.'),{fillers:true});
});
test('combines commands without silently accepting unknown operations',()=>{
  assert.deepEqual(parseEdit('Trim to 12.5s, use Punch captions and normalize audio'),{seconds:12.5,captions:true,preset:'punch',normalize:true});
  assert.deepEqual(parseEdit('Remove fillers and repeated takes'),{fillers:true,repeats:true});
  for(const s of ['do not remove silence','remove silence and add music','vertical and horizontal','trim to 181s','show captions and hide captions','delete everything',''])assert.throws(()=>parseEdit(s));
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {correctCaptions} from '../lib/memory.ts';
const line={start:2,end:5,text:'Creator oh ess, C++ and JAVA!',wordStarts:[2,2.5,3,3.5,4,4.5]};
test('literal corrections use the longest phrase, not successive replacements',()=>{
 const [next]=correctCaptions([line],[{from:'creator',to:'author'},{from:'creator oh ess',to:'CreatorOS'},{from:'C++',to:'Java'},{from:'java',to:'Kotlin'}]);
 assert.equal(next.text,'CreatorOS, Java and Kotlin!');
 assert.equal(next.start,2);assert.equal(next.end,5);
 assert.equal(next.wordStarts,undefined);
 assert.equal(line.text,'Creator oh ess, C++ and JAVA!');
});
test('whole words preserve names inside other names and timestamps',()=>{
 const [next]=correctCaptions([line],[{from:'create',to:'write'},{from:'java',to:'Java'}]);
 assert.equal(next.text,'Creator oh ess, C++ and Java!');
 assert.deepEqual(next.wordStarts,line.wordStarts);
 assert.equal(correctCaptions([line],[{from:'essence',to:'name'}])[0],line);
});

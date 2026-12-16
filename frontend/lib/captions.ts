import type {TranscriptSegment} from './types';

export const fonts=['Anton','Poppins','Bebas Neue','Bangers','DM Serif Display','Space Mono','Kalam','Archivo Black'] as const;
export const motions={highlight:'Word highlight',punch:'Pop',rise:'Slide up',build:'Reveal',sweep:'Color sweep',box:'Dark box',still:'Still'};
export type Design={
  name:string; font:typeof fonts[number]; motion:keyof typeof motions; accent:string;
  size:number; position:number; caps:boolean; group:number;
};
const base={size:100,position:74,caps:true,group:3};
export const presets:Design[]=[
  {...base,name:'Neon',font:'Anton',motion:'highlight',accent:'#e8ff47'},
  {...base,name:'Punch',font:'Archivo Black',motion:'punch',accent:'#ffae38',size:125},
  {...base,name:'Bubble',font:'Poppins',motion:'box',accent:'#fca4e8',caps:false},
  {...base,name:'Rush',font:'Bangers',motion:'rise',accent:'#69e8ff',size:130},
  {...base,name:'Editorial',font:'DM Serif Display',motion:'build',accent:'#ffd4ac',caps:false,group:4},
  {...base,name:'Headline',font:'Bebas Neue',motion:'sweep',accent:'#ff7958',size:115},
  {...base,name:'Marker',font:'Kalam',motion:'highlight',accent:'#7effcb',caps:false},
  {...base,name:'Replay',font:'Space Mono',motion:'build',accent:'#c4adff',group:2},
];
export type Cue={start:number;end:number;before:string;word:string;after:string};
export function wordTimes(line:TranscriptSegment,words:string[]){
  const starts=line.wordStarts;
  if(starts?.length===words.length && starts.every((n,i)=>n>=line.start && n<line.end && (!i||n>starts[i-1])))return starts;
  const weights=words.map(word=>Math.max(2,Math.min(10,Array.from(word).length))**.6);
  const total=weights.reduce((sum,x)=>sum+x,0);
  let time=line.start;
  return weights.map(weight=>{const at=time;time+=(line.end-line.start)*weight/total;return at;});
}

// Compute boundaries on the original recording, then map each word through the edit.
export function compile(lines:TranscriptSegment[],design:Design,from:number,to:number,map:(t:number)=>number){
  const cues:Cue[]=[];
  const single=design.motion==='rise'||design.motion==='punch';
  for(const line of lines){
    if(line.end<=from||line.start>=to||!line.text.trim())continue;
    const words=line.text.trim().split(/\s+/);
    const starts=wordTimes(line,words);
    const visible=words.map((word,i)=>({
      word:design.caps?word.toUpperCase():word,
      start:map(Math.max(from,starts[i])),
      end:map(Math.min(to,starts[i+1]??line.end))
    })).filter(w=>w.end-w.start>=.01);
    for(let i=0;i<visible.length;){
      const group=visible.slice(i,i+(single?1:Math.max(1,Math.min(design.group||3,5))));
      while(group.length>1 && group.map(w=>w.word).join(' ').length>21)group.pop();
      if(design.motion==='still'){
        cues.push({before:'',word:group.map(w=>w.word).join(' '),after:'',start:group[0].start,end:group[group.length-1].end});
      }else group.forEach((w,j)=>cues.push({...w,before:group.slice(0,j).map(x=>x.word).join(' '),after:group.slice(j+1).map(x=>x.word).join(' ')}));
      i+=group.length;
    }
  }
  return cues.sort((a,b)=>a.start-b.start);
}

type Range={from:number;to:number};
type SpeechWord={text:string;key:string;start:number;end:number;estimated:boolean};
function timedWords(line:TranscriptSegment):SpeechWord[]{
  const parts=line.text.trim().split(/\s+/);
  const starts=wordTimes(line,parts);
  return parts.map((text,i)=>({
    text,key:text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu,''),
    start:starts[i],end:starts[i+1]??line.end,estimated:starts!==line.wordStarts && parts.length>1
  }));
}

export type Suggestion=Range & {kind:'Filler'|'Repeated take';text:string;estimated:boolean;listenUntil:number};
export function speechSuggestions(lines:TranscriptSegment[],start:number,end:number,applied:Range[]){
  const words=lines.filter(l=>l.text.trim() && l.end>start && l.start<end && l.end>l.start)
    .flatMap(timedWords).sort((a,b)=>a.start-b.start);
  const result:Suggestion[]=[];
  let previousEnd=-Infinity;
  const eligible=words.map((w,i)=>{
    const clear=previousEnd<=w.start && (!words[i+1]||words[i+1].start>=w.end);
    previousEnd=Math.max(previousEnd,w.end);
    return clear && w.start>=start && w.end<=end && w.key.length>0 &&
      !applied.some(c=>c.from<Math.round((w.end-start)*100) && c.to>Math.round((w.start-start)*100));
  });
  for(let i=0;i<words.length;i++){
    if(!eligible[i])continue;
    // Prefer the longest adjacent repeated phrase. Keep the later delivery.
    let size=0;
    for(let n=Math.min(40,Math.floor((words.length-i)/2));n>=2;n--){
      if(words[i].key!==words[i+n].key)continue;
      if(words.slice(i,i+2*n).every((w,k)=>eligible[i+k] && w.key===words[i+k%n].key &&
         (!k || w.start-words[i+k-1].end<=(k===n?5:1.5)))){
        size=n;
        break;
      }
    }
    if(!size && !/^(um+|uh+|erm+)$/.test(words[i].key))continue;
    const group=words.slice(i,i+(size||1));
    const last=group[group.length-1];
    // The renderer requires a nonempty handle on both sides of a cut.
    const from=Math.max(1,Math.round((words[i].start-start)*100));
    const to=Math.min(Math.ceil((end-start)*100-1e-7)-1,Math.round((last.end-start)*100));
    if(to-from>=6 && to-from<=(end-start)*100-25+1e-6){
      result.push({from,to,kind:size?'Repeated take':'Filler',text:group.map(w=>w.text).join(' '),
        estimated:group.some(w=>w.estimated),listenUntil:size?words[i+size*2-1].end:last.end});
      i+=group.length-1;
    }
  }
  return result;
}

// Split only affected cues so both SRT and animated exports keep original word boundaries.
export function cleanSpeech(lines:TranscriptSegment[],start:number,cuts:Range[]){
  if(!cuts.length)return lines;
  return lines.flatMap(line=>{
    if(!line.text.trim() || !cuts.some(c=>start+c.from/100<line.end && start+c.to/100>line.start))return [line];
    const kept:TranscriptSegment[]=[];
    let run:SpeechWord[]=[];
    function flush(){
      if(run.length)kept.push({text:run.map(w=>w.text).join(' '),start:run[0].start,
        end:run[run.length-1].end,wordStarts:run.map(w=>w.start)});
      run=[];
    }
    for(const w of timedWords(line)){
      const mid=((w.start+w.end)/2-start)*100;
      if(cuts.some(c=>mid>=c.from && mid<c.to))flush();
      else run.push(w);
    }
    flush();
    return kept;
  });
}

// Keep only words whose midpoint is in the selected source range.
export function selectedSpeech(lines:TranscriptSegment[],start:number,end:number){
  return lines.flatMap(line=>{
    if(line.end<=start||line.start>=end||!line.text.trim())return [];
    if(line.start>=start&&line.end<=end)return [line];
    const words=timedWords(line).filter(w=>(w.start+w.end)/2>=start&&(w.start+w.end)/2<end);
    if(!words.length)return [];
    return [{start:Math.max(start,words[0].start),end:Math.min(end,words[words.length-1].end),
      text:words.map(w=>w.text).join(' ')}];
  });
}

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

import type {Design} from './captions';
import type {Project,TranscriptSegment} from './types';

export type Correction={from:string;to:string};
export type Profile={
  revision:string|null;
  writing:Record<'niche'|'audience'|'voice'|'language'|'cta'|'avoid',string>;
  tone:string;platform:Project['platform'];duration:string;
  design:Design|null;corrections:Correction[];
};
export const blank:Profile={revision:null,writing:{niche:'',audience:'',voice:'',language:'',cta:'',avoid:''},
  tone:'DIRECT',platform:'INSTAGRAM_REEL',duration:'45',design:null,corrections:[]};

// Literal phrases only. Longest match wins and replacements never feed back into the matcher.
export function correctCaptions(lines:TranscriptSegment[],rules:Correction[]){
  const dict=new Map(rules.filter(r=>r.from.trim()&&r.to.trim()).map(r=>[r.from.trim().toLowerCase(),r.to.trim()]));
  const phrases=[...dict.keys()].sort((a,b)=>b.length-a.length).map(k=>k.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'));
  if(!phrases.length)return lines;
  const pattern=new RegExp('(?<![\\p{L}\\p{M}\\p{N}_])(?:'+phrases.join('|')+')(?![\\p{L}\\p{M}\\p{N}_])','giu');
  return lines.map(line=>{
    const text=line.text.replace(pattern,m=>dict.get(m.toLowerCase())??m);
    if(text===line.text)return line;
    const same=text.trim().split(/\s+/).length===line.text.trim().split(/\s+/).length;
    return {...line,text,wordStarts:same?line.wordStarts:undefined};
  });
}

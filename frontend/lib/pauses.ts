import type {TranscriptSegment} from './types';

// Integer hundredths relative to the selection. Keep room on both sides of speech.
export type Cut={from:number;to:number};
export function detectPauses(levels:number[],threshold:number,minimum:number):Cut[]{
  if(!levels.some(db=>db>threshold))return [];
  const result:Cut[]=[];
  let from=0;
  for(let i=0;i<=levels.length;i++){
    if(i<levels.length && levels[i]<=threshold)continue;
    if(i-from>=minimum)result.push({from:from+15,to:i-15});
    from=i+1;
  }
  return result.sort((a,b)=>(b.to-b.from)-(a.to-a.from)).slice(0,64).sort((a,b)=>a.from-b.from);
}

export function outputTime(t:number,cuts:Cut[]){
  return t-cuts.reduce((sum,c)=>sum+Math.max(0,Math.min(t,c.to/100)-c.from/100),0);
}

export function retime(lines:TranscriptSegment[],start:number,end:number,cuts:Cut[]){
  return lines.filter(l=>l.text.trim()&&l.end>start&&l.start<end)
    .map(l=>({...l,start:outputTime(Math.max(l.start-start,0),cuts),
      end:outputTime(Math.min(l.end,end)-start,cuts)}))
    .filter(l=>l.end-l.start>=.001).sort((a,b)=>a.start-b.start);
}

// Keep speech and pause selections independent until rendering.
export function combineCuts(pauses:Cut[],speech:Cut[]){
  const result:Cut[]=[];
  for(const cut of [...pauses,...speech].sort((a,b)=>a.from-b.from)){
    const last=result[result.length-1];
    if(last && cut.from<=last.to)last.to=Math.max(last.to,cut.to);
    else result.push({from:cut.from,to:cut.to});
  }
  return result;
}

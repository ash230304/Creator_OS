import type {Cut} from './pauses';
import type {TranscriptSegment} from './types';

export type Part={from:number;to:number};
export const span=(p:Part)=>p.to-p.from;
export const total=(parts:Part[])=>parts.reduce((sum,p)=>sum+span(p),0);
export function sourceAt(t:number,cuts:Cut[]){
  for(const c of cuts)if(t>=c.from/100-1e-7)t+=(c.to-c.from)/100;
  return t;
}
export function locate(parts:Part[],t:number){
  let offset=0;
  for(let i=0;i<parts.length;i++){
    const p=parts[i];
    if(t<offset+span(p)||i===parts.length-1)return {index:i,at:p.from+Math.max(0,Math.min(span(p),t-offset))};
    offset+=span(p);
  }
  return {index:0,at:0};
}
export function splitPart(parts:Part[],index:number,at:number){
  const part=parts[index];
  if(parts.length>=12||!part||at-part.from<.249999||part.to-at<.249999)return parts;
  const next=parts.slice();
  next.splice(index,1,{from:part.from,to:at},{from:at,to:part.to});
  return next;
}
export function movePart(parts:Part[],index:number,target:number){
  if(index===target||!parts[target]||!parts[index])return parts;
  const next=parts.slice();
  next.splice(target,0,...next.splice(index,1));
  return next;
}
export function sequenceLines(lines:TranscriptSegment[],parts?:Part[]){
  if(!parts?.length)return lines;
  let offset=0;
  return parts.flatMap(p=>{
    const cues=lines.filter(l=>l.end>p.from+.00001&&l.start<p.to-.00001)
      .map(l=>({start:offset+Math.max(l.start-p.from,0),end:offset+Math.min(l.end,p.to)-p.from,text:l.text}));
    offset+=span(p);
    return cues;
  });
}

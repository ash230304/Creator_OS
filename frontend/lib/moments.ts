import type { TranscriptSegment } from './types';

// Use only timestamps and cue text. Never send subtitles outside the browser.
export function findMoments(lines: TranscriptSegment[], target: number) {
  const cues = lines.filter(c => c.text.trim() && c.end > c.start).sort((a,b)=>a.start-b.start);
  const windows = [];
  for (let i=0; i<cues.length; i++) {
    const first=cues[i];
    let end=first.end;
    let count=first.text.split(/\s+/).length;
    for(let j=i+1;j<cues.length;j++) {
      const next=cues[j];
      if(next.start-end>1.5 || next.end-first.start>target)break;
      end=Math.max(end,next.end);
      count+=next.text.split(/\s+/).length;
    }
    const duration=end-first.start;
    if(duration<Math.min(4,target)||duration>target)continue;
    const strongStart=/[?？]|\b(how|why|mistake|secret|never|tip|imagine)\b|गलती|क्यों|कैसे/i.test(first.text);
    const score=Math.min(1,duration/target)+Math.min(0.4,count/duration/6)+(strongStart?.45:0);
    windows.push({start:first.start,end,score,title:first.text.slice(0,72)});
  }
  const chosen:typeof windows=[];
  for(const w of windows.sort((a,b)=>b.score-a.score)){
    if(!chosen.some(c=>c.start<w.end && c.end>w.start))chosen.push(w);
    if(chosen.length===5)break;
  }
  return chosen;
}

// Timings within an existing cue are estimates based on the word count.
export function shorten(lines:TranscriptSegment[]){
  return lines.flatMap(line=>{
    const words=line.text.trim().split(/\s+/);
    const groups=Math.min(Math.ceil(words.length/6),Math.max(1,Math.floor((line.end-line.start)/.8)));
    return Array.from({length:groups},(_,i)=>({
      start:line.start+(line.end-line.start)*i/groups,
      end:line.start+(line.end-line.start)*(i+1)/groups,
      text:words.slice(Math.floor(words.length*i/groups),Math.floor(words.length*(i+1)/groups)).join(' ')
    }));
  });
}

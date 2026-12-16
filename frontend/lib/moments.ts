import type { TranscriptSegment } from './types';

export type Highlight={
  start:number;end:number;title:string;score:number;wpm:number;reasons:string[];
};

function opening(text:string){
  if(/[?？]/u.test(text) || /^(how|why|what if|did you know)\b|कैसे|क्यों|क्या होगा/iu.test(text))return 'Question opener';
  if(/\b(mistakes?|secrets?|never|stop|avoid|imagine)\b|गलती|कभी मत|सोचो/iu.test(text))return 'Curiosity opener';
  if(/\b(tips?|steps?|ways?|try|learn)\b|तरीके|सीख|\p{N}/iu.test(text))return 'Practical opener';
  return '';
}

// Evaluate each possible ending so a full sentence can beat a slightly longer fragment.
export function findMoments(lines:TranscriptSegment[],target:number):Highlight[]{
  if(!Number.isFinite(target)||target<4)return [];
  const cues=lines.filter(c=>c.text.trim() && c.start>=0 && c.end>c.start)
    .sort((a,b)=>a.start-b.start).map(c=>({...c,text:c.text.trim(),count:c.text.trim().split(/\s+/).length}));
  const windows:Highlight[]=[];
  for(let i=0;i<cues.length;i++){
    const first=cues[i];
    const hook=opening(first.text.slice(0,100));
    let end=first.start,count=0,gap=0;
    let best:Highlight|undefined;
    for(let j=i;j<cues.length;j++){
      const cue=cues[j];
      if(cue.start-end>1.5 || cue.end-first.start>target)break;
      gap+=Math.max(0,cue.start-end);
      end=Math.max(end,cue.end);
      count+=cue.count;
      const duration=end-first.start;
      if(duration<4)continue;
      const wpm=Math.round(count*60/duration);
      const pace=Math.max(0,1-Math.max(0,110-wpm,wpm-185)/110);
      const closed=/[.!?।。！？]["'”’)]*$/u.test(cue.text);
      const stop=!cues[j+1] || cues[j+1].start-end>=.6;
      const score=Math.round((hook?25:0)+pace*20+20*duration/target+
        (closed?15:0)+(stop?10:0)+10*(1-gap/duration));
      if(!best || score>=best.score){
        const reasons=[hook,pace===1?'Steady pace':'',closed?'Sentence ending':'',stop?'Natural break':''].filter(Boolean);
        if(!reasons.length)reasons.push('Continuous speech');
        best={start:first.start,end,score,title:first.text.slice(0,80),wpm,reasons};
      }
    }
    if(best)windows.push(best);
  }
  const chosen:Highlight[]=[];
  for(const w of windows.sort((a,b)=>b.score-a.score || a.start-b.start)){
    if(chosen.some(c=>c.start<w.end && c.end>w.start))continue;
    chosen.push(w);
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

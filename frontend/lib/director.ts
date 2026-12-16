import type {ScriptContent, TranscriptSegment} from './types';

export function spokenScript(content: ScriptContent) {
  return [content.hook, ...(content.sections ?? []).map(s=>s.dialogue), content.cta]
    .filter(Boolean).map(s=>s.replace(/\s+/g,' ').trim()).join('\n');
}

function words(text:string) {
  return text.normalize('NFKC').toLowerCase().replace(/['’]/g,'').match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}]*/gu) ?? [];
}

export function clock(seconds:number) {
  const t=Math.floor(seconds);
  return Math.floor(t/60)+':'+String(t%60).padStart(2,'0');
}

type Match = {
  point:string;
  status:'Matched'|'Partial'|'Missing';
  start?:number;
  end?:number;
  quote?:string;
  reordered?:boolean;
};

export function review(script:string, lines:TranscriptSegment[]) {
  const cues=lines.filter(l=>l.text.trim() && l.end>l.start).sort((a,b)=>a.start-b.start);
  const tokens=cues.flatMap((cue,i)=>words(cue.text).map(word=>({word,i})));
  const index=new Map<string,number[]>();
  let fillers=0, repeats=0, gaps=0, end=0;
  tokens.forEach(({word},i)=>{
    if(!index.has(word))index.set(word,[]);
    index.get(word)!.push(i);
    if(/^(um+|uh+|erm+|ummh+)$/.test(word))fillers++;
    if(i && tokens[i-1].word===word)repeats++;
  });
  cues.forEach((cue,i)=>{
    if(i && cue.start-end>=2)gaps++;
    end=Math.max(end,cue.end);
  });
  const span=end-(cues[0]?.start??0);
  const wpm=span>0?Math.round(tokens.length*60/span):0;
  const used=new Set<number>();
  let latest=-1;
  const points=script.split(/\r?\n/).map(s=>s.trim()).filter(s=>words(s).length);
  const error=points.length>100 || points.some(s=>words(s).length>100)
    ? 'Use up to 100 points with up to 100 words each. Split long passages across lines.' : '';
  const matches:Match[]=[];
  if(!error && tokens.length)for(const point of points){
    const target=words(point);
    // Try ordered walks around uncommon words first. Bound work for repetitive transcripts.
    const anchors=target.map((word,j)=>({j,hits:index.get(word)??[]}))
      .filter(a=>a.hits.length).sort((a,b)=>a.hits.length-b.hits.length);
    let best:number[]=[], score=0, attempts=0;
    search:for(const {j,hits} of anchors){
      for(const pos of hits){
        if(used.has(pos))continue;
        if(++attempts>400)break search;
        const found=[pos];
        for(const dir of [-1,1]){
          let cursor=pos;
          for(let k=j+dir;k>=0 && k<target.length;k+=dir){
            for(let p=cursor+dir;p>=0 && p<tokens.length && Math.abs(p-cursor)<=4;p+=dir){
              if(used.has(p) || cues[tokens[p].i].start>cues[tokens[cursor].i].end+4 ||
                 cues[tokens[cursor].i].start>cues[tokens[p].i].end+4)break;
              if(tokens[p].word===target[k]){
                if(dir===1)found.push(p);else found.unshift(p);
                cursor=p;
                break;
              }
            }
          }
        }
        const width=found[found.length-1]-found[0]+1;
        const quality=2*found.length/(target.length+width);
        if(quality>score){score=quality;best=found;}
        if(score===1)break search;
      }
    }
    if(score<.55 || best.length<Math.max(Math.min(2,target.length),target.length*.5)){
      matches.push({point,status:'Missing'});
      continue;
    }
    best.forEach(p=>used.add(p));
    const first=tokens[best[0]].i, last=tokens[best[best.length-1]].i;
    matches.push({point,status:best.length/target.length>=.8 && score>=.8?'Matched':'Partial',
      start:cues[first].start,end:cues[last].end,quote:cues.slice(first,last+1).map(c=>c.text).join(' '),
      reordered:best[0]<latest});
    latest=Math.max(latest,best[0]);
  }
  return {matches,error,wpm,fillers,repeats,gaps,count:tokens.length};
}

export function note(m:Match){
  return [m.status==='Missing'?'Check for a paraphrase or record this point.':
    m.status==='Partial'?'Check the wording before a retake.':'',
    m.reordered?'Appears earlier than a previous point. Check the order.':''].filter(Boolean).join(' ');
}

export function report(r:ReturnType<typeof review>){
  return ['Director • Full source transcript','Approximate wording matches. Review paraphrases manually.',
    r.wpm+' words/min · '+r.fillers+' possible fillers · '+r.repeats+' consecutive repeats · '+r.gaps+' caption gaps ≥2s',
    ...r.matches.map((m,i)=>['', (i+1)+'. '+m.status+' — '+m.point,
      m.start!==undefined?clock(m.start)+' '+m.quote:'',note(m)].join('\n').trimEnd())].join('\n');
}

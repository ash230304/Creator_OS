import type {TranscriptSegment} from './types';

export type Version={channel:string;title:string;body:string;id?:string;saved?:boolean};
const ignored=new Set(('this that these those have with from what when where which will just about their they them your into then some here there been were would could should because really also more very only like first next make take want need using going today video और है हैं से में को का की के पर लिए एक यह आप अपने आपको').split(' '));

function keywords(text:string){
  const counts=new Map<string,number>();
  for(const token of text.normalize('NFKC').toLowerCase().match(/\p{L}[\p{L}\p{M}\p{N}]*/gu)??[]){
    if(ignored.has(token)||token.length>32||token.length<3||(/^[a-z]+$/.test(token)&&token.length<4))continue;
    counts.set(token,(counts.get(token)??0)+1);
  }
  return [...counts.keys()].sort((a,b)=>counts.get(b)!-counts.get(a)!).slice(0,7);
}

function short(text:string,max:number){
  if(text.length<=max)return text;
  const prefix=text.slice(0,max-1).replace(/[\uD800-\uDBFF]$/,'');
  return (prefix.replace(/\s+\S*$/u,'')||prefix)+'…';
}

function splitText(text:string,limit:number){
  const chunks:string[]=[];
  let part='';
  for(const word of text.split(/\s+/)){
    if(part && part.length+word.length+1>limit){chunks.push(part);part='';}
    let piece='';
    for(const letter of word){
      if(piece.length+letter.length>limit){chunks.push(piece);piece='';}
      piece+=letter;
    }
    part=part?part+' '+piece:piece;
  }
  if(part)chunks.push(part);
  return chunks;
}

function timestamp(t:number){
  return Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
}

export function repurpose(lines:TranscriptSegment[],headline='',cta=''):Version[]{
  const cues=lines.filter(l=>l.text.trim() && l.end>l.start).sort((a,b)=>a.start-b.start);
  if(!cues.length)return [];
  const text=cues.map(l=>l.text.trim()).join(' ').replace(/\s+/g,' ');
  const terms=keywords(text);
  const tags=terms.map(t=>'#'+t).join(' ')||'#Shorts';
  const sentences=[...new Set(text.split(/(?<=[.!?।！？])\s+/u).flatMap(t=>splitText(t,210)))];
  const title=short(headline.trim()||sentences[0],90);
  const action=cta.trim();
  const ranked=sentences.map((line,i)=>({line,i,score:
    terms.filter(t=>line.toLowerCase().includes(t)).length+Number(/[?？\d]/.test(line))+Number(i===sentences.length-1)}));
  const points=ranked.slice(1).sort((a,b)=>b.score-a.score).slice(0,6).sort((a,b)=>a.i-b.i).map(r=>r.line);
  const intro=sentences[0];
  const join=(...parts:string[])=>parts.filter(Boolean).join('\n\n');
  const instagram=join(intro,...points.slice(0,3),action||'Save this for later.',tags);
  const linkedin=join(intro,points.map(p=>'• '+p).join('\n'),action||'What would you add?');
  const timeline:string[]=[];
  let previous=-10;
  for(const cue of cues){
    const time=timeline.length?Math.floor(cue.start):0;
    if(time-previous<Math.max(10,cues[cues.length-1].end/8))continue;
    timeline.push(timestamp(time)+' '+short(cue.text.trim().replace(/\s+/g,' '),65));
    previous=time;
  }
  const youtube=join(intro,...points.slice(0,2),timeline.length>1?timeline.join('\n'):'',action,tags);
  const posts=[intro,...points,action].filter(Boolean).flatMap(t=>splitText(t,240));
  const thread=posts.map((p,i)=>(i+1)+'/'+posts.length+'  '+p).join('\n\n');
  const slides=[title,...(title===intro?[]:[intro]),...points,action||'Save this for later.'];
  const carousel=slides.map((p,i)=>'Slide '+(i+1)+'\n'+p).join('\n\n');
  return Object.entries({Instagram:instagram,LinkedIn:linkedin,'X thread':thread,YouTube:youtube,Carousel:carousel,Hashtags:tags})
    .map(([channel,body])=>({channel,title,body}));
}

export function pack(versions:Version[]){
  return versions.map(v=>'## '+v.channel+'\n'+v.title+'\n\n'+v.body).join('\n\n────────────\n\n');
}

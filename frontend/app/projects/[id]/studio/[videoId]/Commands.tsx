import {useState} from 'react';
import {total} from '@/lib/timeline';
import {request} from '@/lib/api';
import {parseEdit} from '@/lib/commands';
import {presets,speechSuggestions} from '@/lib/captions';
import {combineCuts,detectPauses,outputTime} from '@/lib/pauses';
import type {StudioEdit} from './edit';
import s from './studio.module.css';

const examples=['Remove all filler words','Make this a 30-second Reel','Apply bold yellow animated captions',
  'Remove silence and switch to vertical','Remove repeated takes and level audio','Use Punch captions'];

async function prepare(input:string,base:StudioEdit,duration:number,id:string){
  const cmd=parseEdit(input);
  const next={...base};
  const notes:string[]=[];
  if(cmd.seconds!==undefined){
    const end=Math.min(duration,base.start+cmd.seconds);
    if(end!==base.end){
      if(base.cuts?.length||base.speech?.length||base.track)notes.push('Changing the range clears previous cuts and tracking.');
      Object.assign(next,{end,cuts:[],speech:[],track:undefined,clipId:undefined});
    }
    notes.push('Source range '+base.start.toFixed(2)+'–'+end.toFixed(2)+'s'+(base.start+cmd.seconds>duration?' (limited by source length)':''));
  }
  const length=next.end-next.start;
  if(length<.25||length>180||next.start<0||next.end>duration+.1)throw Error('Choose a valid source range of 0.25 to 180 seconds.');
  if(cmd.portrait!==undefined){
    next.portrait=cmd.portrait;
    notes.push(cmd.portrait?'Vertical 9:16 crop':'Original aspect ratio');
  }
  if(cmd.normalize!==undefined){
    next.normalize=cmd.normalize;
    notes.push('Audio leveling '+(cmd.normalize?'on':'off'));
  }
  const hasText=next.lines.some(l=>l.text.trim() && l.start<next.end && l.end>next.start);
  if((cmd.captions||cmd.fillers||cmd.repeats)&&!hasText)throw Error('Add captions in Transcript or import SRT for this range first.');
  if(cmd.captions!==undefined){
    next.captions=cmd.captions;
    if(cmd.preset||cmd.bold||cmd.animated||cmd.accent){
      const design={...(presets.find(p=>p.name.toLowerCase()===cmd.preset)??base.design??presets[0])};
      if(cmd.bold)design.font='Archivo Black';
      if(cmd.accent)design.accent=cmd.accent;
      if(cmd.animated&&design.motion==='still')design.motion='highlight';
      next.design=design;
      notes.push(design.name+' captions · '+design.font+' · '+design.motion+' · accent '+design.accent);
    }else notes.push(cmd.captions?'Captions on':'Captions off');
  }
  if(cmd.fillers||cmd.repeats){
    const found=speechSuggestions(next.lines,next.start,next.end,next.speech??[])
      .filter(c=>c.kind==='Filler'?cmd.fillers:cmd.repeats);
    next.speech=combineCuts(next.speech??[],found);
    notes.push(found.length+' speech cuts'+(found.some(c=>c.estimated)?' · estimated timing':''));
    for(const c of found.slice(0,5))notes.push((next.start+c.from/100).toFixed(2)+'s · '+c.text);
    if(found.length>5)notes.push('Plus '+(found.length-5)+' more. Preview to check the timing.');
  }
  if(cmd.silence){
    const levels=await request<number[]>('/videos/'+id+'/levels?start='+next.start+'&end='+next.end);
    const pauses=detectPauses(levels,-40,70);
    next.cuts=combineCuts(next.cuts??[],pauses);
    notes.push(pauses.length+' quiet gaps detected · −40 dB for at least 0.7s');
  }
  const cuts=combineCuts(next.cuts??[],next.speech??[]);
  if(base.sequence && (base.end!==next.end||JSON.stringify(cuts)!==JSON.stringify(combineCuts(base.cuts??[],base.speech??[])))){
    notes.push('This change resets timeline trims and order.');
    next.sequence=undefined;
  }
  const remaining=next.sequence?total(next.sequence):outputTime(length,cuts);
  if(cuts.length>64||remaining<.249999)throw Error('Choose fewer cuts manually. Keep at least 0.25s and at most 64 cuts.');
  notes.push('Final length '+remaining.toFixed(2)+'s');
  return {base,next,notes};
}

type Props={edit:StudioEdit;duration:number;id:string;busy:boolean;preview:(e:StudioEdit)=>void;apply:(e:StudioEdit)=>void};
export function Commands({edit,duration,id,busy,preview,apply}:Props){
  const [input,setInput]=useState('');
  const [loading,setLoading]=useState(false);
  const [error,setError]=useState('');
  const [plan,setPlan]=useState<Awaited<ReturnType<typeof prepare>>>();
  function update(value:string){setInput(value);setPlan(undefined);setError('');}
  async function review(){
    setLoading(true);setPlan(undefined);setError('');
    try{setPlan(await prepare(input,edit,duration,id));}
    catch(e){setError(e instanceof Error?e.message:'Unable to prepare this edit.');}
    finally{setLoading(false);}
  }
  return <div className={s.commands}>
    <form onSubmit={e=>{e.preventDefault();void review();}}>
      <input type="text" aria-label="Editing command" placeholder="Describe an edit…" maxLength={350}
        disabled={loading} value={input} onChange={e=>update(e.target.value)}/>
      <button disabled={busy||loading||!input.trim()||!duration}>{loading?'Checking…':'Review edit'}</button>
    </form>
    {error&&<p role="alert">{error}</p>}
    {plan && (plan.base!==edit?<p>The edit changed. Review your command again.</p>:<>
      <ul aria-live="polite">{plan.notes.map((note,i)=><li key={i}>{note}</li>)}</ul>
      <div className={s.row}>
        <button disabled={busy} onClick={()=>preview(plan.next)}>Preview command</button>
        <button className={s.accent} disabled={busy} onClick={()=>{apply(plan.next);update('');}}>Apply edit</button>
      </div>
    </>)}
    <details><summary>Example commands</summary>
      <p>Combine requests with “and”. Length starts at the In point. Review estimated speech cuts before applying.</p>
      {examples.map(example=><button key={example} disabled={loading} onClick={()=>update(example)}>{example}</button>)}
    </details>
  </div>;
}
